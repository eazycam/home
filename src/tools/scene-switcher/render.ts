// Scenes for streams and calls: one renderer for the control page preview and the output page (/scene-output/).
export type SceneId = 'starting' | 'live' | 'brb' | 'ending' | 'tech';
export interface SceneState { scene: SceneId; title: string; subtitle: string; color: string; theme: 'dark' | 'light' | 'brand'; endsAt: number | null }

export const SCENES: { id: SceneId; label: string; key: string; heading: string }[] = [
  { id: 'starting', label: 'Starting soon', key: '1', heading: 'Starting soon' },
  { id: 'brb', label: 'Be right back', key: '2', heading: 'Be right back' },
  { id: 'live', label: 'We’re live', key: '3', heading: 'We’re live' },
  { id: 'ending', label: 'Ending', key: '4', heading: 'Thanks for watching' },
  { id: 'tech', label: 'Technical issue', key: '5', heading: 'One moment please' },
];

export const DEFAULT_STATE: SceneState = { scene: 'starting', title: 'Live Q&A', subtitle: 'Grab a coffee, we’ll start shortly.', color: '#1EA73F', theme: 'brand', endsAt: null };

export const fromParams = (p: URLSearchParams): SceneState => ({
  scene: (SCENES.some(s => s.id === p.get('scene')) ? p.get('scene') : DEFAULT_STATE.scene) as SceneId,
  title: p.get('title') ?? DEFAULT_STATE.title,
  subtitle: p.get('subtitle') ?? '',
  color: /^#[0-9a-f]{6}$/i.test(p.get('color') || '') ? p.get('color')! : DEFAULT_STATE.color,
  theme: (['dark', 'light', 'brand'].includes(p.get('theme') || '') ? p.get('theme') : DEFAULT_STATE.theme) as SceneState['theme'],
  endsAt: p.get('ends') ? Number(p.get('ends')) : null,
});

export const toParams = (s: SceneState) => {
  const p = new URLSearchParams({ scene: s.scene, title: s.title, subtitle: s.subtitle, color: s.color, theme: s.theme });
  if (s.endsAt) p.set('ends', String(s.endsAt));
  return p;
};

export const remaining = (s: SceneState, now = Date.now()) => (s.endsAt ? Math.max(0, Math.ceil((s.endsAt - now) / 1000)) : null);
export const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function sceneHtml(s: SceneState): string {
  const def = SCENES.find(x => x.id === s.scene)!;
  const left = remaining(s);
  const showCount = s.scene === 'starting' || s.scene === 'brb';
  return `<div class="ss-scene ss-${s.theme}" data-scene="${s.scene}" style="--c:${s.color}">
    <div class="ss-inner">
      <span class="ss-kicker">${esc(s.title)}</span>
      <h2 class="ss-heading">${esc(def.heading)}</h2>
      ${showCount ? `<div class="ss-count" ${left == null ? 'hidden' : ''}>${left == null ? '' : mmss(left)}</div>` : ''}
      ${s.subtitle ? `<p class="ss-sub">${esc(s.subtitle)}</p>` : ''}
    </div>
  </div>`;
}

export const SCENE_CSS = `
.ss-scene { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; font-family: Geist, system-ui, sans-serif; container-type: size; overflow: hidden; }
.ss-brand { background: radial-gradient(120% 100% at 80% 0%, color-mix(in srgb, var(--c) 85%, #fff), color-mix(in srgb, var(--c) 45%, #000) 55%, #050806); color: #fff; }
.ss-dark { background: radial-gradient(100% 100% at 50% 0%, #1b211d, #07090a); color: #fff; }
.ss-light { background: radial-gradient(100% 100% at 50% 0%, #fff, #EEF2EF); color: #121A15; }
.ss-inner { display: grid; gap: 1.6cqh; justify-items: center; padding: 0 6cqw; }
.ss-kicker { font-size: 2.6cqh; letter-spacing: .22em; text-transform: uppercase; opacity: .8; font-weight: 500; }
.ss-heading { margin: 0; font-size: 9cqh; line-height: 1.05; font-weight: 600; letter-spacing: -.03em; }
.ss-count { font-size: 15cqh; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; line-height: 1; }
.ss-sub { margin: 0; font-size: 3cqh; opacity: .8; max-width: 70cqw; }
.ss-scene[data-scene="live"] .ss-heading::before { content: ""; display: inline-block; width: 4.5cqh; height: 4.5cqh; margin-right: 2.4cqh; border-radius: 50%; background: #E5484D; vertical-align: .6cqh; animation: ss-pulse 1.4s infinite; }
@keyframes ss-pulse { 50% { opacity: .35; } }
`;
