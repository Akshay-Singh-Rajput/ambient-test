/**
 * offline.js — Keeps the AppCache copy current (ES5, iOS 9)
 * The list of saved files is offline.appcache.
 */
(function () {
  var CHECK_MS = 600000;
  var cache = window.applicationCache;

  if (!cache) {
    return;
  }

  /* A new version has been downloaded: show it without anyone touching the screen. */
  function reloadIfReady() {
    if (cache.status === cache.UPDATEREADY) {
      window.location.reload();
    }
  }

  cache.addEventListener('updateready', reloadIfReady, false);
  reloadIfReady();

  window.setInterval(function () {
    try {
      cache.update();
    } catch (e) {
      /* Nothing is cached yet. */
    }
  }, CHECK_MS);
}());
