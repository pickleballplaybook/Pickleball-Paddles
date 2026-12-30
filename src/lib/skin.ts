// Site skin helpers.
//
// Every page except the standalone app / admin / member pages wears the "volt"
// skin: the Pickleball Drills app palette (lime #E6FF03 on near-black, Poppins +
// Archivo Expanded). Buy buttons on paddle pages are the one exception: they
// keep each paddle's own accentColor.
//
// Components read skin colors as `var(--sk-*, <original color>)`. The --sk-*
// tokens only exist inside [data-skin="volt"] (see globals.css), so anything
// rendered outside it falls back to its original color.

const UNSKINNED =
  /^\/(admin|members|app-update|start|pbdrills|pickleball-drills|coach|student|welcome-back|match|scorecard|login)(\/|$)/;

export function usesVoltSkin(pathname: string): boolean {
  return !UNSKINNED.test(pathname);
}

/** `color` at `pct`% opacity. Works for hex values and CSS variables alike. */
export function mixColor(color: string, pct: number): string {
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}

// Product shots that ship with a colored backdrop baked in. Each has a "-dark"
// copy on the skin's card charcoal (#111111) for use on skinned pages.
const BAKED_BACKDROP = new Set([
  "/images/products/Slyce-Slydr.png",
  "/images/products/Picklr.png",
  "/images/products/Vuori-Pickleball-Clothing.png",
  "/images/products/Pickle-Clips.png",
  "/images/products/Trigger-Grip.png",
]);

/** Swap in the charcoal-backdrop copy of a product shot where one exists. */
export function skinImage(src: string): string {
  return BAKED_BACKDROP.has(src) ? src.replace(/\.png$/, "-dark.png") : src;
}
