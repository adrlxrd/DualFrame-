/* ============================================================
   PROJECT PAGE — project.html?p=<slug>
   Reads SITE_CONFIG.portfolio.photos (the portfolio cards), finds
   the card whose link contains ?p=<slug>, and renders a gallery of
   its photos and videos. Falls back to portfolio.items if there
   are no photos.
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.SITE_CONFIG || {};
  var pf = cfg.portfolio || {};
  var items = (pf.photos && pf.photos.length ? pf.photos : (pf.items || [])).map(function (p) {
    var o = {};
    for (var k in p) o[k] = p[k];
    var m = /[?&]p=([^&]+)/.exec(p.link || '');
    if (m) o.slug = decodeURIComponent(m[1]);   // slug comes from the card's link
    return o;
  });
  var root = document.getElementById('project-root');
  if (!root) return;

  /* ── tiny DOM helper ─────────────────────────────────────── */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ── find the project ────────────────────────────────────── */
  var slug = new URLSearchParams(location.search).get('p');
  var project = null, index = -1;
  items.forEach(function (it, i) { if (it.slug && it.slug === slug) { project = it; index = i; } });

  /* Highlight "Portfolio" in the navbar (main.js may not know this page) */
  Array.prototype.forEach.call(
    document.querySelectorAll('a[href="portfolio.html"]'),
    function (a) { if (/nav-link|drawer-link-item/.test(a.className)) a.classList.add('active'); }
  );

  if (!project) { renderNotFound(); return; }

  /* ── normalise media entries ─────────────────────────────── */
  function normalise(m, folder) {
    if (typeof m === 'string') m = { src: m };
    var o = {};
    for (var k in m) o[k] = m[k];
    if (o.youtube) { o.type = 'youtube'; return o; }
    if (o.src && folder && o.src.indexOf('/') < 0 && !/^https?:/i.test(o.src)) {
      o.src = folder.replace(/\/$/, '') + '/' + o.src;
    }
    if (!o.type) o.type = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(o.src || '') ? 'video' : 'image';
    if (o.poster && folder && o.poster.indexOf('/') < 0 && !/^https?:/i.test(o.poster)) {
      o.poster = folder.replace(/\/$/, '') + '/' + o.poster;
    }
    return o;
  }

  var raw = (project.media && project.media.length) ? project.media
          : (project.gallery && project.gallery.length) ? project.gallery
          : (project.image ? [project.image] : []);
  var media = raw.map(function (m) { return normalise(m, project.folder); });

  /* ── page title ──────────────────────────────────────────── */
  document.title = project.title + ' — ' + ((cfg.brand && cfg.brand.name) || 'DUALFRAME');

  /* ── header ──────────────────────────────────────────────── */
  var header = el('section', 'page-header');
  var hc = el('div', 'container');
  if (project.category) hc.appendChild(el('span', 'project-eyebrow', project.category));
  hc.appendChild(el('h1', null, project.title));
  if (project.description) hc.appendChild(el('p', null, project.description));
  header.appendChild(hc);
  root.appendChild(header);

  /* ── body ────────────────────────────────────────────────── */
  var section = el('section', 'section project-section');
  var container = el('div', 'container');
  section.appendChild(container);
  root.appendChild(section);

  var back = el('a', 'project-back', '← All work');
  back.href = 'portfolio.html';
  container.appendChild(back);

  /* optional meta row: client / year / services / role */
  var metaBits = [['Client', project.client], ['Year', project.year], ['Services', project.services], ['Role', project.role]]
    .filter(function (b) { return b[1]; });
  if (metaBits.length) {
    var meta = el('dl', 'project-meta');
    metaBits.forEach(function (b) {
      var d = el('div');
      d.appendChild(el('dt', null, b[0]));
      d.appendChild(el('dd', null, Array.isArray(b[1]) ? b[1].join(' · ') : String(b[1])));
      meta.appendChild(d);
    });
    container.appendChild(meta);
  }

  /* gallery */
  if (!media.length) {
    var empty = el('div', 'project-empty');
    empty.appendChild(el('h3', null, 'Work coming soon'));
    empty.appendChild(el('p', null, 'We are putting this project together. Check back shortly.'));
    container.appendChild(empty);
  } else {
    var grid = el('div', 'project-grid');
    media.forEach(function (m, i) { grid.appendChild(buildTile(m, i)); });
    container.appendChild(grid);
  }

  /* prev / next project */
  var linked = items.filter(function (it) { return it.slug && ((it.media && it.media.length) || (it.gallery && it.gallery.length) || it.image); });
  if (linked.length > 1 && linked.indexOf(project) > -1) {
    var pos = linked.indexOf(project);
    var prev = linked[(pos - 1 + linked.length) % linked.length];
    var next = linked[(pos + 1) % linked.length];
    var nav = el('nav', 'project-pager');
    nav.setAttribute('aria-label', 'More projects');
    [['← Previous', prev, 'is-prev'], ['Next →', next, 'is-next']].forEach(function (p) {
      var a = el('a', 'project-pager-link ' + p[2]);
      a.href = 'project.html?p=' + encodeURIComponent(p[1].slug);
      a.appendChild(el('span', 'pager-dir', p[0]));
      a.appendChild(el('span', 'pager-title', p[1].title));
      nav.appendChild(a);
    });
    container.appendChild(nav);
  }

  /* ── tiles ───────────────────────────────────────────────── */
  function buildTile(m, i) {
    var btn = el('button', 'project-tile is-' + m.type);
    btn.type = 'button';
    btn.setAttribute('aria-label', (m.type === 'image' ? 'Open photo ' : 'Play video ') + (i + 1));
    btn.addEventListener('click', function () { openLightbox(i); });

    if (m.type === 'image') {
      var img = el('img');
      img.src = m.src; img.alt = m.caption || (project.title + ' — photo ' + (i + 1));
      img.loading = 'lazy'; img.decoding = 'async';
      btn.appendChild(img);
    } else if (m.type === 'video') {
      if (m.poster) {
        var p = el('img'); p.src = m.poster; p.alt = ''; p.loading = 'lazy'; btn.appendChild(p);
      } else {
        var v = el('video');
        v.src = m.src + '#t=0.5'; v.preload = 'metadata'; v.muted = true; v.playsInline = true;
        v.setAttribute('tabindex', '-1');
        btn.appendChild(v);
      }
      btn.appendChild(el('span', 'tile-play'));
    } else {
      var t = el('img');
      t.src = 'https://img.youtube.com/vi/' + encodeURIComponent(m.youtube) + '/hqdefault.jpg';
      t.alt = ''; t.loading = 'lazy';
      btn.appendChild(t);
      btn.appendChild(el('span', 'tile-play'));
    }
    if (m.caption) btn.appendChild(el('span', 'tile-caption', m.caption));
    return btn;
  }

  /* ── lightbox ────────────────────────────────────────────── */
  var lb, stage, counter, caption, current = -1, lastFocus = null, touchX = null;

  function buildLightbox() {
    lb = el('div', 'lb');
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', project.title + ' gallery');
    lb.hidden = true;

    var close = el('button', 'lb-btn lb-close'); close.type = 'button'; close.setAttribute('aria-label', 'Close');
    var prev = el('button', 'lb-btn lb-prev'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous');
    var next = el('button', 'lb-btn lb-next'); next.type = 'button'; next.setAttribute('aria-label', 'Next');
    stage = el('div', 'lb-stage');
    var foot = el('div', 'lb-foot');
    caption = el('span', 'lb-caption'); counter = el('span', 'lb-counter');
    foot.appendChild(caption); foot.appendChild(counter);

    lb.appendChild(close); lb.appendChild(prev); lb.appendChild(next);
    lb.appendChild(stage); lb.appendChild(foot);
    document.body.appendChild(lb);

    close.addEventListener('click', closeLightbox);
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === stage) closeLightbox(); });
    lb.addEventListener('touchstart', function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (touchX == null) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    });
  }

  function show(i) {
    current = (i + media.length) % media.length;
    var m = media[current];
    stage.innerHTML = '';                       /* removing the node also stops any playing video */
    var node;
    if (m.type === 'image') {
      node = el('img'); node.src = m.src; node.alt = m.caption || '';
    } else if (m.type === 'video') {
      node = el('video'); node.src = m.src; node.controls = true; node.autoplay = true;
      node.playsInline = true; if (m.poster) node.poster = m.poster;
    } else {
      node = el('iframe', 'lb-embed');
      node.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(m.youtube) + '?autoplay=1&rel=0';
      node.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      node.allowFullscreen = true; node.title = m.caption || project.title;
    }
    stage.appendChild(node);
    caption.textContent = m.caption || '';
    counter.textContent = (current + 1) + ' / ' + media.length;
    lb.classList.toggle('single', media.length < 2);
  }

  function openLightbox(i) {
    if (!lb) buildLightbox();
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.documentElement.classList.add('lb-open');
    show(i);
    lb.querySelector('.lb-close').focus();
  }
  function closeLightbox() {
    lb.hidden = true; stage.innerHTML = '';
    document.documentElement.classList.remove('lb-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function go(d) { if (media.length > 1) show(current + d); }

  /* ── not found ───────────────────────────────────────────── */
  function renderNotFound() {
    document.title = 'Project not found — ' + ((cfg.brand && cfg.brand.name) || 'DUALFRAME');
    var s = el('section', 'section');
    var c = el('div', 'container project-empty');
    c.appendChild(el('h1', null, 'Project not found'));
    c.appendChild(el('p', null, 'That project link doesn’t exist (or was renamed).'));
    var a = el('a', 'btn btn-primary', 'Back to portfolio'); a.href = 'portfolio.html';
    c.appendChild(a);
    s.appendChild(c); root.appendChild(s);
  }
})();
