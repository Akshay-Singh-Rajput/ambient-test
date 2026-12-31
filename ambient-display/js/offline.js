/**
 * offline.js — Keeps the AppCache copy current (ES5, iOS 9)
 * The list of saved files is offline.appcache.
 */
(function () {
  var CHECK_MS = 600000;
  var cache = window.applicationCache;

  /* ?debug=offline shows on screen what the saved copy is doing. */
  function showStatus() {
    var NAMES = ['nothing saved', 'saved', 'checking', 'downloading', 'update ready', 'obsolete'];
    var EVENTS = ['checking', 'downloading', 'progress', 'cached', 'noupdate', 'updateready', 'obsolete', 'error'];
    var box = document.createElement('pre');
    var lines = [];
    var i;

    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;padding:10px;' +
      'background:#000;color:#fff;font-size:15px;white-space:pre-wrap;max-width:600px';

    var list = 'asking';

    /* Can the file list be fetched, and does it read correctly? */
    function fetchList() {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'offline.appcache?t=' + new Date().getTime(), true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
          list = 'HTTP ' + xhr.status + ' ' + String(xhr.responseText).split('\n').slice(0, 2).join(' ');
        }
      };
      xhr.send(null);
    }

    fetchList();
    if (cache) {
      try {
        cache.update();
      } catch (e) {
        lines.push('update refused: ' + e.name);
      }
    }

    function draw() {
      box.textContent = 'Offline copy: ' + (cache ? NAMES[cache.status] : 'not supported') +
        '\nPrivate mode: ' + (canStore() ? 'no' : 'yes, nothing can be saved') +
        '\nPage asks for a copy: ' + (document.documentElement.getAttribute('manifest') || 'no') +
        '\nFile list: ' + list +
        '\nOnline: ' + navigator.onLine + ', from Home Screen: ' + !!navigator.standalone +
        '\n' + (lines.length ? lines.slice(-6).join('\n') : 'no activity') +
        '\n' + navigator.userAgent;
    }

    function record(event) {
      lines.push(event.type + (event.total ? ' ' + event.loaded + '/' + event.total : ''));
      draw();
    }

    for (i = 0; cache && i < EVENTS.length; i++) {
      cache.addEventListener(EVENTS[i], record, false);
    }
    document.addEventListener('DOMContentLoaded', function () {
      document.body.appendChild(box);
      draw();
      window.setInterval(draw, 1000);
    }, false);
  }

  function canStore() {
    try {
      window.localStorage.setItem('ambient-probe', '1');
      window.localStorage.removeItem('ambient-probe');
      return true;
    } catch (e) {
      return false;
    }
  }

  if (window.location && /[?&]debug=offline/.test(window.location.search)) {
    showStatus();
  }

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
