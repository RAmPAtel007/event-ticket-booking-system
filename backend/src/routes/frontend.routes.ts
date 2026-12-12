import path from 'node:path';
import express, { Router } from 'express';

const ONE_YEAR_IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Serves the built single-page app from the API's own origin. Vite fingerprints the files
 * in /assets, so they are cached for a year; index.html is never cached, so a new release
 * shows at once. Any other page address gets index.html and the app's router takes over.
 */
export function createFrontendRouter(frontendDir: string) {
  const indexFile = path.join(frontendDir, 'index.html');
  const router = Router();

  router.use(
    express.static(frontendDir, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', ONE_YEAR_IMMUTABLE);
        }
      },
    }),
  );

  router.use((req, res, next) => {
    const isPageRequest =
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith('/api') &&
      req.accepts(['html']) === 'html';
    if (!isPageRequest) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });

  return router;
}
