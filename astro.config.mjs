import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://eazycam.app',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: page => !/\/(overlay|scene-output)\//.test(page) })],   // OBS output pages stay out of search
});
