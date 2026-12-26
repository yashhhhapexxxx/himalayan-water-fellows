import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { First } from "./raindrop/First";
import type { SceneProps } from "./scene-props";

/** One scene per module, loaded only on that module's page. */
export const scenes: Record<string, ComponentType<SceneProps>> = {
  "01-raindrop": dynamic(() => import("./raindrop/RaindropScene"), { loading: First }),
};

/** Modules still showing a temporary scene. The player says so on screen. */
export const temporaryScenes = new Set<string>();

/** Story parts and steps whose picture is finished and matches its words. The lesson shows "being made" for the rest. */
export const readyBeats: readonly string[] = ["question", "cloud", "land", "forest", "field", "road", "roof", "enters", "sinks", "stays", "stream", "deeper", "air", "full", "together", "explore", "words", "check", "takeaway"];
