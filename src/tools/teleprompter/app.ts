// Teleprompter. Your script scrolls at the speed you set, or follows your voice where the browser supports speech
// recognition (Chrome, Edge). Everything stays in the browser; the script is remembered on this device only.
import { recordUse } from '../shared/trial';

const STORE = 'ez-teleprompter';
const SAMPLE = `Thanks for having me today.

I’ve spent four years building products for small teams, and what I enjoy most is talking to the people who use them.

In my last role I led a redesign that cut setup time from twenty minutes to two. That came from watching ten customers try it and fixing what slowed them down.

I’d love to bring that habit here: listen first, ship small, and measure what changes.`;

interface Settings { text: string; speed: number; size: number; width: number; mirror: boolean }

export function mount(root: HTMLElement) {
  const saved: Partial<Settings> = (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })();
  const s: Settings = { text: SAMPLE, speed: 3, size: 44, width: 75, mirror: false, ...saved };
  const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  root.innerHTML = `
  <div class="tp tool">
    <div class="tool-panel">
      <label class="tool-field">Your script<textarea name="text" rows="9" spellcheck="true"></textarea></label>
      <label class="tool-field">Speed <span class="tp-val" data-for="speed"></span><input name="speed" type="range" min="1" max="10" step="1"></label>
      <label class="tool-field">Text size <span class="tp-val" data-for="size"></span><input name="size" type="range" min="24" max="96" step="2"></label>
      <label class="tool-field">Line width <span class="tp-val" data-for="width"></span><input name="width" type="range" min="40" max="100" step="5"></label>
      <label class="check"><input type="checkbox" name="mirror"> Mirror (for a prompter glass)</label>
      <label class="check"><input type="checkbox" name="voice" ${Speech ? '' : 'disabled'}> Follow my voice</label>
      <p class="tool-note">${Speech ? 'Follow my voice listens on this device and scrolls as you read. Works best in Chrome or Edge.' : 'Follow my voice needs Chrome or Edge. Auto-scroll works everywhere.'}</p>
      <p class="tool-note">Keys: <kbd>Space</kbd> start or pause · <kbd>↑</kbd><kbd>↓</kbd> speed · <kbd>R</kbd> back to top · <kbd>F</kbd> full screen</p>
    </div>
    <div class="tool-stage">
      <div class="tp-screen">
        <div class="tp-scroll" tabindex="0" aria-label="Teleprompter text. Press Space to start or pause."><div class="tp-text"></div></div>
        <div class="tp-line" aria-hidden="true"></div>
        <div class="tp-fade" aria-hidden="true"></div>
      </div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="play" type="button">Start</button>
        <button class="btn btn-ghost" data-act="top" type="button">Back to top</button>
        <button class="btn btn-ghost" data-act="full" type="button">Full screen</button>
        <span class="tp-status small" aria-live="polite"></span>
      </div>
      <p class="tp-msg tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const input = <T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(n: string) => $<T>(`[name="${n}"]`);
  const screen = $('.tp-screen'), scroller = $('.tp-scroll'), text = $('.tp-text'), playBtn = $('[data-act="play"]'), status = $('.tp-status'), msg = $('.tp-msg');

  let playing = false, last = 0, carry = 0, raf = 0, recog: any = null, words: { el: HTMLElement; w: string }[] = [], spoken = 0, counted = false;

  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage blocked: keep going */ } };
  const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

  // Render the script as word spans so voice-follow can find where you are.
  const render = () => {
    text.innerHTML = '';
    words = [];
    s.text.split(/\n{2,}/).forEach(par => {
      const p = document.createElement('p');
      par.split(/(\s+)/).forEach(tok => {
        if (!tok.trim()) { p.append(tok); return; }
        const span = document.createElement('span'); span.textContent = tok; p.append(span);
        words.push({ el: span, w: norm(tok) });
      });
      text.append(p);
    });
    spoken = 0;
  };
  const style = () => {
    text.style.fontSize = `${s.size}px`;
    if (scroller.style.paddingTop) scroller.style.paddingTop = `${Math.max(0, screen.clientHeight * 0.35 - s.size * 0.75)}px`;
    text.style.maxWidth = `${s.width}%`;
    text.style.transform = s.mirror ? 'scaleX(-1)' : '';
    root.querySelectorAll<HTMLElement>('.tp-val').forEach(v => (v.textContent = v.dataset.for === 'speed' ? `${s.speed}` : v.dataset.for === 'size' ? `${s.size}px` : `${s.width}%`));
  };

  // Auto-scroll: speed 1–10 maps to ~12–120 px per second, frame-rate independent.
  const step = (t: number) => {
    if (!playing) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    carry += s.speed * 12 * dt;
    const whole = Math.floor(carry);
    if (whole) { scroller.scrollTop += whole; carry -= whole; }
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) { setPlaying(false); status.textContent = 'End of script'; return; }
    raf = requestAnimationFrame(step);
  };

  const setPlaying = (on: boolean) => {
    playing = on;
    playBtn.textContent = on ? 'Pause' : 'Start';
    status.textContent = '';
    cancelAnimationFrame(raf);
    if (on) {
      if (!counted) { recordUse('teleprompter'); counted = true; }
      last = 0; carry = 0;
      if (input('voice').checked) startVoice(); else raf = requestAnimationFrame(step);
    } else stopVoice();
  };

  // Voice-follow: match the last few words heard against the script, then bring that line to the reading mark.
  const startVoice = () => {
    if (!Speech) return;
    recog = new Speech();
    recog.continuous = true; recog.interimResults = true; recog.lang = document.documentElement.lang || 'en-IN';
    recog.onresult = (e: any) => {
      const heard = Array.from(e.results as ArrayLike<any>).slice(e.resultIndex).map(r => r[0].transcript).join(' ').split(/\s+/).map(norm).filter(Boolean).slice(-4);
      if (!heard.length) return;
      for (let i = spoken; i < Math.min(words.length, spoken + 40); i++) {
        if (heard.every((h, k) => words[i + k]?.w === h)) { spoken = i + heard.length; break; }
      }
      const target = words[Math.min(spoken, words.length - 1)]?.el;
      words.forEach((w, k) => w.el.classList.toggle('said', k < spoken));
      if (target) scroller.scrollTo({ top: target.offsetTop - scroller.clientHeight * 0.35, behavior: 'smooth' });
    };
    recog.onerror = (e: any) => { if (e.error === 'not-allowed') { msg.textContent = 'Microphone access was blocked. Allow it in the address bar, or turn off Follow my voice to auto-scroll.'; setPlaying(false); } };
    recog.onend = () => { if (playing && input('voice').checked) try { recog.start(); } catch { /* already restarting */ } };
    try { recog.start(); status.textContent = 'Listening…'; } catch { /* ignore double start */ }
  };
  const stopVoice = () => { if (recog) { recog.onend = null; try { recog.stop(); } catch { /* not started */ } recog = null; } };

  // Wire the controls.
  input<HTMLTextAreaElement>('text').value = s.text;
  (['speed', 'size', 'width'] as const).forEach(n => { input(n).value = String(s[n]); });
  input('mirror').checked = s.mirror;
  render(); style();
  // The first line starts on the reading mark (35% down) and the last can scroll up to it, at any size or full screen.
  const pad = () => { const h = screen.clientHeight; scroller.style.paddingTop = `${Math.max(0, h * 0.35 - s.size * 0.75)}px`; scroller.style.paddingBottom = `${h * 0.65}px`; };
  new ResizeObserver(pad).observe(screen);

  input<HTMLTextAreaElement>('text').addEventListener('input', e => { s.text = (e.target as HTMLTextAreaElement).value; render(); save(); });
  (['speed', 'size', 'width'] as const).forEach(n => input(n).addEventListener('input', e => { s[n] = +(e.target as HTMLInputElement).value; style(); save(); }));
  input('mirror').addEventListener('change', e => { s.mirror = (e.target as HTMLInputElement).checked; style(); save(); });
  input('voice').addEventListener('change', () => { if (playing) { setPlaying(false); setPlaying(true); } });
  playBtn.addEventListener('click', () => setPlaying(!playing));
  $('[data-act="top"]').addEventListener('click', () => { scroller.scrollTop = 0; spoken = 0; words.forEach(w => w.el.classList.remove('said')); status.textContent = ''; });
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : screen.requestFullscreen?.())?.catch?.(() => {});
  $('[data-act="full"]').addEventListener('click', full);

  // Keyboard shortcuts work while the prompter (or the page around it) has focus, but never while typing the script.
  root.addEventListener('keydown', e => {
    if ((e.target as Element).matches('textarea, input[type="range"], select')) return;
    if (e.key === ' ') { e.preventDefault(); setPlaying(!playing); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); s.speed = Math.min(10, Math.max(1, s.speed + (e.key === 'ArrowUp' ? 1 : -1))); input('speed').value = String(s.speed); style(); save(); }
    else if (e.key.toLowerCase() === 'r') { scroller.scrollTop = 0; }
    else if (e.key.toLowerCase() === 'f') { full(); }
  });
}
