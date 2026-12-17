import { rights, offer } from '../commerce/entitlements';
import { testAccess } from './test-checkout';
import { normalizeStoredUploadUrl } from '../common/media-url.util';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { resolveEntityMedia, resolvedMediaUrl } from '../media/media.resolver';
import { PrismaService } from '../prisma/prisma.service';
import { latestVersion, publicationCardSelect, publicationCard } from './publication-card';

// JSON projections are written only by jano_publish_version. Revision IDs stay private.
type Section = {
  id: string;
  title: string;
  objective: string | null;
  imageUrl: string | null;
  sortOrder: number;
  draftTitle: string | null;
  content: string | null;
};
type Entry = {
  id: string;
  title: string;
  kind: string;
  summary: string | null;
  canonicalEntityId: string;
};
type Link = {
  id: string;
  fromId: string;
  toId: string;
  explanation: string | null;
  relationType: { id: string; label: string; key: string; directed: boolean } | null;
};

function publicSection({
  id,
  title,
  objective,
  imageUrl,
  sortOrder,
  draftTitle,
  content,
}: Section) {
  return {
    id,
    title,
    objective,
    imageUrl: normalizeStoredUploadUrl(imageUrl),
    sortOrder,
    drafts: content == null ? [] : [{ title: draftTitle, currentRevision: { content } }],
  };
}

function publicLinks(links: Link[], entries: Entry[]) {
  const endpoints = new Map(entries.map(({ id, title, kind }) => [id, { id, title, kind }]));
  return links.flatMap(({ id, fromId, toId, relationType, explanation }) => {
    const fromEntity = endpoints.get(fromId);
    const toEntity = endpoints.get(toId);
    return fromEntity && toEntity ? [{ id, relationType, explanation, fromEntity, toEntity }] : [];
  });
}

const canonicalSelect = {
  id: true,
  slug: true,
  title: true,
  type: true,
  mediaLinks: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      role: true,
      sortOrder: true,
      isPrimary: true,
      media: {
        select: {
          id: true,
          url: true,
          displayUrl: true,
          mimeType: true,
          isVector: true,
          alt: true,
          width: true,
          height: true,
          provider: true,
          qualityTier: true,
          derivedFromMediaId: true,
          originType: true,
          storageKey: true,
        },
      },
    },
  },
} satisfies Prisma.EntitySelect;

@Injectable()
export class ResearchPublicationReadService {
  constructor(private readonly prisma: PrismaService) {}

  async get(id: string, userId?: string, edition?: number) {
    const entitlements = await rights(this.prisma, userId);
    if (edition !== undefined && !entitlements.owns(edition)) throw new NotFoundException();
    const access = await testAccess(this.prisma, id, userId);
    const owned = edition ?? (access && !access.activeUntil ? access.ownedVersion : null);
    const project = await this.prisma.researchProject.findFirst({
      where: edition
        ? { id, publicationVersions: { some: { id: edition } } }
        : { id, status: 'PUBLISHED' },
      select: {
        publicationVersions: owned ? { ...latestVersion, where: { id: owned } } : latestVersion,
        relatedProjects: {
          where: { relatedProject: { status: 'PUBLISHED' } },
          orderBy: { createdAt: 'desc' },
          select: { relatedProject: { select: publicationCardSelect } },
        },
      },
    });
    const version = project?.publicationVersions[0];
    if (!project || !version) throw new NotFoundException('Published research not found');
    const sale = access ? null : offer(version.id, entitlements, !!userId);
    const metadata = {
      id,
      title: version.title,
      objective: version.objective,
      coverImageUrl: normalizeStoredUploadUrl(version.coverImageUrl),
      publishedAt: version.publishedAt,
      ...(sale ? { offer: sale } : {}),
      ...(access ? { checkout: { ...access, versionId: version.id } } : {}),
    };
    if (sale ? sale.locked : !access?.activeUntil && !access?.ownedVersion) {
      return {
        ...metadata,
        scope: null,
        outlineSections: [],
        sources: [],
        entities: [],
        relations: [],
        related: [],
      };
    }
    const entries = version.entities as Entry[];
    const canonical = entries.length
      ? await this.prisma.entity.findMany({
          where: { id: { in: entries.map((e) => e.canonicalEntityId) }, status: 'PUBLISHED' },
          select: canonicalSelect,
        })
      : [];
    const byId = new Map(canonical.map((item) => [item.id, item]));
    const visible = entries.filter((item) => byId.has(item.canonicalEntityId));
    const entities = visible.map(({ canonicalEntityId, id, title, kind, summary }) => {
      const item = byId.get(canonicalEntityId)!;
      const image = resolveEntityMedia(item, 'card');
      return {
        id,
        title,
        kind,
        summary,
        canonicalEntity: {
          id: item.id,
          slug: item.slug,
          title: item.title,
          type: item.type,
          imageUrl: resolvedMediaUrl(image),
          imageId: image?.id,
        },
      };
    });
    const publicEntityIds = canonical.map((item) => item.id);
    const researchIds = new Map(visible.map((e) => [e.canonicalEntityId, e.id]));
    const links = version.relations as Link[];
    const canonicalRelations = publicEntityIds.length
      ? await this.prisma.relation.findMany({
          where: {
            status: 'PUBLISHED',
            fromId: { in: publicEntityIds },
            toId: { in: publicEntityIds },
          },
          select: {
            id: true,
            relationType: { select: { id: true, label: true, key: true, directed: true } },
            justification: true,
            fromId: true,
            toId: true,
          },
        })
      : [];
    const key = (link: Link) => JSON.stringify([link.fromId, link.toId, link.relationType?.key]);
    const seen = new Set(links.map(key));
    const combined = [...links];
    for (const relation of canonicalRelations) {
      const fromId = researchIds.get(relation.fromId);
      const toId = researchIds.get(relation.toId);
      if (!fromId || !toId) continue;
      const link = {
        id: 'core:' + relation.id,
        fromId,
        toId,
        relationType: relation.relationType,
        explanation: relation.justification,
      };
      if (seen.has(key(link))) continue;
      combined.push(link);
      seen.add(key(link));
    }
    return {
      ...metadata,
      scope: version.scope,
      outlineSections: (version.sections as Section[])
        .filter(
          (section) =>
            section.content?.trim() || section.objective?.trim() || section.imageUrl?.trim(),
        )
        .map(publicSection),
      sources: version.bibliography,
      entities,
      relations: publicLinks(combined, visible),
      related: project.relatedProjects.flatMap(
        ({ relatedProject }) => publicationCard(relatedProject) ?? [],
      ),
    };
  }
}
