// Every path in the project is written from the repository root. Resolving it
// against this module's address keeps links working on GitHub Pages project
// sites, on a custom domain, and after the router changes the address bar.

export const ROOT = new URL('../../', import.meta.url);

export function url(path) {
  return new URL(path.split('/').map(encodeURIComponent).join('/'), ROOT).href;
}
