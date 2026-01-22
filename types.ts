
export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAMEOVER = 'GAMEOVER'
}

export interface Vector {
  x: number;
  y: number;
}

export interface Player {
  pos: Vector;
  angle: number;
  hp: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadTimer: number;
  lastShot: number;
}

export interface Bullet {
  pos: Vector;
  vel: Vector;
  radius: number;
}

export interface Zombie {
  pos: Vector;
  hp: number;
  speed: number;
  radius: number;
  id: string;
}

export interface Particle {
  pos: Vector;
  vel: Vector;
  life: number;
  maxLife: number;
  color: string;
}
