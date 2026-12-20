/**
 * Typed views of the manifest keys that src/core/assets.ts does not declare
 * (restAngle, tip, extras, kind, travelDir, squashY, ...). Read-only casts.
 */
import type { AssetLib } from '../core/assets';

export type V2 = [number, number];

export interface DJPart {
  file: string;
  pivot: V2;
  offset?: V2;
  length?: number;
  restAngle?: number;
  tip?: V2;
}
export interface DJExtra { file: string; pivot: V2; replaces: string; tip?: V2 }
export interface DJDef { scale?: number; rootPosition: V2; parts: Record<string, DJPart>; extras?: Record<string, DJExtra> }

export interface GearPart {
  file: string;
  position: V2;
  pivot: V2;
  scale?: number;
  kind?: string;
  travel?: number;
  travelDir?: V2;
  squashY?: number;
  radius?: number;
  on?: string;
  variants?: Record<string, string>;
  keyPositions?: V2[];
}
export interface GearProp {
  file: string;
  position: V2;
  pivot: V2;
  scale?: number;
  layer: string;
  color?: string;
  segments?: number;
  axis?: [V2, V2];
}

export function djDef(lib: AssetLib): DJDef | null {
  return (lib.manifest.characters.dj as unknown as DJDef) ?? null;
}
export function gearParts(lib: AssetLib): Record<string, GearPart> {
  return (lib.manifest.booth?.parts ?? {}) as unknown as Record<string, GearPart>;
}
export function gearProps(lib: AssetLib): Record<string, GearProp> {
  return (lib.manifest.props ?? {}) as unknown as Record<string, GearProp>;
}
