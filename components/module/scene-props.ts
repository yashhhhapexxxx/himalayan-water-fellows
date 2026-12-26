import type gsap from "gsap";
import type { StepId } from "@/content/types";
import type { Quality } from "@/lib/quality";

/** Where a tag belongs in the picture: x and y run from 0 to 1, from the top left of the stage. */
export type TagSpot = { id: string; x: number; y: number; visible: boolean };

/** What the module player gives every scene, 2D or 3D. */
export type SceneProps = {
  step: StepId;
  /**
   * The story clock, owned by the player. It has a label for the start of every story step.
   * A scene adds its movements to it (and removes them when it unmounts); the player does the
   * playing, pausing and seeking. Each step's last moment must work as a finished still.
   */
  timeline: gsap.core.Timeline;
  /** "3d" and "2d" may move; "still" must not. */
  quality: Quality;
  /** The learner's choices in Explore, for example { rain: "light", surface: "forest" } */
  controls: Record<string, string>;
  /** Goes up by one each time the learner presses Replay in Explore */
  run: number;
  /** The route the learner chose to follow, for example "stream". null when none is chosen. */
  follow?: string | null;
  /** The scene calls this each time it draws, so the player can pin its tags to what they name. */
  onTags?: (tags: TagSpot[]) => void;
  /** False while the scene is paused, off screen or in a hidden tab: stop drawing. */
  active: boolean;
};
