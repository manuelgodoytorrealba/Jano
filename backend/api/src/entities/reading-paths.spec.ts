import { affiliateRecommendation, articleReading, atlasIndex } from './reading-paths';

describe('reading paths', () => {
  it('keeps standalone prose if the edition or chapter is unavailable', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ sections: [] });
    const prisma = { publicationVersion: { findFirst } } as never;
    for (let i = 0; i < 2; i++)
      expect(await articleReading(prisma, 'moda-masculina-atlas', 'Article', 'es')).toEqual({
        content: 'Article',
      });
    expect(findFirst.mock.calls[0][0].where.project.status).toBe('PUBLISHED');
  });
  it('avoids revealing duplicated passages when an edition is withdrawn', async () => {
    const prisma = {
      publicationVersion: { findFirst: jest.fn().mockResolvedValue(null) },
    } as never;
    const passage = 'paid passage '.repeat(20);
    const result = await articleReading(
      prisma,
      'moda-masculina-atlas',
      passage + '\n\n[[a|A]]',
      'es',
    );
    expect(result.content).toBe('[[a|A]]');
  });
  it('only removes verbatim dossier passages before a route and preserves links', () => {
    const passage = 'This is an excerpt. '.repeat(9).trim();
    const text = '### A\n\n' + passage + '\n\n[[a|A]]\n\n' + passage;
    expect(atlasIndex(text, [{ content: passage }])).toBe('### A\n\n[[a|A]]\n\n' + passage);
    expect(atlasIndex(text, [])).toBe(text);
  });
  it('keeps offers opt-in, localised and separate from editorial links', () => {
    const data = JSON.stringify({
      book: { es: 'Edición', en: 'Edition', url: 'https://example.org/a?ref=123' },
    });
    expect(affiliateRecommendation('book', 'en', data)).toEqual({
      url: 'https://example.org/a?ref=123',
      title: 'Edition',
      merchant: 'example.org',
    });
    expect(affiliateRecommendation('other', 'es', data)).toBeNull();
    for (const value of [
      '',
      'bad json',
      data.replace('https', 'javascript'),
      data.replace('example.org', 'user@example.org'),
    ]) {
      expect(affiliateRecommendation('book', 'es', value)).toBeNull();
    }
  });
});
