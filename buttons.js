window.LiquidGlass = {
  create(target, opts = {}) {
    const host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) throw new Error('Контейнер не найден');

    const state = {
      items: opts.items || [],
      dark: !!opts.dark,
      idx: opts.initial || 0,
      W: opts.width || 480,
      H: opts.height || 64,
      onChange: opts.onChange || (() => {}),
      beforeChange: opts.beforeChange || (() => true)
    };

    const D = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
    const cv = document.createElement('canvas');
    cv.style.cssText = `width:${state.W}px;height:${state.H}px;display:block;cursor:pointer;border-radius:${state.H / 2}px`;
    cv.width = state.W * D;
    cv.height = state.H * D;
    const ctx = cv.getContext('2d');

    const bg = document.createElement('canvas');
    bg.width = cv.width;
    bg.height = cv.height;
    const bx = bg.getContext('2d');

    host.innerHTML = '';
    host.appendChild(cv);

    let paths = [], tw = 0, x = 4, tx = 4, vx = 0, fx = 0, drag = 0, ox = 0;

    function recalc() {
      paths = state.items.map(o => o.icon ? new Path2D(o.icon) : null);
      tw = state.W / Math.max(1, state.items.length);
      state.idx = Math.max(0, Math.min(state.items.length - 1, state.idx));
      tx = 4 + state.idx * tw;
      drawBase();
    }

    function drawBase() {
      const { W, H, dark, idx, items } = state;
      bx.save();
      bx.clearRect(0, 0, W * D, H * D);
      bx.scale(D, D);

      bx.beginPath();
      bx.roundRect(0.5, 0.5, W - 1, H - 1, H / 2);
      bx.fillStyle = dark ? 'rgba(15,25,42,0.34)' : 'rgba(255,255,255,0.36)';
      bx.fill();
      bx.strokeStyle = dark ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.68)';
      bx.lineWidth = 1;
      bx.stroke();

      bx.font = '700 13.5px -apple-system,sans-serif';
      bx.textBaseline = 'middle';

      items.forEach((o, i) => {
        const col = dark
          ? (i === idx ? '#fff' : 'rgba(255,255,255,0.62)')
          : (i === idx ? '#082038' : 'rgba(8,32,56,0.68)');
        const lw = bx.measureText(o.text || '').width;
        const icoW = paths[i] ? 17 : 0, gap = paths[i] ? 6 : 0;
        const sx0 = tw * i + (tw - icoW - gap - lw) / 2, cy = H / 2;

        if (paths[i]) {
          bx.save();
          bx.translate(sx0, cy - 8.5);
          bx.scale(0.71, 0.71);
          bx.strokeStyle = col;
          bx.lineWidth = 2.2;
          bx.lineCap = bx.lineJoin = 'round';
          bx.stroke(paths[i]);
          bx.restore();
        }
        bx.fillStyle = col;
        bx.fillText(o.text || '', sx0 + icoW + gap, cy + 0.5);
      });
      bx.restore();
    }

    function select(n, silent = false) {
      if (!state.items.length) return false;
      n = Math.max(0, Math.min(state.items.length - 1, n));
      if (n !== state.idx && !state.beforeChange(state.items[n], n)) {
        tx = 4 + state.idx * tw;
        return false;
      }
      const changed = n !== state.idx;
      state.idx = n;
      tx = 4 + state.idx * tw;
      drawBase();
      if (changed && !silent) state.onChange(state.items[state.idx], state.idx);
      return true;
    }

    const pt = e => e.touches ? e.touches[0] : e;
    const getX = e => pt(e).clientX - cv.getBoundingClientRect().left;

    cv.onmousedown = cv.ontouchstart = e => {
      const mx = getX(e), pw = tw - 8;
      drag = 1;
      ox = (mx >= x && mx <= x + pw) ? mx - tx : pw / 2;
      if (ox === pw / 2) tx = Math.max(4, Math.min(state.W - pw - 4, mx - ox));
    };

    window.addEventListener('mousemove', e => {
      if (!drag) return;
      const pw = tw - 8;
      tx = Math.max(4, Math.min(state.W - pw - 4, getX(e) - ox));
    });

    window.addEventListener('mouseup', () => {
      if (!drag) return;
      drag = 0;
      select(Math.floor((tx + (tw - 8) / 2) / tw));
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') select((state.idx + 1) % state.items.length);
      if (e.key === 'ArrowLeft') select((state.idx + state.items.length - 1) % state.items.length);
    });

    function smp(s, w, h, u, v, c) {
      const x1 = Math.max(0, Math.min(w - 2, u | 0)), y1 = Math.max(0, Math.min(h - 2, v | 0));
      const a = u - x1, b = v - y1, i = (y1 * w + x1) * 4 + c;
      return (s[i] * (1 - a) + s[i + 4] * a) * (1 - b) + (s[i + w * 4] * (1 - a) + s[i + w * 4 + 4] * a) * b;
    }

    function loop() {
      if (!document.body.contains(cv)) return;
      const { W, H, dark } = state;
      const pw = tw - 8, ph = H - 8, py = 4;

      vx = (vx + (tx - x) * 0.095) * 0.78;
      x += vx;
      const moving = drag || Math.abs(vx) > 0.08 || Math.abs(tx - x) > 0.25;
      fx += ((moving ? 1 : 0) - fx) * 0.085;

      ctx.clearRect(0, 0, W * D, H * D);
      ctx.drawImage(bg, 0, 0);

      const cx = x + pw / 2, cy = py + ph / 2, r = ph / 2;
      const sx = 1 + Math.min(0.14, Math.abs(vx) * 0.009), sy = 1 / Math.sqrt(sx);

      if (fx > 0.015) {
        const pad = 12, x0 = Math.max(0, Math.floor((x - pad) * D)), y0 = 0;
        const w0 = Math.min(W * D - x0, Math.ceil((pw + pad * 2) * D)), h0 = H * D;
        const src = bx.getImageData(x0, y0, w0, h0), dst = ctx.createImageData(w0, h0);
        const sd = src.data, dd = dst.data, hw = (pw / 2) * sx - r, hh = r * sy;

        for (let j = 0; j < h0; j++) {
          const dy = (j / D - cy) / sy;
          for (let i = 0; i < w0; i++) {
            const dx = ((x0 + i) / D - cx) / sx;
            const qx = Math.max(-hw, Math.min(hw, dx)), qy = Math.max(-hh + r, Math.min(hh - r, dy));
            const vx0 = dx - qx, vy0 = dy - qy, d = Math.hypot(vx0, vy0), k = (j * w0 + i) * 4;
            if (d < r) {
              const u = d / r, ed = u ** 3.2 * 16 * fx, zm = 1 - 0.18 * (1 - u * u) * fx;
              const nx = d ? vx0 / d : 0, ny = d ? vy0 / d : 0;
              const bx1 = (cx + dx * zm + nx * ed) * D - x0, by1 = (cy + dy * zm + ny * ed) * D;
              const dp = 2 * D * u * u * fx;
              dd[k] = smp(sd, w0, h0, bx1 + nx * dp, by1 + ny * dp, 0);
              dd[k + 1] = smp(sd, w0, h0, bx1, by1, 1);
              dd[k + 2] = smp(sd, w0, h0, bx1 - nx * dp, by1 - ny * dp, 2);
              dd[k + 3] = smp(sd, w0, h0, bx1, by1, 3);
            } else {
              dd[k] = sd[k]; dd[k + 1] = sd[k + 1]; dd[k + 2] = sd[k + 2]; dd[k + 3] = sd[k + 3];
            }
          }
        }
        ctx.putImageData(dst, x0, y0);
      }

      ctx.save();
      ctx.scale(D, D);
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, r);
      const wg = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      wg.addColorStop(0, dark ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.52)');
      wg.addColorStop(0.2, 'rgba(255,255,255,0.06)');
      wg.addColorStop(0.82, 'rgba(255,255,255,0.04)');
      wg.addColorStop(1, dark ? 'rgba(120,220,255,0.22)' : 'rgba(255,255,255,0.36)');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.roundRect(-pw / 2 + 0.35, -ph / 2 + 0.35, pw - 0.7, ph - 0.7, r);
      ctx.stroke();
      ctx.restore();

      requestAnimationFrame(loop);
    }

    recalc();
    x = tx;
    loop();

    // Публичный API для управления кнопками только через скрипт
    return {
      select,
      setDark(v) { state.dark = !!v; drawBase(); },
      setText(index, newText) {
        if (state.items[index]) { state.items[index].text = newText; drawBase(); }
      },
      addButton(btnObj) {
        state.items.push(btnObj);
        recalc();
      },
      removeButton(index) {
        if (state.items.length > 1) { state.items.splice(index, 1); recalc(); }
      },
      setItems(newItems) {
        state.items = newItems;
        recalc();
      },
      moveTo(newContainer) {
        const el = typeof newContainer === 'string' ? document.querySelector(newContainer) : newContainer;
        if (el) el.appendChild(cv);
      }
    };
  }
};
