"use client";

import { useSyncExternalStore } from "react";
import { isLight, pickQuality, type Device, type Quality } from "./quality";
import { EMPTY, getSaved, saveFailed, subscribe } from "./storage";

export const useSaved = () => useSyncExternalStore(subscribe, getSaved, () => EMPTY);
export const useSaveFailed = () => useSyncExternalStore(subscribe, saveFailed, () => false);

type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };

const SERVER: Device = { webgl: false, slowNetwork: false, reducedMotion: false };
let device: Device | null = null;

function readDevice(): Device {
  if (device) return device;
  const nav = navigator as Navigator & { connection?: Connection; deviceMemory?: number };
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  device = {
    webgl: Boolean(gl),
    slowNetwork: Boolean(
      nav.connection?.saveData || /2g|3g/.test(nav.connection?.effectiveType ?? ""),
    ),
    memory: nav.deviceMemory,
    cores: nav.hardwareConcurrency,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  return device;
}

function watchDevice(fn: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  const refresh = () => {
    device = null;
    fn();
  };
  query.addEventListener("change", refresh);
  connection?.addEventListener("change", refresh);
  return () => {
    query.removeEventListener("change", refresh);
    connection?.removeEventListener("change", refresh);
  };
}

/** What scenes should draw right now: 3D, 2D or stills. */
export function useQuality(): { quality: Quality; light: boolean; device: Device } {
  const { settings } = useSaved();
  const dev = useSyncExternalStore(watchDevice, readDevice, () => SERVER);
  const light = isLight(settings.light, dev);
  return { quality: pickQuality(dev, light, settings.scene), light, device: dev };
}
