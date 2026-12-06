// Shared UI for the straightening tools (Overhead Hands Cam, Phone Document Camera): camera picker, preview with four
// draggable corners, the straightened output, rotate / mirror / look controls, full screen and snapshot.
import { DEFAULT_QUAD, Warper, cornerEditor, listCameras, openCamera, type Look, type Quad, type WarpOptions } from './warp';
import { describeMediaError } from './media';

export interface WarpToolConfig {
  slug: string;
  out: [number, number];                       // output size before rotation
  looks: [Look, string][];                     // look choices shown as a segmented control
  defaultLook: Look;
  hint: string;                                // shown before the camera starts
  actionsHtml: string;                         // extra buttons for the tool's own actions
  asideHtml?: string;                          // extra panel content (e.g. captured pages)
}

export interface WarpToolCtx {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  options: WarpOptions;
  running: () => boolean;
  msg: (text: string) => void;
}

export function mountWarpTool(root: HTMLElement, cfg: WarpToolConfig, onReady: (ctx: WarpToolCtx) => void) {
  const store = `ez-warp-${cfg.slug}`;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(store) || '{}'); } catch { return {}; } })();
  const quad: Quad = saved.quad || DEFAULT_QUAD.map(p => [...p]) as Quad;
  const options: WarpOptions = { look: saved.look ?? cfg.defaultLook, rotate: saved.rotate ?? 0, mirror: saved.mirror ?? false };

  root.innerHTML = `
  <div class="wt tool">
    <div class="tool-panel">
      <label class="tool-field">Camera <select name="cam"><option value="">Back camera or default</option></select></label>
      <fieldset class="tool-group"><legend>Look</legend>
        <div class="seg3" role="radiogroup">${cfg.looks.map(([v, n]) => `<label><input type="radio" name="look" value="${v}"> ${n}</label>`).join('')}</div>
      </fieldset>
      <div class="tool-bar"><button class="btn btn-ghost" data-act="rotate" type="button">Rotate</button><label class="check"><input type="checkbox" name="mirror"> Mirror</label><button class="btn btn-ghost" data-act="reset" type="button">Reset corners</button></div>
      <p class="tool-note">Drag the four green corners onto the area you want. Arrow keys nudge a selected corner. Tip: use your phone with Eazycam as the camera, held above the desk.</p>
      ${cfg.asideHtml || ''}
    </div>
    <div class="tool-stage">
      <div class="wt-grid">
        <figure class="wt-src"><div class="wt-box"><video muted playsinline></video><div class="wt-empty"><b>Camera is off</b><span>${cfg.hint}</span></div></div><figcaption>Camera · drag the corners</figcaption></figure>
        <figure class="wt-dst"><div class="wt-outbox"><canvas class="warp-out"></canvas></div><figcaption>Straightened</figcaption></figure>
      </div>
      <div class="tool-bar">
        <button class="btn btn-primary" data-act="start" type="button">Start camera</button>
        <button class="btn btn-ghost" data-act="full" type="button">Full screen</button>
        <button class="btn btn-ghost" data-act="snap" type="button">Snapshot</button>
        ${cfg.actionsHtml}
      </div>
      <p class="tool-msg" role="status"></p>
    </div>
  </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const video = $<HTMLVideoElement>('video'), canvas = $<HTMLCanvasElement>('.warp-out'), box = $('.wt-box'), msgEl = $('.tool-msg');
  let warper: Warper | null = null, stream: MediaStream | null = null, raf = 0;
  const msg = (t: string) => (msgEl.textContent = t);
  const save = () => { try { localStorage.setItem(store, JSON.stringify({ quad, ...options })); } catch { /* storage blocked */ } };
  const size = () => { const [w, h] = cfg.out; const turned = options.rotate % 180 !== 0; canvas.width = turned ? h : w; canvas.height = turned ? w : h; };
  size();

  try { warper = new Warper(canvas); } catch { msg('Your browser can’t straighten video here (WebGL is turned off). Try Chrome, Edge or Safari.'); }
  cornerEditor(box, quad, () => save());

  const loop = () => { if (stream && warper) warper.render(video, quad, options); raf = requestAnimationFrame(loop); };
  const start = async () => {
    msg('');
    stream?.getTracks().forEach(t => t.stop());
    try { stream = await openCamera($<HTMLSelectElement>('[name="cam"]').value || undefined); }
    catch (e) { msg(describeMediaError(e)); return; }
    video.srcObject = stream; await video.play();
    box.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    box.classList.add('on');
    const sel = $<HTMLSelectElement>('[name="cam"]'), keep = sel.value;
    sel.innerHTML = '<option value="">Back camera or default</option>' + (await listCameras()).map(c => `<option value="${c.id}">${c.label}</option>`).join('');
    sel.value = keep;
    $('[data-act="start"]').textContent = 'Restart camera';
    cancelAnimationFrame(raf); loop();
  };

  $('[data-act="start"]').addEventListener('click', start);
  $<HTMLSelectElement>('[name="cam"]').addEventListener('change', () => { if (stream) start(); });
  root.querySelectorAll<HTMLInputElement>('[name="look"]').forEach(r => { r.checked = +r.value === options.look; r.addEventListener('change', () => { options.look = +r.value as Look; save(); }); });
  const mirror = $<HTMLInputElement>('[name="mirror"]'); mirror.checked = options.mirror;
  mirror.addEventListener('change', () => { options.mirror = mirror.checked; save(); });
  $('[data-act="rotate"]').addEventListener('click', () => { options.rotate = ((options.rotate + 90) % 360) as WarpOptions['rotate']; size(); save(); });
  $('[data-act="reset"]').addEventListener('click', () => { DEFAULT_QUAD.forEach((p, i) => (quad[i] = [...p] as [number, number])); box.querySelectorAll('.warp-h, .warp-edit').forEach(n => n.remove()); cornerEditor(box, quad, () => save()); save(); });
  $('[data-act="full"]').addEventListener('click', () => $('.wt-outbox').requestFullscreen?.().catch(() => {}));
  $('[data-act="snap"]').addEventListener('click', () => {
    if (!stream) { msg('Start the camera first.'); return; }
    canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${cfg.slug}-${Date.now()}.png`; document.body.append(a); a.click(); a.remove(); }, 'image/png');
  });

  onReady({ root, canvas, options, running: () => !!stream, msg });
}
