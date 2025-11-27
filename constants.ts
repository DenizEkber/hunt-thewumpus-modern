import { Difficulty, GameConfig, GameMode, ItemType } from './types';

export const GAME_MODES: Record<GameMode, Partial<GameConfig>> = {
  [GameMode.CLASSIC]: {
    mapSize: 20,
    hazardCount: 5,
  },
  [GameMode.SURVIVAL]: {
    mapSize: 30,
    hazardCount: 10,
  },
  [GameMode.HUNTER]: {
    mapSize: 25,
    hazardCount: 8,
  },
  [GameMode.EXPLORATION]: {
    mapSize: 50,
    hazardCount: 15,
  },
};

export const DIFFICULTY_CONFIGS: Record<Difficulty, GameConfig> = {
  [Difficulty.EASY]: {
    mode: GameMode.CLASSIC, 
    difficulty: Difficulty.EASY,
    mapSize: 20,
    hazardCount: 4,
    startItems: {
      [ItemType.SCANNER]: 2,
      [ItemType.DRONE]: 1,
      [ItemType.EMP]: 1,
      [ItemType.DECOY]: 0,
      [ItemType.MEDKIT]: 1,
      [ItemType.ARMOR]: 0,
      [ItemType.AMMO_PACK]: 0,
    } as any,
  },
  [Difficulty.NORMAL]: {
    mode: GameMode.CLASSIC,
    difficulty: Difficulty.NORMAL,
    mapSize: 25,
    hazardCount: 6,
    startItems: {
      [ItemType.SCANNER]: 1,
      [ItemType.DRONE]: 0,
      [ItemType.EMP]: 1,
      [ItemType.DECOY]: 1,
      [ItemType.MEDKIT]: 0,
      [ItemType.ARMOR]: 0,
      [ItemType.AMMO_PACK]: 0,
    } as any,
  },
  [Difficulty.HARD]: {
    mode: GameMode.CLASSIC,
    difficulty: Difficulty.HARD,
    mapSize: 30,
    hazardCount: 10,
    startItems: {
      [ItemType.SCANNER]: 0,
      [ItemType.DRONE]: 0,
      [ItemType.EMP]: 0,
      [ItemType.DECOY]: 0,
      [ItemType.MEDKIT]: 0,
      [ItemType.ARMOR]: 0,
      [ItemType.AMMO_PACK]: 0,
    } as any,
  },
};

export const ITEM_DESCRIPTIONS: Record<ItemType, string> = {
  [ItemType.SCANNER]: "PULSE SCANNER: Reveals hazards in adjacent sectors.",
  [ItemType.DRONE]: "RECON DRONE: Reveals 3 random safe sectors.",
  [ItemType.EMP]: "STUN GRENADE: Paralyzes the Wumpus (Map) or Stuns (Combat).",
  [ItemType.DECOY]: "AUDIO DECOY: Lures the Wumpus to a random location.",
  [ItemType.MEDKIT]: "NANO-GEL: Restores 30% Hull Integrity.",
  [ItemType.ARMOR]: "TITANIUM PLATING: Adds 25% Armor (Max 100%).",
  [ItemType.AMMO_PACK]: "PLASMA CELL: Adds 1 Plasma Bolt.",
};

export const MESSAGES = {
  INTRO: "PROTOCOL INITIATED. SYSTEMS ONLINE. HUNT THE WUMPUS.",
  MOVE: "Sector reached:",
  BATS_NEAR: "SENSORS: High-frequency fluttering detected.",
  PIT_NEAR: "SENSORS: Atmospheric pressure drop detected.",
  WUMPUS_NEAR: "ALERT: Class-5 Bio-Signature detected.",
  GAS_NEAR: "WARNING: Toxic isotopes detected nearby.",
  SLUDGE_NEAR: "CAUTION: Viscous fluid sounds ahead.",
  SWARM_NEAR: "SENSORS: Electronic interference detected.",
  
  WUMPUS_BUMP: "EMERGENCY: Physical contact with Target!",
  BAT_SNATCH: "Teleportation Bat engagement! Relocating...",
  PIT_FALL: "Hull breach. Falling into infinite void.",
  GAS_DAMAGE: "Corrosive gas detected. Hull integrity compromising.",
  SLUDGE_STUCK: "Movement systems jammed by Bio-Sludge.",
  SWARM_JAM: "Weapons systems disabled by Nano-Swarm.",
  
  ARROW_MISS: "Shot missed. Target remains active.",
  ARROW_HIT: "Target eliminated. Bio-signal flatlined.",
  NO_ARROWS: "Ammunition depleted. Mission failed.",
  
  ITEM_USED: "deployed successfully.",
  EMP_HIT: "Target stunned! Bio-signature static.",
  HEAL: "Hull integrity restored.",
  
  COMBAT_START: "CRITICAL ALERT: CLOSE QUARTERS COMBAT INITIATED.",
  COMBAT_HIT: "Direct hit on target!",
  COMBAT_TAKE_DMG: "WARNING: Hull damage sustained.",
  COMBAT_DODGE: "Evasive maneuvers successful.",
  COMBAT_MISS: "Attack missed!",
  
  LOOT_FOUND: "Supply cache located.",
};

export const COMBAT_CONFIG = {
  WUMPUS_HP: 150,
  PLAYER_DMG_GUN: 50,
  PLAYER_DMG_MELEE: 10,
  WUMPUS_DMG: 40,
  DODGE_CHANCE: 0.5,
};