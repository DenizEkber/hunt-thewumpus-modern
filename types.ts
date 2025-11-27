// types.ts

export enum GameStatus {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  COMBAT = 'COMBAT', // New: Boss fight mode
  VICTORY = 'VICTORY',
  GAME_OVER = 'GAME_OVER',
}

export enum GameMode {
  CLASSIC = 'CLASSIC',
  SURVIVAL = 'SURVIVAL',
  HUNTER = 'HUNTER',
  EXPLORATION = 'EXPLORATION',
}

export enum Difficulty {
  EASY = 'EASY',
  NORMAL = 'NORMAL',
  HARD = 'HARD',
}

export enum HazardType {
  NONE = 'NONE',
  BAT = 'BAT',
  PIT = 'PIT',
  WUMPUS = 'WUMPUS',
  GAS = 'GAS',       
  SLUDGE = 'SLUDGE', 
  SWARM = 'SWARM',   
}

export enum ItemType {
  SCANNER = 'SCANNER', 
  DRONE = 'DRONE',     
  EMP = 'EMP',         
  DECOY = 'DECOY',     
  MEDKIT = 'MEDKIT',
  // Loot Items
  ARMOR = 'ARMOR',
  AMMO_PACK = 'AMMO_PACK'
}

export enum WumpusState {
  SLEEPING = 'SLEEPING', 
  ALERT = 'ALERT',       
  HUNTING = 'HUNTING',   
  FLEEING = 'FLEEING',   
  STUNNED = 'STUNNED',   
}

export interface Room {
  id: number;
  connections: number[];
  visited: boolean;
  hasPlayer: boolean;
  hazard: HazardType;
  loot?: ItemType; // New: Room can contain items
  // Visual props for the UI
  x?: number;
  y?: number;
}

export interface Player {
  currentRoom: number;
  health: number;
  maxHealth: number;
  armor: number; // 0-100
  arrows: number;
  inventory: Record<ItemType, number>;
  isAlive: boolean;
  statusEffects: string[]; 
}

export interface GameConfig {
  mode: GameMode;
  difficulty: Difficulty;
  mapSize: number; 
  hazardCount: number;
  startItems: Record<ItemType, number>;
}

export interface LogEntry {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'danger' | 'success' | 'system' | 'combat';
  timestamp: number;
}

export interface GameState {
  status: GameStatus;
  rooms: Room[];
  player: Player;
  wumpusState: WumpusState;
  wumpusHealth: number; // New: For combat encounters
  logs: LogEntry[];
  config: GameConfig;
  turn: number;
  scannedRooms: number[]; 
}