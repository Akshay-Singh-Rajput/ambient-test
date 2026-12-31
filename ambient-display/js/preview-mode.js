/**
 * preview-mode.js — URL overrides for local intent-phase testing (ES5)
 */

/* global AmbientDisplay */
var AmbientDisplay = AmbientDisplay || {};

AmbientDisplay.previewMode = (function () {
  var INTENT_OVERRIDES = { prepare: true, bedside: true };

  function readPreviewParam() {
    var search = window.location.search || '';
    var match = search.match(/[?&]preview=([^&]+)/);
    return match ? decodeURIComponent(match[1]).toLowerCase() : null;
  }

  function getIntentOverride() {
    var value = readPreviewParam();
    return INTENT_OVERRIDES[value] ? value : null;
  }

  /* ?theme=warm tries a theme on one device without editing the config. */
  function getThemeOverride() {
    var match = (window.location.search || '').match(/[?&]theme=(normal|warm)/);
    return match ? match[1] : null;
  }

  /* ?preview=celebrate shows the special-day screen on any date. */
  function isCelebratePreview() {
    return readPreviewParam() === 'celebrate';
  }

  /* ?preview=taps adds a sample reminder that can be ticked. */
  function isTapPreview() {
    return readPreviewParam() === 'taps';
  }

  function isAdminPreview() {
    return readPreviewParam() === '1';
  }

  return {
    getIntentOverride: getIntentOverride,
    getThemeOverride: getThemeOverride,
    isCelebratePreview: isCelebratePreview,
    isTapPreview: isTapPreview,
    isAdminPreview: isAdminPreview
  };
})();
