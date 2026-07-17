// Simple runtime helper to log effective API base URLs.
// Usage (temporary): import and call logApiBases() in App.tsx during debugging.

export function logApiBases() {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "/api";
  // axios resolves relative to current origin; show both.
  // NOTE: We do not compute full wsUrl here.
  // eslint-disable-next-line no-console
  console.log("[apiBaseCheck] VITE_API_BASE_URL=", apiBase);
  // eslint-disable-next-line no-console
  console.log("[apiBaseCheck] window.location=", window.location.href);
}

