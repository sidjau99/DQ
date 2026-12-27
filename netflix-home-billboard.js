/* Jellyfin Web 12: Home carousel for the top 3 movies this year and the top 7 from all earlier years. */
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
      if (host.closest('.hide, [hidden], #favoritesTab') || !host.getClientRects().length) return false;
      // The profile menu can mark the app root aria-hidden while Home stays visible.
      // Honor aria-hidden inside Home, not on an ancestor outside the Home page.
      var page = host.closest('.homePage, #homePage, #homeTab');
      var ariaHidden = host.closest('[aria-hidden="true"]');
      return !ariaHidden || !page || !page.contains(ariaHidden);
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
    if (!item || item.Type !== 'Movie' || !item.Name || !item.Id) return null;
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
    var now = new Date();
    var year = now.getFullYear();
    var today = year + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    var seen = new Set(), start = 0, limit = 100;
    var current = { quota: 3, top: [] };
    var earlier = { quota: 7, top: [] };
    var groups = [current, earlier];
    var options = {
      IncludeItemTypes: 'Movie', Recursive: true,
      Fields: 'Overview', SortBy: 'CommunityRating,ProductionYear,PremiereDate,SortName', SortOrder: 'Descending',
      Limit: limit, ImageTypeLimit: 1, EnableImageTypes: 'Backdrop,Thumb', EnableTotalRecordCount: true
    };
    function rank(a, b) {
      return b.rating - a.rating || b.release.localeCompare(a.release) || a.item.Id.localeCompare(b.item.Id);
    }
    while (active(s)) {
      var result = await s.client.getItems(s.user, Object.assign({ StartIndex: start }, options));
      if (!active(s)) return [];
      var items = result && Array.isArray(result.Items) ? result.Items : [];
      if (!items.length) break;
      var newIds = 0;
      items.forEach(function (item) {
        if (!item || !item.Id || seen.has(item.Id)) return;
        seen.add(item.Id);
        newIds++;
        if (item.Type !== 'Movie' || !item.Name || item.IsPlaceHolder || item.LocationType === 'Virtual') return;
        var rating = Number(item.CommunityRating);
        if (!Number.isFinite(rating) || rating <= 0) return;
        var date = (String(item.PremiereDate || '').match(/^\d{4}-\d{2}-\d{2}(?=T|$)/) || [])[0];
        var releaseYear = Number(item.ProductionYear) || Number(date && date.slice(0, 4));
        if (!Number.isInteger(releaseYear) || releaseYear < 1 || releaseYear > year || (date && date > today)) return;
        var group = releaseYear === year ? current : earlier;
        var release = date && Number(date.slice(0, 4)) === releaseYear ? date : String(releaseYear) + '-01-01';
        group.top.push({ item: item, rating: rating, release: release });
      });
      groups.forEach(function (group) {
        group.top.sort(rank);
        group.top = group.top.slice(0, group.quota);
      });
      start += items.length;
      var total = Number(result.TotalRecordCount);
      if (!newIds || (total > 0 ? start >= total : items.length < limit)) break;
      // Stop only once both groups are full and no later page can even tie either cutoff.
      var lastRating = Number(items[items.length - 1] && items[items.length - 1].CommunityRating);
      if (Number.isFinite(lastRating) && lastRating > 0 && groups.every(function (group) {
        return group.top.length === group.quota && lastRating < group.top[group.quota - 1].rating;
      })) break;
    }
    if (!active(s)) return [];
    var top = [];
    groups.forEach(function (group) { top = top.concat(group.top); });
    // Shuffle playback order only after picking each year's highest-rated films.
    for (var i = top.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var entry = top[i]; top[i] = top[j]; top[j] = entry;
    }
    return Promise.all(top.map(async function (entry) {
      return (await getArtwork(s.client, entry.item)) || { item: entry.item, url: null };
    }));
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

  /* Keep Home usable even when a Jellyfin client skips the optional theme CSS.
     This fallback mirrors section 6 of netflix-elegantfin-jf12.css. */
  function ensureBillboardStyles(box) {
    if (document.getElementById('nfHomeBillboardFallback')) return;
    var outer = getComputedStyle(box);
    var art = getComputedStyle(box.querySelector('.nfh-art'));
    if (outer.display === 'flex' && outer.isolation === 'isolate' && art.position === 'absolute') return;
    var style = document.createElement('style');
    style.id = 'nfHomeBillboardFallback';
    style.textContent = `
#nfHomeBillboard {
  position: relative;
  isolation: isolate;
  display: flex;
  min-height: clamp(420px, 67vh, 710px);
  align-items: flex-end;
  box-sizing: border-box;
  overflow: hidden;
  margin: 0 0 clamp(18px, 3vw, 44px);
  padding: 44px clamp(20px, 4vw, 80px) clamp(58px, 8vh, 82px);
  color: #fff;
  background: #141414;
}
#nfHomeBillboard .nfh-art {
  position: absolute;
  z-index: -2;
  inset: 0;
  background-size: cover;
  background-position: center 29%;
  background-repeat: no-repeat;
}
#nfHomeBillboard::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  content: "";
  background: linear-gradient(90deg, rgb(0 0 0 / .91), rgb(0 0 0 / .40) 49%, transparent 84%),
              linear-gradient(0deg, #141414 0%, rgb(20 20 20 / .33) 31%, transparent 62%);
  pointer-events: none;
}
#nfHomeBillboard .nfh-copy { max-width: min(100%, 43rem); min-width: 0; }
#nfHomeBillboard .nfh-kicker { color: #ddd; font-size: .78rem; font-weight: 750; letter-spacing: .16em; text-transform: uppercase; }
#nfHomeBillboard .nfh-kicker b { font-size: 1.12rem; color: var(--nf-red, #e50914); margin-inline-end: .3em; }
#nfHomeBillboard h2 { margin: .28em 0 .2em; font-size: clamp(2.15rem, 4.7vw, 4.8rem); line-height: 1.03; font-weight: 850; text-wrap: balance; overflow-wrap: anywhere; }
#nfHomeBillboard .nfh-meta { margin: .7rem 0; font-size: .9rem; font-weight: 700; }
#nfHomeBillboard .nfh-overview { margin: .75rem 0 0; color: #eee; max-width: 49ch; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
#nfHomeBillboard p:empty { display: none; }
#nfHomeBillboard .nfh-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1.03rem; }
#nfHomeBillboard .nfh-actions a { display: inline-flex; align-items: center; gap: .5rem; min-height: 42px; box-sizing: border-box; padding: .45rem 1.1rem; border-radius: .25rem; text-decoration: none; font-weight: 750; }
#nfHomeBillboard .nfh-play { color: #141414; background: white; }
#nfHomeBillboard .nfh-info { color: #fff; background: rgb(109 109 110 / .8); }
#nfHomeBillboard .nfh-play:hover { background: #dedede; }
#nfHomeBillboard .nfh-info:hover { background: #575757; }
#nfHomeBillboard .nfh-nav { display: flex; align-items: center; position: absolute; inset-inline-start: clamp(20px, 4vw, 80px); bottom: clamp(9px, 2.5vh, 22px); }
#nfHomeBillboard .nfh-nav button { position: relative; width: 30px; height: 30px; border: 0; padding: 0; background: transparent; color: #fff; cursor: pointer; }
#nfHomeBillboard .nfh-arrow { position: absolute; top: 50%; transform: translateY(-50%); z-index: 3; width: clamp(34px, 3vw, 46px); height: clamp(64px, 9vh, 86px); padding: 0; border: 0; background: linear-gradient(90deg, rgb(0 0 0 / .55), rgb(0 0 0 / .28)); color: #fff; font-size: clamp(24px, 2.4vw, 34px); line-height: 1; cursor: pointer; opacity: 0; transition: opacity .18s ease, background .18s ease; }
#nfHomeBillboard .nfh-prev { inset-inline-start: 0; border-start-end-radius: .25rem; border-end-end-radius: .25rem; }
#nfHomeBillboard .nfh-next { inset-inline-end: 0; border-start-start-radius: .25rem; border-end-start-radius: .25rem; }
#nfHomeBillboard:hover .nfh-arrow, #nfHomeBillboard .nfh-arrow:focus-visible { opacity: 1; }
#nfHomeBillboard .nfh-arrow:hover { background: rgb(0 0 0 / .72); }
@media (max-width: 760px) {
  #nfHomeBillboard .nfh-arrow { opacity: 1; width: 30px; height: 54px; font-size: 20px; background: rgb(0 0 0 / .42); }
}

#nfHomeBillboard .nfh-dot::before { content: ""; display: block; width: 8px; height: 8px; margin: auto; border-radius: 50%; background: #8c8c8c; }
#nfHomeBillboard .nfh-dot[aria-current="true"]::before { background: var(--nf-red, #e50914); }
#nfHomeBillboard :is(button, a):focus-visible { outline: 2px solid white; outline-offset: 2px; }
@media (max-width: 760px) {
  #nfHomeBillboard { min-height: clamp(365px, 60vh, 490px); }
  #nfHomeBillboard .nfh-art { background-position: 61% center; }
  #nfHomeBillboard::before { background: linear-gradient(0deg, #141414 0%, rgb(20 20 20 / .78) 35%, transparent 92%); }
  #nfHomeBillboard .nfh-overview { -webkit-line-clamp: 2; }
}
`;
    document.head.appendChild(style);
  }

  /* Always load the layout split, even if the optional legacy skin is installed. */
  function ensureResponsiveBillboardStyles() {
    if (document.getElementById('nfHomeBillboardLayouts')) return;
    var style = document.createElement('style');
    style.id = 'nfHomeBillboardLayouts';
    style.textContent = `
#nfHomeBillboard .nfh-mobile-nav { display: none; }
@media (max-width: 760px), (max-height: 500px) and (pointer: coarse) {
  #nfHomeBillboard {
    --nfh-mobile-pad: clamp(14px, 4.6vw, 24px);
    min-height: 0;
    display: block;
    padding: clamp(126px, 39vw, 210px) var(--nfh-mobile-pad) 2px;
    margin: 0 0 12px;
  }
  #nfHomeBillboard .nfh-art {
    background-size: 100% auto;
    background-position: center top;
  }
  #nfHomeBillboard::before {
    background: linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / .10) 64px,
      rgb(0 0 0 / .65) clamp(125px, 39vw, 218px), #000 clamp(177px, 56vw, 435px));
  }
  #nfHomeBillboard .nfh-copy { width: 100%; }
  #nfHomeBillboard .nfh-kicker { font-size: .66rem; }
  #nfHomeBillboard .nfh-kicker b { font-size: .92rem; }
  #nfHomeBillboard .nfh-copy h2 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    text-wrap: wrap;
    font-size: clamp(1.38rem, 6.1vw, 2rem);
    line-height: 1.12;
    margin: .24em 0 .26em;
  }
  #nfHomeBillboard .nfh-meta { font-size: .78rem; margin: .35rem 0; }
  #nfHomeBillboard .nfh-overview { font-size: .85rem; -webkit-line-clamp: 2; margin-top: .38rem; }
  #nfHomeBillboard .nfh-actions {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: .7rem;
  }
  #nfHomeBillboard .nfh-actions a {
    justify-content: center;
    min-height: 44px;
    padding: 6px 8px;
    font-size: .86rem;
    text-align: center;
  }
  #nfHomeBillboard .nfh-arrow, #nfHomeBillboard .nfh-nav { display: none; }
  #nfHomeBillboard .nfh-mobile-nav {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    position: relative;
    z-index: 2;
    width: fit-content;
    margin: 4px auto 0;
  }
  #nfHomeBillboard .nfh-mobile-nav button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: #fff;
    font: inherit;
    font-size: 1.2rem;
    cursor: pointer;
  }
  #nfHomeBillboard .nfh-mobile-nav button:hover { background: #232323; }
  #nfHomeBillboard .nfh-mobile-position {
    display: block;
    min-width: 3.5rem;
    color: #dedede;
    font-size: .77rem;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
}
@media (max-height: 500px) and (pointer: coarse) and (orientation: landscape) {
  #nfHomeBillboard { padding-top: 42px; }
  #nfHomeBillboard .nfh-art { background-size: cover; background-position: center 28%; }
  #nfHomeBillboard .nfh-overview { display: none; }
}
`;
    // Keep these component rules ahead of older optional skins regardless of load order.
    style.textContent = style.textContent.replace(/#nfHomeBillboard/g, '#nfHomeBillboard[data-nfh-layouts]');
    document.head.appendChild(style);
  }

  function mount(s, slides) {
    var box = document.createElement('section');
    box.id = 'nfHomeBillboard';
    box.setAttribute('data-nfh-layouts', '');
    box.setAttribute('aria-label', 'Pilihan dari koleksi');
    box.style.touchAction = 'pan-y pinch-zoom';
    box.innerHTML = '<div class="nfh-art" aria-hidden="true"></div><div class="nfh-art" aria-hidden="true"></div><div class="nfh-copy">' +
      '<div class="nfh-kicker"><b aria-hidden="true">N</b> <span></span></div><h2></h2><p class="nfh-meta"></p><p class="nfh-overview"></p>' +
      '<div class="nfh-actions"><a class="nfh-play">▶ <span>Play</span></a><a class="nfh-info">ⓘ <span>More Info</span></a></div></div>' +
      '<div class="nfh-nav" aria-label="Kontrol carousel"></div>';
    var q = function (sel) { return box.querySelector(sel); };
    var backdropLink = document.createElement('a');
    backdropLink.className = 'nfh-backdrop-link';
    backdropLink.style.cssText = 'position:absolute;inset:0;z-index:1;cursor:pointer;outline-offset:-4px';
    box.insertBefore(backdropLink, q('.nfh-copy'));
    // The scrim and image stay behind the link; controls remain independently clickable.
    Object.assign(q('.nfh-actions').style, { position: 'relative', zIndex: '2' });
    var index = 0, paused = motion.matches, hovering = false, dots = [];
    var nav = q('.nfh-nav'), play = q('.nfh-play'), info = q('.nfh-info');
    nav.style.zIndex = '2';
    var pauseButtons = [], mobilePosition = null;
    var layers = box.querySelectorAll('.nfh-art'), front = 0, fade = null, copyFade = null;
    var copy = q('.nfh-copy'), rendered = false;
    var gesture = null, ignoreClicksUntil = 0;
    layers[1].style.opacity = '0';
    function showArtwork(url) {
      var image = url ? 'url(' + JSON.stringify(url) + ')' : 'none';
      if (!rendered) { layers[front].style.backgroundImage = image; return; }
      if (fade) { fade.cancel(); fade = null; }
      if (copyFade) { copyFade.cancel(); copyFade = null; }
      var current = layers[front];
      front = 1 - front;
      var incoming = layers[front];
      current.style.zIndex = '-3';
      incoming.style.zIndex = '-2';
      incoming.style.opacity = '1';
      incoming.style.backgroundImage = image;
      if (!motion.matches && typeof incoming.animate === 'function') {
        fade = incoming.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'ease-in-out' });
        copyFade = copy.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
      }
    }
    function render(i) {
      if (rendered && index === i) return;
      index = i;
      var slide = slides[i], item = slide.item;
      showArtwork(slide.url);
      rendered = true;
      q('.nfh-kicker span').textContent = item.Type === 'Series' ? 'Serial' : 'Film';
      q('h2').textContent = item.Name;
      var duration = item.RunTimeTicks ? Math.round(item.RunTimeTicks / 600000000) + 'm' : '';
      var score = Number(item.CommunityRating) > 0 ? '★ ' + Number(item.CommunityRating).toFixed(1) : '';
      q('.nfh-meta').textContent = [item.ProductionYear, item.OfficialRating, duration, score].filter(Boolean).join('  ·  ');
      q('.nfh-overview').textContent = item.Overview || '';
      backdropLink.href = play.href = info.href = detail(s, item);
      backdropLink.setAttribute('aria-label', 'Buka detail: ' + item.Name);
      dots.forEach(function (dot, k) { dot.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      if (mobilePosition) {
        mobilePosition.textContent = (i + 1) + ' / ' + slides.length;
        mobilePosition.setAttribute('aria-label', 'Slide ' + (i + 1) + ' dari ' + slides.length);
      }
    }
    play.addEventListener('click', function (event) {
      var item = slides[index].item;
      var button = findPlay(s.host, item.Id);
      if (button) { event.preventDefault(); button.click(); }
    });
    function restart() {
      clearInterval(s.timer);
      if (!paused && slides.length > 1) s.timer = setInterval(function () {
        if (active(s) && !document.hidden && !hovering && !gesture && !box.contains(document.activeElement)) render((index + 1) % slides.length);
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
      function labelPause() {
        pauseButtons.forEach(function (button) {
          button.textContent = paused ? '▶' : 'Ⅱ';
          button.setAttribute('aria-label', paused ? 'Putar slide otomatis' : 'Jeda slide otomatis');
        });
      }
      function addPause(parent) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'nfh-pause';
        button.addEventListener('click', function () { paused = !paused; labelPause(); restart(); });
        parent.appendChild(button);
        pauseButtons.push(button);
      }
      function addMobileStep(parent, direction, glyph, label) {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = glyph;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', function () {
          render((index + direction + slides.length) % slides.length);
          restart();
        });
        parent.appendChild(button);
      }
      addPause(nav);
      var mobileNav = document.createElement('div');
      mobileNav.className = 'nfh-mobile-nav';
      mobileNav.setAttribute('role', 'group');
      mobileNav.setAttribute('aria-label', 'Kontrol carousel');
      addMobileStep(mobileNav, -1, '‹', 'Slide sebelumnya');
      mobilePosition = document.createElement('span');
      mobilePosition.className = 'nfh-mobile-position';
      mobileNav.appendChild(mobilePosition);
      addMobileStep(mobileNav, 1, '›', 'Slide berikutnya');
      addPause(mobileNav);
      labelPause();
      box.appendChild(mobileNav);
    }
    if (slides.length > 1) {
      // Prev / next arrows over the artwork.
      var mkArrow = function (cls, glyph, label) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'nfh-arrow ' + cls;
        b.textContent = glyph;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          render((index + (cls === 'nfh-prev' ? -1 : 1) + slides.length) % slides.length);
          restart();
        });
        box.appendChild(b);
        return b;
      };
      mkArrow('nfh-prev', '\u2039', 'Slide sebelumnya');
      mkArrow('nfh-next', '\u203A', 'Slide berikutnya');
    }
    if (slides.length > 1) {
      box.addEventListener('pointerdown', function (ev) {
        if (ev.pointerType !== 'touch' || !ev.isPrimary) return;
        ignoreClicksUntil = 0;
        if (ev.target.closest('.nfh-actions, .nfh-nav, .nfh-mobile-nav, .nfh-arrow')) return;
        gesture = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      });
      box.addEventListener('pointerup', function (ev) {
        if (!gesture || gesture.id !== ev.pointerId) return;
        var dx = ev.clientX - gesture.x, dy = ev.clientY - gesture.y;
        gesture = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 12) ignoreClicksUntil = Date.now() + 450;
        var threshold = Math.min(72, Math.max(40, box.clientWidth * 0.10));
        if (Math.abs(dx) >= threshold && Math.abs(dx) > 1.25 * Math.abs(dy)) {
          render((index + (dx < 0 ? 1 : -1) + slides.length) % slides.length);
          restart();
        }
      });
      box.addEventListener('pointercancel', function (ev) {
        if (gesture && gesture.id === ev.pointerId) gesture = null;
      });
      backdropLink.addEventListener('click', function (ev) {
        if (ev.detail !== 0 && Date.now() < ignoreClicksUntil) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      });
    }
    box.addEventListener('mouseenter', function () { hovering = true; });
    box.addEventListener('mouseleave', function () { hovering = false; });
    render(0);
    s.box = box;
    s.host.insertBefore(box, s.host.firstChild);
    ensureBillboardStyles(box);
    ensureResponsiveBillboardStyles();
    restart();
  }

  function refresh() {
    var host = home(), client = window.ApiClient;
    if (!host || !client || nativeMediaBar() || typeof client.getCurrentUserId !== 'function' || typeof client.getItems !== 'function') { reset(); return; }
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
