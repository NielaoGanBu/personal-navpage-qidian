'use strict';
(() => {
  const fallbackUrl = 'https://www.nyqking.top/';
  let finished = false;
  const timer = setTimeout(fallback, 8000);

  function cleanup() {
    clearTimeout(timer);
    window.removeEventListener('error', onError, true);
    window.removeEventListener('unhandledrejection', fallback);
    window.removeEventListener('load', checkReady);
  }
  function fallback() {
    if (finished) return;
    finished = true;
    cleanup();
    window.location.replace(fallbackUrl);
  }
  function onError(event) {
    const target = event.target;
    if (
      target === window ||
      target instanceof HTMLScriptElement ||
      (target instanceof HTMLLinkElement && target.rel === 'stylesheet')
    ) {
      fallback();
    }
  }
  function checkReady() {
    const styles = [...document.querySelectorAll('link[rel="stylesheet"]')];
    if (!window.NAV_APP_READY || styles.length === 0 || styles.some(link => !link.sheet)) {
      return fallback();
    }
    finished = true;
    cleanup();
  }
  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', fallback);
  window.addEventListener('load', checkReady, { once: true });
})();
