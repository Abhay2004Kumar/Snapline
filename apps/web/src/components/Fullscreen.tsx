"use client";

import { Maximize, Minimize } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";

export function Fullscreen() {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    const sync = () => {
      setSupported(document.fullscreenEnabled);
      setActive(Boolean(document.fullscreenElement));
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!supported) return null;
  const label = active ? "Exit fullscreen" : "Enter fullscreen";
  return <Button variant="icon" aria-label={label} title={label} onClick={async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setSupported(false); }
  }}>{active ? <Minimize /> : <Maximize />}</Button>;
}
