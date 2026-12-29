(() => {
  try {
    const v = chrome?.runtime?.getManifest?.()?.version;
    if (v && document.documentElement) {
      document.documentElement.setAttribute("data-yh-ext-version", v);
    }
  } catch {
    // ignore
  }
})();
