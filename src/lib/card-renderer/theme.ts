import type { Condition, FrameId } from '../../model';

export type Family = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export interface FrameSpec {
  id: FrameId; family: Family; variant: 0 | 1; label: string;
  primary: string; secondary: string; dark: string; deep: string;
}
export const FRAMES: Record<FrameId, FrameSpec> = {
  PG_SAPPHIRE: { id: 'PG_SAPPHIRE', family: 'PG', variant: 0, label: 'SAPPHIRE', primary: '#2F6BFF', secondary: '#9CD3FF', dark: '#0A1A4A', deep: '#04081C' },
  PG_ELECTRIC: { id: 'PG_ELECTRIC', family: 'PG', variant: 1, label: 'ELECTRIC', primary: '#19E6FF', secondary: '#B9FF5A', dark: '#06303C', deep: '#030B12' },
  SG_RUBY: { id: 'SG_RUBY', family: 'SG', variant: 0, label: 'RUBY', primary: '#E8143F', secondary: '#FF8FA3', dark: '#4A0718', deep: '#14030A' },
  SG_SOLAR: { id: 'SG_SOLAR', family: 'SG', variant: 1, label: 'SOLAR', primary: '#FF9A1F', secondary: '#FFE27A', dark: '#4A2503', deep: '#140A02' },
  SF_EMERALD: { id: 'SF_EMERALD', family: 'SF', variant: 0, label: 'EMERALD', primary: '#12C77E', secondary: '#A6FFD2', dark: '#053A28', deep: '#02120D' },
  SF_AURORA: { id: 'SF_AURORA', family: 'SF', variant: 1, label: 'AURORA', primary: '#45F2C4', secondary: '#B57BFF', dark: '#14194A', deep: '#060818' },
  PF_CRIMSON: { id: 'PF_CRIMSON', family: 'PF', variant: 0, label: 'CRIMSON', primary: '#C4162F', secondary: '#FF6A55', dark: '#3A080F', deep: '#110305' },
  PF_BRONZE: { id: 'PF_BRONZE', family: 'PF', variant: 1, label: 'BRONZE', primary: '#C27A3A', secondary: '#F3BD86', dark: '#3A220F', deep: '#110A05' },
  C_DIAMOND: { id: 'C_DIAMOND', family: 'C', variant: 0, label: 'DIAMOND', primary: '#9FDCFF', secondary: '#FFFFFF', dark: '#16324A', deep: '#060D14' },
  C_OBSIDIAN: { id: 'C_OBSIDIAN', family: 'C', variant: 1, label: 'OBSIDIAN', primary: '#8468E8', secondary: '#D2C4FF', dark: '#1B1630', deep: '#050409' },
};
export const FRAME_IDS = Object.keys(FRAMES) as FrameId[];

export interface ConditionSpec {
  id: Condition; label: string;
  metal: string[];   // 금속 그라데이션
  glow: string; ink: string; soft: string;
}
export const CONDITIONS: Record<Condition, ConditionSpec> = {
  PRIME: { id: 'PRIME', label: 'PRIME', metal: ['#7A5A12', '#D4AF37', '#FFF6CF', '#E2BC45', '#8A6516', '#F6E6B4', '#9A7420'], glow: '#FFD35A', ink: '#1A1202', soft: '#F6E6B4' },
  ALL_STAR: { id: 'ALL_STAR', label: 'ALL-STAR', metal: ['#6B7888', '#C8D1DC', '#FFFFFF', '#BFD0FF', '#8493A6', '#F0D9FF', '#8E9DB0'], glow: '#CFE6FF', ink: '#0B1118', soft: '#E9F0F8' },
  VETERAN: { id: 'VETERAN', label: 'VETERAN', metal: ['#4A2C12', '#A8703A', '#EBCB93', '#B8823F', '#5A3719', '#D9B070', '#6B4420'], glow: '#E3A562', ink: '#170C03', soft: '#EBCB93' },
};
