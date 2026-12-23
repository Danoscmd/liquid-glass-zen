/**
 * liquid-glass-zen v1.0.0
 * Веб-компонент с оптическим преломлением и фаской на базе SDF-карты смещения.
 * Автор: zenkibb | Лицензия: MIT
 */
class LiquidGlassZen extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._uid = 'lgz-' + Math.random().toString(36).slice(2, 9);
  }

  static get observedAttributes() {
    return ['refraction', 'bezel', 'blur', 'radius'];
  }

  connectedCallback() {
    this._render();
    requestAnimationFrame(() => this._updateLensMap());
    this._resizeObserver = new ResizeObserver(() => this._updateLensMap());
    this._resizeObserver.observe(this);
  }

  disconnectedCallback() {
    if (this._resizeObserver) this._resizeObserver.disconnect();
  }

  attributeChangedCallback() {
    if (this.shadowRoot && this.shadowRoot.innerHTML) {
      this._render();
      this._updateLensMap();
    }
  }

  _updateLensMap() {
    const rect = this.getBoundingClientRect();
    const w = Math.max(10, Math.round(rect.width));
    const h = Math.max(10, Math.round(rect.height));

    const radius = Math.min(parseFloat(this.getAttribute('radius') || '36'), w / 2, h / 2);
    const bezel = Math.min(parseFloat(this.getAttribute('bezel') || '30'), w / 2, h / 2);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;

    const halfW = w / 2;
    const halfH = h / 2;
    const innerW = halfW - radius;
    const innerH = halfH - radius;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = Math.abs(x - halfW) - innerW;
        const dy = Math.abs(y - halfH) - innerH;
        const outsideDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
        const insideDist = Math.min(Math.max(dx, dy), 0);
        const sdf = outsideDist + insideDist - radius;

        let r = 128;
        let g = 128;

        if (sdf <= 0 && sdf > -bezel && bezel > 0) {
          const t = 1 - Math.abs(sdf) / bezel;
          const curve = Math.sin(t * (Math.PI / 2));

          let nx = 0;
          let ny = 0;
          if (dx > 0 || dy > 0) {
            const len = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) || 1;
            nx = (Math.max(dx, 0) / len) * Math.sign(x - halfW);
            ny = (Math.max(dy, 0) / len) * Math.sign(y - halfH);
          } else if (dx > dy) {
            nx = Math.sign(x - halfW);
          } else {
            ny = Math.sign(y - halfH);
          }

          r = Math.round(128 + nx * curve * 127);
          g = Math.round(128 + ny * curve * 127);
        }

        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const feImage = this.shadowRoot.getElementById('lens-map');
    if (feImage) {
      feImage.setAttribute('href', canvas.toDataURL());
    }
  }

  _render() {
    const refraction = this.getAttribute('refraction') || '48';
    const blur = this.getAttribute('blur') || '2';
    const radius = this.getAttribute('radius') || '36';

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          position: relative;
          border-radius: ${radius}px;
          isolation: isolate;
          user-select: none;
        }

        .svg-defs {
          position: absolute;
          width: 0;
          height: 0;
          pointer-events: none;
        }

        .glass-surface {
          position: relative;
          width: 100%;
          height: 100%;
          border-radius: inherit;
          background: rgba(255, 255, 255, 0.08);
          backdrop-filter: url(#${this._uid}) blur(${blur}px) saturate(140%);
          -webkit-backdrop-filter: blur(${blur}px) saturate(140%);
          box-shadow:
            0 16px 36px rgba(0, 0, 0, 0.14),
            inset 0 1.5px 1.5px rgba(255, 255, 255, 0.75),
            inset 0 -1.5px 2px rgba(255, 255, 255, 0.25);
          overflow: hidden;
        }

        .rim-light {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1.5px;
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.85) 0%,
            rgba(255, 255, 255, 0.15) 40%,
            rgba(255, 255, 255, 0.05) 60%,
            rgba(255, 255, 255, 0.55) 100%
          );
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
        }

        .slot-wrap {
          position: relative;
          z-index: 2;
        }
      </style>

      <svg class="svg-defs">
        <defs>
          <filter id="${this._uid}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
            <feImage id="lens-map" result="map" preserveAspectRatio="none" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale="${refraction}"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div class="glass-surface">
        <div class="rim-light"></div>
        <div class="slot-wrap">
          <slot></slot>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('liquid-glass-zen')) {
  customElements.define('liquid-glass-zen', LiquidGlassZen);
}
