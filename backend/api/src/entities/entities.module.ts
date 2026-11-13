import { Module } from '@nestjs/common';
import { DiscoveryModule } from '../discovery/discovery.module';
import { SearchModule } from '../search/search.module';
import { EntityReadController } from './entity-read.controller';
import { EntityReadService } from './entity-read.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EntityMediaController } from '../media/entity-media.controller';
import { EntityMediaService } from '../media/entity-media.service';
import { EntityGraphController } from './entity-graph.controller';
import { EntityGraphService } from './entity-graph.service';
import { EntityEditorialService } from './entity-editorial.service';
import { EntityEditorialController } from './entity-editorial.controller';
import { EntityTaxonomyService } from './entity-taxonomy.service';
import { EntityCreditsService } from './entity-credits.service';
import { EntityCatalogService } from './entity-catalog.service';
import { EntityMediaLifecycleService } from '../media/entity-media-lifecycle.service';
import { EntityTypeDefinitionController } from './entity-type-definition.controller';
import { EntityTypeDefinitionService } from './entity-type-definition.service';

@Module({
  imports: [PrismaModule, DiscoveryModule, SearchModule],
  controllers: [
    EntityGraphController,
    EntityMediaController,
    EntityEditorialController,
    EntityReadController,
    EntityTypeDefinitionController,
  ],
  providers: [
    EntityReadService,
    EntityCatalogService,
    EntityMediaService,
    EntityMediaLifecycleService,
    EntityGraphService,
    EntityEditorialService,
    EntityTaxonomyService,
    EntityCreditsService,
    EntityTypeDefinitionService,
  ],
  exports: [EntityEditorialService, EntityTaxonomyService],
})
export class EntitiesModule {}
