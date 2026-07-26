import { HttpStatus, Injectable } from '@nestjs/common';
import archiver from 'archiver';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { validate as validateUuid, version as uuidVersion } from 'uuid';
import yauzl, { type Entry, type ZipFile } from 'yauzl';
import { ApiError } from '../common/api-error';
import { ProjectsService } from '../projects/projects.service';
import { StorageService } from '../storage/storage.service';

const MAX_EXPANDED_BYTES = 10 * 1024 * 1024 * 1024;
const MAX_ENTRY_COUNT = 100_000;

type Manifest = {
  formatVersion: '1.0.0';
  projectId: string;
  name: string;
  exportedAt: string;
};

@Injectable()
export class ArchiveService {
  constructor(
    private readonly storage: StorageService,
    private readonly projects: ProjectsService,
  ) {}

  async exportProject(
    projectId: string,
    progress: (value: number, message?: string) => Promise<void>,
  ): Promise<string> {
    const project = await this.projects.get(projectId);
    await progress(10, 'Reading project');
    const data = await this.projects.exportData(projectId);
    const manifest: Manifest = {
      formatVersion: '1.0.0',
      projectId: project.id,
      name: project.name,
      exportedAt: new Date().toISOString(),
    };
    const projectBuffer = Buffer.from(JSON.stringify(manifest, null, 2));
    const dataBuffer = Buffer.from(JSON.stringify(data, null, 2));
    const assetPaths = await this.files(
      resolve(this.storage.projectDirectory(projectId), 'assets'),
    );
    const checksums: Record<string, string> = {
      'project.json': this.digest(projectBuffer),
      'data.json': this.digest(dataBuffer),
    };
    for (const assetPath of assetPaths) {
      const archivePath = `assets/${relative(
        resolve(this.storage.projectDirectory(projectId), 'assets'),
        assetPath,
      ).replaceAll(sep, '/')}`;
      checksums[archivePath] = this.digest(await readFile(assetPath));
    }

    const exportsDirectory = resolve(this.storage.projectDirectory(projectId), 'exports');
    await mkdir(exportsDirectory, { recursive: true });
    const outputPath = resolve(
      exportsDirectory,
      `${this.safeFilename(project.name)}-${project.id}.storyworld`,
    );
    await progress(40, 'Writing archive');
    await new Promise<void>((fulfill, reject) => {
      const output = createWriteStream(outputPath);
      const zip = archiver('zip', { zlib: { level: 9 } });
      output.on('close', fulfill);
      output.on('error', reject);
      zip.on('error', reject);
      zip.pipe(output);
      zip.append(projectBuffer, { name: 'project.json' });
      zip.append(dataBuffer, { name: 'data.json' });
      zip.append(Buffer.from(JSON.stringify(checksums, null, 2)), { name: 'checksums.json' });
      zip.append('', { name: 'documents/' });
      for (const assetPath of assetPaths) {
        const archivePath = `assets/${relative(
          resolve(this.storage.projectDirectory(projectId), 'assets'),
          assetPath,
        ).replaceAll(sep, '/')}`;
        zip.file(assetPath, { name: archivePath });
      }
      void zip.finalize();
    });
    await progress(95, 'Verifying archive');
    return outputPath;
  }

  async importProject(
    archivePath: string,
    progress: (value: number, message?: string) => Promise<void>,
  ) {
    const archiveStat = await stat(archivePath);
    if (archiveStat.size > 2 * 1024 * 1024 * 1024) {
      throw new ApiError(
        'ARCHIVE_TOO_LARGE',
        'Archive exceeds 2 GiB.',
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }
    const stagingDirectory = resolve(
      this.storage.paths.stagingRoot,
      `import-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
    await mkdir(stagingDirectory, { recursive: true });
    await progress(10, 'Inspecting archive');
    try {
      const entries = await this.extractValidated(archivePath, stagingDirectory, progress);
      const manifest = JSON.parse(
        await readFile(resolve(stagingDirectory, 'project.json'), 'utf8'),
      ) as Manifest;
      if (
        manifest.formatVersion !== '1.0.0' ||
        !validateUuid(manifest.projectId) ||
        uuidVersion(manifest.projectId) !== 7 ||
        !manifest.name
      ) {
        throw new ApiError(
          'INVALID_ARCHIVE_MANIFEST',
          'Archive manifest is invalid or unsupported.',
          HttpStatus.BAD_REQUEST,
        );
      }
      if (await this.projects.has(manifest.projectId)) {
        throw new ApiError(
          'PROJECT_ID_CONFLICT',
          'A project with this stable ID already exists.',
          HttpStatus.CONFLICT,
        );
      }
      const checksums = JSON.parse(
        await readFile(resolve(stagingDirectory, 'checksums.json'), 'utf8'),
      ) as Record<string, string>;
      for (const [entryPath, expected] of Object.entries(checksums)) {
        const filePath = this.safeResolve(stagingDirectory, entryPath);
        const actual = this.digest(await readFile(filePath));
        if (actual !== expected) {
          throw new ApiError(
            'ARCHIVE_CHECKSUM_MISMATCH',
            'An archive entry failed checksum validation.',
            HttpStatus.BAD_REQUEST,
          );
        }
      }
      await progress(75, 'Creating project');
      const data = JSON.parse(await readFile(resolve(stagingDirectory, 'data.json'), 'utf8')) as {
        settings?: Record<string, unknown>;
      };
      const imported = await this.projects.importFromArchive(
        manifest.projectId,
        manifest.name,
        data.settings ?? {},
        resolve(stagingDirectory, 'assets'),
      );
      await progress(95, `Imported ${entries} archive entries`);
      return imported;
    } finally {
      await rm(stagingDirectory, { recursive: true, force: true });
      await rm(archivePath, { force: true });
    }
  }

  private async extractValidated(
    archivePath: string,
    outputRoot: string,
    progress: (value: number, message?: string) => Promise<void>,
  ): Promise<number> {
    const zip = await this.openZip(archivePath);
    let expandedBytes = 0;
    let entryCount = 0;
    const normalizedPaths = new Set<string>();
    return new Promise<number>((fulfill, reject) => {
      const fail = (error: unknown) => {
        zip.close();
        reject(error);
      };
      zip.on('error', fail);
      zip.on('entry', (entry: Entry) => {
        void (async () => {
          entryCount += 1;
          if (entryCount > MAX_ENTRY_COUNT) {
            throw new ApiError(
              'ARCHIVE_TOO_MANY_FILES',
              'Archive contains too many files.',
              HttpStatus.BAD_REQUEST,
            );
          }
          expandedBytes += entry.uncompressedSize;
          if (expandedBytes > MAX_EXPANDED_BYTES) {
            throw new ApiError(
              'ARCHIVE_EXPANDED_TOO_LARGE',
              'Expanded archive exceeds 10 GiB.',
              HttpStatus.PAYLOAD_TOO_LARGE,
            );
          }
          const normalized = entry.fileName.replaceAll('\\', '/').normalize('NFC');
          if (
            normalized.startsWith('/') ||
            normalized.includes('../') ||
            normalized.includes('\0') ||
            normalizedPaths.has(normalized)
          ) {
            throw new ApiError(
              'UNSAFE_ARCHIVE_PATH',
              'Archive contains an unsafe path.',
              HttpStatus.BAD_REQUEST,
            );
          }
          normalizedPaths.add(normalized);
          const allowed =
            normalized === 'project.json' ||
            normalized === 'data.json' ||
            normalized === 'checksums.json' ||
            normalized === 'documents/' ||
            normalized.startsWith('documents/') ||
            normalized.startsWith('assets/');
          if (!allowed) {
            throw new ApiError(
              'UNKNOWN_ARCHIVE_ENTRY',
              'The archive contains an unsupported entry.',
              HttpStatus.BAD_REQUEST,
            );
          }
          if (normalized.endsWith('/')) {
            await mkdir(this.safeResolve(outputRoot, normalized), { recursive: true });
          } else {
            const destination = this.safeResolve(outputRoot, normalized);
            await mkdir(dirname(destination), { recursive: true });
            const stream = await this.openEntry(zip, entry);
            await new Promise<void>((done, streamError) => {
              const output = createWriteStream(destination, { flags: 'wx' });
              stream.on('error', streamError);
              output.on('error', streamError);
              output.on('finish', done);
              stream.pipe(output);
            });
          }
          await progress(Math.min(70, 10 + Math.round(entryCount / 10)), 'Validating archive');
          zip.readEntry();
        })().catch(fail);
      });
      zip.on('end', () => fulfill(entryCount));
      zip.readEntry();
    });
  }

  private openZip(path: string): Promise<ZipFile> {
    return new Promise((fulfill, reject) => {
      yauzl.open(path, { lazyEntries: true, validateEntrySizes: true }, (error, zip) => {
        if (error || !zip) reject(error ?? new Error('Unable to open archive.'));
        else fulfill(zip);
      });
    });
  }

  private openEntry(zip: ZipFile, entry: Entry): Promise<NodeJS.ReadableStream> {
    return new Promise((fulfill, reject) => {
      zip.openReadStream(entry, (error, stream) => {
        if (error || !stream) reject(error ?? new Error('Unable to read archive entry.'));
        else fulfill(stream);
      });
    });
  }

  private safeResolve(root: string, entryPath: string): string {
    const destination = resolve(root, entryPath);
    const rootPrefix = `${resolve(root)}${sep}`;
    if (destination !== resolve(root) && !destination.startsWith(rootPrefix)) {
      throw new ApiError(
        'UNSAFE_ARCHIVE_PATH',
        'Archive contains an unsafe path.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return destination;
  }

  private async files(root: string): Promise<string[]> {
    try {
      const entries = await readdir(root, { withFileTypes: true });
      const nested = await Promise.all(
        entries.map(async (entry) => {
          const path = resolve(root, entry.name);
          return entry.isDirectory() ? this.files(path) : [path];
        }),
      );
      return nested.flat();
    } catch {
      return [];
    }
  }

  private digest(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  private safeFilename(name: string): string {
    return (
      name
        .normalize('NFKD')
        .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase()
        .slice(0, 60) || 'project'
    );
  }
}
