// @ts-nocheck — ported verbatim from the approved prototype: HTML templates for each tool preview.
// Each preview is a 440 × 264 scene, scaled to fit its card by fit.ts.
import type { Tool } from '../data/tools';

const px = (id: string) => `/img/px-${id}.jpg`;
const pxCut = (id: string) => `/img/px-${id}-cut.png`;
const IMG = { p: '', cut: '', room: '/img/room.jpg' };

/* ---------- Preview kit ---------- */

const win = (title, right, body, style = '') => `<div class="w" style="${style}"><div class="wb"><i></i><i></i><i></i><span>${title}</span><em>${right}</em></div><div class="wc">${body}</div></div>`;
const img = (u, s) => `<div class="img" style="background-image:url('${u}');${s}"></div>`;
const cut = s => `<img src="${IMG.cut}" alt="" style="position:absolute;object-fit:cover;${s}">`;
const fl = (h, s) => `<div class="fl" style="${s}">${h}</div>`;
const wave = (s, n, f, c = '') => `<div class="wave ${c}" style="${s}">${Array.from({ length: n }, (_, i) => `<i style="height:${Math.max(6, f(i))}%"></i>`).join('')}</div>`;
const sine = i => 25 + Math.abs(Math.sin(i * .55)) * 60 + (i * 7 % 11);
const corners = (l, t, w, h) => [['left', 'top', '2px 0 0 2px'], ['right', 'top', '2px 2px 0 0'], ['left', 'bottom', '0 0 2px 2px'], ['right', 'bottom', '0 2px 2px 0']]
  .map(([x, y, bw]) => `<span class="corner" style="${x}:${x === 'left' ? l : 396 - l - w}px;${y}:${y === 'top' ? t : 999}px;border-width:${bw}"></span>`).join('');
const frame = (l, t, w, h, c = '#3DD463') => `<span style="position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;border:1.5px solid ${c};border-radius:6px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></span>`;
const ico = {
  check: '<svg width="11" viewBox="0 0 24 24" fill="none" stroke="#1EA73F" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>',
  spark: '<svg width="11" viewBox="0 0 24 24" fill="#7C5CFF"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>',
  lock: '<svg width="11" viewBox="0 0 24 24" fill="none" stroke="#17201A" stroke-width="2.4"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};

const PV = {
  'screen-recorder': () => win('Recording', '<span class="rec"></span>00:42', `
    <div style="position:absolute;inset:10px 10px 44px;border-radius:6px;background:#F4F6F5;padding:14px 16px;color:#17201A">
      <div style="font-size:12px;font-weight:600">Q3 product review</div>
      <div style="display:flex;gap:8px;margin-top:10px;align-items:flex-end;height:64px">${[40, 62, 50, 78, 90, 70].map(h => `<i style="flex:1;height:${h}%;background:${h > 75 ? '#1EA73F' : '#C9D6CE'};border-radius:3px"></i>`).join('')}</div>
      <div style="height:5px;width:70%;background:#DDE3DF;border-radius:3px;margin-top:12px"></div><div style="height:5px;width:52%;background:#DDE3DF;border-radius:3px;margin-top:6px"></div></div>
    <div style="position:absolute;left:18px;bottom:52px;width:74px;height:74px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 3px #1EA73F,0 8px 20px rgba(0,0,0,.4)">${img(IMG.p, 'inset:0;background-size:300%;background-position:12% 38%')}</div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:40px;display:flex;align-items:center;justify-content:center;gap:10px;border-top:1px solid rgba(255,255,255,.06)"><span class="pill">Screen + camera</span><span style="width:22px;height:22px;border-radius:50%;background:#E5484D;display:grid;place-items:center"><i style="width:8px;height:8px;background:#fff;border-radius:2px"></i></span><span class="pill">Mic on</span></div>`)
    + fl(`${ico.check}Saved to this device <small>· 1080p</small>`, 'right:30px;top:12px'),

  teleprompter: () => win('Teleprompter', 'Speed 1.2×', `
    <div style="position:absolute;left:50%;top:8px;transform:translateX(-50%);display:flex;align-items:center;gap:5px;font-size:9px;color:#8A948E"><i style="width:6px;height:6px;border-radius:50%;background:#3DD463"></i>Camera here</div>
    <div style="position:absolute;inset:28px 30px 0;font-size:17px;line-height:1.55;color:#4C5650;text-align:center">Thanks for having me today.<br><span style="color:#fff;background:rgba(61,212,99,.16);padding:1px 6px;border-radius:4px">I’ve spent four years building</span><br>products for small teams, and<br>what I enjoy most is talking…</div>
    <div style="position:absolute;left:0;right:0;top:56px;height:60px;background:linear-gradient(#0F1311,transparent)"></div>`)
    + fl(`<span class="dot"></span>Scrolls as you speak`, 'right:30px;bottom:22px'),

  'video-message': () => win('New video message', '', `
    ${img(IMG.p, 'left:10px;top:10px;width:230px;bottom:10px;border-radius:6px')}<span class="tagd" style="left:18px;top:18px">● REC 00:18</span>
    <div class="side" style="width:146px"><span class="lbl">Share</span><div style="height:26px;border-radius:6px;background:rgba(255,255,255,.06);display:flex;align-items:center;padding:0 8px;font-family:var(--mono);font-size:9px;color:#C9D1CC">eazycam.app/v/k3x9</div><span class="gbtn">Copy link</span><span class="lbl" style="margin-top:6px">Viewers</span><div class="row"><span>Rahul K.</span><b>Watched</b></div><div class="row"><span>Ananya M.</span><b>2 min ago</b></div></div>`)
    + fl(`${ico.check}Link copied`, 'right:34px;bottom:20px'),

  'multi-angle': () => win('Multi-angle', '<span class="rec"></span>3 cameras', `
    ${img(IMG.p, 'left:10px;top:10px;width:244px;height:150px;border-radius:6px')}<span class="tagd" style="left:16px;top:140px">Laptop camera</span>
    ${img(px('6325952'), 'left:262px;top:10px;width:124px;height:71px;border-radius:6px')}<span class="tagd" style="left:266px;top:62px">Phone 1 · Eazycam</span>
    ${img(px('5641832'), 'left:262px;top:89px;width:124px;height:71px;border-radius:6px')}<span class="tagd" style="left:266px;top:141px">Phone 2 · overhead</span>
    ${[0, 1, 2].map(r => `<div style="position:absolute;left:10px;right:10px;top:${170 + r * 11}px;height:7px;border-radius:3px;background:${['#3DD463', '#5BA8F5', '#F5A524'][r]};opacity:.75"></div>`).join('')}
    <span style="position:absolute;left:160px;top:164px;width:1.5px;height:40px;background:#fff"></span>`)
    + fl(`${ico.check}3 angles in sync`, 'right:30px;top:12px'),

  'overhead-cam': () => win('Overhead cam', 'Phone · pointing down', `
    ${img(px('5641832'), 'inset:0')}
    <span style="position:absolute;left:70px;top:22px;width:250px;height:160px;border:2px solid #3DD463;border-radius:4px;transform:perspective(500px) rotateX(14deg) rotateZ(-3deg);box-shadow:0 0 0 999px rgba(0,0,0,.4)"></span>`)
    + fl(`${ico.check}Straightened <small>· top-down view</small>`, 'left:34px;bottom:22px'),

  'slides-presenter': () => win('Present', '<span class="rec"></span>Live', `
    <div style="position:absolute;inset:10px;border-radius:6px;background:linear-gradient(135deg,#0B5E25,#1EA73F);padding:18px 20px;color:#fff;overflow:hidden">
      <div style="font-size:9px;opacity:.75;letter-spacing:.1em">ROADMAP · Q3</div><div style="font-size:20px;font-weight:600;letter-spacing:-.02em;margin-top:6px;line-height:1.15">Three things we’re<br>shipping next</div>
      <div style="margin-top:14px;display:grid;gap:6px;font-size:10px;opacity:.9"><span>01 · Faster sync</span><span>02 · New editor</span><span>03 · Team spaces</span></div></div>
    <div style="position:absolute;right:24px;bottom:24px;width:150px;height:100px;border-radius:10px;overflow:hidden;box-shadow:0 0 0 2px #fff,0 12px 28px rgba(0,0,0,.4)">${img(IMG.p, 'inset:0;background-size:190%;background-position:55% 25%')}</div>`)
    + fl(`<span class="dot"></span>You, over your slides`, 'left:34px;bottom:22px'),

  'podcast-recorder': () => win('Episode 12 · Recording', '<span class="rec"></span>34:10', `
    ${img(IMG.p, 'left:10px;top:10px;width:184px;height:118px;border-radius:6px')}
    ${img(px('9897984'), 'left:202px;top:10px;width:184px;height:118px;border-radius:6px')}
    <span class="tagd" style="left:16px;top:108px">You · local 4K</span><span class="tagd" style="left:208px;top:108px">Rahul · local 1080p</span>
    ${wave('left:10px;right:10px;top:138px;height:28px', 70, sine, 'g')}${wave('left:10px;right:10px;top:172px;height:28px', 70, i => (i % 17 < 9 ? sine(i + 9) : 8))}`)
    + fl(`${ico.check}Each track saved in full quality`, 'right:30px;top:12px'),

  'background-blur': () => win('Background', '', `
    ${img(IMG.room, 'inset:0;filter:blur(7px) brightness(.9);transform:scale(1.1)')}${cut('left:20px;top:6px;width:300px;height:200px;object-position:60% 0')}
    <div style="position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:4px;padding:4px;border-radius:99px;background:rgba(15,19,17,.85)"><span class="pill">None</span><span class="pill on">Blur</span><span class="pill">Replace</span></div>`)
    + fl(`Blur strength <span class="sl" style="width:60px;display:inline-block;background:#E4E8E6"><i style="width:75%"></i></span>`, 'right:30px;top:12px'),

  'background-maker': () => win('Background maker', '1920 × 1080', `
    <div style="position:absolute;left:10px;top:10px;width:248px;height:140px;border-radius:6px;background:radial-gradient(120% 120% at 80% 0%,#2FA85A,#0B3A1C 60%,#07170D);overflow:hidden">
      <div style="position:absolute;left:16px;top:14px;font-weight:700;color:#fff;font-size:13px;letter-spacing:-.02em">acme<span style="color:#7BE08F">.</span></div>
      <div style="position:absolute;left:16px;bottom:14px;color:#fff"><div style="font-size:12px;font-weight:600">Priya Sharma</div><div style="font-size:9px;opacity:.7">Head of Design</div></div>
      <div style="position:absolute;right:-30px;top:-30px;width:140px;height:140px;border-radius:50%;border:1px solid rgba(255,255,255,.15)"></div></div>
    <div class="side"><span class="lbl">Templates</span>${['linear-gradient(135deg,#F6F1E8,#E6D9C3)', 'linear-gradient(135deg,#1A2A44,#0E1420)', 'linear-gradient(135deg,#F4C9CF,#FBEAEC)'].map(g => `<div style="height:30px;border-radius:5px;background:${g}"></div>`).join('')}<span class="gbtn" style="margin-top:auto">Download</span></div>
    <div style="position:absolute;left:10px;top:158px;display:flex;gap:6px"><span class="pill on">Zoom</span><span class="pill">Teams</span><span class="pill">Meet</span></div>`)
    + fl(`${ico.check}Sized for Zoom, Teams & Meet`, 'right:30px;top:12px'),

  'ai-headshot': () => win('AI headshots', `${ico.spark} 3 styles`, `
    <div style="position:absolute;left:10px;top:10px;width:96px;height:120px;border-radius:6px;overflow:hidden">${img(IMG.p, 'inset:0;background-size:300%;background-position:24% 37%')}</div><span class="tagd" style="left:16px;top:112px">Your selfie</span>
    <svg style="position:absolute;left:112px;top:62px" width="22" viewBox="0 0 22 10"><path d="M0 5h18M14 1l4 4-4 4" stroke="#6F7A74" fill="none" stroke-width="1.5"/></svg>
    ${[['linear-gradient(#D9DDE0,#9AA3A9)', 'Corporate'], [`url('${IMG.room}') center/cover`, 'Office'], ['linear-gradient(160deg,#F2C98E,#C9723D)', 'Warm studio']].map(([bg, n], i) => `
      <div style="position:absolute;left:${140 + i * 84}px;top:10px;width:78px;height:120px;border-radius:6px;overflow:hidden;background:${bg}">${i === 1 ? '<div style="position:absolute;inset:0;backdrop-filter:blur(3px)"></div>' : ''}<img src="${IMG.cut}" alt="" style="position:absolute;left:-90px;top:-58px;width:390px;height:260px;object-fit:cover;filter:${['saturate(.9) contrast(1.05)', 'none', 'saturate(1.1) sepia(.12)'][i]}"></div><span class="tagd" style="left:${144 + i * 84}px;top:112px">${n}</span>`).join('')}
    <div style="position:absolute;left:10px;top:142px;display:flex;gap:6px;flex-wrap:wrap;width:376px"><span class="pill on">Corporate</span><span class="pill">Studio</span><span class="pill">Outdoor</span><span class="pill">LinkedIn</span><span class="pill">Creative</span></div>`)
    + fl(`${ico.spark}Generated from 1 selfie`, 'right:30px;bottom:22px'),

  'eye-contact': () => win('Eye contact', '', `
    ${img(IMG.p, 'inset:0;background-position:50% 35%')}
    <span style="position:absolute;left:178px;top:36px;width:84px;height:24px;border:1.5px solid #3DD463;border-radius:13px"></span>
    <div style="position:absolute;left:12px;bottom:14px;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(15,19,17,.85)"><span style="width:26px;height:14px;border-radius:7px;background:#1EA73F;position:relative"><i style="position:absolute;right:2px;top:2px;width:10px;height:10px;border-radius:50%;background:#fff"></i></span>Eye contact on</div>`)
    + fl(`Looking at camera <b>96%</b>`, 'right:30px;top:12px'),

  'auto-framing': () => win('Auto-framing', 'Following you', `
    ${img(IMG.room, 'inset:0')}${cut('left:120px;top:20px;width:270px;height:180px;object-position:60% 0')}
    ${frame(190, 24, 170, 120)}
    <div style="position:absolute;left:12px;top:12px;width:100px;height:62px;border-radius:5px;overflow:hidden;box-shadow:0 0 0 1.5px #fff">${img(IMG.p, 'inset:0;background-size:170%;background-position:50% 30%')}</div><span class="tagd" style="left:16px;top:80px">Output</span>`)
    + fl(`${ico.check}Keeps you centred`, 'left:34px;bottom:22px'),

  'ring-light': () => win('Ring light', 'Full screen', `
    ${img(IMG.p, 'left:0;top:0;bottom:0;right:128px;background-position:38% 40%')}
    <div class="side" style="background:rgba(15,19,17,.92)"><span class="lbl">Brightness</span><div class="sl"><i style="width:80%"></i></div><span class="lbl" style="margin-top:6px">Warmth</span><div class="sl" style="background:linear-gradient(90deg,#BFD8FF,#FFE0A8)"><i style="width:62%;background:transparent"></i></div><div class="row" style="margin-top:8px"><span>Colour</span><b>4200 K</b></div><div class="row"><span>Shape</span><b>Ring</b></div></div>`)
    + fl(`☀ Soft, even light on your face`, 'left:34px;bottom:22px'),

  'interview-coach': () => win('Interview practice', 'Question 3 of 8', `
    ${img(IMG.p, 'left:10px;top:34px;width:236px;bottom:10px;border-radius:6px;background-position:50% 35%')}
    <div style="position:absolute;left:10px;top:8px;font-size:11px;color:#EEF2EF">“Tell me about a project you’re proud of.”</div>
    <div class="side" style="top:34px">${[['Eye contact', '82%', 82], ['Pace', '142 wpm', 64], ['Filler words', '4', 30]].map(([k, v, w]) => `<div><div class="row"><span>${k}</span><b>${v}</b></div><div class="sl" style="margin-top:5px"><i style="width:${w}%;"></i></div></div>`).join('')}<div style="margin-top:4px;font-size:9.5px;color:#9AA59F;line-height:1.4">Tip: pause instead of saying “basically”.</div></div>`)
    + fl(`Score <b>8.2</b><small>/10</small>`, 'left:34px;bottom:22px'),

  'auto-subtitles': () => win('Subtitles', 'Hinglish · auto', `
    ${img(IMG.p, 'left:10px;top:10px;width:236px;height:150px;border-radius:6px')}<div class="cap" style="left:128px;top:128px;font-size:10px">Aaj hum dekhenge <b>how</b> to set up</div>
    <div class="side">${[['0:04', 'Namaste everyone, welcome back'], ['0:07', 'Aaj hum dekhenge how to set up'], ['0:11', 'a home studio under ₹2,000']].map(([t, s], i) => `<div style="font-size:9.5px;color:${i === 1 ? '#fff' : '#7D8782'}"><span style="font-family:var(--mono);color:#6F7A74">${t}</span><br>${s}</div>`).join('')}</div>
    ${wave('left:10px;width:236px;top:168px;height:30px', 50, sine)}<span style="position:absolute;left:100px;top:164px;width:1.5px;height:38px;background:#3DD463"></span>`)
    + fl(`${ico.check}SRT ready`, 'right:30px;bottom:22px'),

  'caption-styles': () => win('Animated captions', '9:16', `
    <div style="position:absolute;left:24px;top:10px;width:118px;height:210px;border-radius:10px;overflow:hidden">${img(IMG.p, 'inset:0;background-size:auto 100%;background-position:52% 0')}
      <div style="position:absolute;left:0;right:0;top:118px;text-align:center;font-weight:800;font-size:15px;line-height:1.1;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6);letter-spacing:-.01em">THIS IS<br><span style="background:#F5D90A;color:#111;padding:0 4px;border-radius:3px">HOW</span> I DO IT</div></div>
    <div style="position:absolute;left:162px;top:16px;right:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px">${[['Bold pop', '#F5D90A'], ['Clean', '#fff'], ['Neon', '#3DD463'], ['Karaoke', '#5BA8F5']].map(([n, c], i) => `<div style="height:60px;border-radius:7px;background:#1A1F1C;display:grid;place-items:center;box-shadow:${i === 0 ? '0 0 0 1.5px #3DD463' : 'none'}"><div style="text-align:center"><b style="font-size:13px;font-weight:800;color:${c}">Aa</b><div style="font-size:9px;color:#8A948E">${n}</div></div></div>`).join('')}</div>`)
    + fl(`Word-by-word highlight`, 'right:30px;bottom:22px'),

  'silence-remover': () => win('Silence remover', '6 cuts', `
    ${wave('left:12px;right:12px;top:30px;height:90px', 84, i => (i % 21 > 15 ? 5 : sine(i)))}
    ${[16, 37, 58, 79].map(x => `<span style="position:absolute;top:24px;height:102px;left:${12 + x * 4.38}px;width:24px;background:repeating-linear-gradient(45deg,rgba(229,72,77,.22) 0 3px,transparent 3px 7px);border:1px solid rgba(229,72,77,.5);border-radius:4px"></span>`).join('')}
    <div style="position:absolute;left:12px;right:12px;top:140px;display:flex;gap:2px">${Array.from({ length: 9 }, (_, i) => `<div style="flex:1;height:34px;border-radius:4px;background:url('${IMG.p}') ${i * 12}% 40%/400%"></div>`).join('')}</div>`)
    + fl(`<b>−1:42</b> of silence removed`, 'right:30px;bottom:22px'),

  'voice-enhancer': () => win('Voice enhancer', '', `
    <span class="lbl" style="position:absolute;left:14px;top:14px">Before</span>${wave('left:14px;right:14px;top:30px;height:60px', 90, i => 30 + (i * 37 % 45))}
    <span class="lbl" style="position:absolute;left:14px;top:104px;color:#3DD463">After</span>${wave('left:14px;right:14px;top:120px;height:60px', 90, i => (i % 22 < 13 ? sine(i) : 5), 'g')}`)
    + fl(`${ico.check}Fan and echo removed`, 'right:30px;top:12px'),

  'video-compressor': () => win('Compress video', '', `
    <div style="position:absolute;left:14px;top:16px;width:130px;height:84px;border-radius:7px;overflow:hidden">${img(IMG.p, 'inset:0')}</div>
    <div style="position:absolute;left:160px;top:18px"><div style="font-size:11px;color:#C9D1CC">interview.mp4</div><div style="font-size:11px;color:#6F7A74;text-decoration:line-through;margin-top:6px">48.2 MB</div><div style="font-size:30px;font-weight:600;letter-spacing:-.03em;color:#3DD463;line-height:1.1">9.6 MB</div></div>
    <div style="position:absolute;left:14px;right:14px;top:114px"><div class="sl"><i style="width:100%"></i></div></div>
    <div style="position:absolute;left:14px;top:132px;display:flex;gap:6px"><span class="pill on">WhatsApp</span><span class="pill">Discord · 10 MB</span><span class="pill">Email · 25 MB</span></div>`)
    + fl(`${ico.check}80% smaller, same 1080p`, 'right:30px;bottom:22px'),

  'video-converter': () => win('Trim & convert', 'clip.mp4', `
    ${img(IMG.p, 'left:60px;right:60px;top:10px;height:118px;border-radius:6px')}
    <div style="position:absolute;left:12px;right:12px;top:140px;height:36px;display:flex;gap:2px">${Array.from({ length: 10 }, (_, i) => `<div style="flex:1;border-radius:3px;background:url('${IMG.p}') ${i * 11}% 40%/400%;opacity:${i < 2 || i > 7 ? .35 : 1}"></div>`).join('')}</div>
    <span style="position:absolute;left:84px;top:136px;width:236px;height:44px;border:2px solid #F5D90A;border-radius:5px"></span>
    <div style="position:absolute;left:12px;top:188px;display:flex;gap:6px"><span class="pill">MP4</span><span class="pill on">GIF</span><span class="pill">WebM</span><span class="pill">MOV</span></div>`)
    + fl(`0:04 → 0:12 <small>· 8 s GIF</small>`, 'right:30px;top:12px'),

  'transcript-summary': () => win('Meeting notes', `${ico.spark} Summary`, `
    <div style="position:absolute;left:12px;top:12px;width:180px;display:grid;gap:8px;font-size:9.5px;color:#9AA59F">${[['Priya', 'Let’s lock the launch for the 18th.'], ['Rahul', 'QA needs two more days on Android.'], ['Priya', 'Okay, then the 20th. I’ll tell sales.']].map(([w, s]) => `<div><b style="color:#EEF2EF;font-weight:500">${w}</b> <span style="font-family:var(--mono);color:#6F7A74">0:${Math.floor(10 + w.length * 3)}</span><br>${s}</div>`).join('')}</div>
    <div style="position:absolute;left:204px;top:10px;right:10px;bottom:10px;border-radius:7px;background:#F4F6F5;color:#17201A;padding:12px"><div style="font-size:11px;font-weight:600">Summary</div><div style="font-size:9.5px;margin-top:6px;color:#4B5650;line-height:1.5">Launch moved to the 20th so QA can finish Android testing.</div><div style="font-size:11px;font-weight:600;margin-top:10px">Action items</div><div style="font-size:9.5px;margin-top:4px;color:#4B5650;line-height:1.6">☐ Rahul · finish Android QA<br>☐ Priya · update sales team</div></div>`)
    + fl(`${ico.check}Notes in 20 seconds`, 'left:34px;bottom:22px'),

  'photo-bg-remover': () => win('Remove background', 'portrait.jpg', `
    <div class="chk" style="position:absolute;inset:0"></div>${img(IMG.p, 'inset:0;clip-path:inset(0 60% 0 0)')}${cut('left:0;top:0;width:396px;height:240px;clip-path:inset(0 0 0 40%)')}
    <span style="position:absolute;left:158px;top:0;bottom:0;width:2px;background:#fff"></span><span style="position:absolute;left:148px;top:90px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.3)"></span>`)
    + fl(`${ico.check}Transparent PNG`, 'right:30px;bottom:22px'),

  'video-bg-remover': () => win('Video background', '00:06 / 00:24', `
    <div class="chk" style="position:absolute;left:10px;right:10px;top:10px;height:150px;border-radius:6px"></div>${cut('left:40px;top:10px;width:316px;height:150px;object-position:62% 0')}
    <div style="position:absolute;left:10px;right:10px;top:170px;height:30px;display:flex;gap:2px">${Array.from({ length: 12 }, (_, i) => `<div class="chk" style="flex:1;border-radius:3px;position:relative;overflow:hidden"><img src="${IMG.cut}" alt="" style="position:absolute;left:-30%;width:200%;top:0;height:100%;object-fit:cover;object-position:${55 + i}% 0"></div>`).join('')}</div><span style="position:absolute;left:110px;top:166px;width:1.5px;height:38px;background:#3DD463"></span>`)
    + fl(`No green screen needed`, 'right:30px;top:12px'),

  'shorts-clipper': () => win('Long video → Shorts', `${ico.spark} 3 clips`, `
    <div style="position:absolute;left:12px;right:12px;top:14px;height:24px;border-radius:5px;background:#1A1F1C;overflow:hidden">${[[8, 14], [41, 12], [70, 16]].map(([l, w], i) => `<span style="position:absolute;left:${l}%;width:${w}%;top:0;bottom:0;background:rgba(61,212,99,.35);border-left:2px solid #3DD463"><b style="position:absolute;left:4px;top:5px;font-size:9px;color:#fff;font-weight:600">${i + 1}</b></span>`).join('')}</div>
    <div style="position:absolute;left:12px;top:44px;font-size:9px;color:#6F7A74">Podcast ep. 12 · 48:20</div>
    ${[92, 87, 81].map((s, i) => `<div style="position:absolute;left:${40 + i * 112}px;top:62px;width:90px;height:150px;border-radius:8px;overflow:hidden">${img(IMG.p, `inset:0;background-size:auto 100%;background-position:${50 + i * 2}% 0`)}<span style="position:absolute;left:0;right:0;bottom:22px;text-align:center;font-weight:800;font-size:10px;color:#fff;text-shadow:0 1px 4px #000">${['THE ONE TIP', 'NOBODY TELLS', 'TRY THIS'][i]}</span><span style="position:absolute;left:6px;top:6px;font-size:9px;font-weight:600;background:#1EA73F;color:#fff;padding:2px 5px;border-radius:4px">${s}</span></div>`).join('')}`)
    + fl(`Ranked by hook strength`, 'right:30px;bottom:22px'),

  'auto-reframe': () => win('Reframe 9:16', 'Tracking faces', `
    ${img(IMG.p, 'left:10px;top:10px;width:270px;height:180px;border-radius:6px')}${frame(52, 10, 101, 180)}
    <div style="position:absolute;left:300px;top:10px;width:86px;height:153px;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1.5px #fff">${img(IMG.p, 'inset:0;background-size:auto 100%;background-position:15% 0')}</div><span class="tagd" style="left:306px;top:170px">Vertical</span>`)
    + fl(`${ico.check}Face kept in frame`, 'left:34px;bottom:22px'),

  'thumbnail-maker': () => win('Thumbnail', '1280 × 720', `
    <div style="position:absolute;left:10px;top:10px;right:10px;height:204px;border-radius:6px;overflow:hidden;background:linear-gradient(120deg,#F5D90A,#F59E0B)">
      <div style="position:absolute;left:16px;top:28px;font-weight:900;font-size:36px;line-height:.95;color:#111;letter-spacing:-.03em">I TRIED<br>IT FOR<br><span style="color:#fff;background:#E5484D;padding:0 6px">30 DAYS</span></div>
      <img src="${IMG.cut}" alt="" style="position:absolute;right:-50px;bottom:-10px;width:300px;height:200px;object-fit:cover;object-position:62% 0;filter:drop-shadow(0 0 0 #fff) drop-shadow(4px 0 0 #fff) drop-shadow(-4px 0 0 #fff) drop-shadow(0 -4px 0 #fff)"></div>`)
    + fl(`${ico.check}Cut-out added`, 'left:34px;bottom:22px'),

  'reaction-maker': () => win('Reaction', 'Split layout', `
    ${img(IMG.room, 'left:10px;top:10px;width:184px;height:150px;border-radius:6px')}<span class="tagd" style="left:16px;top:140px">Clip</span>
    ${img(IMG.p, 'left:202px;top:10px;width:184px;height:150px;border-radius:6px')}<span class="tagd" style="left:208px;top:140px">You</span>
    <div style="position:absolute;left:10px;top:170px;display:flex;gap:6px"><span class="pill on">Side by side</span><span class="pill">Corner</span><span class="pill">Top / bottom</span></div>`)
    + fl(`Synced to the clip`, 'right:30px;top:12px'),

  'obs-overlays': () => win('Overlay · browser source', '', `
    ${img(IMG.p, 'inset:0')}
    <span style="position:absolute;left:12px;top:12px;background:#E5484D;color:#fff;font-size:9px;font-weight:700;padding:3px 7px;border-radius:4px;letter-spacing:.06em">LIVE</span>
    <div style="position:absolute;left:16px;bottom:26px;display:flex;overflow:hidden;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.4)"><span style="width:6px;background:#1EA73F"></span><div style="background:#fff;color:#17201A;padding:7px 12px"><div style="font-size:12px;font-weight:700">Kabir Plays</div><div style="font-size:9px;color:#4B5650">Ranked grind · day 42</div></div></div>`)
    + fl(`Add to OBS as a browser source`, 'right:30px;top:12px'),

  'name-tag': () => win('Zoom Meeting', 'Camera: Eazycam', `
    ${img(IMG.p, 'left:10px;top:10px;width:250px;bottom:10px;border-radius:6px')}
    <div style="position:absolute;left:20px;bottom:26px;display:flex;gap:8px;align-items:center;background:rgba(255,255,255,.95);color:#17201A;padding:6px 10px 6px 6px;border-radius:8px"><span style="width:24px;height:24px;border-radius:6px;background:#17201A;color:#7BE08F;display:grid;place-items:center;font-weight:700;font-size:11px">a.</span><div><div style="font-size:11px;font-weight:700">Priya Sharma</div><div style="font-size:9px;color:#4B5650">Head of Design · Acme</div></div></div>
    <div style="position:absolute;left:268px;top:10px;right:10px;display:grid;gap:8px">${['RK', 'AM'].map((n, i) => `<div style="height:70px;border-radius:6px;background:#1E2420;display:grid;place-items:center"><span style="width:32px;height:32px;border-radius:50%;background:${['#3B6EA5', '#A5603B'][i]};display:grid;place-items:center;color:#fff;font-size:11px">${n}</span></div>`).join('')}</div>`)
    + fl(`${ico.check}Shows in every call app`, 'right:30px;bottom:22px'),

  'live-captions': () => win('Google Meet', 'Camera: Eazycam', `
    ${img(IMG.p, 'left:10px;top:10px;right:10px;bottom:10px;border-radius:6px')}
    <div class="cap" style="left:198px;bottom:24px;font-size:12px;padding:6px 12px">Toh next slide pe <b>chalte</b> hain</div>`)
    + fl(`<span class="dot"></span>Live captions · Hinglish`, 'right:30px;top:12px'),

  'scene-switcher': () => win('Scenes', '', `
    <div style="position:absolute;left:10px;top:10px;width:250px;height:190px;border-radius:6px;background:radial-gradient(120% 100% at 80% 0%,#1EA73F,#0B3A1C 55%,#07170D);display:grid;place-items:center;text-align:center;color:#fff"><div><div style="font-size:10px;letter-spacing:.2em;opacity:.8">STARTING SOON</div><div style="font-size:42px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums">04:59</div><div style="font-size:10px;opacity:.7">Live Q&amp;A with Priya</div></div></div>
    <div class="side">${['Starting soon', 'Live', 'Be right back', 'Ending'].map((s, i) => `<div style="height:34px;border-radius:6px;background:${i === 0 ? 'rgba(61,212,99,.14)' : 'rgba(255,255,255,.05)'};box-shadow:${i === 0 ? 'inset 0 0 0 1px #3DD463' : 'none'};display:flex;align-items:center;padding:0 8px;font-size:10px;color:${i === 0 ? '#fff' : '#9AA59F'}">${s}</div>`).join('')}</div>`)
    + fl(`Switch with one key`, 'left:34px;bottom:22px'),

  'document-camera': () => win('Teams meeting', 'Sharing: document', `
    ${img(px('346807'), 'left:10px;top:10px;width:262px;bottom:10px;border-radius:6px;background-position:50% 60%')}<span style="position:absolute;left:44px;top:26px;width:190px;height:150px;border:2px solid #3DD463;border-radius:4px;transform:perspective(400px) rotateX(10deg) rotateZ(-2deg)"></span>
    <div style="position:absolute;left:280px;top:10px;right:10px;height:76px;border-radius:6px;overflow:hidden">${img(IMG.p, 'inset:0')}</div><span class="tagd" style="left:284px;top:68px">You</span>`)
    + fl(`${ico.check}Straightened from your phone`, 'right:30px;bottom:22px'),
};
// Different people across previews. Each tool names who appears in it; tools that need a cut-out use someone with one.


export function previewHtml(t: Tool): string {
  const id = t.who || '7606041';
  IMG.p = px(id); IMG.cut = pxCut(id);
  return `<div class="pv" data-c="${t.cat}">${PV[t.slug]()}</div>`;
}
