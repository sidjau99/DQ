/* Jellyfin 12 detail-page backdrop fix.
   Paints the item's backdrop (with its tag) on #itemBackdrop, verifies that the
   image really loads, and falls back to the poster blurred. It does not touch
   the native detail layout and does not build a home billboard — keep using
   netflix-home-billboard.js for the home hero. */
(function () {
  'use strict';
  if (window.__nfDetailBackdrop) return;
  window.__nfDetailBackdrop = true;

  var cache = {};
  var frame = 0;

  function client() { return window.ApiClient; }
  function api() { return client(); }
  function userId() {
    try { return api().getCurrentUserId(); } catch (e) { return ''; }
  }
  function detailId() {
    var m = (window.location.hash || '').match(/[?&]id=([a-zA-Z0-9]+)/);
    return m ? m[1] : null;
  }

  function imageCandidates(item, cl) {
    var out = [];
    var tags = item.BackdropImageTags || [];
    var prim = (item.ImageTags && item.ImageTags.Primary) || '';
    var thumb = (item.ImageTags && item.ImageTags.Thumb) || '';
    var fn = cl.getImageUrl || cl.getScaledImageUrl;
    var base = cl.serverAddress();
    var token = typeof cl.accessToken === 'function' ? cl.accessToken() : '';
    var opts = [];

    if (tags.length) opts.push({ type: 'Backdrop', index: 0, tag: tags[0] });
    if (prim) opts.push({ type: 'Primary', tag: prim });
    if (thumb) opts.push({ type: 'Thumb', tag: thumb });

    opts.forEach(function (o) {
      var url = '';
      if (typeof fn === 'function') {
        try {
          url = fn.call(cl, item.Id, {
            type: o.type, index: o.index, tag: o.tag,
            maxWidth: 1920, quality: 90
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

  function paint(page, bd, url, blurred) {
    bd.style.backgroundImage = 'url("' + url + '")';
    bd.style.backgroundPosition = 'center 22%';
    bd.style.backgroundSize = 'cover';
    bd.style.filter = blurred ? 'blur(32px) brightness(.72) saturate(1.45)' : '';
    bd.style.transform = blurred ? 'scale(1.1)' : '';
    bd.style.transformOrigin = blurred ? 'center top' : '';
    if (page) page.classList.toggle('nf-fallback-backdrop', !!blurred);
    bd.setAttribute('data-nf-bd', url);
  }

  function applyBackdrop(page, bd, item, cl) {
    var id = item.Id || detailId();
    if (bd.getAttribute('data-nf-bd-id') === id) return;
    bd.setAttribute('data-nf-bd-id', id);

    var urls = imageCandidates(item, cl);
    if (!urls.length) return;

    (function next(i) {
      if (i >= urls.length) return;
      var url = urls[i];
      var probe = new Image();
      probe.onload = function () {
        if (page && !page.contains(bd)) return;
        paint(page, bd, url, i > 0);
      };
      probe.onerror = function () { next(i + 1); };
      probe.src = url;
    })(0);
  }

  function run() {
    var page = document.getElementById('itemDetailPage');
    if (!page) return;
    var bd = document.getElementById('itemBackdrop') || page.querySelector('.itemBackdrop');
    if (!bd) return;

    var id = detailId();
    var cl = api();
    if (!id || !cl || typeof cl.getItem !== 'function') return;

    if (cache[id] && bd.getAttribute('data-nf-bd-id') !== id) {
      applyBackdrop(page, bd, cache[id], cl);
      return;
    }
    if (bd.getAttribute('data-nf-bd-fetch') === id) return;
    bd.setAttribute('data-nf-bd-fetch', id);

    try {
      cl.getItem(userId(), id).then(function (item) {
        bd.removeAttribute('data-nf-bd-fetch');
        bd.removeAttribute('data-nf-bd-id');
        if (!item) return;
        cache[id] = item;
        applyBackdrop(page, bd, item, cl);
      }).catch(function () {
        bd.removeAttribute('data-nf-bd-fetch');
      });
    } catch (e) {
      bd.removeAttribute('data-nf-bd-fetch');
    }
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame(function () { frame = 0; run(); });
  }

  function start() {
    new MutationObserver(schedule).observe(document.body, {
      childList: true, subtree: true
    });
    window.addEventListener('hashchange', function () { window.setTimeout(schedule, 400); });
    window.addEventListener('load', schedule);
    var ticks = 0;
    var t = window.setInterval(function () {
      schedule();
      if (++ticks > 30) window.clearInterval(t);
    }, 600);
    schedule();
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
