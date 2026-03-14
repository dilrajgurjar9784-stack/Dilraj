export enum GameMode {
  CLASSIC = 'CLASSIC',
  PRO = 'PRO'
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD'
}

export enum BubbleType {
  NORMAL = 'NORMAL',
  BOMB = 'BOMB',
  RAINBOW = 'RAINBOW',
  STONE = 'STONE'
}

export interface Bubble {
  x: number;
  y: number;
  radius: number;
  color: string;
  type: BubbleType;
  row: number;
  col: number;
  isPopping?: boolean;
  popProgress?: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  type: BubbleType;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  size: number;
}

export interface GameState {
  score: number;
  level: number;
  lives: number;
  isGameOver: boolean;
  isPaused: boolean;
  mode: GameMode;
}
