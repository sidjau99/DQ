/* Jellyfin Web 12: featured carousel for Home only. No detail-page hooks. */
(function () {
  'use strict';
  if (window.__nfElegantFinHomeBillboard) return;
  window.__nfElegantFinHomeBillboard = true;

  var state = null, frame = 0;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function home() {
    var route = location.hash.slice(1).split('?');
    var tab = new URLSearchParams(route[1] || '').get('tab');
    if (!/^(?:\/?|\/?home\/?)$/.test(route[0]) || (tab && tab !== '0')) return null;
    return Array.from(document.querySelectorAll('#homeTab .homeSectionsContainer, .homePage .homeSectionsContainer, #homePage .homeSectionsContainer')).find(function (host) {
      return !host.closest('.hide, [hidden], #favoritesTab, [aria-hidden="true"]') && host.getClientRects().length;
    });
  }

  function active(s) { return state === s && home() === s.host; }
  function nativeMediaBar() {
    var el = document.querySelector('#slides-container, #nfBillboard');
    return el && !el.closest('.hide, [hidden]') && el.getClientRects().length;
  }
  function reset() {
    if (!state) return;
    clearInterval(state.timer);
    if (state.box) state.box.remove();
    state = null;
  }

  function detail(s, item) {
    var query = new URLSearchParams({ id: item.Id });
    var server = item.ServerId || (typeof s.client.serverId === 'function' && s.client.serverId());
    if (server) query.set('serverId', server);
    return '#/details?' + query.toString();
  }

  function getArtwork(client, item) {
    if (!item || !/^(Movie|Series)$/.test(item.Type) || !item.Name || !item.Id) return null;
    var choices = [];
    if (item.BackdropImageTags && item.BackdropImageTags[0]) choices.push({ type: 'Backdrop', tag: item.BackdropImageTags[0], index: 0 });
    if (item.ImageTags && item.ImageTags.Thumb) choices.push({ type: 'Thumb', tag: item.ImageTags.Thumb });
    var getUrl = client.getScaledImageUrl || client.getImageUrl;
    return new Promise(function (resolve) {
      var image = new Image();
      var timeout = setTimeout(function () { resolve(null); }, 5000);
      function next() {
        if (!choices.length || typeof getUrl !== 'function') { clearTimeout(timeout); resolve(null); return; }
        var options = Object.assign(choices.shift(), { maxWidth: 1920, quality: 87 });
        var url;
        try { url = getUrl.call(client, item.Id, options); } catch (_) { next(); return; }
        if (!url) { next(); return; }
        image.onload = function () { clearTimeout(timeout); resolve({ item: item, url: url }); };
        image.onerror = next;
        image.src = url;
      }
      next();
    });
  }

  async function collect(s) {
    var seen = new Set();
    var ids = Array.from(s.host.querySelectorAll('.card[data-id][data-type="Movie"], .card[data-id][data-type="Series"]')).map(function (card) { return card.dataset.id; }).filter(function (id) {
      if (!id || seen.has(id)) return false;
      seen.add(id); return true;
    }).slice(0, 8);
    var items = await Promise.all(ids.map(async function (id) {
      try { return await s.client.getItem(s.user, id); } catch (_) { return null; }
    }));
    if (!active(s)) return [];
    var slides = (await Promise.all(items.map(function (item) { return getArtwork(s.client, item); }))).filter(Boolean);
    if (slides.length < 5 && active(s) && typeof s.client.getItems === 'function') {
      try {
        var result = await s.client.getItems(s.user, { IncludeItemTypes: 'Movie,Series', Recursive: true, Fields: 'Overview', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 12, ImageTypeLimit: 1, EnableImageTypes: 'Backdrop,Thumb' });
        if (!active(s)) return [];
        var candidates = (result.Items || []).filter(function (item) { return !seen.has(item.Id); }).slice(0, 6);
        slides = slides.concat((await Promise.all(candidates.map(function (item) { return getArtwork(s.client, item); }))).filter(Boolean));
      } catch (_) { /* Existing Home titles can still be shown. */ }
    }
    return slides.slice(0, 5);
  }

  function findPlay(host, id) {
    var cards = host.querySelectorAll('.card[data-id]');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].dataset.id !== id) continue;
      var button = cards[i].querySelector('[data-action="play"]');
      if (button) return button;
      if (cards[i].dataset.action === 'play') return cards[i];
    }
    return null;
  }

  function mount(s, slides) {
    var box = document.createElement('section');
    box.id = 'nfHomeBillboard';
    box.setAttribute('aria-label', 'Pilihan dari koleksi');
    box.innerHTML = '<div class="nfh-art" aria-hidden="true"></div><div class="nfh-copy">' +
      '<div class="nfh-kicker"><b aria-hidden="true">N</b> <span></span></div><h2></h2><p class="nfh-meta"></p><p class="nfh-overview"></p>' +
      '<div class="nfh-actions"><a class="nfh-play">▶ <span>Play</span></a><a class="nfh-info">ⓘ <span>More Info</span></a></div></div>' +
      '<div class="nfh-nav" aria-label="Kontrol carousel"></div>';
    var q = function (sel) { return box.querySelector(sel); };
    var index = 0, paused = motion.matches, hovering = false, dots = [];
    var nav = q('.nfh-nav'), play = q('.nfh-play'), info = q('.nfh-info');
    var pause;
    function render(i) {
      index = i;
      var slide = slides[i], item = slide.item;
      q('.nfh-art').style.backgroundImage = 'url(' + JSON.stringify(slide.url) + ')';
      q('.nfh-kicker span').textContent = item.Type === 'Series' ? 'Serial' : 'Film';
      q('h2').textContent = item.Name;
      var duration = item.RunTimeTicks ? Math.round(item.RunTimeTicks / 600000000) + 'm' : '';
      var score = Number(item.CommunityRating) > 0 ? '★ ' + Number(item.CommunityRating).toFixed(1) : '';
      q('.nfh-meta').textContent = [item.ProductionYear, item.OfficialRating, duration, score].filter(Boolean).join('  ·  ');
      q('.nfh-overview').textContent = item.Overview || '';
      play.href = info.href = detail(s, item);
      dots.forEach(function (dot, k) { dot.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    }
    play.addEventListener('click', function (event) {
      var item = slides[index].item;
      var button = findPlay(s.host, item.Id);
      if (button) { event.preventDefault(); button.click(); }
    });
    function restart() {
      clearInterval(s.timer);
      if (!paused && slides.length > 1) s.timer = setInterval(function () {
        if (active(s) && !document.hidden && !hovering && !box.contains(document.activeElement)) render((index + 1) % slides.length);
      }, 8000);
    }
    if (slides.length > 1) {
      slides.forEach(function (slide, i) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'nfh-dot';
        button.setAttribute('aria-label', 'Slide ' + (i + 1) + ': ' + slide.item.Name);
        button.addEventListener('click', function () { render(i); restart(); });
        nav.appendChild(button); dots.push(button);
      });
      pause = document.createElement('button');
      pause.type = 'button';
      pause.className = 'nfh-pause';
      function label() { pause.textContent = paused ? '▶' : 'Ⅱ'; pause.setAttribute('aria-label', paused ? 'Putar slide otomatis' : 'Jeda slide otomatis'); }
      pause.addEventListener('click', function () { paused = !paused; label(); restart(); });
      label(); nav.appendChild(pause);
    }
    box.addEventListener('mouseenter', function () { hovering = true; });
    box.addEventListener('mouseleave', function () { hovering = false; });
    render(0);
    s.box = box;
    s.host.insertBefore(box, s.host.firstChild);
    restart();
  }

  function refresh() {
    var host = home(), client = window.ApiClient;
    if (!host || !client || nativeMediaBar() || typeof client.getCurrentUserId !== 'function' || typeof client.getItem !== 'function') { reset(); return; }
    var user = client.getCurrentUserId();
    if (!user) { reset(); return; }
    if (state && (state.host !== host || state.user !== user || state.client !== client || (state.box && !state.box.isConnected))) reset();
    if (state) return;
    var attempt = state = { host: host, client: client, user: user, box: null, timer: 0 };
    collect(attempt).then(function (slides) {
      if (active(attempt) && !nativeMediaBar() && slides.length) mount(attempt, slides);
      else if (state === attempt && !slides.length) setTimeout(function () {
        if (state === attempt && !attempt.box) reset();
      }, 5000);
    }).catch(function () { if (state === attempt) reset(); });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(function () { frame = 0; refresh(); });
  }
  function start() {
    new MutationObserver(function () { if (state || document.querySelector('.homeSectionsContainer')) schedule(); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden'] });
    window.addEventListener('hashchange', schedule);
    var tries = 0;
    var boot = setInterval(function () { schedule(); if (++tries >= 30) clearInterval(boot); }, 700);
    schedule();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
