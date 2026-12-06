// Virtual Background Maker: pick a template, add your name, role and logo, download a 1920 × 1080 PNG for Zoom, Teams or Meet.
// Drawn on a canvas in the browser; your logo never leaves your device.
import { recordUse } from '../shared/trial';

const STORE = 'ez-bg-maker';
const W = 1920, H = 1080;
interface Settings { template: number; name: string; role: string; color: string; side: 'left' | 'right'; showText: boolean }

type Draw = (g: CanvasRenderingContext2D, s: Settings, room: HTMLImageElement | null) => { ink: string; sub: string };
const shade = (hex: string, amt: number) => { const n = parseInt(hex.slice(1), 16); const f = (c: number) => Math.round(Math.min(255, Math.max(0, c + amt * 255))); return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`; };

const TEMPLATES: { name: string; draw: Draw }[] = [
  { name: 'Brand glow', draw: (g, s) => { const r = g.createRadialGradient(W * 0.8, 0, 0, W * 0.8, 0, W); r.addColorStop(0, shade(s.color, 0.15)); r.addColorStop(0.55, shade(s.color, -0.35)); r.addColorStop(1, '#060a07'); g.fillStyle = r; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(W * 0.86, H * 0.08, 260 + i * 170, 0, Math.PI * 2); g.stroke(); } return { ink: '#fff', sub: 'rgba(255,255,255,.72)' }; } },
  { name: 'Soft studio', draw: g => { const r = g.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H * 0.45, W * 0.75); r.addColorStop(0, '#f4f5f3'); r.addColorStop(1, '#c9cec9'); g.fillStyle = r; g.fillRect(0, 0, W, H); return { ink: '#17201A', sub: '#4B5650' }; } },
  { name: 'Blurred office', draw: (g, _s, room) => { if (room) { g.filter = 'blur(18px) brightness(.95)'; g.drawImage(room, -60, -60, W + 120, H + 120); g.filter = 'none'; } else { g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, W, H); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, H); return { ink: '#fff', sub: 'rgba(255,255,255,.85)' }; } },
  { name: 'Split block', draw: (g, s) => { g.fillStyle = '#F6F8F7'; g.fillRect(0, 0, W, H); g.fillStyle = s.color; g.fillRect(s.side === 'left' ? 0 : W * 0.62, 0, W * 0.38, H); return { ink: '#fff', sub: 'rgba(255,255,255,.8)' }; } },
  { name: 'Midnight', draw: (g, s) => { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#0e1420'); l.addColorStop(1, '#05070c'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.fillStyle = shade(s.color, 0); g.globalAlpha = 0.18; g.beginPath(); g.arc(W * 0.15, H * 1.05, 520, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; return { ink: '#fff', sub: 'rgba(255,255,255,.7)' }; } },
  { name: 'Warm paper', draw: g => { const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#f6efe4'); l.addColorStop(1, '#e8dcc8'); g.fillStyle = l; g.fillRect(0, 0, W, H); return { ink: '#2a2118', sub: '#6b5d4c' }; } },
];

export function mount(root: HTMLElement) {
  const saved: Partial<Settings> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const s: Settings = { template: 0, name: '', role: '', color: '#1EA73F', side: 'left', showText: true, ...saved };
  let logo: HTMLImageElement | null = null, room: HTMLImageElement | null = null, mirror = false;

  root.innerHTML = `
  <div class="bg tool">
    <div class="tool-panel">
      <fieldset class="tool-group"><legend>Template</legend><div class="bg-tpls"></div></fieldset>
      <label class="tool-field">Name<input name="name" maxlength="40" placeholder="Priya Sharma"></label>
      <label class="tool-field">Role or company<input name="role" maxlength="60" placeholder="Head of Design · Acme"></label>
      <label class="tool-field">Logo (optional)<input type="file" accept="image/*" name="logo"></label>
      <div class="tool-row">
        <label class="tool-field">Brand colour<input name="color" type="color"></label>
        <label class="tool-field">Text side<select name="side"><option value="left">Left</option><option value="right">Right</option></select></label>
      </div>
      <label class="check"><input type="checkbox" name="mirror"> Preview mirrored (how Zoom shows it to you)</label>
      <p class="tool-note">Keep your name to one side: you’ll be in the middle. Zoom flips your view of the background, but everyone else sees the text the right way round.</p>
    </div>
    <div class="tool-stage">
      <div class="bg-view"><canvas class="bg-canvas" width="${W}" height="${H}" aria-label="Background preview"></canvas><span class="bg-you" aria-hidden="true"></span></div>
      <div class="tool-bar"><button class="btn btn-primary" data-act="download" type="button">Download background</button><span class="small">1920 × 1080 PNG · works in Zoom, Teams and Google Meet</span></div>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const canvas = $<HTMLCanvasElement>('.bg-canvas'), g = canvas.getContext('2d')!;

  const draw = () => {
    g.save(); g.clearRect(0, 0, W, H);
    const { ink, sub } = TEMPLATES[s.template].draw(g, s, room);
    const left = s.side === 'left', x = left ? 120 : W - 120;
    g.textAlign = left ? 'left' : 'right';
    let y = H - 150;
    if (logo) {
      const h = 110, w = Math.min(360, (logo.width / logo.height) * h);
      g.drawImage(logo, left ? 120 : W - 120 - w, 110, w, h);
    }
    if (s.name) { g.fillStyle = ink; g.font = '600 72px Geist, system-ui, sans-serif'; g.fillText(s.name, x, y); }
    if (s.role) { g.fillStyle = sub; g.font = '400 40px Geist, system-ui, sans-serif'; g.fillText(s.role, x, y + 60); }
    g.restore();
    canvas.style.transform = mirror ? 'scaleX(-1)' : '';
  };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage blocked */ } };

  // Template thumbnails are small renders of the same templates.
  const tpls = $('.bg-tpls');
  TEMPLATES.forEach((t, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bg-tpl'; b.title = t.name; b.setAttribute('aria-label', t.name);
    const c = document.createElement('canvas'); c.width = 192; c.height = 108; b.append(c);
    b.addEventListener('click', () => { s.template = i; tpls.querySelectorAll('.bg-tpl').forEach((x, k) => x.classList.toggle('on', k === i)); draw(); save(); });
    tpls.append(b);
  });
  const thumbs = () => tpls.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c, i) => { const tg = c.getContext('2d')!; tg.save(); tg.scale(0.1, 0.1); TEMPLATES[i].draw(tg, s, room); tg.restore(); c.parentElement!.classList.toggle('on', i === s.template); });

  (['name', 'role', 'color', 'side'] as const).forEach(n => {
    const el = $<HTMLInputElement>(`[name="${n}"]`); el.value = String(s[n]);
    el.addEventListener('input', () => { (s as any)[n] = el.value; draw(); if (n === 'color') thumbs(); save(); });
  });
  $<HTMLInputElement>('[name="mirror"]').addEventListener('change', e => { mirror = (e.target as HTMLInputElement).checked; draw(); });
  $<HTMLInputElement>('[name="logo"]').addEventListener('change', e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    const img = new Image(); img.onload = () => { logo = img; draw(); }; img.src = URL.createObjectURL(f);
  });
  $('[data-act="download"]').addEventListener('click', () => {
    recordUse('background-maker');
    const was = mirror; mirror = false; draw();   // always export the right way round
    canvas.toBlob(b => {
      if (!b) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `background-${(s.name || 'eazycam').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      mirror = was; draw();
    }, 'image/png');
  });

  const r = new Image(); r.onload = () => { room = r; draw(); thumbs(); }; r.src = '/img/room.jpg';
  document.fonts?.ready.then(draw);
  thumbs(); draw();
}
