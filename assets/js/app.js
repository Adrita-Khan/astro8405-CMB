(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('cmb:' + k)) ?? d } catch { return d } },
    set(k, v) { try { localStorage.setItem('cmb:' + k, JSON.stringify(v)) } catch {} }
  };
  const root = document.documentElement;
  // theme + font size
  $('#themeBtn').onclick = () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = t; store.set('theme', t); window.dispatchEvent(new Event('themechange'));
  };
  const setFs = d => {
    let f = Math.min(24, Math.max(15, (store.get('fs', 18.5)) + d)); store.set('fs', f);
    root.style.setProperty('--fs', f + 'px');
  };
  if (store.get('fs', null)) setFs(0);
  $('#fsDown').onclick = () => setFs(-1); $('#fsUp').onclick = () => setFs(1);
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav');
  document.addEventListener('click', e => {
    if (document.body.classList.contains('nav') && !e.target.closest('.sidebar,#menuBtn')) document.body.classList.remove('nav');
  });
  // maths
  if (window.renderMathInElement) renderMathInElement(document.body, {
    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
    throwOnError: false, ignoredClasses: ['results']
  });
  $$('article table').forEach(t => { const w = document.createElement('div'); w.className = 'tablewrap'; t.replaceWith(w); w.appendChild(t) });
  $$('.mm-scroll').forEach(e => e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2);
  // progress
  const id = document.body.dataset.page;
  let done = store.get('done', {});
  const paint = () => {
    $$('.sidebar a[data-id]').forEach(a => a.classList.toggle('done', !!done[a.dataset.id]));
    const all = $$('.sidebar a[data-track]'), n = all.filter(a => done[a.dataset.id]).length;
    $('#progTxt').textContent = `${n} of ${all.length} units studied`;
    $('#progBar').style.width = (100 * n / all.length) + '%';
    const b = $('#doneBtn');
    if (b) { b.classList.toggle('on', !!done[id]); b.textContent = done[id] ? '✓ Studied — click to unmark' : 'Mark as studied' }
  };
  const db = $('#doneBtn');
  if (db) db.onclick = () => { done[id] = !done[id]; store.set('done', done); paint() };
  paint();
  // scrollspy
  const links = $$('.toc a'), heads = links.map(a => document.getElementById(a.hash.slice(1)));
  if (links.length) {
    const spy = () => {
      let k = 0; heads.forEach((h, i) => { if (h && h.getBoundingClientRect().top < 120) k = i });
      links.forEach((a, i) => a.classList.toggle('on', i === k));
    };
    addEventListener('scroll', spy, { passive: true }); spy();
  }
  // lightbox
  const lb = $('#lb'), img = $('#lb img'), cap = $('#lbCap');
  let set = [], at = 0;
  const show = () => { img.src = set[at]; cap.textContent = `${at + 1} / ${set.length}`; lb.classList.add('open') };
  document.addEventListener('click', e => {
    const g = e.target.closest('.gallery button'), f = e.target.closest('figure.fig img');
    if (g) { const bs = $$('.gallery button'); set = bs.map(b => $('img', b).src); at = bs.indexOf(g); show() }
    else if (f) { const fs = $$('figure.fig img'); set = fs.map(x => x.src); at = fs.indexOf(f); show() }
  });
  const step = d => { at = (at + d + set.length) % set.length; show() };
  $('#lbPrev').onclick = () => step(-1); $('#lbNext').onclick = () => step(1);
  $('#lbClose').onclick = () => lb.classList.remove('open');
  lb.onclick = e => { if (e.target === lb) lb.classList.remove('open') };
  document.addEventListener('keydown', e => {
    if (lb.classList.contains('open')) {
      if (e.key === 'Escape') lb.classList.remove('open');
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    } else if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus() }
  });
  // search
  const q = $('#q'), out = $('#results');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  q.addEventListener('input', () => {
    const terms = q.value.toLowerCase().split(/\s+/).filter(t => t.length > 1);
    if (!terms.length) { out.classList.remove('open'); return }
    const hits = [];
    for (const r of window.SEARCH_INDEX || []) {
      const h = (r.h + ' ' + r.p).toLowerCase(), b = r.x.toLowerCase();
      let s = 0, ok = true;
      for (const t of terms) {
        if (h.includes(t)) s += 10; else if (b.includes(t)) s += 1; else { ok = false; break }
      }
      if (ok) hits.push([s, r]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    out.innerHTML = hits.slice(0, 14).map(([, r]) => {
      const i = Math.max(0, r.x.toLowerCase().indexOf(terms[0]) - 50);
      return `<a href="${r.u}"><b>${esc(r.h)}</b><small>${esc(r.p)} · …${esc(r.x.slice(i, i + 140))}…</small></a>`;
    }).join('') || '<div class="none">No matches</div>';
    out.classList.add('open');
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) out.classList.remove('open') });
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') { out.classList.remove('open'); q.blur() }
    if (e.key === 'Enter') { const a = $('a', out); if (a) location.href = a.href }
  });
  // open the right <details> when linking into one
  const openHash = () => { const t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); const d = t && t.closest('details'); if (d) d.open = true };
  addEventListener('hashchange', openHash); openHash();
})();
