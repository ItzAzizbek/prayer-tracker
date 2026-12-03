/**
 * The path the app is served under.
 * Empty when the app sits at the top of a site, like on your own machine.
 * "/prayer-tracker" on GitHub Pages, where the site lives in a sub-folder.
 *
 * Links made with next/link add this by themselves. Anything else that names
 * a path by hand (the service worker, icons, fetch calls) must add it.
 *
 * The web manifest (app/manifest.webmanifest) does not need it: its paths are
 * relative, so they follow the manifest wherever it is served from.
 */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
