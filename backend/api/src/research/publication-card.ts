import { normalizeStoredUploadUrl } from '../common/media-url.util';
import type { Prisma } from '@prisma/client';

export const latestVersion = { orderBy: { id: 'desc' }, take: 1 } as const;
export const publicationCardSelect = {
  id: true,
  publicationVersions: {
    ...latestVersion,
    select: { title: true, objective: true, coverImageUrl: true, publishedAt: true },
  },
} satisfies Prisma.ResearchProjectSelect;

type CardRecord = Prisma.ResearchProjectGetPayload<{ select: typeof publicationCardSelect }>;

export function publicationCard<T extends CardRecord>(record: T) {
  const version = record.publicationVersions[0];
  return version
    ? { id: record.id, ...version, coverImageUrl: normalizeStoredUploadUrl(version.coverImageUrl) }
    : null;
}

export type BookmarkRecord = { researchId: string; createdAt: Date; research: CardRecord };
export function publicationBookmarks(items: BookmarkRecord[]) {
  return items.flatMap((item) => {
    const research = publicationCard(item.research);
    return research ? [{ ...item, research }] : [];
  });
}
