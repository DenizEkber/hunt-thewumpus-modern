
import { GameState, GameStatus, Room, HazardType, Player, LogEntry, Difficulty, GameMode, WumpusState, ItemType } from '../types';
import { DIFFICULTY_CONFIGS, GAME_MODES, MESSAGES, COMBAT_CONFIG } from '../constants';
import { audioService } from './audioService';

export class GameEngine {
  private state: GameState;

  constructor(initialState?: GameState) {
    if (initialState) {
      this.state = JSON.parse(JSON.stringify(initialState));
    } else {
      this.state = this.createInitialState(Difficulty.NORMAL, GameMode.CLASSIC);
    }
  }

  public getState(): GameState {
    return this.state;
  }

  public setState(newState: GameState) {
      this.state = JSON.parse(JSON.stringify(newState));
  }

  public createInitialState(difficulty: Difficulty, mode: GameMode): GameState {
    const diffConfig = DIFFICULTY_CONFIGS[difficulty];
    const modeConfig = GAME_MODES[mode];
    
    const config = { 
      ...diffConfig, 
      ...modeConfig, 
      mapSize: modeConfig.mapSize || diffConfig.mapSize,
      hazardCount: modeConfig.hazardCount || diffConfig.hazardCount
    };

    const rooms = this.generateProceduralMap(config.mapSize);
    
    // Assign Hazards
    const hazardTypes = [
      HazardType.WUMPUS,
      HazardType.PIT, HazardType.PIT,
      HazardType.BAT, HazardType.BAT,
      HazardType.GAS,
      HazardType.SLUDGE,
      HazardType.SWARM
    ];

    // Ensure we have enough hazards for the requested count
    while(hazardTypes.length < config.hazardCount) {
        const extra = [HazardType.PIT, HazardType.BAT, HazardType.GAS, HazardType.SLUDGE];
        hazardTypes.push(extra[Math.floor(Math.random() * extra.length)]);
    }

    const availableIds = rooms.map(r => r.id).sort(() => Math.random() - 0.5);
    const playerRoomId = availableIds.pop()!;
    
    // Assign hazards to random rooms (not player room)
    hazardTypes.forEach((hType) => {
        if (availableIds.length > 0) {
            const id = availableIds.pop()!;
            rooms[id].hazard = hType;
        }
    });

    // Assign Loot (Armor, Ammo)
    const lootCount = Math.floor(config.mapSize / 5); // 1 loot per 5 rooms approx
    for (let i = 0; i < lootCount; i++) {
        if (availableIds.length > 0) {
            const id = availableIds.pop()!;
            if (rooms[id].hazard === HazardType.NONE) {
                rooms[id].loot = Math.random() > 0.5 ? ItemType.ARMOR : ItemType.AMMO_PACK;
            }
        }
    }

    // Setup Player
    rooms[playerRoomId].hasPlayer = true;
    rooms[playerRoomId].visited = true;

    return {
      status: GameStatus.PLAYING,
      rooms,
      player: {
        currentRoom: playerRoomId,
        health: 100,
        maxHealth: 100,
        armor: 0, // Starts at 0, finds upgrades
        arrows: difficulty === Difficulty.HARD ? 1 : 3,
        inventory: { ...config.startItems },
        isAlive: true,
        statusEffects: [],
      },
      wumpusState: WumpusState.SLEEPING,
      wumpusHealth: COMBAT_CONFIG.WUMPUS_HP,
      logs: [{
        id: Date.now().toString(),
        message: MESSAGES.INTRO,
        type: 'info',
        timestamp: Date.now(),
      }],
      config,
      turn: 1,
      scannedRooms: [],
    };
  }

  // --- Core Actions ---

  public movePlayer(targetRoomId: number): GameState {
    if (this.state.status !== GameStatus.PLAYING) return this.state;

    const currentRoom = this.state.rooms[this.state.player.currentRoom];

    // 1. Check Connectivity
    if (!currentRoom.connections.includes(targetRoomId)) {
        this.addLog("NAVIGATION ERROR: No direct link.", "warning");
        audioService.playError();
        return this.state;
    }

    // 2. Check Sludge (Movement Fail Chance)
    if (this.state.player.statusEffects.includes("SLOWED")) {
        if (Math.random() > 0.5) {
            this.addLog(MESSAGES.SLUDGE_STUCK, "danger");
            audioService.playError();
            this.processTurn(); // Turn still passes
            return this.state;
        }
        // Remove slow after successful move
        this.state.player.statusEffects = this.state.player.statusEffects.filter(e => e !== "SLOWED");
    }

    // 3. Move
    this.state.rooms[this.state.player.currentRoom].hasPlayer = false;
    this.state.player.currentRoom = targetRoomId;
    this.state.rooms[targetRoomId].hasPlayer = true;
    this.state.rooms[targetRoomId].visited = true;
    
    this.addLog(`${MESSAGES.MOVE} ${targetRoomId}`, "info");
    audioService.playMove();

    // 4. Loot Check
    const room = this.state.rooms[targetRoomId];
    if (room.loot) {
        if (room.loot === ItemType.ARMOR) {
            this.state.player.armor = Math.min(100, this.state.player.armor + 25);
            this.addLog(`${MESSAGES.LOOT_FOUND} Armor plating equipped.`, "success");
        } else if (room.loot === ItemType.AMMO_PACK) {
            this.state.player.arrows += 1;
            this.addLog(`${MESSAGES.LOOT_FOUND} Plasma cell acquired.`, "success");
        }
        room.loot = undefined; // Consumed
        audioService.playPing();
    }

    // 5. Encounter Hazards
    this.handleRoomEntry(targetRoomId);

    // 6. Process Turn (AI, Gas, etc) - ONLY if still playing (not combat, not dead)
    if (this.state.status === GameStatus.PLAYING && this.state.player.isAlive) {
        this.processTurn();
    }

    return this.state;
  }

  public shootArrow(targetRoomId: number): GameState {
    if (this.state.status !== GameStatus.PLAYING) return this.state;

    // Check Nano-Swarm Jam
    if (this.state.player.statusEffects.includes("JAMMED")) {
        this.addLog(MESSAGES.SWARM_JAM, "danger");
        audioService.playError();
        this.processTurn();
        return this.state;
    }

    const currentRoom = this.state.rooms[this.state.player.currentRoom];
     if (!currentRoom.connections.includes(targetRoomId)) {
        this.addLog("TARGETING ERROR: Invalid vector.", "warning");
        return this.state;
    }

    this.state.player.arrows--;
    audioService.playShoot();

    // Check hit
    const room = this.state.rooms[targetRoomId];
    if (room.hazard === HazardType.WUMPUS) {
      this.addLog(MESSAGES.ARROW_HIT, "success");
      audioService.playVictory();
      this.state.status = GameStatus.VICTORY;
    } else {
      this.addLog(MESSAGES.ARROW_MISS, "warning");
      
      // Waking the Wumpus
      if (this.state.wumpusState === WumpusState.SLEEPING) {
          this.state.wumpusState = WumpusState.ALERT;
          this.addLog("SENSORS: Target has been agitated!", "danger");
          audioService.playAlert();
      }

      if (this.state.player.arrows <= 0) {
        this.addLog(MESSAGES.NO_ARROWS, "danger");
        this.killPlayer("Ammunition depleted.");
      } else {
        this.processTurn();
      }
    }

    return this.state;
  }

  public applyCombatResult(won: boolean, playerHP: number, ammoUsed: number) {
      this.state.player.health = Math.max(0, playerHP);
      this.state.player.arrows = Math.max(0, this.state.player.arrows - ammoUsed);
      
      if (won) {
          this.state.status = GameStatus.VICTORY;
          this.state.wumpusHealth = 0;
          this.state.wumpusState = WumpusState.SLEEPING; // Reset
          this.addLog("TARGET NEUTRALIZED IN COMBAT.", "success");
          audioService.playVictory();
      } else {
          this.state.status = GameStatus.GAME_OVER;
          this.killPlayer("Critical damage sustained in combat.");
      }
  }

  public useItem(item: ItemType): GameState {
      if (this.state.player.inventory[item] <= 0) return this.state;
      
      this.state.player.inventory[item]--;
      this.addLog(`${item} ${MESSAGES.ITEM_USED}`, "success");
      audioService.playPing();

      switch(item) {
          case ItemType.SCANNER:
              // Reveal neighbors of neighbors
              const current = this.state.rooms[this.state.player.currentRoom];
              current.connections.forEach(nId => {
                  this.state.rooms[nId].visited = true; // Mark visited to show on map
                  this.state.scannedRooms.push(nId);
                  this.state.rooms[nId].connections.forEach(nnId => {
                      this.state.rooms[nnId].visited = true;
                      this.state.scannedRooms.push(nnId);
                  });
              });
              break;
          case ItemType.DRONE:
              // Reveal 3 random safe rooms
              const safe = this.state.rooms.filter(r => r.hazard === HazardType.NONE && !r.visited);
              for(let i=0; i<3 && i<safe.length; i++) {
                  const r = safe[Math.floor(Math.random() * safe.length)];
                  r.visited = true;
                  this.state.scannedRooms.push(r.id);
              }
              break;
          case ItemType.MEDKIT:
              this.state.player.health = Math.min(this.state.player.maxHealth, this.state.player.health + 30);
              this.addLog(MESSAGES.HEAL, "success");
              break;
          case ItemType.EMP:
              this.state.wumpusState = WumpusState.STUNNED;
              this.addLog(MESSAGES.EMP_HIT, "success");
              break;
          case ItemType.DECOY:
              // Move Wumpus to random room
              const wumpusRoom = this.state.rooms.find(r => r.hazard === HazardType.WUMPUS);
              if (wumpusRoom) {
                  wumpusRoom.hazard = HazardType.NONE;
                  const randomRoom = this.state.rooms[Math.floor(Math.random() * this.state.rooms.length)];
                  randomRoom.hazard = HazardType.WUMPUS;
                  this.addLog("Decoy active. Bio-signal relocating.", "info");
              }
              break;
      }
      return this.state;
  }

  // --- Internal Logic ---

  private processTurn() {
      this.state.turn++;
      
      // 1. Gas Damage
      const currentRoom = this.state.rooms[this.state.player.currentRoom];
      if (currentRoom.hazard === HazardType.GAS) {
          const dmg = 15;
          this.applyDamage(dmg, MESSAGES.GAS_DAMAGE);
      }

      // 2. Clear Temporary Statuses
      if (this.state.turn % 2 === 0) {
        this.state.player.statusEffects = this.state.player.statusEffects.filter(e => e !== "JAMMED");
      }

      // 3. Wumpus AI
      this.updateWumpusAI();
      
      // 4. Update Sensors
      if (this.state.player.isAlive && this.state.status === GameStatus.PLAYING) {
        this.checkHazards(this.state.player.currentRoom);
      }
  }

  private updateWumpusAI() {
      const wumpusRoom = this.state.rooms.find(r => r.hazard === HazardType.WUMPUS);
      if (!wumpusRoom) return; 

      const playerRoomId = this.state.player.currentRoom;
      const neighbors = wumpusRoom.connections;

      // STUNNED Logic
      if (this.state.wumpusState === WumpusState.STUNNED) {
          // 20% chance to wake up
          if (Math.random() > 0.8) this.state.wumpusState = WumpusState.HUNTING;
          return;
      }

      // State Transitions
      const dist = this.getDistance(wumpusRoom.id, playerRoomId);
      
      if (dist === 1 && this.state.wumpusState !== WumpusState.SLEEPING) {
          this.state.wumpusState = WumpusState.HUNTING;
      }

      let moveTarget = -1;

      switch(this.state.wumpusState) {
          case WumpusState.SLEEPING:
              // 5% chance to wake up randomly
              if (Math.random() < 0.05) this.state.wumpusState = WumpusState.ALERT;
              break;
          case WumpusState.ALERT:
              // Move randomly
              if (Math.random() > 0.4) {
                  moveTarget = neighbors[Math.floor(Math.random() * neighbors.length)];
              }
              break;
          case WumpusState.HUNTING:
              // Move towards player
              moveTarget = this.getNextStepTowards(wumpusRoom.id, playerRoomId);
              break;
      }

      // Execute Move
      if (moveTarget !== -1) {
          wumpusRoom.hazard = HazardType.NONE;
          const targetRoom = this.state.rooms[moveTarget];
          
          // If moving onto player
          if (targetRoom.id === playerRoomId) {
              this.state.rooms[playerRoomId].hazard = HazardType.WUMPUS;
              this.addLog(MESSAGES.WUMPUS_BUMP, "danger");
              // Trigger Combat
              this.state.status = GameStatus.COMBAT;
              this.addLog(MESSAGES.COMBAT_START, "danger");
              audioService.playAlert();
              return;
          }

          if (targetRoom.hazard === HazardType.NONE) {
              targetRoom.hazard = HazardType.WUMPUS;
          } else {
              wumpusRoom.hazard = HazardType.WUMPUS; // Revert if hazard blocked
              return; 
          }
          
          this.addLog("SENSORS: Massive bio-mass displacement detected!", "warning");
      }
  }

  // BFS for AI Pathfinding
  private getNextStepTowards(start: number, end: number): number {
      const queue = [[start]];
      const visited = new Set();
      
      while(queue.length > 0) {
          const path = queue.shift()!;
          const node = path[path.length - 1];
          if (node === end) {
              return path[1]; // First step
          }

          if (!visited.has(node)) {
              visited.add(node);
              const neighbors = this.state.rooms[node].connections;
              for (const n of neighbors) {
                  queue.push([...path, n]);
              }
          }
      }
      return -1;
  }
  
  private getDistance(start: number, end: number): number {
     // BFS distance
      const queue: [number, number][] = [[start, 0]];
      const visited = new Set();
      while(queue.length) {
          const [node, dist] = queue.shift()!;
          if(node === end) return dist;
          if(!visited.has(node)){
              visited.add(node);
              this.state.rooms[node].connections.forEach(n => queue.push([n, dist+1]));
          }
      }
      return 999;
  }

  private generateProceduralMap(size: number): Room[] {
    const rooms: Room[] = [];
    for (let i = 0; i < size; i++) {
        rooms.push({ id: i, connections: [], visited: false, hasPlayer: false, hazard: HazardType.NONE });
    }

    // Connect in a ring first to ensure basic connectivity
    for (let i = 0; i < size; i++) {
        const next = (i + 1) % size;
        this.connect(rooms, i, next);
    }

    // Add random connections until min degree 3
    // SAFETY BREAK ADDED: Prevent infinite loops if map configuration is stubborn
    rooms.forEach(room => {
        let attempts = 0;
        while (room.connections.length < 3 && attempts < 50) {
            attempts++;
            const target = Math.floor(Math.random() * size);
            if (target !== room.id && !room.connections.includes(target)) {
                this.connect(rooms, room.id, target);
            }
        }
    });

    return rooms;
  }

  private connect(rooms: Room[], a: number, b: number) {
      rooms[a].connections.push(b);
      rooms[b].connections.push(a);
  }

  private handleRoomEntry(roomId: number) {
    const room = this.state.rooms[roomId];

    switch (room.hazard) {
      case HazardType.WUMPUS:
        this.addLog(MESSAGES.WUMPUS_BUMP, "danger");
        this.state.status = GameStatus.COMBAT;
        this.addLog(MESSAGES.COMBAT_START, "danger");
        audioService.playAlert();
        break;
      case HazardType.PIT:
        this.addLog(MESSAGES.PIT_FALL, "danger");
        this.killPlayer("Structural failure. Lost to the void.");
        break;
      case HazardType.BAT:
        this.addLog(MESSAGES.BAT_SNATCH, "warning");
        audioService.playMove(); 
        this.teleportPlayer();
        break;
      case HazardType.GAS:
        this.addLog("WARNING: Entering toxic zone.", "warning");
        break;
      case HazardType.SLUDGE:
        this.addLog(MESSAGES.SLUDGE_NEAR, "warning");
        this.state.player.statusEffects.push("SLOWED");
        break;
      case HazardType.SWARM:
        this.addLog("ALERT: Nano-swarm attaching to weapon systems.", "warning");
        this.state.player.statusEffects.push("JAMMED");
        break;
      default:
        break;
    }
  }

  private checkHazards(roomId: number) {
    const currentRoom = this.state.rooms[roomId];
    
    currentRoom.connections.forEach(connId => {
      const neighbor = this.state.rooms[connId];
      if (neighbor.hazard === HazardType.PIT) this.addLog(MESSAGES.PIT_NEAR, "warning");
      if (neighbor.hazard === HazardType.BAT) this.addLog(MESSAGES.BATS_NEAR, "info");
      if (neighbor.hazard === HazardType.WUMPUS) {
          this.addLog(MESSAGES.WUMPUS_NEAR, "danger");
          audioService.playAlert();
      }
      if (neighbor.hazard === HazardType.GAS) this.addLog(MESSAGES.GAS_NEAR, "warning");
      if (neighbor.hazard === HazardType.SLUDGE) this.addLog(MESSAGES.SLUDGE_NEAR, "info");
      if (neighbor.hazard === HazardType.SWARM) this.addLog(MESSAGES.SWARM_NEAR, "info");
    });
  }

  private teleportPlayer() {
    const validRooms = this.state.rooms.filter(r => 
      r.id !== this.state.player.currentRoom && 
      r.hazard !== HazardType.PIT && 
      r.hazard !== HazardType.WUMPUS
    );
    const randomRoom = validRooms[Math.floor(Math.random() * validRooms.length)];
    this.updatePlayerLocation(randomRoom.id);
    this.addLog(`Relocated to Sector ${randomRoom.id}.`, "info");
    this.handleRoomEntry(randomRoom.id); 
  }

  private updatePlayerLocation(id: number) {
    this.state.rooms[this.state.player.currentRoom].hasPlayer = false;
    this.state.player.currentRoom = id;
    this.state.rooms[id].hasPlayer = true;
    this.state.rooms[id].visited = true;
  }

  private applyDamage(amount: number, reason: string) {
      // Armor absorbs 50% damage
      let damage = amount;
      if (this.state.player.armor > 0) {
          const absorb = Math.ceil(amount * 0.5);
          // Check if armor has enough to absorb
          if (this.state.player.armor >= absorb) {
             this.state.player.armor -= absorb;
             damage = amount - absorb;
          } else {
             const remaining = absorb - this.state.player.armor;
             this.state.player.armor = 0;
             damage = amount - (absorb - remaining);
          }
      }
      
      this.state.player.health -= damage;
      audioService.playExplosion(); 
      if (this.state.player.health <= 0) {
          this.killPlayer(`Critical Hull Failure: ${reason}`);
      }
  }

  private killPlayer(reason: string) {
    this.state.player.isAlive = false;
    this.state.status = GameStatus.GAME_OVER;
    this.addLog(`MISSION FAILED: ${reason}`, "danger");
    audioService.playExplosion();
  }

  private addLog(message: string, type: LogEntry['type']) {
    // Prevent duplicate consecutive logs
    if (this.state.logs.length > 0 && this.state.logs[0].message === message) return;

    this.state.logs.unshift({
      id: Math.random().toString(36).substr(2, 9),
      message,
      type,
      timestamp: Date.now(),
    });
  }
}
