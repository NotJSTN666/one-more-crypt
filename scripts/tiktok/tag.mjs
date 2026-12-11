// ONEMORECRYPT.COM on every frame of every video (CLAUDE.md): centred on x 540 at y 1440 of a tall
// 1080x1920 cut (a 360x640 page at 3x), across the top of a wide one. Installed as an init script, so
// it comes back by itself after every page load. The end cards' own address line is hidden, so the
// address isn't shown twice.
//
//   import { installTag } from './tag.mjs';
//   await installTag(page or context, { wide });
export function installTag(target, { wide = false } = {}) {
  return target.addInitScript((wide) => {
    const put = () => {
      if (document.getElementById('omc-tag') || !document.body) return;
      const st = document.createElement('style');
      st.textContent = `#omc-tag { position: fixed; left: 50%; ${wide ? 'top: 5%' : 'top: 75%'}; transform: translate(-50%, -50%); z-index: 10005; white-space: nowrap;
          padding: ${wide ? '0.5vh 1.4vh' : '4px 9px 3px'}; border-radius: 4px; background: rgba(12, 7, 16, 0.78); box-shadow: 0 0 0 1px rgba(242, 193, 78, 0.35); pointer-events: none; font: ${wide ? '3.2vh' : '15px'}/1 Silkscreen, monospace; letter-spacing: ${wide ? 3 : 1.5}px; color: #f2c14e;
          text-shadow: 0 0 3px #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000, 0 0 10px rgba(0,0,0,0.8); }
        #tt-end .url, #sc-end .url { visibility: hidden; }`;
      document.head.appendChild(st);
      const d = document.createElement('div');
      d.id = 'omc-tag';
      d.textContent = 'ONEMORECRYPT.COM';
      document.body.appendChild(d);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put);
    else put();
  }, wide);
}
