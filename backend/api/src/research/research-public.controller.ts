import { OptionalJwtAuthGuard } from '../search/optional-jwt-auth.guard';
import type { OptionalAuthenticatedRequest } from '../auth/authenticated-user.type';
import {
  Controller,
  Query,
  ParseIntPipe,
  Get,
  Param,
  Req,
  UseGuards,
  Header,
} from '@nestjs/common';
import { ResearchService } from './research.service';
import { Public } from '../auth/public.decorator';

@Controller('public/research')
export class ResearchPublicController {
  constructor(private readonly research: ResearchService) {}

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Header('Cache-Control', 'private, no-store')
  @Get()
  list(@Req() req: OptionalAuthenticatedRequest) {
    return this.research.listPublishedProjects(req.user?.userId);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Header('Cache-Control', 'private, no-store')
  @Get(':id')
  get(
    @Param('id') id: string,
    @Req() req: OptionalAuthenticatedRequest,
    @Query('edition', new ParseIntPipe({ optional: true })) edition?: number,
  ) {
    return this.research.getPublishedProject(id, req.user?.userId, edition);
  }
}
