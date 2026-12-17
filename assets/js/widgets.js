(() => {
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const redraws = [];
  function make(el, title, desc, sliders, draw, H = 300) {
    el.innerHTML = `<div class="wt">${title}</div><div class="wd">${desc}</div><canvas></canvas><div class="ctl"></div><div class="read"></div>`;
    const cv = el.querySelector('canvas'), ctl = el.querySelector('.ctl'), read = el.querySelector('.read'), v = {};
    const render = () => {
      const w = cv.clientWidth; if (!w) return;
      const h = typeof H === 'function' ? H(w) : H, d = window.devicePixelRatio || 1;
      cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
      const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
      read.textContent = draw(c, w, h, v) || '';
    };
    sliders.forEach(([k, label, min, max, step, val]) => {
      const l = document.createElement('label');
      l.innerHTML = `<span>${label}: <output>${val}</output></span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
      v[k] = val;
      l.querySelector('input').oninput = e => { v[k] = +e.target.value; l.querySelector('output').textContent = v[k]; render() };
      ctl.appendChild(l);
    });
    redraws.push(render); render();
  }
  function axes(c, w, h, x0, x1, y0, y1, xl, yl) {
    const L = 46, R = 12, T = 22, B = 38;
    const X = x => L + (x - x0) / (x1 - x0) * (w - L - R), Y = y => h - B - (y - y0) / (y1 - y0) * (h - T - B);
    c.strokeStyle = css('--line'); c.fillStyle = css('--muted'); c.font = '11px Inter,sans-serif'; c.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const x = x0 + (x1 - x0) * i / 4, y = y0 + (y1 - y0) * i / 4;
      c.beginPath(); c.moveTo(L, Y(y)); c.lineTo(w - R, Y(y)); c.stroke();
      c.textAlign = 'right'; c.fillText(+y.toPrecision(2), L - 6, Y(y) + 4);
      c.textAlign = i == 4 ? 'right' : 'center'; c.fillText(+x.toPrecision(3), X(x), h - B + 15);
    }
    c.textAlign = 'right'; c.fillText(xl, w - R, h - 6); c.textAlign = 'left'; c.fillText(yl, 6, 12);
    const line = (f, col, dash = []) => {
      c.save(); c.beginPath(); c.rect(L, T - 2, w - L - R, h - T - B + 4); c.clip();
      c.strokeStyle = col; c.lineWidth = 2; c.setLineDash(dash); c.beginPath();
      for (let i = 0; i <= 400; i++) { const x = x0 + (x1 - x0) * i / 400; c[i ? 'lineTo' : 'moveTo'](X(x), Y(f(x))) }
      c.stroke(); c.restore();
    };
    return { X, Y, line };
  }
  const h_ = 6.626e-34, k_ = 1.381e-23, c_ = 2.998e8;
  const B = (nuG, T) => { const nu = nuG * 1e9; return 2 * h_ * nu ** 3 / c_ ** 2 / Math.expm1(h_ * nu / k_ / T) };
  const fsz = x => x * (Math.exp(x) + 1) / Math.expm1(x) - 4;
  const gsz = x => x ** 4 * Math.exp(x) / Math.expm1(x) ** 2 * fsz(x);
  const W = {
    planck: el => make(el, 'The Planck spectrum', 'Change the temperature and compare the exact law (solid) with the Rayleigh–Jeans (dashed) and Wien (dotted) approximations.',
      [['T', 'Temperature (K)', 1, 6, 0.005, 2.725]], (c, w, h, v) => {
        const a = axes(c, w, h, 1, 700, 0, B(58.79 * v.T * 2.821 / 2.821, v.T) * 1e20 * 1.25 || 1, 'frequency (GHz)', 'intensity (MJy/sr)');
        a.line(n => B(n, v.T) * 1e20, css('--accent'));
        a.line(n => 2 * k_ * (n * 1e9) ** 2 * v.T / c_ ** 2 * 1e20, css('--warm'), [7, 5]);
        a.line(n => 2 * h_ * (n * 1e9) ** 3 / c_ ** 2 * Math.exp(-h_ * n * 1e9 / k_ / v.T) * 1e20, css('--green'), [2, 4]);
        return `Peak at ${(58.79 * v.T).toFixed(0)} GHz  ·  kT/h = ${(20.836 * v.T).toFixed(1)} GHz  ·  photons per cm³: ${(20.28 * v.T ** 3).toFixed(0)}`;
      }),
    transfer: el => make(el, 'Radiative transfer through a slab', 'Emergent intensity as a function of optical depth. It always moves from the background value towards the source function.',
      [['I0', 'Background intensity I(0)', 0, 10, 0.1, 2], ['S', 'Source function S', 0, 10, 0.1, 7]], (c, w, h, v) => {
        const a = axes(c, w, h, 0, 6, 0, 10, 'optical depth τ', 'emergent intensity');
        a.line(t => v.I0 * Math.exp(-t), css('--warm'), [7, 5]);
        a.line(t => v.S * -Math.expm1(-t), css('--green'), [2, 4]);
        a.line(t => v.I0 * Math.exp(-t) + v.S * -Math.expm1(-t), css('--accent'));
        return 'Solid: total  ·  dashed: surviving background I(0)e^(−τ)  ·  dotted: emission S(1 − e^(−τ))';
      }),
    distortions: el => make(el, 'μ and y distortions', 'Change in intensity relative to the original blackbody, in units of I₀. Both shapes are first order; the μ shape is shown at fixed photon number.',
      [['mu', 'μ (×10⁻⁵)', 0, 10, 0.1, 5], ['y', 'y (×10⁻⁵)', 0, 5, 0.05, 1.2]], (c, w, h, v) => {
        const a = axes(c, w, h, 0.2, 14, -6, 8, 'x = hν/kT', 'ΔI / I₀  (×10⁻⁵)');
        a.line(() => 0, css('--muted'));
        a.line(x => v.mu * x ** 4 * Math.exp(x) / Math.expm1(x) ** 2 * (1 / 2.19 - 1 / x), css('--violet'), [7, 5]);
        a.line(x => v.y * gsz(x), css('--accent'));
        return 'Solid blue: y-distortion (zero at x = 3.83, 217 GHz)  ·  dashed violet: μ-distortion (zero at x = 2.19, 124 GHz)';
      }),
    saha: el => make(el, 'Equilibrium recombination', 'Ionised fraction from the Saha equation. Move the baryon-to-photon ratio and notice how weakly the redshift responds.',
      [['e', 'log₁₀ of baryon-to-photon ratio', -12, -6, 0.05, -9.2]], (c, w, h, v) => {
        const X = z => { const kT = 8.617e-5 * 2.7255 * (1 + z), lS = Math.log(3.84) + v.e * Math.LN10 + 1.5 * Math.log(kT / 511e3) + 13.6 / kT; if (lS > 60) return Math.exp(-lS / 2); const S = Math.exp(lS); return 2 / (1 + Math.sqrt(1 + 4 * S)) };
        const a = axes(c, w, h, 900, 2000, 0, 1, 'redshift z', 'ionised fraction X');
        a.line(X, css('--accent'));
        let lo = 500, hi = 4000; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; X(m) < .5 ? lo = m : hi = m }
        return `Half ionised at z ≈ ${lo.toFixed(0)}, T ≈ ${(2.7255 * (1 + lo)).toFixed(0)} K  (kT ≈ ${(8.617e-5 * 2.7255 * (1 + lo)).toFixed(3)} eV)`;
      }),
    gaussian: el => make(el, 'The Gaussian distribution', 'Choose a threshold in units of σ and read off how often a random draw exceeds it.',
      [['n', 'Threshold (σ)', 0, 5, 0.05, 2]], (c, w, h, v) => {
        const g = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
        const a = axes(c, w, h, -5, 5, 0, 0.42, '(x − μ)/σ', 'probability density');
        c.fillStyle = css('--accent-soft'); c.beginPath(); c.moveTo(a.X(-v.n), a.Y(0));
        for (let i = 0; i <= 200; i++) { const x = -v.n + 2 * v.n * i / 200; c.lineTo(a.X(x), a.Y(g(x))) }
        c.lineTo(a.X(v.n), a.Y(0)); c.fill(); a.line(g, css('--accent'));
        let s = 0; const N = 2000; for (let i = 0; i < N; i++) s += g(v.n + (i + .5) * 10 / N) * 10 / N;
        return `Inside ±${v.n}σ: ${(100 * (1 - 2 * s)).toFixed(s < 1e-4 ? 5 : 2)}%   ·   outside: about 1 in ${Math.round(1 / Math.min(1, 2 * s)).toLocaleString('en-GB')}`;
      }, 260),
    ylm: el => make(el, 'Spherical harmonic explorer', 'The real part of Yₗₘ over the whole sky (equal-angle projection). Red is positive, blue is negative.',
      [['l', 'multipole ℓ', 0, 24, 1, 5], ['m', '|m| (capped at ℓ)', 0, 24, 1, 2]], (c, w, h, v) => {
        const l = v.l, m = Math.min(v.m, l), nx = 240, ny = 120, P = [];
        for (let j = 0; j < ny; j++) {
          const x = Math.cos((j + .5) / ny * Math.PI), s = Math.sqrt(1 - x * x);
          let pmm = 1; for (let i = 1; i <= m; i++) pmm *= -s * Math.sqrt((2 * i + 1) / (2 * i));
          let p = pmm, p0 = 0, ap = 0;
          for (let n = m + 1; n <= l; n++) { const A = Math.sqrt((4 * n * n - 1) / (n * n - m * m)), t = A * (x * p - (ap ? p0 / ap : 0)); p0 = p; p = t; ap = A }
          P.push(p);
        }
        const mx = Math.max(...P.map(Math.abs)) || 1, oc = document.createElement('canvas'); oc.width = nx; oc.height = ny;
        const g = oc.getContext('2d'), im = g.createImageData(nx, ny);
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const t = P[j] / mx * Math.cos(m * (i + .5) / nx * 2 * Math.PI), q = Math.abs(t) ** .75, o = 4 * (j * nx + i), col = t > 0 ? [190, 58, 45] : [42, 76, 165];
          for (let z = 0; z < 3; z++) im.data[o + z] = 246 + (col[z] - 246) * q;
          im.data[o + 3] = 255;
        }
        g.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(oc, 0, 0, w, h);
        return `ℓ = ${l}, |m| = ${m}:  ${m} nodal meridian${m == 1 ? '' : 's'} (great circles), ${l - m} nodal circle${l - m == 1 ? '' : 's'} of latitude, ${2 * l + 1} values of m at this ℓ` + (l ? `, angular scale ≈ ${(180 / l).toFixed(0)}°` : '');
      }, w => Math.round(w / 2)),
    cosmicvar: el => make(el, 'Cosmic variance', 'Fractional uncertainty on C_ℓ with no instrument noise, for a chosen sky fraction.',
      [['f', 'sky fraction', 0.02, 1, 0.01, 1], ['l', 'read off at ℓ =', 2, 200, 1, 10]], (c, w, h, v) => {
        const F = l => 100 * Math.sqrt(2 / ((2 * l + 1) * v.f));
        const a = axes(c, w, h, 2, 200, 0, 100, 'multipole ℓ', 'uncertainty on C_ℓ (%)');
        a.line(F, css('--accent')); c.fillStyle = css('--warm'); c.beginPath(); c.arc(a.X(v.l), a.Y(Math.min(100, F(v.l))), 5, 0, 7); c.fill();
        return `At ℓ = ${v.l}: ${2 * v.l + 1} modes on the full sky, uncertainty ${F(v.l).toFixed(1)}%`;
      }, 270),
    peaks: el => make(el, 'Toy acoustic spectrum', 'A deliberately simple model (oscillator + baryon offset + damping) to build intuition for which knob does what. It is not a Boltzmann code; the dashed curve is the starting model.',
      [['R', 'baryon loading R', 0, 1.5, 0.05, 0.6], ['th', 'peak spacing ℓ_A', 220, 400, 5, 300], ['d', 'damping scale ℓ_D', 700, 2200, 50, 1300], ['tau', 'optical depth τ', 0, 0.4, 0.005, 0.055]], (c, w, h, v) => {
        const D = p => l => { const ph = Math.PI * (l + .27 * p.th) / p.th, drive = 1 + 1.6 * (1 - Math.exp(-l / 250)); const s = drive * (-Math.cos(ph) / 3 * (1 + 1.5 * p.R) + p.R / 3); return 2.3 * (s * s + .035 * drive * drive * Math.sin(ph) ** 2) * Math.exp(-2 * (l / p.d) ** 1.4) * (Math.exp(-2 * p.tau) + (1 - Math.exp(-2 * p.tau)) * Math.exp(-l / 30)) };
        const a = axes(c, w, h, 2, 2000, 0, 12, 'multipole ℓ', 'power (arbitrary units)');
        a.line(D({ R: .6, th: 300, d: 1300, tau: .055 }), css('--muted'), [5, 5]); a.line(D(v), css('--accent'));
        return 'Try: raise R and watch odd against even peaks · change ℓ_A to mimic curvature · lower ℓ_D to eat the tail · raise τ to suppress everything except the largest scales';
      }, 310),
    stokes: el => make(el, 'Q, U and the polarisation angle', 'Rotate the polarisation and rotate the coordinate axes. Q and U depend on both, at twice the angle. The amplitude P does not change.',
      [['p', 'polarisation angle on the sky (°)', 0, 180, 1, 30], ['a', 'rotation of the axes (°)', 0, 180, 1, 0]], (c, w, h, v) => {
        const cx = w / 2, cy = h / 2, R = h * .38, r = t => t * Math.PI / 180;
        const seg = (t, len, col, lw, dash = []) => { c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash); c.beginPath(); c.moveTo(cx - len * Math.cos(r(t)), cy + len * Math.sin(r(t))); c.lineTo(cx + len * Math.cos(r(t)), cy - len * Math.sin(r(t))); c.stroke() };
        seg(v.a, R * 1.15, css('--muted'), 1, [4, 4]); seg(v.a + 90, R * 1.15, css('--muted'), 1, [4, 4]); seg(v.p, R, css('--accent'), 7);
        c.fillStyle = css('--muted'); c.font = '12px Inter'; c.textAlign = 'center';
        c.fillText("x′", cx + R * 1.28 * Math.cos(r(v.a)), cy - R * 1.28 * Math.sin(r(v.a)) + 4);
        const d = 2 * r(v.p - v.a), f = x => (Math.abs(x) < .005 ? 0 : x).toFixed(2);
        return `In these axes:  Q′/P = ${f(Math.cos(d))}   ·   U′/P = ${f(Math.sin(d))}   ·   angle relative to x′ = ${v.p - v.a}°`;
      }, 260),
    eb: el => make(el, 'E and B modes', 'One Fourier mode. The polarisation bars keep a fixed angle to the wavevector: 0° or 90° is a pure E mode, 45° or 135° a pure B mode.',
      [['k', 'direction of the wavevector (°)', 0, 180, 1, 20], ['b', 'bar angle relative to wavevector (°)', 0, 180, 1, 0]], (c, w, h, v) => {
        const r = t => t * Math.PI / 180, kx = Math.cos(r(v.k)), ky = Math.sin(r(v.k)), s = 26;
        for (let x = s / 2; x < w; x += s) for (let y = s / 2; y < h; y += s) {
          const amp = Math.cos(((x - w / 2) * kx - (y - h / 2) * ky) * 2 * Math.PI / 190);
          const t = r(v.k + v.b + (amp < 0 ? 90 : 0)), L = 11 * Math.abs(amp);
          c.strokeStyle = css(amp < 0 ? '--warm' : '--accent'); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
          c.moveTo(x - L * Math.cos(t), y + L * Math.sin(t)); c.lineTo(x + L * Math.cos(t), y - L * Math.sin(t)); c.stroke();
        }
        const E = Math.cos(2 * r(v.b)), Bm = Math.sin(2 * r(v.b)), f = x => (Math.abs(x) < .005 ? 0 : x).toFixed(2);
        return `E/P = ${f(E)}   ·   B/P = ${f(Bm)}   ·   turning the wavevector does not change E or B`;
      }),
    bmodes: el => make(el, 'Primordial and lensing B modes', 'Schematic BB spectra (log₁₀ of power in μK²) showing how the primordial signal scales with r while the lensing signal stays put.',
      [['lr', 'log₁₀ r', -4, -0.7, 0.05, -2]], (c, w, h, v) => {
        const r = 10 ** v.lr, prim = l => r * (.075 * Math.exp(-(Math.log(l / 85) ** 2) / .95) + .022 * Math.exp(-(Math.log(l / 4) ** 2) / .55)) + 1e-12;
        const lens = l => 3.2e-7 * l * l / (1 + (l / 900) ** 2.6);
        const a = axes(c, w, h, Math.log10(2), 3.2, -8, -1, 'log₁₀ ℓ', 'log₁₀ power (μK²)');
        a.line(x => Math.log10(prim(10 ** x)), css('--accent')); a.line(x => Math.log10(lens(10 ** x)), css('--warm'), [7, 5]);
        a.line(x => Math.log10(prim(10 ** x) + lens(10 ** x)), css('--muted'), [2, 4]);
        return `r = ${+r.toPrecision(2)}  ·  solid: gravitational waves  ·  dashed: lensing  ·  dotted: total  ·  V^¼ ≈ ${(1.0e16 * (r / .01) ** .25).toExponential(1)} GeV`;
      }),
    foregrounds: el => make(el, 'Foreground spectra', 'Approximate rms brightness temperature of each component (log scale, Rayleigh–Jeans units, illustrative amplitudes). Move the marker to see who dominates where.',
      [['nu', 'frequency (GHz)', 10, 500, 5, 70]], (c, w, h, v) => {
        const T = { synchrotron: n => 9 * (n / 30) ** -3, 'free–free': n => 3.5 * (n / 30) ** -2.1, 'thermal dust': n => { const x = .048 * n / 20, x0 = .048 * 353 / 20; return 60 * (n / 353) ** 2.55 * Math.expm1(x0) / Math.expm1(x) }, 'CMB anisotropy': n => { const x = n / 56.8; return 70 * x * x * Math.exp(x) / Math.expm1(x) ** 2 } };
        const cols = ['--green', '--violet', '--red', '--accent'], a = axes(c, w, h, 1, 2.7, -1, 3, 'log₁₀ frequency (GHz)', 'log₁₀ brightness temperature (μK)');
        Object.values(T).forEach((f, i) => a.line(x => Math.log10(f(10 ** x)), css(cols[i])));
        const X = a.X(Math.log10(v.nu)); c.strokeStyle = css('--warm'); c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X, 20); c.lineTo(X, h - 38); c.stroke(); c.setLineDash([]);
        Object.keys(T).forEach((k, i) => { c.fillStyle = css(cols[i]); c.textAlign = 'right'; c.font = '600 11px Inter'; c.fillText(k, w - 16, 34 + 15 * i) });
        return `At ${v.nu} GHz:  ` + Object.entries(T).map(([k, f]) => `${k} ${(+f(v.nu).toPrecision(2))} μK`).join('  ·  ');
      }, 320),
    ilc: el => make(el, 'Two-channel ILC', 'Both channels contain the CMB equally; channel 2 contains more dust. Change the weight on channel 1 (channel 2 gets 1 − w₁) and find the minimum variance.',
      [['w', 'weight w₁', -1, 3, 0.01, 0.5], ['d', 'dust in channel 2 relative to channel 1', 1.5, 6, 0.1, 3], ['n', 'noise variance per channel', 0, 1, 0.02, 0.1]], (c, w, h, v) => {
        const V = x => 1 + (x + (1 - x) * v.d) ** 2 + v.n * (x * x + (1 - x) ** 2);
        const d = v.d, best = (d * (d - 1) + v.n) / ((d - 1) ** 2 + 2 * v.n);
        const a = axes(c, w, h, -1, 3, 0, 15, 'weight on channel 1', 'output variance (CMB = 1)');
        a.line(V, css('--accent')); a.line(() => 1, css('--muted'), [4, 4]);
        for (const [x, col] of [[best, '--green'], [v.w, '--warm']]) { c.fillStyle = css(col); c.beginPath(); c.arc(a.X(x), a.Y(Math.min(15, V(x))), 6, 0, 7); c.fill() }
        return `Your w₁ = ${v.w.toFixed(2)}: variance ${V(v.w).toFixed(2)}   ·   ILC optimum w₁ = ${best.toFixed(2)}: variance ${V(best).toFixed(2)}   ·   dashed line: CMB alone`;
      }, 280),
    fnl: el => make(el, 'Local non-Gaussianity', 'Histogram shape of Φ = Φ_G + ε(Φ_G² − 1) for a unit Gaussian Φ_G. The effective ε = f_NL × rms(Φ) is hugely exaggerated so that you can see it.',
      [['e', 'ε (exaggerated f_NL)', -0.3, 0.3, 0.01, 0.15]], (c, w, h, v) => {
        const nb = 70, H = new Array(nb).fill(0), N = 40000, g = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
        for (let i = 0; i < N; i++) { const z = -6 + 12 * (i + .5) / N, y = z + v.e * (z * z - 1), b = Math.floor((y + 5) / 10 * nb); if (b >= 0 && b < nb) H[b] += g(z) * (12 / N) / (10 / nb) }
        const a = axes(c, w, h, -5, 5, 0, 0.6, 'Φ / rms', 'probability density');
        c.fillStyle = css('--accent-soft'); H.forEach((p, i) => { const x = a.X(-5 + 10 * i / nb); c.fillRect(x, a.Y(Math.min(.6, p)), a.X(-5 + 10 * (i + 1) / nb) - x - 1, a.Y(0) - a.Y(Math.min(.6, p))) });
        a.line(g, css('--muted'), [5, 5]);
        const e = v.e, sk = (6 * e + 8 * e ** 3) / (1 + 2 * e * e) ** 1.5;
        return `Skewness = ${sk.toFixed(2)}   ·   dashed: Gaussian   ·   real limits correspond to |ε| below about 10⁻³`;
      }, 270),
    lens: el => make(el, 'Lensing as a remapping', 'A regular pattern of hot spots, moved by the gradient of a smooth lensing potential. No brightness is created; features only shift and distort.',
      [['s', 'deflection strength', 0, 40, 1, 18], ['L', 'coherence scale', 60, 260, 5, 140]], (c, w, h, v) => {
        const sc = 3, nx = Math.ceil(w / sc), ny = Math.ceil(h / sc), oc = document.createElement('canvas'); oc.width = nx; oc.height = ny;
        const g = oc.getContext('2d'), im = g.createImageData(nx, ny), k = 2 * Math.PI / v.L;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          let x = i * sc, y = j * sc; const ax = v.s * (Math.cos(k * x + 1) * Math.sin(k * .8 * y + .4) + .6 * Math.cos(k * .6 * (x + y))), ay = v.s * (.8 * Math.sin(k * x + 1) * Math.cos(k * .8 * y + .4) + .6 * Math.cos(k * .6 * (x + y)));
          x += ax; y += ay; const t = Math.cos(x * .105) * Math.cos(y * .105), q = Math.abs(t), col = t > 0 ? [205, 90, 45] : [42, 76, 165], o = 4 * (j * nx + i);
          for (let z = 0; z < 3; z++) im.data[o + z] = 246 + (col[z] - 246) * q;
          im.data[o + 3] = 255;
        }
        g.putImageData(im, 0, 0); c.drawImage(oc, 0, 0, w, h);
        return v.s ? 'Lensed: spots are shifted, magnified and sheared, coherently over the coherence scale.' : 'Unlensed: every spot has the same size and spacing.';
      }),
    sz: el => make(el, 'Thermal and kinematic SZ spectra', 'Intensity change towards a cluster (non-relativistic). Move y and the peculiar velocity and watch what happens near 217 GHz.',
      [['y', 'Compton y (×10⁻⁴)', 0, 3, 0.05, 1], ['t', 'optical depth τₑ (×10⁻²)', 0, 2, 0.05, 1], ['v', 'velocity away from us (km/s)', -2000, 2000, 50, 500]], (c, w, h, v) => {
        const I0 = 270, T = x => I0 * 1e3 * v.y * 1e-4 * gsz(x), K = x => -I0 * 1e3 * v.t * 1e-2 * v.v / 299792 * x ** 4 * Math.exp(x) / Math.expm1(x) ** 2;
        const a = axes(c, w, h, 10, 800, -150, 250, 'frequency (GHz)', 'ΔI (kJy/sr)');
        a.line(() => 0, css('--muted'));
        a.line(n => T(n / 56.8), css('--accent')); a.line(n => K(n / 56.8), css('--warm'), [7, 5]); a.line(n => T(n / 56.8) + K(n / 56.8), css('--muted'), [2, 4]);
        return `Solid: thermal  ·  dashed: kinematic  ·  dotted: total  ·  at 150 GHz: ΔT_thermal = ${(v.y * 1e-4 * fsz(150 / 56.8) * 2.7255e6).toFixed(0)} μK, ΔT_kinematic = ${(-v.t * 1e-2 * v.v / 299792 * 2.7255e6).toFixed(0)} μK`;
      }, 320),
  };
  document.querySelectorAll('[data-widget]').forEach(el => { try { W[el.dataset.widget](el) } catch (e) { console.error(el.dataset.widget, e) } });
  let t; const again = () => { clearTimeout(t); t = setTimeout(() => redraws.forEach(f => f()), 80) };
  addEventListener('resize', again); addEventListener('themechange', again);
})();
