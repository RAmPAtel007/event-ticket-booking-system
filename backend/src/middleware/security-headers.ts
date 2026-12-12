import helmet from 'helmet';

/**
 * Security headers for every response, API and app pages alike (OWASP Secure Headers).
 * The app's scripts, styles and self-hosted fonts all come from its own origin, so the
 * policy can stay strict: no inline scripts, no plugins, no framing by other sites.
 */
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      // Vite may inline very small font files as data: URLs.
      fontSrc: ["'self'", 'data:'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  referrerPolicy: { policy: 'no-referrer' },
});
