import { NotebooksController } from '../notebooks/notebooks.controller';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CollectionsController } from './collections.controller';
import { CollectionsService } from './collections.service';

@Module({
  imports: [PrismaModule],
  controllers: [CollectionsController, NotebooksController],
  providers: [CollectionsService],
  exports: [CollectionsService],
})
export class CollectionsModule {}
