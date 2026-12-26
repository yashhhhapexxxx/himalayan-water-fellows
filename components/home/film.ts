import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { EASE } from "@/theme/motion";

gsap.registerPlugin(CustomEase);
for (const [name, [a, b, c, d]] of Object.entries(EASE)) CustomEase.create(name, `M0,0 C${a},${b} ${c},${d} 1,1`);

/** A photograph's place on screen: x and y run from one edge of the picture (0) to the other (1). */
type Plane = { x: number; y: number; zoom: number };

/**
 * Everything both versions of the scene draw from, 3D and 2D. Only GSAP changes it.
 * The first values are also written in globals.css (.plane), so the still first frame and the film match.
 */
export const firstFrame = () => ({
  ridge: { x: 0.5, y: 0.5, zoom: 1.04 } as Plane,
  ridgeNear: { x: 0.5, y: 0.5, zoom: 1.04 } as Plane,
  forest: { x: 0.46, y: 0, zoom: 1.5 } as Plane,
  forestNear: { x: 0.42, y: 0.1, zoom: 1.75 } as Plane,
  /** Where the layer of cloud lies, in screens from the top: the ridge is above it, the forest below. It starts out of sight. */
  line: 2,
  /** How far the camera has sunk, in screens; the mist rises past by this much. */
  lift: 0,
  rain: 1,
  /** Mist lying over the headline before it arrives */
  part: 1,
  sun: { x: 0.12, power: 0 },
  lean: { x: 0, y: 0 },
  /** Off screen: nothing is drawn. GSAP already stops in a hidden tab. */
  resting: false,
});
export type Film = ReturnType<typeof firstFrame>;

/** The scroll half of the film, one second long; ScrollTrigger winds it forwards and back. */
export function descent(film: Film) {
  return gsap
    .timeline({ defaults: { ease: "none" } })
    .to(film.ridge, { y: 0.9, zoom: 1.32, duration: 0.5, ease: "power1.in" }, 0)
    .to(film.ridgeNear, { y: 1, zoom: 1.95, duration: 0.5, ease: "power1.in" }, 0)
    .to(film, { lift: 1.5, duration: 1, ease: "none" }, 0)
    .to(film, { line: -1, duration: 0.62 }, 0.08)
    .to(film, { rain: 0.3, duration: 0.3 }, 0.3)
    // Both forest layers end in the same place, so the last frame is the photograph as it was taken
    .to(film.forest, { x: 0.5, y: 0.8, zoom: 1.05, duration: 0.75, ease: "sine.inOut" }, 0.25)
    .to(film.forestNear, { x: 0.5, y: 0.8, zoom: 1.05, duration: 0.75, ease: "sine.inOut" }, 0.25);
}
