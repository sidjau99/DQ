/* Optional companion to netflix-elegantfin-jf12.css.
   Gives Person pages a native Jellyfin Backdrop or Banner, without moving UI nodes.
   Do not load alongside the old netflix.js injector. */
(function () {
  'use strict';
  if (window.__nfElegantFinActorBanner) return;
  window.__nfElegantFinActorBanner = true;

  var active = null;
  var queued = false;

  function route() {
    var match = location.hash.match(/^#\/details\?(.+)$/);
    if (!match) return null;
    var params = new URLSearchParams(match[1]);
    var id = params.get('id');
    return id && /^[a-z0-9-]+$/i.test(id) ? { id: id, key: match[1] } : null;
  }

  function clear(node) {
    if (!node) return;
    node.removeAttribute('data-nf-person-art');
    node.style.removeProperty('--nf-person-art');
  }

  function stillActive(request) {
    var current = route();
    return active === request && current && current.key === request.key && request.node.isConnected;
  }

  function update() {
    var current = route();
    var node = current && document.querySelector('#itemDetailPage #itemBackdrop');
    var client = window.ApiClient;
    if (active && (!current || active.key !== current.key || active.node !== node || active.client !== client)) {
      clear(active.node);
      active = null;
    }
    if (active || !node || !client || typeof client.getItem !== 'function') return;
    var getUrl = client.getScaledImageUrl || client.getImageUrl;
    if (typeof getUrl !== 'function' || typeof client.getCurrentUserId !== 'function') return;
    var id = client.getCurrentUserId();
    if (!id) return;
    var request = active = { key: current.key, node: node, client: client };

    Promise.resolve().then(function () {
      return client.getItem(id, current.id);
    }).then(function (item) {
      if (!stillActive(request) || !item || item.Type !== 'Person') return;
      var choices = [];
      if (item.BackdropImageTags && item.BackdropImageTags[0]) {
        choices.push({ type: 'Backdrop', index: 0, tag: item.BackdropImageTags[0] });
      }
      if (item.ImageTags && item.ImageTags.Banner) {
        choices.push({ type: 'Banner', tag: item.ImageTags.Banner });
      }
      function tryNext() {
        if (!stillActive(request) || !choices.length) return;
        var options = choices.shift();
        options.maxWidth = 1920;
        options.quality = 88;
        var url;
        try { url = getUrl.call(client, item.Id || current.id, options); }
        catch (err) { tryNext(); return; }
        if (!url) { tryNext(); return; }
        var image = new Image();
        image.onload = function () {
          if (!stillActive(request)) return;
          node.style.setProperty('--nf-person-art', 'url(' + JSON.stringify(url) + ')');
          node.setAttribute('data-nf-person-art', options.type);
        };
        image.onerror = tryNext;
        image.src = url;
      }
      tryNext();
    }).catch(function () { /* Preserve native styling on API failure. */ });
  }

  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      queued = false;
      update();
    });
  }

  function start() {
    var observer = new MutationObserver(function () {
      if (active || route()) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', schedule);
    var tries = 0;
    var timer = window.setInterval(function () {
      schedule();
      if (window.ApiClient || ++tries >= 40) window.clearInterval(timer);
    }, 500);
    schedule();
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
