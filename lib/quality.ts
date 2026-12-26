import type { SceneChoice } from "./storage";

export type Quality = "3d" | "2d" | "still";

export type Device = {
  webgl: boolean;
  /** Data saver on, or a slow connection */
  slowNetwork: boolean;
  /** GB of memory, if the browser says */
  memory?: number;
  cores?: number;
  reducedMotion: boolean;
};

export const isLight = (chosen: boolean | null, device: Pick<Device, "slowNetwork">) =>
  chosen ?? device.slowNetwork;

/** The learner's own choice wins, except where the device or light mode can't carry 3D. */
export function pickQuality(device: Device, light: boolean, choice: SceneChoice): Quality {
  if (choice === "still") return "still";
  if (choice === "auto" && device.reducedMotion) return "still";
  if (choice === "2d" || light || !device.webgl) return "2d";
  if (choice === "3d") return "3d";
  const weak = (device.memory ?? 4) < 3 || (device.cores ?? 4) < 4;
  return weak ? "2d" : "3d";
}
