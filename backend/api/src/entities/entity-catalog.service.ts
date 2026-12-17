import { DiscoveryService } from '../discovery/discovery.service';
import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { ContentLevel, EntityStatus, Prisma } from '@prisma/client';
import { resolveEntityMediaSlot } from '../media/media.resolver';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalRelationTypeFilter } from '../relation-types/relation-type.utils';
import { ListEntitiesQuery } from './dto/list-entities.query';
import { feedOrder } from './entity-feed-order';
import { DiscoveryPersonalizationService } from '../search/discovery-personalization.service';
import { localizedInclude, resolveLocalizedEntity } from './entity.presenter';
import { normalizeLocale, translationStatusSummary } from './entity-translation.resolver';

@Injectable()
export class EntityCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly discovery?: DiscoveryService,
    @Optional() private readonly personalization?: DiscoveryPersonalizationService,
  ) {}

  // System types retain the established editorial order; custom active types follow them.
  private readonly HOME_TYPE_ORDER: string[] = [
    'ARTWORK',
    'ARTICLE',
    'PERIOD',
    'MOVEMENT',
    'CONCEPT',
    'ARTIST',
    'PLACE',
    'TEXT',
    'EVENT',
    'ORGANIZATION',
  ];

  async list(query: ListEntitiesQuery, userId?: string) {
    const result = await this.listForVisibility(query, { publicOnly: true, userId });
    if (query.view === 'options') {
      return {
        ...result,
        items: result.items.map(({ id, slug, title, type, kind }) => ({
          id,
          slug,
          title,
          type,
          kind,
        })),
      };
    }
    if (query.view === 'card') {
      return {
        ...result,
        items: result.items.map(
          ({
            content: _content,
            translations: _translations,
            mediaLinks: _mediaLinks,
            translationMeta,
            ...card
          }) => ({
            ...card,
            translationMeta: {
              isFallback: translationMeta.isFallback,
              resolvedLocale: translationMeta.resolvedLocale,
            },
          }),
        ),
      };
    }
    return result;
  }

  async adminList(query: ListEntitiesQuery) {
    return this.listForVisibility(query, { publicOnly: false });
  }

  private async listForVisibility(
    query: ListEntitiesQuery,
    options: { publicOnly: boolean; userId?: string },
  ) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 24);

    const safePage = Number.isFinite(page) && page > 0 ? page : 1;
    const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 24;

    const skip = (safePage - 1) * safeLimit;

    const q = (query.q ?? '').trim();
    const status = (query.status ?? '').trim();
    const contentLevel = (query.contentLevel ?? '').trim();
    const movement = (query.movement ?? '').trim().toLowerCase();
    const period = (query.period ?? '').trim().toLowerCase();
    const supportsInstitution = query.type === 'ARTWORK';
    const institution = supportsInstitution ? (query.institution ?? '').trim() : '';
    const supportsNationality = query.type === 'ARTIST';
    const nationality = supportsNationality ? (query.nationality ?? '').trim() : '';
    const sort = (query.sort ?? 'recent').trim();
    const deck = (query.deck ?? '').trim();
    const tag = (query.tag ?? '').trim();
    const taxonomy = (query.taxonomy ?? '').trim();
    const term = (query.term ?? '').trim();
    if (term && !taxonomy)
      throw new BadRequestException('taxonomy is required when term is provided');
    const locale = normalizeLocale(query.locale);
    const compact = options.publicOnly && !!query.view;
    const optionsOnly = compact && query.view === 'options';
    const translations = compact
      ? {
          ...localizedInclude(locale),
          select: { locale: true, title: true, shortDescription: true, excerpt: true },
        }
      : localizedInclude(locale);

    const where: Prisma.EntityWhereInput = {};
    const and: Prisma.EntityWhereInput[] = [];
    if (query.types !== undefined) and.push({ type: { in: query.types } });

    let deckEntityOrder: string[] = [];

    if (deck && deck !== 'undefined' && deck !== 'null') {
      const homeDeck = await this.prisma.homeDeck.findFirst({
        where: {
          OR: [{ id: deck }, { slug: deck }],
          ...(options.publicOnly ? { isActive: true } : {}),
        },
        include: {
          items: {
            where: options.publicOnly
              ? {
                  entity: {
                    status: EntityStatus.PUBLISHED,
                  },
                }
              : undefined,
            orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            select: {
              entityId: true,
            },
          },
        },
      });

      deckEntityOrder = homeDeck?.items.map((item) => item.entityId) ?? [];

      and.push({
        id: {
          in: deckEntityOrder,
        },
      });
    }

    if (query.type) where.type = query.type;
    if (query.kind) where.kind = query.kind;

    if (options.publicOnly) {
      where.status = EntityStatus.PUBLISHED;
    } else if (status && Object.values(EntityStatus).includes(status as EntityStatus)) {
      where.status = status as EntityStatus;
    }

    if (contentLevel && Object.values(ContentLevel).includes(contentLevel as ContentLevel)) {
      where.contentLevel = contentLevel as ContentLevel;
    }

    const qValid = q && q !== 'undefined' && q !== 'null';

    if (qValid) {
      and.push({
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { summary: { contains: q, mode: 'insensitive' } },
          { content: { contains: q, mode: 'insensitive' } },
          { slug: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    if (movement && movement !== 'undefined' && movement !== 'null') {
      and.push({
        outgoing: {
          some: {
            ...canonicalRelationTypeFilter(['BELONGS_TO_MOVEMENT', 'ASSOCIATED_WITH']),
            to: {
              type: 'MOVEMENT',
              slug: movement,
            },
          },
        },
      });
    }

    if (period && period !== 'undefined' && period !== 'null') {
      and.push({
        outgoing: {
          some: {
            ...canonicalRelationTypeFilter(['BELONGS_TO_PERIOD']),
            to: {
              type: 'PERIOD',
              slug: period,
            },
          },
        },
      });
    }

    if (institution && institution !== 'undefined' && institution !== 'null') {
      and.push({
        artwork: {
          is: {
            location: {
              equals: institution,
              mode: 'insensitive',
            },
          },
        },
      });
    }

    if (nationality && nationality !== 'undefined' && nationality !== 'null') {
      and.push({
        artist: {
          is: {
            country: {
              equals: nationality,
              mode: 'insensitive',
            },
          },
        },
      });
    }

    if (tag && tag !== 'undefined' && tag !== 'null') {
      and.push({
        tags: {
          some: {
            tag: {
              slug: tag,
              isActive: true,
            },
          },
        },
      });
    }

    if (taxonomy && taxonomy !== 'undefined' && taxonomy !== 'null') {
      and.push({
        classifications: {
          some: {
            term: {
              ...(term ? { key: term } : {}),
              ...(options.publicOnly ? { isActive: true } : {}),
              taxonomy: {
                key: taxonomy,
                ...(options.publicOnly ? { isActive: true } : {}),
              },
            },
          },
        },
      });
    }

    if (query.layers && options.publicOnly && this.discovery) {
      const context = await this.discovery.context({ layers: query.layers, locale });
      and.push({ id: { in: context.ids } });
    }

    if (and.length) {
      where.AND = and;
    }

    const total = await this.prisma.entity.count({ where });

    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    const seed = query.seed;
    const useRelevance = !seed && sort === 'relevance' && !!qValid;

    const orderBy =
      sort === 'title'
        ? { title: 'asc' as const }
        : sort === 'updated' && !options.publicOnly
          ? { updatedAt: 'desc' as const }
          : { createdAt: 'desc' as const };

    const useCuratedOrder =
      !seed && deckEntityOrder.length > 0 && sort !== 'title' && !useRelevance;

    if (!useRelevance) {
      // shortcut: rank matching IDs in memory; use database ranking above 50,000 entities.
      let feedIds: string[] | null = null;
      if (seed) {
        const candidates = await this.prisma.entity.findMany({
          where,
          select: { id: true, type: true },
        });
        const ordered =
          this.personalization && options.publicOnly
            ? await this.personalization.order(candidates, seed, options.userId, locale)
            : feedOrder(
                candidates.map(({ id }) => id),
                seed,
              );
        feedIds = ordered.slice(skip, skip + safeLimit);
      }
      const items = await this.prisma.entity.findMany({
        where: feedIds ? { AND: [where, { id: { in: feedIds } }] } : where,
        skip: useCuratedOrder || feedIds ? undefined : skip,
        take: useCuratedOrder || feedIds ? undefined : safeLimit,
        orderBy: useCuratedOrder ? undefined : orderBy,
        ...(compact ? { omit: { content: true } } : {}),
        include: {
          translations,
          tags: optionsOnly
            ? false
            : {
                include: { tag: true },
                orderBy: [{ tag: { label: 'asc' } }],
              },
          classifications: optionsOnly
            ? false
            : {
                ...(options.publicOnly
                  ? { where: { term: { isActive: true, taxonomy: { isActive: true } } } }
                  : {}),
                select: {
                  confidence: true,
                  source: true,
                  term: {
                    select: {
                      id: true,
                      key: true,
                      label: true,
                      taxonomy: { select: { id: true, key: true, label: true } },
                    },
                  },
                },
                orderBy: [{ term: { taxonomy: { key: 'asc' } } }, { term: { key: 'asc' } }],
              },
          mediaLinks: optionsOnly
            ? false
            : {
                include: { media: true },
                orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
              },
          ...(options.publicOnly
            ? {}
            : {
                _count: {
                  select: {
                    outgoing: true,
                    incoming: true,
                    sourceRefs: true,
                  },
                },
              }),
        },
      });

      const orderedItems = feedIds
        ? items.sort((a, b) => feedIds.indexOf(a.id) - feedIds.indexOf(b.id))
        : useCuratedOrder
          ? items
              .sort((a, b) => deckEntityOrder.indexOf(a.id) - deckEntityOrder.indexOf(b.id))
              .slice(skip, skip + safeLimit)
          : items;

      return {
        items: orderedItems.map((item) =>
          this.serializeCatalogItem(item, locale, options.publicOnly),
        ),
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
      };
    }

    const fetchSize = Math.min(500, Math.max(120, safePage * safeLimit * 5));

    const raw = await this.prisma.entity.findMany({
      where,
      take: fetchSize,
      orderBy: { createdAt: 'desc' },
      include: {
        translations,
        tags: optionsOnly
          ? false
          : {
              include: { tag: true },
              orderBy: [{ tag: { label: 'asc' } }],
            },
        classifications: optionsOnly
          ? false
          : {
              ...(options.publicOnly
                ? { where: { term: { isActive: true, taxonomy: { isActive: true } } } }
                : {}),
              select: {
                confidence: true,
                source: true,
                term: {
                  select: {
                    id: true,
                    key: true,
                    label: true,
                    taxonomy: { select: { id: true, key: true, label: true } },
                  },
                },
              },
              orderBy: [{ term: { taxonomy: { key: 'asc' } } }, { term: { key: 'asc' } }],
            },
        mediaLinks: optionsOnly
          ? false
          : {
              include: { media: true },
              orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            },
        ...(options.publicOnly
          ? {}
          : {
              _count: {
                select: {
                  outgoing: true,
                  incoming: true,
                  sourceRefs: true,
                },
              },
            }),
      },
    });

    const needle = q.toLowerCase();

    const score = (e: {
      title?: string | null;
      summary?: string | null;
      content?: string | null;
    }) => {
      const t = (e.title ?? '').toLowerCase();
      const s = (e.summary ?? '').toLowerCase();
      const c = (e.content ?? '').toLowerCase();

      let sc = 0;

      if (t.includes(needle)) sc += 6;
      if (t.startsWith(needle)) sc += 4;

      if (s.includes(needle)) sc += 2;

      if (c.includes(needle)) sc += 1;

      return sc;
    };

    const ranked = raw
      .map((e) => ({ e, sc: score(e) }))
      .sort((a, b) => {
        if (b.sc !== a.sc) return b.sc - a.sc;

        return new Date(b.e.createdAt).getTime() - new Date(a.e.createdAt).getTime();
      })
      .map((x) => x.e);

    const items = ranked
      .slice(skip, skip + safeLimit)
      .map((item) => this.serializeCatalogItem(item, locale, options.publicOnly));

    return {
      items,
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    };
  }

  private serializeCatalogItem<T extends Parameters<typeof resolveLocalizedEntity>[0]>(
    item: T,
    locale: string,
    publicOnly: boolean,
  ) {
    const localized = resolveLocalizedEntity(item, locale, publicOnly ? 'card' : 'admin');
    if (publicOnly) {
      return localized;
    }

    const counted = localized as typeof localized & {
      _count?: {
        outgoing: number;
        incoming: number;
        sourceRefs: number;
      };
    };
    const { _count, ...entity } = counted;
    const visual = resolveEntityMediaSlot(item, 'thumbnail');

    return {
      ...entity,
      editorialSummary: {
        visualSource: visual.source,
        relationsCount: (_count?.outgoing ?? 0) + (_count?.incoming ?? 0),
        sourcesCount: _count?.sourceRefs ?? 0,
        translationStatus: translationStatusSummary(item.translations),
      },
    };
  }

  async listInstitutions() {
    const rows = await this.prisma.artworkDetails.findMany({
      where: {
        location: {
          not: null,
        },
        entity: {
          status: EntityStatus.PUBLISHED,
          type: 'ARTWORK',
        },
      },
      select: {
        location: true,
      },
      distinct: ['location'],
      orderBy: {
        location: 'asc',
      },
    });

    return Array.from(
      new Set(rows.map((row) => row.location?.trim()).filter((value): value is string => !!value)),
    ).sort((a, b) => a.localeCompare(b, 'es'));
  }

  async listNationalities() {
    const rows = await this.prisma.artistDetails.findMany({
      where: {
        country: {
          not: null,
        },
        entity: {
          status: EntityStatus.PUBLISHED,
          type: 'ARTIST',
        },
      },
      select: {
        country: true,
      },
      distinct: ['country'],
      orderBy: {
        country: 'asc',
      },
    });

    return Array.from(
      new Set(rows.map((row) => row.country?.trim()).filter((value): value is string => !!value)),
    ).sort((a, b) => a.localeCompare(b, 'es'));
  }

  async home(locale?: string) {
    const typeDefinitions = await this.activeTypes();
    const types = typeDefinitions.sort((a, b) => {
      const aIndex = this.HOME_TYPE_ORDER.indexOf(a.key);
      const bIndex = this.HOME_TYPE_ORDER.indexOf(b.key);
      const aOrder = aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex;
      const bOrder = bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex;
      return aOrder - bOrder || a.singularName.localeCompare(b.singularName, 'es');
    });

    const results = await Promise.all(
      types.map((type) =>
        this.prisma.entity.findFirst({
          where: {
            type: type.key,
            status: EntityStatus.PUBLISHED,
          },
          orderBy: { createdAt: 'desc' },
          include: {
            translations: localizedInclude(locale),
            tags: {
              include: { tag: true },
              orderBy: [{ tag: { label: 'asc' } }],
            },
            mediaLinks: {
              include: { media: true },
              orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            },
          },
        }),
      ),
    );

    return types.map((type, index) => ({
      type,
      entity: results[index] ? resolveLocalizedEntity(results[index], locale) : null,
    }));
  }

  activeTypes() {
    return this.prisma.entityTypeDefinition.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        key: true,
        singularName: true,
        pluralName: true,
        description: true,
        icon: true,
        colorToken: true,
        baseKind: true,
        systemType: true,
        archiveTitleEs: true,
        archiveTitleEn: true,
        archiveDescriptionEs: true,
        archiveDescriptionEn: true,
        homeCoverMedia: { select: { url: true } },
      },
      orderBy: [{ systemType: 'desc' }, { singularName: 'asc' }],
    });
  }
}
