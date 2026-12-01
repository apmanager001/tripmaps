export const LIGHT_THEME = "tripmaps";
export const DARK_THEME = "tripmaps-dark";
export const STORAGE_KEY = "theme";

/**
 * Inline script injected in <head> so the correct theme is applied before
 * first paint (prevents a light/dark flash). Honors a saved preference,
 * otherwise follows the OS setting.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.setAttribute('data-theme',d?'${DARK_THEME}':'${LIGHT_THEME}');}catch(e){}})();`;
