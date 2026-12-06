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
    return imageCandidates(item)[0] || '';
  }

  /* Ordered list of URLs to try. Jellyfin 12 returns a 404 when a backdrop
     URL is requested without its tag, and a failed background-image renders
     as a black hero. We keep the tag and walk down to the poster. */
  function imageCandidates(item) {
    var client = api();
    var out = [];
    var tags = item.BackdropImageTags || [];
    var prim = (item.ImageTags && item.ImageTags.Primary) || '';
    var thumb = (item.ImageTags && item.ImageTags.Thumb) || '';
    var fn = client.getImageUrl || client.getScaledImageUrl;
    var base = client.serverAddress();
    var token = typeof client.accessToken === 'function' ? client.accessToken() : '';
    var opts = [];

    if (tags.length) opts.push({ type: 'Backdrop', index: 0, tag: tags[0] });
    else if (prim) opts.push({ type: 'Primary', tag: prim });
    if (prim) opts.push({ type: 'Primary', tag: prim });
    if (thumb) opts.push({ type: 'Thumb', tag: thumb });

    opts.forEach(function (o) {
      var url = '';
      if (typeof fn === 'function') {
        try {
          url = fn.call(client, item.Id, {
            type: o.type,
            index: o.index,
            tag: o.tag,
            maxWidth: 1920,
            quality: 90
          });
        } catch (e) { url = ''; }
      }
      if (!url) {
        url = base + '/Items/' + item.Id + '/Images/' + o.type +
          (o.index != null ? '/' + o.index : '/0') +
          '?maxWidth=1920&quality=90' +
          (o.tag ? '&tag=' + encodeURIComponent(o.tag) : '') +
          (token ? '&api_key=' + token : '');
      }
      if (url && out.indexOf(url) === -1) out.push(url);
    });

    return out;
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


  /* ---------- detail page: layout bersih (tanpa bergantung CSS) ----------
     jellyfin 12 menaruh poster float dengan top:-12.96em sehingga menimpa
     hero dan judul, plus .detailPageWrapperContainer min-height:60vh.
     Di sini kita paksa dua kolom: poster 260px di kiri, judul/tombol di kanan. */
  /* ---------- detail page: header versi kita sendiri ----------
     Judul/meta dari Jellyfin ter-clip oleh layout ribbon-nya, jadi kita
     bangun blok header sendiri dan pindahkan tombol Play ke dalamnya. */
  var detailCache = {};

  function buildDetailHead(page, item) {
    if (!page || !item || !item.Name) return;
    if (window.innerWidth < 768) return;
    if (page.querySelector('.nf-head')) return;

    var pc = page.querySelector('.detailPagePrimaryContainer');
    var ribbon = page.querySelector('.detailRibbon');
    if (!pc || !ribbon) return;

    var head = document.createElement('div');
    head.className = 'nf-head';

    var title = document.createElement('h1');
    title.className = 'nf-title';
    title.textContent = item.Name;
    head.appendChild(title);

    var meta = document.createElement('div');
    meta.className = 'nf-meta';
    var bits = [];
    if (item.ProductionYear) bits.push('<span>' + item.ProductionYear + '</span>');
    if (item.RunTimeTicks) bits.push('<span>' + Math.round(item.RunTimeTicks / 600000000) + 'm</span>');
    if (item.OfficialRating) bits.push('<span class="nf-chip">' + item.OfficialRating + '</span>');
    if (item.CommunityRating) bits.push('<span class="nf-score">★ ' + Number(item.CommunityRating).toFixed(1) + '</span>');
    meta.innerHTML = bits.join('');
    head.appendChild(meta);

    var buttons = ribbon.querySelector('.mainDetailButtons');
    if (buttons) head.appendChild(buttons);

    pc.appendChild(head);
    ribbon.style.setProperty('display', 'none', 'important');
  }

  function styleDetailPage(page) {
    if (!page) return;
    if (window.innerWidth < 768) return;

    var imp = function (el, prop, val) {
      if (el) el.style.setProperty(prop, val, 'important');
    };

    var wc = page.querySelector('.detailPageWrapperContainer');
    var pc = page.querySelector('.detailPagePrimaryContainer');
    var ribbon = page.querySelector('.detailRibbon');
    var logo = page.querySelector('.detailLogo');

    var imgc = null;
    var containers = page.querySelectorAll('.detailImageContainer');
    for (var ci = 0; ci < containers.length; ci++) {
      if (containers[ci].querySelector('.card') && containers[ci].getClientRects().length) {
        imgc = containers[ci];
        break;
      }
    }

    if (wc) {
      imp(wc, 'min-height', '0');
      imp(wc, 'display', 'block');
    }

    if (pc) {
      imp(pc, 'display', 'flex');
      imp(pc, 'align-items', 'center');
      imp(pc, 'gap', '36px');
      imp(pc, 'padding', '18px 4vw 0');
      imp(pc, 'background', 'transparent');
      imp(pc, 'overflow', 'visible');
    }

    if (imgc) {
      imp(imgc, 'flex', '0 0 260px');
      imp(imgc, 'width', '260px');
      imp(imgc, 'max-width', '260px');
      var card = imgc.querySelector('.card');
      if (card) {
        imp(card, 'position', 'relative');
        imp(card, 'float', 'none');
        imp(card, 'top', '0');
        imp(card, 'left', '0');
        imp(card, 'width', '260px');
        imp(card, 'max-width', '260px');
        imp(card, 'min-width', '0');
        imp(card, 'max-height', '390px');
        imp(card, 'margin', '0');
        imp(card, 'z-index', '3');
        var poster = card.querySelector('img');
        if (poster) {
          imp(poster, 'width', '100%');
          imp(poster, 'height', 'auto');
          imp(poster, 'max-height', '390px');
          imp(poster, 'object-fit', 'contain');
        }
      }
    }

    if (ribbon) {
      imp(ribbon, 'flex', '0 1 auto');
      imp(ribbon, 'width', 'auto');
      imp(ribbon, 'min-width', '0');
      imp(ribbon, 'margin', '0');
      imp(ribbon, 'height', 'auto');
      imp(ribbon, 'padding', '0');
      imp(ribbon, 'background', 'transparent');
    }

    if (logo) {
      imp(logo, 'width', '280px');
      imp(logo, 'height', '110px');
      imp(logo, 'top', '26px');
      imp(logo, 'left', '4vw');
      imp(logo, 'right', 'auto');
    }

    var info = page.querySelector('.infoWrapper');
    if (info) {
      imp(info, 'flex', '0 0 auto');
      imp(info, 'max-width', '100%');
    }

    var title = page.querySelector('.nameContainer .itemName');
    if (title) {
      imp(title, 'overflow', 'visible');
      imp(title, 'white-space', 'normal');
      imp(title, 'text-overflow', 'clip');
    }

    var prim = page.querySelector('.detailPagePrimaryContent');
    if (prim) imp(prim, 'padding-left', '4vw');

    page.setAttribute('data-nf-layout', '1');
  }

  /* ---------- detail page: isi backdrop kalau item tidak punya ----------
     Struktur jellyfin-web 12.x:
       #itemDetailPage > #itemBackdrop (40vh) + .detailLogo
       > .detailPageWrapperContainer > .detailPagePrimaryContainer
     Kalau item tidak punya Backdrop, hero 40vh tetap ada tapi hitam.
     Kita isi dengan poster yang diblur supaya tidak jadi lubang hitam. */
  function detailId() {
    var h = window.location.hash || '';
    var m = h.match(/[?&]id=([a-zA-Z0-9]+)/);
    return m ? m[1] : null;
  }

  function bgUrl(el) {
    if (!el) return '';
    var inline = el.style && el.style.backgroundImage ? el.style.backgroundImage : '';
    if (inline && inline !== 'none') return inline;
    try {
      var v = window.getComputedStyle(el).backgroundImage || '';
      return v === 'none' ? '' : v;
    } catch (e) { return ''; }
  }

  function clearFallback(page, bd) {
    if (bd) {
      bd.style.filter = '';
      bd.style.transform = '';
      bd.style.transformOrigin = '';
      bd.removeAttribute('data-nf-patched');
      bd.removeAttribute('data-nf-url');
      bd.removeAttribute('data-nf-checking');
      bd.removeAttribute('data-nf-blur');
    }
    if (page) page.classList.remove('nf-fallback-backdrop');
  }

  function ensureDetailBackdrop() {
    var page = document.getElementById('itemDetailPage');
    if (!page) return;
    var bd = document.getElementById('itemBackdrop') || page.querySelector('.itemBackdrop');
    if (!bd) return;

    var id = detailId();
    if (!id) return;

    styleDetailPage(page);

    if (page.getAttribute('data-nf-id') !== id) {
      page.setAttribute('data-nf-id', id);
      detailCache[id] = null;
    }

    var item = detailCache[id];
    if (item) {
      buildDetailHead(page, item);
      applyDetailBackdrop(page, bd, item, id);
      return;
    }

    if (bd.getAttribute('data-nf-checking') === id) return;
    bd.setAttribute('data-nf-checking', id);

    try {
      api().getItem(userId(), id).then(function (it) {
        bd.removeAttribute('data-nf-checking');
        if (!it) return;
        detailCache[id] = it;
        buildDetailHead(page, it);
        applyDetailBackdrop(page, bd, it, id);
      }).catch(function () {
        bd.removeAttribute('data-nf-checking');
      });
    } catch (e) {
      bd.removeAttribute('data-nf-checking');
    }
  }

  function applyDetailBackdrop(page, bd, item, id) {
    if (bd.getAttribute('data-nf-patched') === id) {
      var mine = bd.getAttribute('data-nf-url') || '';
      var now = bgUrl(bd);
      if (mine && now && now.indexOf(mine) === -1) { clearFallback(page, bd); return; }
      if (bd.getAttribute('data-nf-blur') === '1') page.classList.add('nf-fallback-backdrop');
      return;
    }

    if (bd.getAttribute('data-nf-checking') === id) return;
    bd.setAttribute('data-nf-checking', id);

    var urls = imageCandidates(item);
    var hasBd = item.BackdropImageTags && item.BackdropImageTags.length;

    function paint(url, isPoster) {
      bd.removeAttribute('data-nf-checking');
      if (!url) return;
      bd.setAttribute('data-nf-patched', id);
      bd.setAttribute('data-nf-url', url);
      bd.setAttribute('data-nf-blur', isPoster ? '1' : '0');
      bd.style.backgroundImage = 'url("' + url + '")';
      bd.style.backgroundPosition = 'center 22%';
      bd.style.backgroundSize = 'cover';
      bd.style.filter = isPoster ? 'blur(32px) brightness(.72) saturate(1.45)' : '';
      bd.style.transform = isPoster ? 'scale(1.1)' : '';
      bd.style.transformOrigin = isPoster ? 'center top' : '';
      if (isPoster) page.classList.add('nf-fallback-backdrop');
      else page.classList.remove('nf-fallback-backdrop');

      var tries = 0;
      var watch = window.setInterval(function () {
        var cur = bgUrl(bd);
        if (cur && cur.indexOf(url) === -1) {
          clearFallback(page, bd);
          window.clearInterval(watch);
          return;
        }
        if (++tries > 20) window.clearInterval(watch);
      }, 200);
    }

    /* Walk the candidates until one actually loads, so we never leave a
       broken URL painting the hero black. */
    (function next(i) {
      if (!page.contains(bd)) { bd.removeAttribute('data-nf-checking'); return; }
      if (i >= urls.length) { bd.removeAttribute('data-nf-checking'); return; }
      var url = urls[i];
      var img = new Image();
      img.onload = function () { paint(url, !hasBd || i > 0); };
      img.onerror = function () { next(i + 1); };
      img.src = url;
    })(0);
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
    ensureDetailBackdrop();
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
