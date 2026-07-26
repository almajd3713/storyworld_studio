import { Module, OnApplicationBootstrap } from '@nestjs/common';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule implements OnApplicationBootstrap {
  constructor(private readonly projects: ProjectsService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.projects.reconcile();
  }
}
