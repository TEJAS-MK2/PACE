"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Theme = "system" | "light" | "dark";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const saved = localStorage.getItem("pace-theme") as Theme | null;
    const initial: Theme = saved === "light" || saved === "dark" ? saved : "system";
    setTheme(initial);
    const apply = (value: Theme) => {
      const dark = value === "dark" || (value === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    };
    apply(initial);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => { if ((localStorage.getItem("pace-theme") || "system") === "system") apply("system"); };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  function cycleTheme() {
    const next: Theme = theme === "system" ? "dark" : theme === "dark" ? "light" : "system";
    setTheme(next);
    localStorage.setItem("pace-theme", next);
    const dark = next === "dark" || (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }

  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <button type="button" onClick={cycleTheme} className="btn-secondary inline-flex items-center gap-2 !rounded-full !px-3 !py-2 text-xs" aria-label={`Theme: ${theme}. Activate to change theme.`} title={`Theme: ${theme}`}>
      <Icon size={15} aria-hidden="true" />
      <span className="hidden sm:inline">{theme === "system" ? "System" : theme === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
