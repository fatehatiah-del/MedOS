import { brachialPlexus } from "./brachial-plexus";
import { circleOfWillis } from "./circle-of-willis";
import { cranialNerveNuclei } from "./cranial-nerve-nuclei";
import { heart } from "./heart";
import { lumbarSpine } from "./lumbar-spine";
import type { Diagram } from "./types";

export const DIAGRAMS: readonly Diagram[] = [
  brachialPlexus,
  circleOfWillis,
  cranialNerveNuclei,
  heart,
  lumbarSpine,
];

export function findDiagram(id: string): Diagram | undefined {
  return DIAGRAMS.find((diagram) => diagram.id === id);
}

export { labelBox, maskAnswer, presetMasks } from "./types";
export type { Diagram, DiagramLabel } from "./types";
