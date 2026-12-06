import type { APIRoute } from 'astro';
import { TOOLS, CATS } from '../data/tools';
import { SITE } from '../data/site';

// Plain-text summary of the site for AI assistants (llmstxt.org).
export const GET: APIRoute = () => {
  const groups = Object.entries(CATS).map(([k, c]) => `## ${c.name}\n\n` + TOOLS.filter(t => t.cat === k).map(t => `- [${t.name}](${SITE.url}/tools/${t.slug}/): ${t.desc}${t.status === 'live' ? '' : ' (coming soon)'}`).join('\n')).join('\n\n');
  const body = `# Eazycam\n\n> ${SITE.description}\n\n- [Eazycam app](${SITE.url}/eazycam/): use your Android phone as a 1080p webcam for Windows over Wi-Fi or USB. Free in 1080p.\n- [All tools](${SITE.url}/tools/): browser tools for recording, looking better, editing, growing and going live. Files stay on your device.\n- [FAQ](${SITE.url}/faq/)\n\n${groups}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
