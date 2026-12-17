import { readingText, readingReferences } from './public-reading';
describe('public reading', () => {
  it('keeps new writing and rich links while removing exact duplicated blocks and empty labels', () => {
    expect(
      readingText(
        'Agua',
        '## Definición\n\nAgua\n\n## Relaciones de lectura\n\nEl concepto funciona como una entrada interpretativa abierta.\n\n## Mirar\n\n[[obra|En el agua]]',
      ),
    ).toBe('## Mirar\n\n[[obra|En el agua]]');
    expect(
      readingText(
        'Water',
        '## Definition\n\nWater\n\n## Reading relationships\n\nThe concept functions as an open interpretive entry.',
      ),
    ).toBeNull();
    expect(readingText('Water', 'He wrote “Water”.')).toBe('He wrote “Water”.');
  });
  it('separates imported visual credits only where the image supplies its own provenance', () => {
    const old = {
      source: { title: 'Academia — procedencia visual', url: 'https://example.org/a' },
      note: 'Página de procedencia y metadatos del recurso visual; no sustituye una fuente interpretativa.',
    };
    const cited = { ...old, quote: 'Specific citation' };
    expect(readingReferences([old, cited], 'https://example.org/b')).toEqual([cited]);
    expect(readingReferences([old], null)).toEqual([old]);
  });
});
