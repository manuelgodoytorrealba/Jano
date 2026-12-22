import { detailFacts } from '../entity/entity-detail.presenter';
import type { ExportSnapshot } from './notebooks.api';
export async function downloadNotebook(
  snapshot: ExportSnapshot,
  author: string,
  notes: boolean,
  links: boolean,
  cover: string,
  pdf: boolean,
  locale: string,
  t: (key: string) => string,
) {
  const { book } = snapshot;
  const cleanText = (value: string) =>
    value
      .replace(/https?:\/\/[^\s)<>]+/gi, (raw) => {
        try {
          const u = new URL(raw);
          u.username = '';
          u.password = '';
          u.search = '';
          u.hash = '';
          return u.href;
        } catch {
          return '';
        }
      })
      .replace(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi, '…');
  const name = (id: string | null) =>
    book.items.find((i) => i.entity.id === id)?.entity.title ?? '';
  const url = (slug: string) =>
    new URL('/entity/' + encodeURIComponent(slug), location.origin).href;
  const lines = (id: string) =>
    book.notes
      .filter((n) => n.entityId === id || n.comparedId === id)
      .map(
        (n) =>
          [name(n.entityId), n.comparedId ? name(n.comparedId) : ''].filter(Boolean).join(' ↔ ') +
          ' · ' +
          n.body,
      );
  const edges = snapshot.edges.map(
    (e) =>
      name(e.source) +
      ' / ' +
      name(e.target) +
      ' · ' +
      e.relationType +
      (e.justification ? ' · ' + e.justification : ''),
  );
  if (pdf) {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ putOnlyUsedFonts: true, compress: true });
    const font = await fetch('/fonts/inter-regular.ttf');
    if (!font.ok) throw new Error('font');
    const bytes = new Uint8Array(await font.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    doc.addFileToVFS('Inter.ttf', btoa(binary));
    doc.addFont('Inter.ttf', 'Inter', 'normal');
    doc.setFont('Inter');
    doc.setProperties({ title: cleanText(book.title), author: cleanText(author.trim()) });
    let y = 24;
    const write = (text: string, size = 12) => {
      doc.setFontSize(size);
      for (const line of doc.splitTextToSize(cleanText(text), 166)) {
        if (y > 270) {
          doc.addPage();
          y = 24;
        }
        doc.text(line, 22, y);
        y += size * 0.5;
      }
      y += 4;
    };
    const drawImage = async (
      entity: ExportSnapshot['book']['items'][number]['entity'],
      marks = false,
    ) => {
      const media = entity.exportImage;
      if (!media) return;
      const image = new Image();
      image.src = media.url;
      try {
        await image.decode();
      } catch {
        return;
      }
      const scale = Math.min(158 / image.naturalWidth, 96 / image.naturalHeight);
      const w = image.naturalWidth * scale,
        h = image.naturalHeight * scale;
      if (y + h + 10 > 267) {
        doc.addPage();
        y = 24;
      }
      const left = (210 - w) / 2;
      doc.addImage(image, 'JPEG', left, y, w, h);
      const placed: { x: number; y: number }[] = [];
      if (marks)
        for (const [i, n] of book.notes.entries()) {
          if (n.entityId === entity.id && n.x !== null && n.y !== null) {
            const x = left + n.x * w,
              py = y + n.y * h;
            doc.setFillColor(255, 255, 255);
            let lx = x,
              ly = py;
            for (
              let attempt = 0;
              attempt < placed.length * 12 &&
              placed.some((p) => Math.hypot(p.x - lx, p.y - ly) < 6);
              attempt++
            ) {
              const angle = (attempt * Math.PI) / 6,
                radius = 6 * (1 + Math.floor(attempt / 12));
              lx = Math.max(9, Math.min(201, x + Math.cos(angle) * radius));
              ly = Math.max(12, Math.min(276, py + Math.sin(angle) * radius));
            }
            if (lx !== x || ly !== py) doc.line(x, py, lx, ly);
            placed.push({ x: lx, y: ly });
            doc.circle(lx, ly, 2.7, 'FD');
            doc.setFontSize(7);
            doc.text(String(i + 1), lx, ly + 1, { align: 'center' });
          }
        }
      y += h + 6;
      write([media.photoBy, media.source, media.license].filter(Boolean).join(' · '), 9);
      return image;
    };
    doc.setDrawColor(96, 88, 78);
    doc.setLineWidth(0.3);
    doc.line(22, 31, 188, 31);
    write('JANO');
    y = 48;
    write(book.title, 24);
    if (author.trim()) write(author.trim());
    write(new Date().toLocaleDateString(locale));
    const coverEntity =
      book.items.find((i) => i.entity.id === cover)?.entity ?? book.items[0]?.entity;
    if (coverEntity) {
      write(coverEntity.title);
      await drawImage(coverEntity);
    }
    if (notes && book.notes.some((n) => !n.entityId)) {
      doc.addPage();
      y = 24;
      write(t('nb.general'), 18);
      for (const n of book.notes) if (!n.entityId) write(n.body);
    }
    let indexPage = 0;
    const entries: { id: string; page: number; y: number; x?: number }[] = [];
    if (links) {
      doc.addPage();
      y = 24;
      indexPage = doc.getNumberOfPages();
      write(locale === 'es' ? 'Índice' : 'Contents', 20);
      for (const [index, { entity: e }] of book.items.entries()) {
        if (index % 12 === 0) {
          if (index) {
            doc.addPage();
            y = 24;
          }
          const group = book.items.slice(index, index + 12);
          const points = new Map(
            group.map(({ entity }, j) => {
              const angle = (2 * Math.PI * j) / group.length - Math.PI / 2;
              return [
                entity.id,
                { x: 105 + Math.cos(angle) * 55, y: y + 41 + Math.sin(angle) * 34 },
              ];
            }),
          );
          for (const edge of snapshot.edges) {
            const from = points.get(edge.source),
              to = points.get(edge.target);
            if (!from || !to) continue;
            doc.setLineDashPattern(edge.relationType === 'Personal' ? [2, 1] : [], 0);
            doc.line(from.x, from.y, to.x, to.y);
          }
          doc.setLineDashPattern([], 0);
          doc.setFontSize(10);
          group.forEach(({ entity }, j) => {
            const point = points.get(entity.id)!;
            doc.setFillColor(255, 255, 255);
            doc.circle(point.x, point.y, 5, 'FD');
            doc.text(String(index + j + 1), point.x, point.y + 1, { align: 'center' });
            entries.push({ id: entity.id, page: doc.getNumberOfPages(), y: point.y, x: point.x });
          });
          y += 90;
        }
        if (y > 260) {
          doc.addPage();
          y = 24;
        }
        entries.push({ id: e.id, page: doc.getNumberOfPages(), y });
        write(String(index + 1) + '   ' + e.title);
      }
    }
    const pages = new Map<string, number>();
    for (const { entity: e } of book.items) {
      doc.addPage();
      y = 24;
      pages.set(e.id, doc.getNumberOfPages());
      if (indexPage) {
        doc.textWithLink(locale === 'es' ? 'Índice' : 'Contents', 22, y, { pageNumber: indexPage });
        y += 12;
      }
      write(e.title, 20);
      write([e.type, e.startYear, e.endYear].filter((v) => v != null).join(' · '));
      doc.textWithLink(locale === 'es' ? 'Ver ficha en JANO' : 'View on JANO', 22, y, {
        url: url(e.slug),
      });
      y += 14;
      const image = await drawImage(e, notes);
      for (const fact of detailFacts(e, { locale, t })) write(fact.label + ' · ' + fact.value, 11);
      if (e.summary) write(e.summary);
      for (const ref of e.references) write(ref, 10);
      if (notes)
        for (const [i, n] of book.notes.entries()) {
          if (n.entityId !== e.id && n.comparedId !== e.id) continue;
          write(
            [String(i + 1), name(n.entityId), n.comparedId ? name(n.comparedId) : '']
              .filter(Boolean)
              .join(' · '),
          );
          if (image && n.entityId === e.id && n.x != null && n.y != null) {
            const c = document.createElement('canvas');
            c.width = c.height = 220;
            const size = Math.min(image.naturalWidth, image.naturalHeight) * 0.3;
            c.getContext('2d')?.drawImage(
              image,
              Math.max(0, Math.min(image.width - size, n.x * image.width - size / 2)),
              Math.max(0, Math.min(image.height - size, n.y * image.height - size / 2)),
              size,
              size,
              0,
              0,
              220,
              220,
            );
            if (y > 215) {
              doc.addPage();
              y = 24;
            }
            doc.addImage(c, 'JPEG', 22, y, 48, 48);
            y += 54;
          }
          write(n.body);
        }
    }
    if (links) {
      doc.addPage();
      y = 24;
      write(locale === 'es' ? 'Grafo del cuaderno' : 'Notebook graph', 18);
      for (const edge of snapshot.edges) {
        if (y > 236) {
          doc.addPage();
          y = 24;
        }
        const personal = edge.relationType === 'Personal';
        doc.setLineDashPattern(personal ? [2, 1] : [], 0);
        doc.line(26, y, 50, y);
        doc.setLineDashPattern([], 0);
        doc.circle(24, y, 2);
        doc.circle(52, y, 2);
        doc.setFontSize(10);
        doc.text(edge.relationType, 58, y + 1);
        y += 10;
        write([name(edge.source), name(edge.target)].join(' ↔ '));
        if (edge.justification) write(edge.justification, 10);
      }
    }
    for (const entry of entries) {
      doc.setPage(entry.page);
      doc.link(entry.x ? entry.x - 5 : 22, entry.y - 5, entry.x ? 10 : 164, entry.x ? 10 : 7, {
        pageNumber: pages.get(entry.id)!,
      });
    }
    for (let i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.text(String(i), 188, 285);
    }
    doc.save(book.title + '.pdf');
    return;
  }
  const body = [
    '# ' + book.title,
    ...book.notes.filter((n) => !n.entityId).map((n) => n.body),
    ...book.items.flatMap(({ entity: e }) => [
      '## ' + e.title,
      ...detailFacts(e, { locale, t }).map((f) => f.label + ' · ' + f.value),
      url(e.slug),
      e.summary ?? '',
      ...e.references,
      ...lines(e.id),
    ]),
    ...edges,
  ].join('\n\n');
  const object = URL.createObjectURL(
    new Blob([cleanText(body)], { type: 'text/markdown;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = object;
  a.download = book.title + '.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(object), 1000);
}
