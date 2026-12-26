/** One set of timings for CSS and GSAP, so everything on a page moves like one film. Seconds. */
export const DURATION = { touch: 0.2, part: 0.45, arrive: 1.5, mist: 2.8 };

/** Cubic-bezier points. `water` settles, `mist` starts and ends slowly. */
export const EASE = { water: [0.22, 0.8, 0.24, 1], mist: [0.45, 0.05, 0.2, 1] } as const;
