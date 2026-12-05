/* ==========================================================================
   NETFLIX LAYER for Jellyfin  ·  companion script for 05-netflix.css
   Menambahkan yang tidak bisa dikerjakan CSS saja:
     1. Billboard berputar di home (pakai item + backdrop asli dari API)
     2. Baris Top 10 dengan angka besar (menomori section tertentu)
   Tempel lewat javascript injector (File Transformation / custom JS plugin),
   setelah jellyfin-web dimuat. Aman dijalankan berulang (ada guard).
   ========================================================================== */
(function () {
  'use strict';

  if (window.__nfLayerLoaded) return;
  window.__nfLayerLoaded = true;

  var CFG = {
    billboard: true,
    rotateMs: 8000,          /* jeda antar slide */
    maxSlides: 5,
    fadeMs: 450,
    topTen: true,
    topTenSection: 'Recently Added',  /* judul section yang mau diberi nomor */
    topTenCount: 10
  };

  var slides = [];
  var index = 0;
  var timer = null;
  var currentItem = null;

  /* ---------- helpers ---------- */
  function api() {
    return window.ApiClient || null;
  }

  function userId() {
    try {
      return api().getCurrentUserId();
    } catch (e) {
      return null;
    }
  }

  function isHome() {
    var h = window.location.hash || '';
    return h === '' || h === '#/' || h.indexOf('/home') !== -1;
  }

  function when(cond, fn, tries, delay) {
    var left = tries == null ? 40 : tries;
    var wait = delay == null ? 500 : delay;

    (function attempt() {
      var ok = false;
      try { ok = !!cond(); } catch (e) { ok = false; }
      if (ok) { fn(); return; }
      if (left-- <= 0) return;
      window.setTimeout(attempt, wait);
    })();
  }

  function imageFor(item) {
    var client = api();
    var hasBackdrop = item.BackdropImageTags && item.BackdropImageTags.length;
    var type = hasBackdrop ? 'Backdrop' : 'Primary';
    var fn = client.getImageUrl || client.getScaledImageUrl;

    if (typeof fn === 'function') {
      try {
        return fn.call(client, item.Id, {
          type: type,
          maxWidth: 1920,
          quality: 90
        });
      } catch (e) { /* fall through */ }
    }

    var base = client.serverAddress();
    var token = typeof client.accessToken === 'function' ? client.accessToken() : '';
    return base + '/Items/' + item.Id + '/Images/' + type + '/0?maxWidth=1920&quality=90' +
      (token ? '&api_key=' + token : '');
  }

  function metaLine(item) {
    var parts = [];
    if (item.ProductionYear) parts.push('<span>' + item.ProductionYear + '</span>');
    if (item.OfficialRating) parts.push('<span class="nf-chip">' + item.OfficialRating + '</span>');
    if (item.RunTimeTicks) parts.push('<span>' + Math.round(item.RunTimeTicks / 600000000) + 'm</span>');
    if (item.CommunityRating) parts.push('<span class="nf-match">★ ' + Number(item.CommunityRating).toFixed(1) + '</span>');
    return parts.join('');
  }

  function detailUrl(id) {
    return '#/details?id=' + id;
  }

  function playItem(item) {
    if (!item) return;
    if (window.playbackManager && typeof window.playbackManager.play === 'function') {
      try {
        window.playbackManager.play({ items: [item] });
        return;
      } catch (e) { /* fallback */ }
    }
    window.location.hash = detailUrl(item.Id);
  }

  /* ---------- billboard ---------- */
  function buildBillboard() {
    if (!CFG.billboard || !isHome()) return;
    if (document.getElementById('nfBillboard')) return;

    var host = document.querySelector('.homeSectionsContainer') ||
               document.getElementById('homePage');
    if (!host) return;

    var ids = [];
    var seen = {};
    var cards = document.querySelectorAll('.homeSectionsContainer .card[data-id], #homePage .card[data-id]');
    for (var i = 0; i < cards.length && ids.length < CFG.maxSlides + 6; i++) {
      var id = cards[i].getAttribute('data-id');
      var type = cards[i].getAttribute('data-type') || '';
      if (!id || seen[id]) continue;
      if (type && ['Movie', 'Series'].indexOf(type) === -1) continue;
      seen[id] = true;
      ids.push(id);
    }
    if (!ids.length) return;

    var box = document.createElement('div');
    box.className = 'nf-billboard';
    box.id = 'nfBillboard';
    box.innerHTML =
      '<div class="nf-bb-art"></div>' +
      '<div class="nf-bb-scrim"></div>' +
      '<div class="nf-bb-content">' +
        '<span class="nf-bb-badge"><span class="nf-n">N</span><span class="nf-bb-kind">Film</span></span>' +
        '<span class="nf-bb-title"></span>' +
        '<div class="nf-bb-meta"></div>' +
        '<span class="nf-bb-desc"></span>' +
        '<div class="nf-bb-actions">' +
          '<button class="nf-bb-play" type="button"><span>▶</span><span>Play</span></button>' +
          '<button class="nf-bb-info" type="button"><span>ⓘ</span><span>More Info</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="nf-bb-dots"></div>' +
      '<span class="nf-bb-age"></span>';

    host.insertBefore(box, host.firstChild);

    var art = box.querySelector('.nf-bb-art');
    var kind = box.querySelector('.nf-bb-kind');
    var title = box.querySelector('.nf-bb-title');
    var meta = box.querySelector('.nf-bb-meta');
    var desc = box.querySelector('.nf-bb-desc');
    var age = box.querySelector('.nf-bb-age');
    var dots = box.querySelector('.nf-bb-dots');
    var playBtn = box.querySelector('.nf-bb-play');
    var infoBtn = box.querySelector('.nf-bb-info');

    function render(k) {
      var s = slides[k];
      if (!s) return;
      currentItem = s.item;

      art.style.backgroundImage = 'url("' + s.image + '")';
      title.textContent = s.item.Name;
      kind.textContent = s.item.Type === 'Series' ? 'Series' : 'Film';
      meta.innerHTML = metaLine(s.item);
      desc.textContent = s.item.Overview || '';
      age.textContent = s.item.OfficialRating || '';

      var items = dots.querySelectorAll('.nf-dot');
      for (var d = 0; d < items.length; d++) {
        items[d].className = 'nf-dot' + (d === k ? ' on' : '');
      }
    }

    function paint(k) {
      box.classList.add('nf-switching');
      window.setTimeout(function () {
        render(k);
        box.classList.remove('nf-switching');
      }, CFG.fadeMs);
    }

    function go(k) {
      if (!slides.length || k === index) return;
      index = (k + slides.length) % slides.length;
      paint(index);
    }

    function start() {
      window.clearInterval(timer);
      if (slides.length > 1) {
        timer = window.setInterval(function () { go(index + 1); }, CFG.rotateMs);
      }
    }

    playBtn.addEventListener('click', function () { playItem(currentItem); });
    infoBtn.addEventListener('click', function () {
      if (currentItem) window.location.hash = detailUrl(currentItem.Id);
    });

    /* ambil detail tiap item supaya dapat overview + backdrop */
    Promise.all(ids.map(function (id) {
      return new Promise(function (resolve) {
        try {
          api().getItem(userId(), id).then(resolve).catch(function () { resolve(null); });
        } catch (e) {
          resolve(null);
        }
      });
    })).then(function (items) {
      slides = items.filter(Boolean).slice(0, CFG.maxSlides).map(function (item) {
        return { item: item, image: imageFor(item) };
      });

      if (!slides.length) {
        box.remove();
        return;
      }

      slides.forEach(function (s, k) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'nf-dot' + (k === 0 ? ' on' : '');
        dot.setAttribute('aria-label', 'Slide ' + (k + 1));
        dot.addEventListener('click', function () {
          go(k);
          start();
        });
        dots.appendChild(dot);
      });

      index = 0;
      render(0);
      start();
    });
  }

  /* ---------- Top 10 numbering ---------- */
  function markTopTen() {
    if (!CFG.topTen) return;

    var sections = document.querySelectorAll('.section');
    for (var i = 0; i < sections.length; i++) {
      var section = sections[i];
      var heading = section.querySelector('.sectionTitle, .listHeader');
      var label = heading ? (heading.textContent || '').trim() : '';
      if (!label || label.toLowerCase().indexOf(CFG.topTenSection.toLowerCase()) === -1) continue;

      var cards = section.querySelectorAll('.cardBox');
      var limit = Math.min(cards.length, CFG.topTenCount);
      for (var c = 0; c < limit; c++) {
        var card = cards[c];
        if (card.querySelector('.nf-rank')) continue;
        var rank = document.createElement('span');
        rank.className = 'nf-rank';
        rank.textContent = String(c + 1);
        card.appendChild(rank);
      }
    }
  }

  /* ---------- boot / re-boot ---------- */
  function refresh() {
    buildBillboard();
    markTopTen();
  }

  when(function () { return window.ApiClient && api().getCurrentUserId(); }, function () {
    refresh();

    /* home sections dimuat async; cek berkala sebentar */
    var ticks = 0;
    var poll = window.setInterval(function () {
      refresh();
      if (++ticks > 20) window.clearInterval(poll);
    }, 1000);

    window.addEventListener('hashchange', function () {
      window.setTimeout(refresh, 600);
    });
  }, 60, 500);
})();
//（注：内容由AI生成）
