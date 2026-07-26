import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

async function generate(): Promise<void> {
  const temporaryRoot = await mkdtemp(resolve(tmpdir(), 'storyworld-openapi-'));
  process.env.STORYWORLD_DATA_DIR = resolve(temporaryRoot, 'data');
  process.env.STORYWORLD_BACKUP_DIR = resolve(temporaryRoot, 'backups');
  process.env.LOG_LEVEL = 'silent';

  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();

  const config = new DocumentBuilder()
    .setTitle('Storyworld Studio API')
    .setDescription('Local Storyworld Studio application API')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  const target = resolve(__dirname, '../../../packages/contracts/openapi.json');
  await writeFile(target, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

  await app.close();
  await rm(temporaryRoot, { recursive: true, force: true });
}

void generate();
