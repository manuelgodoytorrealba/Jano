import { detailFacts } from '../entity/entity-detail.presenter';
import type { ExportSnapshot } from './notebooks.api';
// Keep the selected detail centered until the crop reaches an image edge.
export function cropOffset(size: number, frame: number, point: number) {
  return Math.min(size - frame, Math.max(0, point * size - frame / 2));
}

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
    for (const style of ['normal', 'bold'] as const) {
      const file = 'inter-' + (style === 'normal' ? 'regular' : 'bold') + '.ttf';
      const font = await fetch('/fonts/' + file);
      if (!font.ok) throw new Error('font');
      const bytes = new Uint8Array(await font.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      doc.addFileToVFS(file, btoa(binary));
      doc.addFont(file, 'Inter', style);
    }
    const es = locale.startsWith('es'),
      ink = '#191b1c',
      gray = '#54595b',
      teal = '#00786e',
      red = '#c13e28',
      paper = '#faf9f5';
    const date = new Date().toLocaleDateString(locale, { dateStyle: 'long' });
    const by = cleanText(author.trim());
    doc.setProperties({ title: cleanText(book.title), author: by, creator: 'JANO' });
    const num = (i: number) => String(i).padStart(2, '0');
    const join = (parts: (string | number | null | undefined)[], sep = '  ·  ') =>
      parts.filter((v) => v != null && v !== '').join(sep);
    type Entity = (typeof book.items)[number]['entity'];
    const subtitle = (e: Entity) =>
      join(
        [
          e.outgoing?.find((r) => r.type === 'CREATED_BY')?.to.title,
          e.startYear ?? e.endYear,
          e.endYear !== e.startYear && e.startYear != null ? e.endYear : null,
        ],
        '   /   ',
      );
    const font = (size: number, bold = false, color = ink) =>
      doc
        .setFont('Inter', bold ? 'bold' : 'normal')
        .setFontSize(size)
        .setTextColor(color);
    const label = (
      s: string,
      x: number,
      y: number,
      size = 9,
      color = ink,
      bold = false,
      right = false,
    ) => {
      font(size, bold, color).text(cleanText(s), x, y, { align: right ? 'right' : 'left' });
    };
    const short = (s: string, width: number) => {
      const value = cleanText(s).replace(/\s+/g, ' ');
      if (doc.getTextWidth(value) <= width) return value;
      const first = doc.splitTextToSize(value, width - doc.getTextWidth('…'))[0];
      return first + '…';
    };
    const rule = (y: number) => doc.setDrawColor('#aaa9a4').setLineWidth(0.16).line(15, y, 195, y);
    let y = 0,
      section = '';
    const page = (heading = section) => {
      section = heading;
      doc.addPage();
      doc.setFillColor(paper).rect(0, 0, 210, 297, 'F');
      label('JANO', 15, 14, 11, ink, true);
      label(section, 195, 14, 8, gray, true, true);
      rule(19);
      y = 36;
    };
    const space = (height: number) => {
      if (y + height > 274) page();
    };
    const write = (s: string, size = 11, bold = false, color = ink, x = 15, width = 195 - x) => {
      if (!s) return;
      font(size, bold, color);
      const step = size * 0.49;
      for (const line of doc.splitTextToSize(cleanText(s), width)) {
        space(1);
        label(line, x, y, size, color, bold);
        y += step;
      }
      y += 2;
    };
    const load = async (src?: string) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
      try {
        await img.decode();
        return img;
      } catch {
        return;
      }
    };
    // Clip the same embedded image for the cover, map and magnified details.
    const crop = (
      img: HTMLImageElement,
      x: number,
      top: number,
      w: number,
      h: number,
      cx = 0.5,
      cy = 0.5,
      zoom = 1,
    ) => {
      const scale = Math.max(w / img.width, h / img.height) * zoom;
      const iw = img.width * scale,
        ih = img.height * scale;
      doc.saveGraphicsState();
      doc.rect(x, top, w, h, null).clip().discardPath();
      doc.addImage(
        img,
        'JPEG',
        x - cropOffset(iw, w, cx),
        top - cropOffset(ih, h, cy),
        iw,
        ih,
        img.src,
      );
      doc.restoreGraphicsState();
    };
    const hero = book.items.find((i) => i.entity.id === cover)?.entity ?? book.items[0]?.entity;
    doc.setFillColor(ink).rect(0, 0, 210, 297, 'F');
    const logo = await load('/app-brand-mark.png');
    if (logo) doc.addImage(logo, 'PNG', 14, 5, 13, 13);
    label('JANO', logo ? 29 : 15, 14, 16, paper, true);
    label(es ? 'CUADERNO PERSONAL' : 'PERSONAL NOTEBOOK', 195, 13, 9, paper, true, true);
    let size = 44;
    const title = cleanText(book.title);
    while (size > 12 && font(size, true).splitTextToSize(title, 160).length * size * 0.43 > 53)
      size--;
    const titleLines: string[] = font(size, true).splitTextToSize(title, 160);
    const overflow = titleLines.length > 12;
    if (overflow) titleLines.splice(11, titleLines.length - 11, '…');
    const titleY = Math.min(219, 256 - (titleLines.length - 1) * size * 0.43);
    const bottom = Math.min(185, titleY - size * 0.36 - 12);
    if (hero) {
      const img = await load(hero.exportImage?.url);
      if (img && bottom > 24) crop(img, 0, 24, 210, bottom - 24);
      font(8);
      label(
        short(join([hero.title, subtitle(hero)], '    /    '), 180),
        15,
        bottom + 7,
        8,
        '#dedede',
      );
    }
    font(size, true, paper).text(titleLines, 15, titleY, { lineHeightFactor: 1.2 });
    rule(264);
    font(14, true);
    label(short(by, 109), 15, 277, 14, paper, true);
    label(date, 195, 277, 10, '#dedede', false, true);

    if (overflow) {
      page('JANO');
      write(title, 18, true);
    }
    const mapTitle = es ? 'Mapa del cuaderno' : 'Notebook map';
    const mapSection = es ? 'CONEXIONES' : 'CONNECTIONS';
    const entries: { id: string; page: number; y: number }[] = [];
    const pages = new Map<string, number>();
    if (links && book.items.length) {
      for (let start = 0; start < book.items.length; start += 5) {
        page(mapSection);
        label(mapTitle, 15, 36, 29, ink, true);
        const group = book.items.slice(start, start + 5);
        const refs = [
          ...new Set(group.flatMap(({ entity }) => entity.outgoing?.map((r) => r.to.title) ?? [])),
        ];
        label(
          group.every((i) => i.entity.type === 'ARTWORK')
            ? es
              ? 'OBRAS'
              : 'WORKS'
            : es
              ? 'FICHAS'
              : 'ENTRIES',
          15,
          47,
          8,
          gray,
          true,
        );
        if (refs.length) label(es ? 'REFERENCIAS' : 'REFERENCES', 145, 47, 8, gray, true);
        rule(52);
        const height = Math.max(group.length * 29, Math.min(refs.length, 12) * 10);
        const row = (i: number) => 52 + ((i + 0.5) * height) / group.length;
        const nodes = new Map(
          refs
            .slice(0, 12)
            .map((r, i) => [r, 52 + ((i + 0.5) * height) / Math.min(12, refs.length)]),
        );
        for (const [i, { entity: e }] of group.entries()) {
          const cy = row(i);
          for (const r of e.outgoing ?? []) {
            const ry = nodes.get(r.to.title);
            if (ry) doc.setDrawColor(teal).line(96, cy, 140, ry);
          }
          for (const edge of snapshot.edges) {
            if (edge.source !== e.id) continue;
            const j = group.findIndex((item) => item.entity.id === edge.target);
            if (j < 0) continue;
            doc
              .setDrawColor(edge.relationType === 'Personal' ? red : teal)
              .setLineWidth(0.35)
              .moveTo(96, cy)
              .curveTo(115, cy, 115, row(j), 96, row(j))
              .stroke()
              .setLineWidth(0.16);
          }
          doc.setFillColor(ink).circle(96, cy, 1.1, 'F');
          const img = await load(e.exportImage?.url);
          if (img) crop(img, 15, cy - 9.5, 19, 19);
          const x = img ? 37 : 15;
          font(10, true);
          label(short(e.title, 93 - x), x, cy - 1, 10, ink, true);
          font(8);
          label(short(subtitle(e), 93 - x), x, cy + 4, 8, gray);
          entries.push({ id: e.id, page: doc.getNumberOfPages(), y: cy });
        }
        for (const [ref, ry] of nodes) {
          doc.setFillColor(teal).circle(140, ry, 1.1, 'F');
          font(10, true);
          label(short(ref, 50), 145, ry + 1, 10, teal, true);
        }
        y = 52 + height;
        rule(y);
        doc.setDrawColor(teal).line(15, y + 8, 22, y + 8);
        label(es ? 'Referencias del archivo' : 'Archive references', 25, y + 9, 8, gray);
        doc.setDrawColor(red).line(71, y + 8, 78, y + 8);
        label(es ? 'Conexiones personales' : 'Personal connections', 81, y + 9, 8, gray);
        label(
          es ? 'Pulsa una ficha para abrirla' : 'Click an entry to open it',
          195,
          y + 9,
          8,
          gray,
          false,
          true,
        );
        y += 24;
      }
      for (const personal of [true, false]) {
        const relations = snapshot.edges.filter(
          (e) => (e.relationType === 'Personal') === personal,
        );
        if (!relations.length) continue;
        space(21);
        write(
          personal
            ? es
              ? 'MIS CONEXIONES'
              : 'MY CONNECTIONS'
            : es
              ? 'RELACIONES DEL ARCHIVO'
              : 'ARCHIVE RELATIONS',
          9,
          true,
          personal ? red : teal,
        );
        for (const e of relations) {
          space(14);
          write(
            join([name(e.source), name(e.target), personal ? '' : e.relationType], '   /   '),
            11,
            true,
          );
          if (e.justification) write(e.justification);
          y += 3;
        }
      }
    }
    if (notes && book.notes.some((n) => !n.entityId)) {
      page(t('nb.general').toUpperCase());
      write(t('nb.general'), 24, true);
      for (const n of book.notes) if (!n.entityId) write(n.body);
    }
    for (const [index, { entity: e }] of book.items.entries()) {
      const kind = e.type === 'ARTWORK' ? (es ? 'OBRA' : 'WORK') : es ? 'FICHA' : 'ENTRY';
      page(kind + '  /  ' + num(index + 1));
      pages.set(e.id, doc.getNumberOfPages());
      write(e.title, 27, true);
      y -= 6;
      space(10);
      const link = es ? 'Ficha en JANO' : 'View on JANO';
      const linkX = 195 - font(10, true).getTextWidth(link);
      label(link, linkX, y, 10, teal, true);
      doc.setDrawColor(teal).line(linkX, y + 2, 195, y + 2);
      doc.link(linkX, y - 4, 195 - linkX, 7, { url: url(e.slug) });
      if (subtitle(e)) write(subtitle(e), 12, false, gray, 15, linkX - 20);
      else y += 8;
      const img = await load(e.exportImage?.url);
      const related = notes
        ? book.notes
            .map((note, i) => ({ ...note, number: num(i + 1) }))
            .filter((n) => n.entityId === e.id)
        : [];
      if (img) {
        const scale = Math.min(180 / img.width, 145 / img.height);
        const w = img.width * scale,
          h = img.height * scale,
          left = (210 - w) / 2;
        space(h + 12);
        doc.addImage(img, 'JPEG', left, y, w, h, img.src);
        const placed: { x: number; y: number }[] = [];
        for (const n of related) {
          if (n.x == null || n.y == null) continue;
          const px = left + n.x * w,
            py = y + n.y * h;
          let x = px,
            cy = py;
          for (let k = 0; k < 12 * (placed.length + 1); k++) {
            const angle = (k * Math.PI) / 6 - Math.PI / 4,
              radius = 10 + 7 * Math.floor(k / 12);
            x = Math.max(9, Math.min(201, px + Math.cos(angle) * radius));
            cy = Math.max(y + 3, Math.min(y + h - 3, py + Math.sin(angle) * radius));
            if (placed.every((p) => Math.hypot(p.x - x, p.y - cy) > 7)) break;
          }
          placed.push({ x, y: cy });
          doc
            .setLineWidth(0.4)
            .setDrawColor('#ffffff')
            .line(px, py, x, cy)
            .circle(px, py, 2.6, 'S');
          doc.setFillColor(red).circle(x, cy, 3.3, 'FD');
          font(7, true, '#ffffff').text(n.number, x, cy + 0.9, { align: 'center' });
          doc.setLineWidth(0.16);
        }
        y += h + 6;
      }
      const facts = detailFacts(e, { locale, t });
      const primary = ['technique', 'dimensions', 'location'].map((key) => t('entity.fact.' + key));
      const compact = facts.filter((f) => primary.includes(f.label));
      write(join(compact.map((f) => f.value)), 9, false, gray);
      for (const n of related) {
        const marked = img && n.x != null && n.y != null;
        space(marked ? 46 : 20);
        rule(y);
        y += 6;
        const top = y,
          notePage = doc.getNumberOfPages();
        if (marked) crop(img, 15, y, 45, 36, n.x!, n.y!, 3.3);
        const x = marked ? 66 : 15;
        y += 4;
        write(
          join(
            [(es ? 'NOTA ' : 'NOTE ') + n.number, n.comparedId ? name(n.comparedId) : ''],
            '   /   ',
          ),
          9,
          true,
          red,
          x,
        );
        write(n.body, 11, false, ink, x);
        if (marked && notePage === doc.getNumberOfPages()) y = Math.max(y, top + 36);
        y += 5;
      }
      const media = e.exportImage;
      if (media) write(join([media.photoBy, media.source, media.license]), 9, false, gray);
      const remaining = facts.filter(
        (f) =>
          !compact.includes(f) &&
          !['authorship', 'date'].some(
            (k) => f.label === t('entity.fact.' + k) && e.type === 'ARTWORK',
          ),
      );
      write(
        join(
          remaining.map((f) => f.label + ' · ' + f.value),
          '   /   ',
        ),
        9,
        false,
        gray,
      );
      if (e.summary) write(e.summary);
      for (const ref of e.references) write(ref, 10, false, gray);
    }
    for (const entry of entries) {
      doc.setPage(entry.page);
      doc.link(15, entry.y - 11, 81, 22, { pageNumber: pages.get(entry.id)! });
    }
    const total = doc.getNumberOfPages();
    for (let i = 2; i <= total; i++) {
      doc.setPage(i);
      rule(281);
      const back = entries.length && i > entries[entries.length - 1].page;
      font(9);
      label(join([short(by, 78), back ? mapTitle : date], '     /     '), 15, 287, 9, gray);
      if (back) doc.link(15, 282, 150, 8, { pageNumber: entries[0].page });
      label(num(i) + '   /   ' + num(total), 195, 287, 9, gray, true, true);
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
