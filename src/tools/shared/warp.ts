// Perspective straightening for the Overhead Hands Cam and the Phone Document Camera.
// You drag four corners onto the area you want; WebGL maps that quad onto a flat rectangle every frame.

export type Pt = [number, number];
export type Quad = [Pt, Pt, Pt, Pt];   // top-left, top-right, bottom-right, bottom-left (0–1 of the video frame)

/** Homography taking the unit square (0,0)(1,0)(1,1)(0,1) to the quad (Heckbert's closed form). Row-major 3 × 3. */
export function squareToQuad(q: Pt[]): number[] {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-12 || Math.abs(dy3) > 1e-12) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}

export function mapPoint(H: number[], u: number, v: number): Pt {
  const w = H[6] * u + H[7] * v + H[8];
  return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w];
}

export const DEFAULT_QUAD: Quad = [[0.12, 0.1], [0.88, 0.1], [0.88, 0.9], [0.12, 0.9]];

/** Look modes: 0 as shot, 1 enhanced (brighter, more contrast), 2 black & white "scan". */
export type Look = 0 | 1 | 2;
export interface WarpOptions { look: Look; rotate: 0 | 90 | 180 | 270; mirror: boolean }

const VERT = `attribute vec2 p; varying vec2 uv; void main() { uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `precision highp float;
varying vec2 uv; uniform sampler2D tex; uniform mat3 H; uniform int look; uniform int rot; uniform bool mirror;
void main() {
  vec2 o = uv;
  if (mirror) o.x = 1.0 - o.x;
  if (rot == 1) o = vec2(o.y, 1.0 - o.x); else if (rot == 2) o = vec2(1.0 - o.x, 1.0 - o.y); else if (rot == 3) o = vec2(1.0 - o.y, o.x);
  vec3 s = H * vec3(o, 1.0);
  vec2 t = s.xy / s.z;
  if (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 c = texture2D(tex, t).rgb;
  if (look == 1) { c = clamp((c - 0.5) * 1.25 + 0.56, 0.0, 1.0); }
  else if (look == 2) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); l = smoothstep(0.38, 0.72, l); c = vec3(l); }
  gl_FragColor = vec4(c, 1.0);
}`;

/** Draws the straightened view of a video onto a canvas with WebGL. */
export class Warper {
  private gl: WebGLRenderingContext;
  private loc: { H: WebGLUniformLocation; look: WebGLUniformLocation; rot: WebGLUniformLocation; mirror: WebGLUniformLocation };

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) throw new Error('webgl');
    this.gl = gl;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const u = (n: string) => gl.getUniformLocation(prog, n)!;
    this.loc = { H: u('H'), look: u('look'), rot: u('rot'), mirror: u('mirror') };
  }

  render(video: HTMLVideoElement, quad: Quad, o: WarpOptions) {
    const gl = this.gl;
    if (!video.videoWidth) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    const H = squareToQuad(quad);
    // WebGL matrices are column-major.
    gl.uniformMatrix3fv(this.loc.H, false, [H[0], H[3], H[6], H[1], H[4], H[7], H[2], H[5], H[8]]);
    gl.uniform1i(this.loc.look, o.look);
    gl.uniform1i(this.loc.rot, o.rotate / 90);
    gl.uniform1i(this.loc.mirror, o.mirror ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/** Four draggable corner handles over the camera preview. Calls onChange with the new quad while dragging. */
export function cornerEditor(box: HTMLElement, quad: Quad, onChange: (q: Quad) => void) {
  box.insertAdjacentHTML('beforeend', `<svg class="warp-edit" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><polygon class="warp-poly" /></svg>`);
  const poly = box.querySelector<SVGPolygonElement>('.warp-poly')!;
  const handles = quad.map((_, i) => {
    const h = document.createElement('button');
    h.type = 'button'; h.className = 'warp-h'; h.setAttribute('aria-label', ['Top left', 'Top right', 'Bottom right', 'Bottom left'][i] + ' corner');
    box.append(h);
    return h;
  });
  const draw = () => {
    poly.setAttribute('points', quad.map(p => p.join(',')).join(' '));
    handles.forEach((h, i) => { h.style.left = `${quad[i][0] * 100}%`; h.style.top = `${quad[i][1] * 100}%`; });
  };
  handles.forEach((h, i) => {
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => {
        const r = box.getBoundingClientRect();
        quad[i] = [Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))];
        draw(); onChange(quad);
      };
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
    });
    // Arrow keys nudge a focused corner.
    h.addEventListener('keydown', e => {
      const d = ({ ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] } as Record<string, number[]>)[e.key];
      if (!d) return; e.preventDefault();
      quad[i] = [Math.min(1, Math.max(0, quad[i][0] + d[0])), Math.min(1, Math.max(0, quad[i][1] + d[1]))]; draw(); onChange(quad);
    });
  });
  draw();
  return { set(q: Quad) { q.forEach((p, i) => (quad[i] = [...p] as Pt)); draw(); onChange(quad); } };
}

/** Open a camera, preferring the back camera on phones (it faces the desk or page). */
export async function openCamera(deviceId?: string) {
  return navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
}

export async function listCameras() {
  const devs = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) || [];
  return devs.filter(d => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` }));
}
