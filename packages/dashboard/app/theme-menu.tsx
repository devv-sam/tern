"use client";

import { useEffect, useState } from "react";
import { THEME_KEY } from "common";
import { Button } from "@/components/glaze/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/glaze/ui/dropdown-menu";
import { Dark, Icon, Light, System } from "@/components/glaze/icon";

type Theme = "light" | "dark" | "system";

const icons = { light: Light, dark: Dark, system: System };
const names = { light: "Light", dark: "Dark", system: "Match system" };

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

function stored(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

// layout.tsx's head script applies the stored choice on load and follows the system while it is "system".
export function ThemeMenu() {
  const [theme, setTheme] = useState<Theme>("system");
  // Re-applies on mount too, in case anything replaced <html> after the head script ran.
  useEffect(() => {
    const t = stored();
    setTheme(t);
    apply(t);
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    try {
      if (next === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {}
    apply(next);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon-sm" variant="secondary" aria-label={`Theme: ${names[theme]}`} />}>
        <Icon icon={icons[theme]} />
      </DropdownMenuTrigger>
      <DropdownMenuContent size="sm" align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => choose(v as Theme)}>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          {(["light", "dark", "system"] as const).map((t) => (
            <DropdownMenuRadioItem key={t} value={t} closeOnClick>{names[t]}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
