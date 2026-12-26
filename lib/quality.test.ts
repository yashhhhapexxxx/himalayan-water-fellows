import { expect, it } from "vitest";
import { isLight, pickQuality, type Device } from "./quality";

const laptop: Device = { webgl: true, slowNetwork: false, memory: 8, cores: 8, reducedMotion: false };

it.each([
  ["a good laptop", laptop, false, "auto", "3d"],
  ["a browser that hides its memory", { ...laptop, memory: undefined, cores: undefined }, false, "auto", "3d"],
  ["a basic phone", { ...laptop, memory: 2 }, false, "auto", "2d"],
  ["a basic phone whose owner asks for 3D", { ...laptop, memory: 2 }, false, "3d", "3d"],
  ["no 3D support, even when asked", { ...laptop, webgl: false }, false, "3d", "2d"],
  ["light mode, even when 3D is asked", laptop, true, "3d", "2d"],
  ["reduced motion", { ...laptop, reducedMotion: true }, false, "auto", "still"],
  ["reduced motion with light mode", { ...laptop, reducedMotion: true }, true, "auto", "still"],
  ["reduced motion, but the learner chose 2D here", { ...laptop, reducedMotion: true }, false, "2d", "2d"],
  ["stills chosen", laptop, false, "still", "still"],
] as const)("%s", (_, device, light, choice, expected) => {
  expect(pickQuality(device, light, choice)).toBe(expected);
});

it("turns light mode on for slow connections until the learner decides", () => {
  expect(isLight(null, { slowNetwork: true })).toBe(true);
  expect(isLight(false, { slowNetwork: true })).toBe(false);
  expect(isLight(null, { slowNetwork: false })).toBe(false);
});
