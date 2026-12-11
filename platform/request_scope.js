(() => {
  const city = new URL(location.href).searchParams.get("city");
  const eligible = /^(\/api\/|\/(admin|legacy|v5|flow-legacy|flow)([?#]|$))/;
  const scopeUrl = path => {
    if (!city || !eligible.test(path)) return path;
    const url = new URL(path, location.origin);
    url.searchParams.set("city", city);
    return url.pathname + url.search + url.hash;
  };
  const originalFetch = window.fetch.bind(window);
  window.fetch = (path, options = {}) => {
    if (typeof path !== "string" || !path.startsWith("/api/")) return originalFetch(path, options);
    const headers = new Headers(options.headers);
    if (String(options.method || "GET").toUpperCase() === "POST") headers.set("X-HR-Request", "1");
    return originalFetch(scopeUrl(path), { ...options, headers });
  };

  function syncLinks(root) {
    const links = root.matches?.("a[href]") ? [root] : [];
    links.push(...(root.querySelectorAll?.("a[href]") || []));
    for (const link of links) {
      const href = link.getAttribute("href");
      const scoped = scopeUrl(href);
      if (scoped !== href) link.setAttribute("href", scoped);
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    syncLinks(document);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) syncLinks(node);
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
