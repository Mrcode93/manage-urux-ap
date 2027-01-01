/**
 * Network access for both builds. In the browser this is plain `fetch`. In the
 * desktop app (Tauri) requests go through the HTTP plugin, i.e. through Rust,
 * so the webview's CORS checks don't apply.
 */
export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

type Fetch = typeof globalThis.fetch;
let desktopFetch: Promise<Fetch> | undefined;

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  if (!isDesktop) return fetch(input, init);
  desktopFetch ??= import('@tauri-apps/plugin-http').then((m) => m.fetch as Fetch);
  // The plugin would send `Origin: tauri://localhost`, which the backends' CORS
  // lists (made for the web panel) refuse. An empty value makes it send none
  // (the `unsafe-headers` feature in Cargo.toml), like the mobile apps and curl,
  // which the backends accept.
  const headers = new Headers(init?.headers);
  headers.set('Origin', '');
  return (await desktopFetch)(input, { ...init, headers });
}

/** Opens another site: in the system's browser from the desktop app, in a new tab from the web. */
export async function openOutside(url: string): Promise<void> {
  if (isDesktop) return (await import('@tauri-apps/plugin-opener')).openUrl(url);
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * In the desktop app a click on a tel:, mailto: or outside link would try to
 * load it inside the window (and fail): hand it to the Mac's own apps instead.
 * Links within the app (same origin) are left to the router.
 */
export function openOutsideLinksInSystem(): void {
  if (!isDesktop) return;
  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin === location.origin) return;
      if (!['tel:', 'mailto:', 'https:', 'http:'].includes(url.protocol)) return;
      event.preventDefault();
      void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(url.href));
    },
    true,
  );
}
