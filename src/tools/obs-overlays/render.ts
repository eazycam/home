// OBS overlays: one renderer used by the editor preview and by /overlay/ (the OBS browser source).
// Every setting lives in the URL, so the link alone recreates the overlay.
export type OverlayType = 'lower' | 'frame' | 'live' | 'social';
export interface Overlay { type: OverlayType; name: string; title: string; color: string; corner: 'bl' | 'br' | 'tl' | 'tr'; handles: string }

export const DEFAULTS: Overlay = { type: 'lower', name: 'Your name', title: 'What you’re streaming today', color: '#1EA73F', corner: 'bl', handles: '@yourhandle · youtube.com/@you · instagram.com/you' };

export const fromParams = (p: URLSearchParams): Overlay => ({
  type: (['lower', 'frame', 'live', 'social'].includes(p.get('type') || '') ? p.get('type') : DEFAULTS.type) as OverlayType,
  name: p.get('name') ?? DEFAULTS.name,
  title: p.get('title') ?? DEFAULTS.title,
  color: /^#[0-9a-f]{6}$/i.test(p.get('color') || '') ? p.get('color')! : DEFAULTS.color,
  corner: (['bl', 'br', 'tl', 'tr'].includes(p.get('corner') || '') ? p.get('corner') : DEFAULTS.corner) as Overlay['corner'],
  handles: p.get('handles') ?? DEFAULTS.handles,
});

export const toParams = (o: Overlay) => {
  const p = new URLSearchParams({ type: o.type, name: o.name, title: o.title, color: o.color, corner: o.corner });
  if (o.type === 'social') p.set('handles', o.handles);
  return p;
};

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Overlay HTML, drawn on a 1920 × 1080 canvas-sized box. */
export function overlayHtml(o: Overlay): string {
  const pos = `ovl-${o.corner}`;
  if (o.type === 'lower') return `<div class="ovl ovl-lower ${pos}" style="--c:${o.color}"><span class="ovl-bar"></span><div><b>${esc(o.name)}</b><span>${esc(o.title)}</span></div></div>`;
  if (o.type === 'frame') return `<div class="ovl ovl-frame" style="--c:${o.color}"><span class="ovl-tag ${pos}">${esc(o.name)}</span></div>`;
  if (o.type === 'live') return `<div class="ovl ovl-live ${pos}" style="--c:${o.color}"><i></i>LIVE<span>${esc(o.title)}</span></div>`;
  return `<div class="ovl ovl-social ${pos}" style="--c:${o.color}"><span class="ovl-dot"></span><div class="ovl-roll">${o.handles.split(/\s*·\s*|\n/).filter(Boolean).map(h => `<span>${esc(h)}</span>`).join('')}</div></div>`;
}

/** Styles for overlays; sizes are in a 1920-wide coordinate space (the parent sets font-size to scale it). */
export const OVERLAY_CSS = `
.ovl-stage { position: relative; width: 1920px; height: 1080px; font-family: Geist, system-ui, sans-serif; color: #121A15; }
.ovl { position: absolute; }
.ovl-bl { left: 64px; bottom: 72px; } .ovl-br { right: 64px; bottom: 72px; } .ovl-tl { left: 64px; top: 64px; } .ovl-tr { right: 64px; top: 64px; }
.ovl-lower { display: flex; align-items: stretch; background: #fff; border-radius: 14px; overflow: hidden; box-shadow: 0 18px 40px rgba(0,0,0,.35); animation: ovl-in .7s cubic-bezier(.32,.72,0,1) both; }
.ovl-lower .ovl-bar { width: 14px; background: var(--c); }
.ovl-lower div { padding: 22px 34px 24px 26px; display: grid; gap: 4px; }
.ovl-lower b { font-size: 44px; font-weight: 700; letter-spacing: -.02em; line-height: 1.1; }
.ovl-lower div span { font-size: 26px; color: #4B5650; }
.ovl-frame { inset: 24px; border: 12px solid var(--c); border-radius: 36px; }
.ovl-frame .ovl-tag { position: absolute; padding: 12px 22px; border-radius: 12px; background: var(--c); color: #fff; font-size: 30px; font-weight: 600; }
.ovl-frame .ovl-bl { left: 28px; bottom: 28px; } .ovl-frame .ovl-br { right: 28px; bottom: 28px; } .ovl-frame .ovl-tl { left: 28px; top: 28px; } .ovl-frame .ovl-tr { right: 28px; top: 28px; }
.ovl-live { display: flex; align-items: center; gap: 14px; padding: 14px 26px 14px 20px; border-radius: 14px; background: #E5484D; color: #fff; font-size: 34px; font-weight: 700; letter-spacing: .08em; box-shadow: 0 12px 30px rgba(0,0,0,.3); }
.ovl-live i { width: 18px; height: 18px; border-radius: 50%; background: #fff; animation: ovl-pulse 1.4s infinite; }
.ovl-live span { font-size: 26px; font-weight: 500; letter-spacing: 0; padding-left: 14px; border-left: 2px solid rgba(255,255,255,.5); }
.ovl-live span:empty { display: none; }
.ovl-social { display: flex; align-items: center; gap: 18px; height: 76px; padding: 0 30px 0 22px; border-radius: 99px; background: rgba(12,15,13,.85); color: #fff; font-size: 30px; font-weight: 500; overflow: hidden; }
.ovl-social .ovl-dot { width: 20px; height: 20px; border-radius: 50%; background: var(--c); flex: none; }
.ovl-roll { position: relative; height: 40px; min-width: 520px; }
.ovl-roll span { position: absolute; left: 0; top: 0; white-space: nowrap; opacity: 0; animation: ovl-roll 12s infinite; }
.ovl-roll span:nth-child(2) { animation-delay: 4s; } .ovl-roll span:nth-child(3) { animation-delay: 8s; } .ovl-roll span:nth-child(n+4) { animation-delay: 8s; }
.ovl-roll span:only-child { opacity: 1; animation: none; }
@keyframes ovl-in { from { transform: translateX(-60px); opacity: 0; } }
@keyframes ovl-pulse { 50% { opacity: .35; } }
@keyframes ovl-roll { 0%, 100% { opacity: 0; transform: translateY(20px); } 4%, 30% { opacity: 1; transform: none; } 34% { opacity: 0; transform: translateY(-20px); } }
@media (prefers-reduced-motion: reduce) { .ovl, .ovl * { animation: none !important; } .ovl-roll span:first-child { opacity: 1; } }
`;
