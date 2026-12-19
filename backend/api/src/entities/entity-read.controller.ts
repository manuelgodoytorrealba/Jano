import { Controller, Get, Header, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { OptionalAuthenticatedRequest } from '../auth/authenticated-user.type';
import { OptionalJwtAuthGuard } from '../search/optional-jwt-auth.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';
import { ListEntitiesQuery } from './dto/list-entities.query';
import { EntityReadService } from './entity-read.service';
import { EntityCatalogService } from './entity-catalog.service';

@Controller('entities')
export class EntityReadController {
  constructor(
    private readonly catalog: EntityCatalogService,
    private readonly service: EntityReadService,
  ) {}

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  list(
    @Query() query: ListEntitiesQuery,
    @Req() req: OptionalAuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalog.list(query, req.user?.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin')
  adminList(@Query() query: ListEntitiesQuery) {
    return this.catalog.adminList(query);
  }

  @Public()
  @Get('institutions')
  institutions() {
    return this.catalog.listInstitutions();
  }

  @Public()
  @Get('nationalities')
  nationalities() {
    return this.catalog.listNationalities();
  }

  @Public()
  @Get('home')
  home(@Query('locale') locale?: string) {
    return this.catalog.home(locale);
  }

  @Public()
  @Get('types')
  types() {
    return this.catalog.activeTypes();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/:id')
  adminGet(@Param('id') id: string) {
    return this.service.adminGetById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/preview/:slug')
  adminPreview(@Param('slug') slug: string, @Query('locale') locale?: string) {
    return this.service.adminPreviewBySlug(slug, locale);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get(':id/relations')
  relations(@Param('id') id: string) {
    return this.service.adminListRelations(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get(':id/relations/incoming')
  incomingRelations(@Param('id') id: string) {
    return this.service.adminListIncomingRelations(id);
  }

  @Public()
  @Get(':slug')
  @Header('Cache-Control', 'no-store')
  get(@Param('slug') slug: string, @Query('locale') locale?: string) {
    return this.service.getBySlug(slug, locale);
  }

  @Public()
  @Get(':slug/preview')
  preview(@Param('slug') slug: string, @Query('locale') locale?: string) {
    return this.service.previewBySlug(slug, locale);
  }
}
