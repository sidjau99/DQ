/* Optional Jellyfin Web 12 movie-detail companion for netflix-elegantfin-jf12.css.
   Keeps Jellyfin's native title, playback controls and detail sections in place. */
(function () {
  'use strict';
  if (window.__nfElegantFinMovieDetail) return;
  window.__nfElegantFinMovieDetail = true;

  var request = null;
  var frame = 0;

  function currentRoute() {
    var match = location.hash.match(/^#\/details\?(.+)$/);
    if (!match) return null;
    var params = new URLSearchParams(match[1]);
    var id = params.get('id');
    return id && /^[a-z0-9-]+$/i.test(id) ? { id: id, key: match[1] } : null;
  }

  function active(req) {
    var route = currentRoute();
    return request === req && route && route.key === req.key && req.page.isConnected;
  }

  function clear(req) {
    if (!req) return;
    req.page.removeAttribute('data-nf-movie');
    req.page.removeAttribute('data-nf-movie-art');
    req.page.style.removeProperty('--nf-movie-art');
  }

  function update() {
    var route = currentRoute();
    var page = route && document.querySelector('#itemDetailPage');
    var client = window.ApiClient;
    if (request && (!route || request.key !== route.key || request.page !== page || request.client !== client)) {
      clear(request);
      request = null;
    }
    if (request || !page || !client || typeof client.getItem !== 'function') return;
    var details = page.querySelector('.detailPagePrimaryContainer > .detailRibbon');
    var hero = page.querySelector(':scope > .itemBackdrop');
    if (!details || !hero || typeof client.getCurrentUserId !== 'function') return;
    var userId = client.getCurrentUserId();
    if (!userId) return;
    var req = request = { page: page, key: route.key, client: client };
    Promise.resolve().then(function () {
      return client.getItem(userId, route.id);
    }).then(function (item) {
      if (!active(req) || !item || item.Type !== 'Movie') return;
      page.setAttribute('data-nf-movie', '');
      var imageUrl = client.getScaledImageUrl || client.getImageUrl;
      if (typeof imageUrl !== 'function') return;
      var choices = [];
      if (item.BackdropImageTags && item.BackdropImageTags[0]) {
        choices.push({ type: 'Backdrop', tag: item.BackdropImageTags[0], index: 0 });
      }
      if (item.ImageTags && item.ImageTags.Thumb) choices.push({ type: 'Thumb', tag: item.ImageTags.Thumb });
      if (item.ImageTags && item.ImageTags.Primary) choices.push({ type: 'Primary', tag: item.ImageTags.Primary });
      function tryImage() {
        if (!active(req) || !choices.length) return;
        var options = choices.shift();
        options.maxWidth = 1920;
        options.quality = 88;
        var url;
        try { url = imageUrl.call(client, item.Id || route.id, options); }
        catch (err) { tryImage(); return; }
        if (!url) { tryImage(); return; }
        var img = new Image();
        img.onload = function () {
          if (!active(req)) return;
          page.style.setProperty('--nf-movie-art', 'url(' + JSON.stringify(url) + ')');
          page.setAttribute('data-nf-movie-art', options.type);
        };
        img.onerror = tryImage;
        img.src = url;
      }
      tryImage();
    }).catch(function () { /* Keep the unmodified page if the item is unavailable. */ });
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame(function () { frame = 0; update(); });
  }

  function start() {
    new MutationObserver(function () {
      if (request || currentRoute()) schedule();
    }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', schedule);
    var tries = 0;
    var timer = window.setInterval(function () {
      schedule();
      if (request || ++tries >= 40) window.clearInterval(timer);
    }, 500);
    schedule();
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
