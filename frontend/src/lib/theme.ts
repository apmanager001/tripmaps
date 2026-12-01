"use client";

import { useSyncExternalStore } from "react";

import { LIGHT_THEME, DARK_THEME, STORAGE_KEY } from "./themeScript";

export { LIGHT_THEME, DARK_THEME };

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMedia = () => {
    // Only follow the OS when the user hasn't picked a theme explicitly
    if (!localStorage.getItem(STORAGE_KEY)) {
      applyTheme(media.matches);
    }
  };
  media.addEventListener("change", onMedia);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onMedia);
  };
}

function getSnapshot() {
  return document.documentElement.getAttribute("data-theme") === DARK_THEME;
}

function getServerSnapshot() {
  return false;
}

function applyTheme(dark: boolean) {
  document.documentElement.setAttribute(
    "data-theme",
    dark ? DARK_THEME : LIGHT_THEME
  );
}

/** Returns whether dark mode is active and a setter that persists the choice. */
export function useTheme() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const setDark = (dark: boolean) => {
    localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
    applyTheme(dark);
  };
  return { isDark, setDark, toggle: () => setDark(!isDark) };
}

/** MapLibre basemap URL matching the active theme. */
export function useMapStyle() {
  const { isDark } = useTheme();
  return isDark
    ? "https://tiles.openfreemap.org/styles/dark"
    : "https://tiles.openfreemap.org/styles/bright";
}
