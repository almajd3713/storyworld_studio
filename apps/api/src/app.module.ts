import { Module, RequestMethod } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { LoggerModule } from 'nestjs-pino';
import { resolve } from 'node:path';
import { ArchiveModule } from './archive/archive.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { ProjectsModule } from './projects/projects.module';
import { SettingsModule } from './settings/settings.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    LoggerModule.forRoot({
      forRoutes: [{ path: '{*path}', method: RequestMethod.ALL }],
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        redact: {
          paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body', 'res.body'],
          censor: '[REDACTED]',
        },
        serializers: {
          req: (request) => ({
            id: request.id,
            method: request.method,
            url: request.url,
          }),
        },
      },
    }),
    ServeStaticModule.forRoot({
      rootPath: resolve(__dirname, '../../web/dist'),
      exclude: ['/api/{*path}'],
    }),
    StorageModule,
    JobsModule,
    ProjectsModule,
    ArchiveModule,
    SettingsModule,
    HealthModule,
  ],
})
export class AppModule {}
