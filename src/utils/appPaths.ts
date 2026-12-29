/**
 * Resolves the React Router basename and home href so the app works seamlessly
 * both at root (`/`, e.g. AI Studio preview) and under `/aligo` (`https://d-arka.org/aligo`).
 */
export function getAppBasename(): string {
  if (typeof window !== 'undefined') {
    const pathname = window.location.pathname;
    if (pathname === '/aligo' || pathname.startsWith('/aligo/')) {
      return '/aligo';
    }
  }

  const baseUrl =
    (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  if (baseUrl.startsWith('/aligo')) {
    return '/aligo';
  }

  return '/';
}

export function getHomeHref(): string {
  const basename = getAppBasename();
  return basename === '/' ? '/' : `${basename}/`;
}
