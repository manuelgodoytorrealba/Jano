// Display only. Preserve the bilingual working text and all original source associations.
const legacyPrompts = new Set([
  'El concepto funciona aquí como una entrada interpretativa abierta, sin reducirse a una definición única.',
  'The concept functions here as an open interpretive entry rather than a single fixed definition.',
  'El concepto funciona como una entrada interpretativa abierta.',
  'The concept functions as an open interpretive entry.',
  'La exploración debe seguir las entidades y fuentes conectadas; las interpretaciones específicas requieren evidencia atribuible.',
  'Continue through the connected entities and sources; specific interpretations require attributable evidence.',
  'La exploración debe seguir las entidades y fuentes conectadas. Las interpretaciones más específicas requieren evidencia atribuible y no deben deducirse únicamente del término.',
  'Continue through the connected entities and sources. More specific interpretations require attributable evidence and should not be inferred from the term alone.',
  'La entrada funciona como un punto de partida para investigar sus capas históricas, culturales y territoriales.',
  'This entry is a starting point for investigating its historical, cultural and territorial layers.',
]);

export function readingText(
  summary: string | null | undefined,
  content: string | null | undefined,
) {
  if (!content) return null;
  let changed = false;
  const paragraphs: string[] = [];
  let heading = '';
  for (const block of content.split(/\r?\n\s*\r?\n/)) {
    const text = block.trim();
    if (/^#{1,3} [^\n]+$/.test(text)) {
      if (heading) paragraphs.push(heading);
      heading = text;
      continue;
    }
    if (legacyPrompts.has(text) || (summary && text === summary)) {
      heading = '';
      changed = true;
      continue;
    }
    if (heading) paragraphs.push(heading);
    heading = '';
    // Remove a repeated lead only at a sentence boundary, never within a quotation or link.
    if (summary && summary.length >= 80 && text.endsWith('. ' + summary)) {
      paragraphs.push(text.slice(0, -summary.length).trimEnd());
      changed = true;
    } else paragraphs.push(block);
  }
  if (heading) paragraphs.push(heading);
  return changed ? paragraphs.join('\n\n').trim() || null : content;
}

type SourceRef = {
  note?: string | null;
  quote?: string | null;
  page?: string | null;
  source?: { url?: string | null; title?: string | null } | null;
};
export function readingReferences<T extends SourceRef>(
  refs: T[],
  visualUrl: string | null | undefined,
) {
  if (!visualUrl || !URL.canParse(visualUrl)) return refs;
  const url = new URL(visualUrl);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return refs;
  return refs.filter(
    (ref) =>
      ref.quote ||
      ref.page ||
      !ref.source?.url ||
      !ref.source.title?.endsWith(' — procedencia visual') ||
      ref.note !==
        'Página de procedencia y metadatos del recurso visual; no sustituye una fuente interpretativa.',
  );
}

// Some imported concept summaries describe the template itself. Prefer the
// existing, localised definition when it is a separate, complete paragraph.
export function readingSummary(
  summary: string | null | undefined,
  content: string | null | undefined,
) {
  if (
    !summary ||
    !content ||
    !/^(?:El concepto de .+ ofrece una herramienta abierta para interpretar relaciones entre imágenes, prácticas y contextos, sin quedar reducido a una única definición o uso\.|The concept of .+ offers an open tool for interpreting relations between images, practices and contexts, without reducing it to a single definition or use\.)$/.test(
      summary,
    )
  )
    return summary;
  const definition = /^## (?:Definición|Definition)\n\n([^\n[]+)\n\n/.exec(content)?.[1];
  return definition?.trim() || summary;
}
