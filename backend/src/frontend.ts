import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { fileURLToPath } from 'node:url';

// src/ et dist/ sont au même niveau dans le backend.
const defaultRoot = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
const publicPath = /^\/(?:index\.html|favicon\.svg|theme\.js|assets\/[\w.-]+\.(?:css|js|woff2|svg)|licenses\/[\w.-]+\.txt)$/;

export function serveFrontend(app: NestExpressApplication, root = defaultRoot) {
  app.use((request: Request, response: Response, next: NextFunction) => {
    const path = request.path === '/' ? '/index.html' : request.path;
    if (!['GET', 'HEAD'].includes(request.method) || !publicPath.test(path)) return next();
    const hashed = /^\/assets\/.+-[\w-]{8,}\./.test(path);
    response.sendFile(path.slice(1), {
      root, dotfiles: 'deny',
      headers: { 'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' },
    }, (error: NodeJS.ErrnoException | undefined) => {
      if (!error) return;
      if (!response.headersSent) response.removeHeader('Cache-Control');
      if (error.code === 'ENOENT') return next();
      next(error);
    });
  });
}
