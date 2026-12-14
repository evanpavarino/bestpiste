// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set these when the site goes online (see step 8 of SPEC.md).
  site: process.env.SITE_URL || undefined,
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'de', 'fr', 'it'],
    defaultLocale: 'en',
    // src/pages/index.astro picks the language on a first visit.
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
