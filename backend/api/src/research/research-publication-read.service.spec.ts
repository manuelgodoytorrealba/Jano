import { NotFoundException } from '@nestjs/common';
import { ResearchPublicationReadService } from './research-publication-read.service';

describe('ResearchPublicationReadService', () => {
  const prisma = {
    researchProject: { findFirst: jest.fn() },
    relation: { findMany: jest.fn() },
    commerceOrder: { findMany: jest.fn() },
  };
  const service = new ResearchPublicationReadService(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it('does not expose a missing or unpublished project', async () => {
    prisma.researchProject.findFirst.mockResolvedValue(null);

    await expect(service.get('private-project')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.researchProject.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'private-project', status: 'PUBLISHED' } }),
    );
  });

  it('withholds all chapter, graph and source data on any new publication for a free account', async () => {
    prisma.commerceOrder.findMany.mockResolvedValue([{ kind: 'edition', versionId: 5 }]);
    prisma.researchProject.findFirst.mockResolvedValue({
      publicationVersions: [
        {
          id: 8,
          title: 'Title',
          objective: 'Introduction',
          scope: 'private scope',
          sections: [{ content: 'private chapter' }],
          entities: [{ title: 'private graph' }],
          bibliography: [{ title: 'private source' }],
          relations: [],
          coverImageUrl: null,
        },
      ],
    });
    const result = await service.get('new', 'reader');
    expect(result).toMatchObject({
      title: 'Title',
      objective: 'Introduction',
      offer: { locked: true, authenticated: true, owned: false },
      scope: null,
      outlineSections: [],
      entities: [],
      sources: [],
      relations: [],
      related: [],
    });
    expect(JSON.stringify(result)).not.toContain('private');
  });

  it('presents an empty public graph without querying global relations', async () => {
    prisma.researchProject.findFirst.mockResolvedValue({
      publicationVersions: [
        {
          id: 1,
          projectId: 'published-project',
          title: 'Published project',
          objective: 'Explain the subject',
          scope: null,
          coverImageUrl: null,
          publishedAt: new Date('2026-01-01T00:00:00Z'),
          sections: [
            {
              id: 'private-empty',
              title: 'Private placeholder',
              notes: 'private',
              content: '   ',
              objective: null,
              imageUrl: null,
            },
            {
              id: 'chapter',
              revisionId: 'private-id',
              notes: 'private',
              content: 'public',
              draftTitle: 'title',
            },
          ],
          bibliography: [],
          entities: [],
          relations: [],
        },
      ],
      relatedProjects: [],
    });

    const preview = await service.get('published-project');
    expect(preview.offer?.locked).toBe(true);
    expect(preview.outlineSections).toEqual([]);
    prisma.commerceOrder.findMany.mockResolvedValue([{ kind: 'edition', versionId: 1 }]);
    const result = await service.get('published-project', 'buyer');
    expect(result.offer?.locked).toBe(false);

    expect(result).toEqual(expect.objectContaining({ entities: [], relations: [], related: [] }));
    expect(result.outlineSections).toHaveLength(1);
    expect(result.outlineSections[0].drafts[0].currentRevision.content).toBe('public');
    expect(JSON.stringify(result)).not.toContain('private');
    expect(prisma.relation.findMany).not.toHaveBeenCalled();
  });
});
