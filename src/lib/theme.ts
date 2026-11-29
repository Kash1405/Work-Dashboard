import { useEffect } from "react";
import { getStored, useStored } from "./store";

// Light or dark, saved per device. Until you pick one, it follows the system setting.
export type Theme = "light" | "dark";
const KEY = "ui.theme";

const query = () => window.matchMedia?.("(prefers-color-scheme: dark)");
export const resolveTheme = (saved: Theme | "") => saved || (query()?.matches ? "dark" : "light");

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0c0c0f" : "#f6f6f8");
}

// Applied as soon as this module loads, so the page never flashes the wrong theme.
apply(resolveTheme(getStored<Theme | "">(KEY, "")));

export function useTheme() {
  const [saved, setSaved] = useStored<Theme | "">(KEY, "");
  const [systemDark, setSystemDark] = useStored<boolean>("~ui.systemDark", !!query()?.matches);
  useEffect(() => {
    const media = query();
    const onChange = () => setSystemDark(!!media?.matches);
    media?.addEventListener("change", onChange);
    return () => media?.removeEventListener("change", onChange);
  }, [setSystemDark]);
  const theme: Theme = saved || (systemDark ? "dark" : "light");
  // Set during render (App renders before its children), so canvases that read the theme while
  // rendering, like Flows, pick up the new colours in the same pass.
  if (document.documentElement.dataset.theme !== theme) apply(theme);
  return [theme, () => setSaved(theme === "dark" ? "light" : "dark")] as const;
}
