import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { validateSsrAuth } from './ssr-auth';

const browserDistFolder = join(import.meta.dirname, '../browser');
const backendOrigin = (
  process.env['SSR_API_ORIGIN'] ??
  process.env['API_PROXY_TARGET'] ??
  'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const defaultAllowedHosts = ['localhost', '127.0.0.1', 'jano.manuelgodoy.eu'];

function normalizeHost(host: string): string {
  return host
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
}

function firstHeaderValue(value: string | string[] | undefined): string | null {
  if (!value) return null;
  const raw = Array.isArray(value) ? value[0] : value;
  return raw.split(',')[0]?.trim() || null;
}

function cookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';').map((item) => item.trim());
  const match = cookies.find((item) => item.startsWith(`${name}=`));

  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

function requiresSsrAuth(pathname: string): boolean {
  return (
    pathname === '/membership' ||
    pathname === '/my-space' ||
    pathname.startsWith('/collections/') ||
    pathname === '/profile' ||
    pathname === '/settings' ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

function loginRedirectFor(req: express.Request): string {
  const redirectTo = encodeURIComponent(req.originalUrl || '/');
  return `/login?redirectTo=${redirectTo}`;
}

async function validateAuthSession(req: express.Request) {
  const authorization = firstHeaderValue(req.headers.authorization);
  const cookieToken = cookieValue(req.headers.cookie, 'jano_access_token');

  return validateSsrAuth({
    backendOrigin,
    authorization: authorization ?? (cookieToken ? `Bearer ${cookieToken}` : null),
  });
}

const allowedHosts = Array.from(
  new Set([
    ...defaultAllowedHosts,
    ...(process.env['NG_ALLOWED_HOSTS'] ?? '').split(',').map(normalizeHost).filter(Boolean),
  ]),
);

const allowedHostSet = new Set(allowedHosts);

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

app.use((req, res, next) => {
  const personal =
    requiresSsrAuth(req.path) ||
    /^\/(login|register|verify-email|reset-password|forgot-password|checkout|blocked|api)(\/|$)/.test(
      req.path,
    ) ||
    'edition' in req.query;
  if (personal) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (
    personal ||
    req.headers.cookie ||
    req.path === '/search' ||
    req.path.startsWith('/research/') ||
    req.path.startsWith('/entity/')
  )
    res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

const site = new URL(process.env['APP_PUBLIC_URL'] || 'http://localhost:4200').origin;
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send('User-agent: *\nAllow: /\nSitemap: ' + site + '/sitemap.xml\n');
});
app.get('/sitemap.xml', async (_req, res) => {
  try {
    const response = await fetch(backendOrigin + '/api/commerce/public-paths', {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error();
    const paths = (await response.json()) as string[];
    const urls = paths.map((path) => '<url><loc>' + site + path + '</loc></url>').join('');
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          urls +
          '</urlset>',
      );
  } catch {
    res.sendStatus(503);
  }
});
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use((req, _res, next) => {
  const forwardedHost = firstHeaderValue(req.headers['x-forwarded-host']);

  if (forwardedHost && allowedHostSet.has(normalizeHost(forwardedHost))) {
    req.headers.host = forwardedHost;
  }

  next();
});

const angularApp = new AngularNodeAppEngine({ allowedHosts });

function hasFingerprint(assetPath: string): boolean {
  return /-[A-Z0-9]{6,}\.(?:js|mjs|css|woff2?|png|jpg|jpeg|webp|avif|svg)$/i.test(assetPath);
}

app.use(['/api', '/uploads'], (req, res, next) => {
  void (async () => {
    const targetUrl = `${backendOrigin}${req.originalUrl}`;
    const headers = new Headers();

    for (const [key, value] of Object.entries(req.headers)) {
      if (!value || key === 'host' || key === 'content-length' || key === 'connection') {
        continue;
      }

      if (Array.isArray(value)) {
        for (const item of value) {
          headers.append(key, item);
        }
        continue;
      }

      headers.set(key, value);
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req,
      duplex: 'half',
      signal: AbortSignal.timeout(310_000),
    } as RequestInit);

    res.status(upstream.status);

    upstream.headers.forEach((value, key) => {
      if (key === 'content-encoding' || key === 'transfer-encoding' || key === 'connection') {
        return;
      }

      res.setHeader(key, value);
    });

    if (!upstream.body) {
      res.end();
      return;
    }

    await pipeline(Readable.fromWeb(upstream.body as never), res);
  })().catch(next);
});

app.use((req, res, next) => {
  if (!requiresSsrAuth(req.path)) {
    next();
    return;
  }

  void validateAuthSession(req)
    .then((session) => {
      if (session === 'ok') {
        next();
        return;
      }

      if (session === 'unavailable') {
        res.setHeader('Retry-After', '5');
        res.status(503).send('Authentication service temporarily unavailable');
        return;
      }

      res.redirect(302, loginRedirectFor(req));
    })
    .catch(next);
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      if (hasFingerprint(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    },
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = Number(process.env['PORT']) || 4200;

  app.listen(port, '0.0.0.0', (error) => {
    if (error) {
      throw error;
    }

    console.log(`🚀 SSR running on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI during development and builds.
 */
export const reqHandler = createNodeRequestHandler(app);
