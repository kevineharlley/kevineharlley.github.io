"use client";

import dynamic from "next/dynamic";
import type { BrainSceneProps } from "./types";

export const ClientChipScene = dynamic<BrainSceneProps>(
  () => import("@/components/circuit/ChipScene").then((m) => m.ChipScene),
  { ssr: false }
);
