import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Header,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ArrayUnique,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
  Max,
  Min,
} from 'class-validator';
import type { AuthenticatedRequest } from '../auth/authenticated-user.type';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { buildResolvedMedia, graphImageUrl, resolveEntityMedia } from '../media/media.resolver';
import { Prisma } from '@prisma/client';

class NotebookTitle {
  @Matches(/\S/) title!: string;
}
class CreateNotebook extends NotebookTitle {
  @IsArray() @ArrayUnique() @IsString({ each: true }) entityIds!: string[];
}
class Reason {
  @Matches(/\S/) reason!: string;
}
class Link extends Reason {
  @IsString() fromId!: string;
  @IsString() toId!: string;
  @IsOptional() @IsString() notebookId?: string;
}
class NotebookCover {
  @ValidateIf((_, value) => value !== null) @Matches(/\S/) entityId!: string | null;
}
class Selection {
  @IsOptional() @IsString() activeEntityId?: string;
  @IsOptional() @IsString() comparedEntityId?: string;
}
class Note {
  @Matches(/\S/) body!: string;
  @IsOptional() @IsString() entityId?: string | null;
  @IsOptional() @IsString() comparedId?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(1) x?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1) y?: number;
}
const entitySelect = {
  id: true,
  slug: true,
  title: true,
  type: true,
  startYear: true,
  endYear: true,
};
const bookSelect = {
  id: true,
  title: true,
  updatedAt: true,
  coverEntityId: true,
  activeEntityId: true,
  comparedEntityId: true,
  items: {
    where: { entity: { status: 'PUBLISHED' } },
    orderBy: { position: 'asc' },
    select: {
      entity: {
        select: {
          ...entitySelect,
          mediaLinks: {
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            include: {
              media: {
                select: {
                  id: true,
                  url: true,
                  displayUrl: true,
                  originType: true,
                  storageKey: true,
                  variants: true,
                  width: true,
                  height: true,
                  focalX: true,
                  focalY: true,
                  qualityTier: true,
                  mimeType: true,
                },
              },
            },
          },
        },
      },
    },
  },
  notes: { orderBy: { updatedAt: { sort: 'desc', nulls: 'last' } } },
  _count: { select: { links: true } },
} satisfies Prisma.NotebookSelect;

function presentNotebook(book: Prisma.NotebookGetPayload<{ select: typeof bookSelect }>) {
  return {
    ...book,
    items: book.items.map(({ entity }) => {
      const { mediaLinks: _mediaLinks, ...fields } = entity;
      return {
        entity: {
          ...fields,
          resolvedMedia: {
            card: resolveEntityMedia(entity, 'card'),
            thumbnail: resolveEntityMedia(entity, 'thumbnail'),
          },
        },
      };
    }),
  };
}

@UseGuards(JwtAuthGuard)
@Controller('me/notebooks')
export class NotebooksController {
  constructor(private readonly db: PrismaService) {}
  @Header('Cache-Control', 'private, no-store')
  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    const books = await this.db.notebook.findMany({
      where: { userId: req.user.userId },
      orderBy: { updatedAt: 'desc' },
      select: bookSelect,
    });
    return books.map(presentNotebook);
  }
  @Post() async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateNotebook) {
    const count = await this.db.entity.count({
      where: { id: { in: dto.entityIds }, status: 'PUBLISHED' },
    });
    if (count !== dto.entityIds.length) throw new BadRequestException();
    return presentNotebook(
      await this.db.notebook.create({
        data: {
          userId: req.user.userId,
          title: dto.title.trim(),
          items: { create: dto.entityIds.map((entityId, position) => ({ entityId, position })) },
        },
        select: bookSelect,
      }),
    );
  }
  private async members(userId: string, notebookId: string | undefined, ids: string[]) {
    const entity = { id: { in: ids }, status: 'PUBLISHED' as const };
    const count =
      notebookId != null
        ? await this.db.notebookItem.count({ where: { notebookId, notebook: { userId }, entity } })
        : await this.db.savedEntity.count({ where: { userId, entity } });
    if (count !== ids.length) throw new NotFoundException();
  }
  @Patch(':id/cover')
  async setCover(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: NotebookCover,
  ) {
    const entityId = dto.entityId;
    const result = await this.db.notebook.updateMany({
      where: {
        id,
        userId: req.user.userId,
        ...(entityId !== null
          ? {
              items: {
                some: { entityId, entity: { status: 'PUBLISHED', mediaLinks: { some: {} } } },
              },
            }
          : {}),
      },
      data: { coverEntityId: entityId },
    });
    if (!result.count) throw new NotFoundException();
  }
  @Patch(':id/selection')
  async select(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: Selection) {
    const userId = req.user.userId;
    const ids = [dto.activeEntityId, dto.comparedEntityId].filter(
      (value): value is string => value != null,
    );
    if (ids.length) await this.members(userId, id, ids);
    const result = await this.db.notebook.updateMany({
      where: { id, userId },
      data: {
        activeEntityId: dto.activeEntityId ?? null,
        comparedEntityId: dto.comparedEntityId ?? null,
        updatedAt: new Date(),
      },
    });
    if (!result.count) throw new NotFoundException();
  }
  @Patch(':id/title')
  async rename(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: NotebookTitle,
  ) {
    const result = await this.db.notebook.updateMany({
      where: { id, userId: req.user.userId },
      data: { title: dto.title.trim() },
    });
    if (!result.count) throw new NotFoundException();
  }
  private async validateNote(userId: string, notebookId: string, dto: Note) {
    if ((dto.x == null) !== (dto.y == null)) throw new BadRequestException();
    if (dto.entityId == null) {
      if (dto.comparedId != null || dto.x != null) throw new BadRequestException();
      if (!(await this.db.notebook.count({ where: { id: notebookId, userId } })))
        throw new NotFoundException();
      return;
    }
    await this.members(
      userId,
      notebookId,
      dto.comparedId != null ? [dto.entityId, dto.comparedId] : [dto.entityId],
    );
  }
  @Post(':id/notes') async note(
    @Req() req: AuthenticatedRequest,
    @Param('id') notebookId: string,
    @Body() dto: Note,
  ) {
    await this.validateNote(req.user.userId, notebookId, dto);
    return presentNotebook(
      await this.db.notebook.update({
        where: { id: notebookId, userId: req.user.userId },
        data: {
          updatedAt: new Date(),
          notes: { create: { ...dto, updatedAt: new Date(), body: dto.body.trim() } },
        },
        select: bookSelect,
      }),
    );
  }
  @Delete(':id/notes/:noteId') async deleteNote(
    @Req() req: AuthenticatedRequest,
    @Param('id') notebookId: string,
    @Param('noteId') id: string,
  ) {
    const result = await this.db.notebookNote.deleteMany({
      where: { id, notebookId, notebook: { userId: req.user.userId } },
    });
    if (!result.count) throw new NotFoundException();
  }
  @Patch(':id/notes/:noteId') async editNote(
    @Req() req: AuthenticatedRequest,
    @Param('id') notebookId: string,
    @Param('noteId') id: string,
    @Body() dto: Note,
  ) {
    await this.validateNote(req.user.userId, notebookId, dto);
    const result = await this.db.notebookNote.updateMany({
      where: { id, notebookId, notebook: { userId: req.user.userId } },
      data: {
        ...dto,
        entityId: dto.entityId ?? null,
        updatedAt: new Date(),
        body: dto.body.trim(),
        comparedId: dto.comparedId ?? null,
        x: dto.x ?? null,
        y: dto.y ?? null,
      },
    });
    if (!result.count) throw new NotFoundException();
  }
  @Header('Cache-Control', 'private, no-store')
  @Get('graph/:scope')
  async graph(@Req() req: AuthenticatedRequest, @Param('scope') scope: string) {
    const userId = req.user.userId;
    const entity = { status: 'PUBLISHED' as const };
    if (scope !== 'general' && !(await this.db.notebook.count({ where: { id: scope, userId } })))
      throw new NotFoundException();
    const graphSelect = {
      ...entitySelect,
      kind: true,
      mediaLinks: bookSelect.items.select.entity.select.mediaLinks,
    };
    const select = { entity: { select: graphSelect } };
    const graphNode = (e: Prisma.EntityGetPayload<{ select: typeof graphSelect }>) => {
      const { mediaLinks: _mediaLinks, ...node } = e;
      return { ...node, label: e.title, image: graphImageUrl(e.slug, buildResolvedMedia(e)) };
    };
    const items =
      scope === 'general'
        ? await this.db.savedEntity.findMany({ where: { userId, entity }, select })
        : await this.db.notebookItem.findMany({
            where: { notebookId: scope, notebook: { userId }, entity },
            select,
          });
    const nodes = items.map(({ entity: e }) => graphNode(e));
    const ids = nodes.map((n) => n.id);
    const baseIds = new Set(ids);
    const bridges =
      scope === 'general' && ids.length
        ? await this.db.$queryRaw<{ id: string }[]>`
      WITH adjacent AS (
        SELECT r."fromId" AS id, r."toId" AS saved FROM "Relation" r
        JOIN "SavedEntity" s ON s."entityId"=r."toId" AND s."userId"=${userId}
        JOIN "Entity" e ON e.id=s."entityId" AND e.status='PUBLISHED'
        WHERE r.status='PUBLISHED'
        UNION ALL
        SELECT r."toId",r."fromId" FROM "Relation" r
        JOIN "SavedEntity" s ON s."entityId"=r."fromId" AND s."userId"=${userId}
        JOIN "Entity" e ON e.id=s."entityId" AND e.status='PUBLISHED'
        WHERE r.status='PUBLISHED'
      ) SELECT a.id FROM adjacent a JOIN "Entity" e ON e.id=a.id AND e.status='PUBLISHED'
      WHERE NOT EXISTS (SELECT 1 FROM "SavedEntity" s WHERE s."entityId"=a.id AND s."userId"=${userId})
      GROUP BY a.id HAVING count(DISTINCT a.saved)>1 ORDER BY count(DISTINCT a.saved) DESC,a.id LIMIT 100
    `
        : [];
    const context = bridges.length
      ? await this.db.entity.findMany({
          where: { id: { in: bridges.map((b) => b.id) }, status: 'PUBLISHED' },
          select: graphSelect,
        })
      : [];
    const expanded = [...ids, ...context.map((e) => e.id)];
    const ends = { fromId: { in: ids }, toId: { in: ids } };
    const [catalog, links] = await Promise.all([
      this.db.relation.findMany({
        where: {
          status: 'PUBLISHED',
          OR: [
            { fromId: { in: ids }, toId: { in: expanded } },
            { fromId: { in: expanded }, toId: { in: ids } },
          ],
        },
        select: {
          id: true,
          fromId: true,
          toId: true,
          justification: true,
          relationType: { select: { key: true, directed: true } },
        },
      }),
      this.db.personalLink.findMany({
        where: {
          ...ends,
          userId,
          ...(scope === 'general' ? {} : { OR: [{ notebookId: null }, { notebookId: scope }] }),
        },
        select: {
          id: true,
          fromId: true,
          toId: true,
          reason: true,
          notebook: { select: { id: true, title: true } },
        },
      }),
    ]);
    const collections =
      scope === 'general'
        ? await this.db.collection.findMany({
            where: { userId, items: { some: { entityId: { in: ids } } } },
            select: {
              id: true,
              name: true,
              items: { where: { entityId: { in: ids } }, select: { entityId: true } },
            },
          })
        : [];
    const notes =
      scope === 'general'
        ? []
        : await this.db.notebookNote.findMany({
            where: { notebookId: scope, entityId: { in: ids } },
            select: { id: true, body: true, entityId: true, comparedId: true },
          });
    return {
      centerId: ids[0] ?? '',
      nodes: [
        ...nodes.map((n) => ({ ...n, layer: 'base' })),
        ...context.map((e) => ({ ...graphNode(e), layer: 'catalog' })),
        ...collections.map((c) => ({
          id: 'collection-' + c.id,
          slug: 'collection-' + c.id,
          label: c.name,
          type: 'COLLECTION',
          layer: 'collections',
        })),
        ...notes.map((n) => ({
          id: 'note-' + n.id,
          slug: 'note-' + n.id,
          label: n.body.slice(0, 60),
          type: 'NOTE',
          layer: 'notes',
        })),
      ],
      edges: [
        ...collections.flatMap((c) =>
          c.items.map((i) => ({
            id: c.id + '/' + i.entityId,
            source: 'collection-' + c.id,
            target: i.entityId,
            relationType: 'Collection',
            directed: false,
          })),
        ),
        ...notes.flatMap((n) =>
          [n.entityId, n.comparedId]
            .filter((id): id is string => !!id && baseIds.has(id))
            .map((id) => ({
              id: n.id + '/' + id,
              source: 'note-' + n.id,
              target: id,
              relationType: 'Note',
              directed: false,
            })),
        ),
        ...catalog.map((r) => ({
          id: r.id,
          source: r.fromId,
          target: r.toId,
          relationType: r.relationType.key,
          directed: r.relationType.directed,
          justification: r.justification,
        })),
        ...links.map((l) => ({
          id: l.id,
          source: l.fromId,
          target: l.toId,
          relationType: 'Personal',
          directed: false,
          justification: l.reason,
        })),
      ],
      links,
    };
  }
  @Header('Cache-Control', 'private, no-store')
  @Get(':id/export')
  async snapshot(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.db.$transaction(
      async (tx) => {
        const book = await tx.notebook.findFirst({
          where: { id, userId: req.user.userId },
          select: {
            ...bookSelect,
            items: {
              ...bookSelect.items,
              select: {
                entity: {
                  select: {
                    ...entitySelect,
                    summary: true,
                    artwork: { omit: { entityId: true } },
                    artist: { omit: { entityId: true } },
                    concept: { select: { definition: true } },
                    period: { select: { definition: true } },
                    outgoing: {
                      where: {
                        status: 'PUBLISHED',
                        to: { status: 'PUBLISHED' },
                        relationType: {
                          key: { in: ['CREATED_BY', 'ABOUT_CONCEPT', 'BELONGS_TO_MOVEMENT'] },
                        },
                      },
                      select: {
                        relationType: { select: { key: true } },
                        to: { select: { title: true } },
                      },
                    },

                    sourceRefs: {
                      select: {
                        source: {
                          select: { title: true, author: true, publisher: true, year: true },
                        },
                      },
                    },
                    mediaLinks: {
                      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                      take: 1,
                      select: {
                        media: {
                          select: { url: true, photoBy: true, license: true, source: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        });
        if (!book) throw new NotFoundException();
        const ids = book.items.map((i) => i.entity.id);
        const ends = { fromId: { in: ids }, toId: { in: ids } };
        const catalog = await tx.relation.findMany({
          where: { ...ends, status: 'PUBLISHED' },
          select: {
            fromId: true,
            toId: true,
            relationType: { select: { key: true } },
            justification: true,
          },
        });
        const personal = await tx.personalLink.findMany({
          where: {
            ...ends,
            userId: req.user.userId,
            OR: [{ notebookId: null }, { notebookId: id }],
          },
          select: { fromId: true, toId: true, reason: true },
        });
        return {
          book: {
            ...book,
            items: book.items.map(({ entity }) => {
              const { mediaLinks, sourceRefs, outgoing, ...e } = entity;
              const m = mediaLinks[0]?.media;
              const image =
                m &&
                /^\/uploads\/[a-zA-Z0-9_./% -]+$/.test(m.url) &&
                !m.url.includes('..') &&
                /^(CC0(?: 1.0)?|public domain|dominio público|CC BY(?:-SA)? [1-4]\.0)$/i.test(
                  m.license
                    ?.trim()
                    .replace(/\s+https?:\/\/creativecommons\.org\/[a-zA-Z0-9/.%-]+$/, '') ?? '',
                )
                  ? m
                  : null;
              return {
                entity: {
                  ...e,
                  exportImage: image,
                  outgoing: outgoing.map((r) => ({ type: r.relationType.key, to: r.to })),
                  references: sourceRefs.map((r) =>
                    [r.source.author, r.source.title, r.source.publisher, r.source.year]
                      .filter(Boolean)
                      .join(' · '),
                  ),
                },
              };
            }),
          },
          edges: [
            ...catalog.map((r) => ({
              source: r.fromId,
              target: r.toId,
              relationType: r.relationType.key,
              justification: r.justification,
            })),
            ...personal.map((r) => ({
              source: r.fromId,
              target: r.toId,
              relationType: 'Personal',
              justification: r.reason,
            })),
          ],
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  @Post(':id/items/:entityId')
  async addItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('entityId') entityId: string,
  ) {
    const userId = req.user.userId;
    return this.db.$transaction(async (tx) => {
      if (
        !(await tx.notebook.count({ where: { id, userId } })) ||
        !(await tx.entity.count({ where: { id: entityId, status: 'PUBLISHED' } }))
      )
        throw new NotFoundException();
      await tx.notebook.update({ where: { id, userId }, data: { updatedAt: new Date() } });
      const position = await tx.notebookItem.count({ where: { notebookId: id } });
      await tx.notebookItem.upsert({
        where: { notebookId_entityId: { notebookId: id, entityId } },
        create: { notebookId: id, entityId, position },
        update: {},
      });
      return { ok: true };
    });
  }
  @Post('links') async link(@Req() req: AuthenticatedRequest, @Body() dto: Link) {
    if (dto.fromId === dto.toId) throw new BadRequestException();
    const userId = req.user.userId;
    const [fromId, toId] = [dto.fromId, dto.toId].sort();
    await this.members(userId, dto.notebookId, [fromId, toId]);
    try {
      return await this.db.personalLink.create({
        data: { userId, fromId, toId, notebookId: dto.notebookId, reason: dto.reason.trim() },
        select: { id: true },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException();
      throw e;
    }
  }
  @Patch('links/:id') async edit(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: Reason,
  ) {
    if (
      !(
        await this.db.personalLink.updateMany({
          where: { id, userId: req.user.userId },
          data: { reason: dto.reason.trim() },
        })
      ).count
    )
      throw new NotFoundException();
  }
  @Delete('links/:id') async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    if (!(await this.db.personalLink.deleteMany({ where: { id, userId: req.user.userId } })).count)
      throw new NotFoundException();
  }
}
