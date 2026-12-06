// Phone Document Camera: hold your phone over a page, drag the corners onto the paper, and get a straight, sharp page.
// Show it full screen on a call, or capture pages and download them as one PDF. Nothing is uploaded.
import { mountWarpTool } from '../shared/warp-ui';
import { recordUse } from '../shared/trial';
import { makePdf } from '../shared/pdf';

export function mount(root: HTMLElement) {
  mountWarpTool(root, {
    slug: 'document-camera', out: [1000, 1414], looks: [[0, 'Colour'], [1, 'Enhanced'], [2, 'Black & white']], defaultLook: 1,
    hint: 'Hold your camera over a page, then press Start camera.',
    actionsHtml: '<button class="btn btn-primary" data-act="capture" type="button">Capture page</button>',
    asideHtml: '<div class="dc-pages-wrap"><div class="dc-head"><b>Pages</b><span class="dc-count small">None yet</span></div><div class="dc-pages"></div><button class="btn btn-primary" data-act="pdf" type="button" disabled>Download PDF</button></div>',
  }, ({ root, canvas, running, msg }) => {
    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const pages: { url: string; jpeg: Uint8Array; width: number; height: number }[] = [];
    const list = () => {
      $('.dc-pages').innerHTML = pages.map((p, i) => `<figure class="dc-page"><img src="${p.url}" alt="Page ${i + 1}"><figcaption>${i + 1}</figcaption><button type="button" aria-label="Remove page ${i + 1}" data-rm="${i}">×</button></figure>`).join('');
      $('.dc-count').textContent = pages.length ? `${pages.length} page${pages.length > 1 ? 's' : ''}` : 'None yet';
      const pdf = $<HTMLButtonElement>('[data-act="pdf"]'); pdf.disabled = !pages.length; pdf.textContent = pages.length ? `Download PDF (${pages.length})` : 'Download PDF';
    };
    $('[data-act="capture"]').addEventListener('click', () => {
      if (!running()) { msg('Start the camera first.'); return; }
      canvas.toBlob(async b => {
        if (!b) return;
        pages.push({ url: URL.createObjectURL(b), jpeg: new Uint8Array(await b.arrayBuffer()), width: canvas.width, height: canvas.height });
        list(); root.querySelector('.wt-dst')?.animate([{ opacity: 0.3 }, { opacity: 1 }], 250);
      }, 'image/jpeg', 0.9);
    });
    $('.dc-pages').addEventListener('click', e => { const i = (e.target as HTMLElement).dataset.rm; if (i != null) { URL.revokeObjectURL(pages[+i].url); pages.splice(+i, 1); list(); } });
    $('[data-act="pdf"]').addEventListener('click', () => {
      if (!pages.length) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(makePdf(pages)); a.download = `scan-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.append(a); a.click(); a.remove();
      recordUse('document-camera');
    });
    list();
  });
}
