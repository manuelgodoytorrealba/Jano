import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

type PageMeta = {
  title: string;
  description: string;
  path?: string;
  image?: string | null;
  robots?: string;
  article?: boolean;
  paid?: boolean;
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  setPageMeta({
    title,
    description,
    path = '/',
    image = null,
    robots = 'index,follow',
    article = false,
    paid = false,
  }: PageMeta): void {
    const base = this.resolveCanonical(path);
    const lang = new URLSearchParams(this.document.location?.search).get('lang');
    const canonical = lang === 'en' ? base + '?lang=en' : base;
    this.document.querySelectorAll('[data-jano-seo]').forEach((node) => node.remove());
    if (
      robots.startsWith('index') &&
      (path === '/jano' || path.startsWith('/entity/') || path.startsWith('/research'))
    ) {
      for (const locale of ['es', 'en', 'x-default']) {
        const alt = this.document.createElement('link');
        alt.rel = 'alternate';
        alt.hreflang = locale;
        alt.href = locale === 'x-default' ? base : base + '?lang=' + locale;
        alt.setAttribute('data-jano-seo', '');
        this.document.head.appendChild(alt);
      }
      const script = this.document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-jano-seo', '');
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': article ? 'Article' : 'WebPage',
        name: title,
        description,
        url: canonical,
        ...(article
          ? {
              headline: title,
              isAccessibleForFree: !paid,
              ...(paid
                ? {
                    hasPart: {
                      '@type': 'WebPageElement',
                      isAccessibleForFree: false,
                      cssSelector: '.paid-section',
                    },
                  }
                : {}),
            }
          : {}),
      }).replaceAll('<', '\\u003c');
      this.document.head.appendChild(script);
    }
    if (image && image.startsWith('/')) image = this.resolveCanonical(image);
    if (!image) {
      this.meta.removeTag("property='og:image'");
      this.meta.removeTag("name='twitter:image'");
    }

    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: robots });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: article ? 'article' : 'website' });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({
      name: 'twitter:card',
      content: image ? 'summary_large_image' : 'summary',
    });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });

    if (image) {
      this.meta.updateTag({ property: 'og:image', content: image });
      this.meta.updateTag({ name: 'twitter:image', content: image });
    }

    this.setCanonical(canonical);
  }

  private resolveCanonical(path: string): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const origin = this.document?.location?.origin;

    return origin ? `${origin}${normalizedPath}` : normalizedPath;
  }

  private setCanonical(href: string): void {
    const head = this.document.head;
    let link = head.querySelector('link[rel="canonical"]');

    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }

    link.setAttribute('href', href);
  }
}
