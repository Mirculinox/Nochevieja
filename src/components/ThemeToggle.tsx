"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [isDay, setIsDay] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("competa_theme");
    if (saved === "day") {
      document.documentElement.classList.add("theme-day");
      setIsDay(true);
    } else {
      document.documentElement.classList.remove("theme-day");
      setIsDay(false);
    }
  }, []);

  function toggle() {
    const next = !isDay;
    setIsDay(next);
    if (next) {
      document.documentElement.classList.add("theme-day");
      localStorage.setItem("competa_theme", "day");
    } else {
      document.documentElement.classList.remove("theme-day");
      localStorage.setItem("competa_theme", "night");
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDay ? "Cambiar a modo noche" : "Cambiar a modo día"}
      title={isDay ? "Modo noche" : "Modo día"}
      className="p-1.5 text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
    >
      {isDay ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
    </button>
  );
}
