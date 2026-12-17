import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

// Only explicit editorial choices may point to a chapter. Resolve against the live public edition.
type Path = { project: string; chapter: string; es: string; en: string };
const paths = new Map<string, Path>([
  [
    'dante-dore-rauschenberg-guia',
    {
      project: 'dt26-research-dante-madrid',
      chapter: 'dt26-section-ea7416ef2d2a0f2262a8aa77',
      es: 'Vuelve a mirar a Ugolino. ¿Qué ocurre en el hielo y qué pertenece al recuerdo de la torre?',
      en: 'Look again at Ugolino. What happens on the ice and what belongs to the memory of the tower?',
    },
  ],
  [
    'moda-masculina-atlas',
    {
      project: 'mw26-research-moda-masculina',
      chapter: 'mw26-section-3fdba35f04dc8c462986c992',
      es: 'Del atlas al catálogo razonado. Compara los cortes, los materiales y las fuentes de cada pieza.',
      en: 'From atlas to catalogue. Compare the cuts, materials and sources for individual garments.',
    },
  ],
  [
    'andy-goldsworthy-materia-tiempo-paisaje',
    {
      project: 'ag26-research-andy-goldsworthy',
      chapter: 'ag26-section-4cb0b250c6250d528f3e61d0',
      es: '¿Cuánto tiempo hay que esperar antes de retirar el soporte de un arco de hielo?',
      en: 'How long do you have to wait before removing the support of an ice arch?',
    },
  ],
  [
    'fruto-vivas-aprender-a-habitar',
    {
      project: 'fv26-research-fruto-vivas',
      chapter: 'fv26-section-fdc832a842843a328eb800fc',
      es: 'Recorre una casa en planta y en sección. ¿Qué puedes comprobar en cada dibujo?',
      en: 'Trace a route through a house in plan and section. What can each drawing tell you?',
    },
  ],
]);
type Chapter = { id: string; title: string; content: string | null };

export async function articleReading(
  prisma: PrismaService,
  slug: string,
  content: string | null,
  locale: string,
) {
  const path = paths.get(slug);
  if (!path || !content) return { content };
  const edition = await prisma.publicationVersion.findFirst({
    where: { projectId: path.project, project: { status: 'PUBLISHED' } },
    orderBy: { id: 'desc' },
    select: { sections: true },
  });
  const unavailable = {
    content: slug === 'moda-masculina-atlas' ? atlasIndex(content, [{ content }]) : content,
  };
  if (!edition) return unavailable;
  const sections = edition.sections as Chapter[];
  const chapter = sections.find((s) => s.id === path.chapter);
  if (!chapter?.content?.trim()) return unavailable;
  const continuation = {
    projectId: path.project,
    chapterId: chapter.id,
    title: chapter.title,
    question: locale === 'en' ? path.en : path.es,
  };
  return {
    continuation,
    content: slug === 'moda-masculina-atlas' ? atlasIndex(content, sections) : content,
  };
}

// The illustrated dossier owns its long passages. In the index keep the route
// headings, introductions and every link. Withhold duplicate passages even if a dossier is unavailable.
export function atlasIndex(content: string, sections: Pick<Chapter, 'content'>[]) {
  const parts = content.split(/\n\s*\n/);
  return parts
    .filter((text, i) => {
      if (
        !parts[i + 1]?.startsWith('[[') ||
        text.length < 120 ||
        text.includes('[[') ||
        text.startsWith('#')
      )
        return true;
      return !sections.some((s) => s.content?.includes(text));
    })
    .join('\n\n');
}

export function affiliateRecommendation(
  slug: string,
  locale: string,
  settings = process.env.JANO_AFFILIATES,
) {
  if (!settings) return null;
  try {
    const catalog: unknown = JSON.parse(settings);
    if (!catalog || typeof catalog !== 'object' || !Object.hasOwn(catalog, slug)) return null;
    const item = (catalog as Prisma.JsonObject)[slug];
    if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.url !== 'string')
      return null;
    const url = new URL(item.url);
    const title = item[locale === 'en' ? 'en' : 'es'];
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      typeof title !== 'string' ||
      !title.trim()
    )
      return null;
    return { url: url.href, title: title.trim(), merchant: url.hostname };
  } catch {
    return null;
  }
}
