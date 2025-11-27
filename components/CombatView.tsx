import React, { useRef, useEffect } from 'react';
import { GameState } from '../types';
import { COMBAT_CONFIG } from '../constants';
import { audioService } from '../services/audioService';

interface CombatViewProps {
  gameState: GameState;
  onCombatComplete: (result: { won: boolean; hp: number; arrowsUsed: number }) => void;
}

interface Point { x: number; y: number; }
interface Entity extends Point { w: number; h: number; color: string; }

const CombatView: React.FC<CombatViewProps> = ({ gameState, onCombatComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Game State Refs (Mutable for game loop)
  const state = useRef({
    tick: 0,
    player: { 
      x: 50, y: 150, w: 30, h: 45, // Adjusted for sprite proportions
      color: '#00f3ff', 
      hp: gameState.player.health, 
      maxHp: 100, 
      dashCooldown: 0, 
      invuln: 0, 
      armor: gameState.player.armor,
      facing: 1, // 1 or -1
      isMoving: false,
      isFiring: false
    },
    boss: { 
      x: 400, y: 150, w: 100, h: 100, // Larger boss sprite
      color: '#ff003c', 
      hp: gameState.wumpusHealth, 
      maxHp: COMBAT_CONFIG.WUMPUS_HP, 
      phase: 1, 
      actionTimer: 0, 
      action: 'IDLE' 
    },
    projectiles: [] as (Entity & { vx: number, vy: number, damage: number, friendly: boolean })[],
    particles: [] as (Entity & { vx: number, vy: number, life: number })[],
    arrowsUsed: 0,
    keys: {} as Record<string, boolean>,
    status: 'INTRO' as 'INTRO' | 'PLAYING' | 'VICTORY' | 'DEFEAT',
    shake: 0,
    canvasWidth: 600,
    canvasHeight: 300,
  });

  // --- SPRITE RENDERING HELPERS ---

  const drawPlayerSprite = (ctx: CanvasRenderingContext2D, p: typeof state.current.player, tick: number) => {
      ctx.save();
      ctx.translate(p.x + p.w/2, p.y + p.h/2);
      ctx.scale(p.facing, 1); // Flip horizontally

      const bob = p.isMoving ? Math.sin(tick * 0.2) * 2 : 0;
      const legL = p.isMoving ? Math.sin(tick * 0.2) * 6 : 0;
      const legR = p.isMoving ? Math.sin(tick * 0.2 + Math.PI) * 6 : 0;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, p.h/2 - 2, 10, 3, 0, 0, Math.PI*2);
      ctx.fill();

      // Legs (Dark Grey Armor)
      ctx.fillStyle = '#1e293b';
      // Back Leg
      ctx.fillRect(-6 + legL, 5, 5, 15);
      // Front Leg
      ctx.fillRect(1 + legR, 5, 5, 15);
      // Boots
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-7 + legL, 18, 7, 4);
      ctx.fillRect(0 + legR, 18, 7, 4);

      // Torso (Chestplate)
      ctx.translate(0, bob);
      ctx.fillStyle = '#334155'; // Base
      ctx.fillRect(-8, -10, 16, 18);
      ctx.fillStyle = p.color; // Neon Accent
      ctx.fillRect(-6, -8, 12, 10);
      // Armor Detail
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(-6, -8, 4, 4); 

      // Head (Helmet)
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-7, -22, 14, 14, 4);
      ctx.fill();
      // Visor
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6, -20, 12, 6);
      ctx.fillStyle = '#00f3ff'; // Glow
      ctx.fillRect(0, -19, 4, 2);

      // Arms & Weapon
      // Back Arm
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-8, -8, 4, 10);
      
      // Weapon (Plasma Rifle)
      ctx.fillStyle = '#0f172a'; // Stock
      ctx.fillRect(-2, -2, 14, 6); 
      ctx.fillStyle = '#475569'; // Barrel
      ctx.fillRect(12, -1, 10, 4);
      ctx.fillStyle = '#0aff0a'; // Energy Cell
      ctx.fillRect(2, -1, 6, 2);
      
      if (p.isFiring) {
          ctx.fillStyle = '#fff'; // Muzzle Flash
          ctx.beginPath();
          ctx.arc(24, 1, 6 + Math.random()*4, 0, Math.PI*2);
          ctx.fill();
      }

      // Front Arm
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2, -6, 10, 4); // Shoulder
      ctx.fillRect(6, -6, 4, 8); // Forearm holding gun

      ctx.restore();
  };

  const drawBossSprite = (ctx: CanvasRenderingContext2D, b: typeof state.current.boss, tick: number, hitFlash: boolean) => {
      ctx.save();
      ctx.translate(b.x + b.w/2, b.y + b.h/2);

      // Hit Flash (White Silhouette)
      if (hitFlash) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#fff';
      }

      // Breathing animation
      const breath = Math.sin(tick * 0.05) * 0.05;
      const scale = 1 + breath;
      ctx.scale(scale, scale);

      // Tentacles (Behind)
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      for(let i=0; i<4; i++) {
          const offset = i * 1.5;
          const wave = Math.sin(tick * 0.1 + offset) * 10;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(offset)*40, Math.sin(offset)*40 + wave, Math.cos(offset)*70, Math.sin(offset)*70 + wave);
          ctx.stroke();
      }

      // Main Body (Blob)
      ctx.fillStyle = hitFlash ? '#fff' : '#991b1b'; // Dark Red
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 35, 0, 0, Math.PI*2);
      ctx.fill();

      if (!hitFlash) {
        // Texture/Pores
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath(); ctx.arc(-15, -10, 6, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(20, 15, 8, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 20, 5, 0, Math.PI*2); ctx.fill();

        // Eyes (Multiple)
        const drawEye = (x: number, y: number, r: number) => {
            ctx.fillStyle = '#fbbf24'; // Yellow Sclera
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#000'; // Pupil
            ctx.beginPath(); ctx.arc(x-1, y, r/3, 0, Math.PI*2); ctx.fill();
        }
        drawEye(-10, -5, 8);
        drawEye(10, -10, 10);
        drawEye(0, -20, 6);
        drawEye(-15, 10, 5);

        // Mouth (Dynamic)
        ctx.fillStyle = '#000';
        ctx.beginPath();
        if (b.action === 'CHARGE' || b.action === 'SHOOT') {
            // Roaring mouth
            ctx.ellipse(0, 15, 15, 10, 0, 0, Math.PI*2);
            ctx.fill();
            // Teeth
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(-10, 10); ctx.lineTo(-5, 20); ctx.lineTo(0, 10); ctx.lineTo(5, 20); ctx.lineTo(10, 10);
            ctx.fill();
        } else {
            // Closed jagged mouth
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#000';
            ctx.moveTo(-15, 15);
            ctx.lineTo(-5, 20);
            ctx.lineTo(5, 15);
            ctx.lineTo(15, 20);
            ctx.stroke();
        }
      }

      ctx.restore();
  };

  useEffect(() => {
    // Input Handling
    const handleKeyDown = (e: KeyboardEvent) => { state.current.keys[e.code] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { state.current.keys[e.code] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Resize Handler
    const updateSize = () => {
        if (containerRef.current && canvasRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            canvasRef.current.width = rect.width;
            canvasRef.current.height = rect.height;
            state.current.canvasWidth = rect.width;
            state.current.canvasHeight = rect.height;
            // Center entities if first load
            if (state.current.tick < 5) {
                state.current.player.y = rect.height / 2;
                state.current.boss.x = rect.width * 0.8;
                state.current.boss.y = rect.height / 2;
            }
        }
    }
    updateSize();
    window.addEventListener('resize', updateSize);

    // Game Loop
    let animationFrameId: number;
    const ctx = canvasRef.current?.getContext('2d');

    const loop = () => {
      if (!ctx || !canvasRef.current) return;
      const s = state.current;
      s.tick++;

      // --- LOGIC ---

      if (s.status === 'INTRO') {
          if (s.tick === 1) audioService.playAlert();
          if (s.tick === 60) {
              audioService.playRoar();
              s.shake = 20;
          }
          if (s.tick > 180) s.status = 'PLAYING';
      } else if (s.status === 'PLAYING') {
          const speed = 4;
          s.player.isMoving = false;
          s.player.isFiring = false;

          // Player Move
          if (s.keys['KeyW'] || s.keys['ArrowUp']) { s.player.y -= speed; s.player.isMoving = true; }
          if (s.keys['KeyS'] || s.keys['ArrowDown']) { s.player.y += speed; s.player.isMoving = true; }
          if (s.keys['KeyA'] || s.keys['ArrowLeft']) { s.player.x -= speed; s.player.isMoving = true; s.player.facing = -1; }
          if (s.keys['KeyD'] || s.keys['ArrowRight']) { s.player.x += speed; s.player.isMoving = true; s.player.facing = 1; }

          // Bounds
          s.player.x = Math.max(0, Math.min(s.canvasWidth - s.player.w, s.player.x));
          s.player.y = Math.max(0, Math.min(s.canvasHeight - s.player.h, s.player.y));

          // Dash (Shift)
          if ((s.keys['ShiftLeft'] || s.keys['ShiftRight']) && s.player.dashCooldown <= 0) {
              s.player.dashCooldown = 60;
              s.player.invuln = 15;
              audioService.playCombatDodge();
              for(let i=0; i<8; i++) spawnParticle(s.player.x + 15, s.player.y + 20, '#00f3ff');
              const dashSpeed = 50;
              if (s.keys['KeyW'] || s.keys['ArrowUp']) s.player.y -= dashSpeed;
              if (s.keys['KeyS'] || s.keys['ArrowDown']) s.player.y += dashSpeed;
              if (s.keys['KeyA'] || s.keys['ArrowLeft']) s.player.x -= dashSpeed;
              if (s.keys['KeyD'] || s.keys['ArrowRight']) s.player.x += dashSpeed;
          }
          if (s.player.dashCooldown > 0) s.player.dashCooldown--;
          if (s.player.invuln > 0) s.player.invuln--;

          // Shoot (Space)
          if (s.keys['Space']) {
              if (!s.keys['__fired']) {
                  s.player.isFiring = true;
                  if (gameState.player.arrows - s.arrowsUsed > 0) {
                       s.arrowsUsed++;
                       s.projectiles.push({
                           x: s.player.x + (s.player.facing === 1 ? s.player.w : 0), 
                           y: s.player.y + 15, // Gun height
                           w: 12, h: 4, 
                           vx: 12 * s.player.facing, vy: 0, color: '#0aff0a', damage: 15, friendly: true 
                       });
                       audioService.playShoot();
                  } else {
                       // Melee
                       s.projectiles.push({
                           x: s.player.x + (s.player.facing === 1 ? s.player.w : -20), 
                           y: s.player.y + 10, w: 20, h: 20, 
                           vx: 5 * s.player.facing, vy: 0, color: '#fff', damage: 5, friendly: true 
                       });
                       audioService.playCombatHit(); 
                  }
                  s.keys['__fired'] = true;
              }
          } else {
              s.keys['__fired'] = false;
          }

          // Boss AI
          const dx = s.player.x - s.boss.x;
          const dy = s.player.y - s.boss.y;
          const dist = Math.sqrt(dx*dx + dy*dy);

          if (s.boss.actionTimer <= 0) {
             const rand = Math.random();
             if (rand < 0.05) { // Charge
                 s.boss.action = 'CHARGE';
                 s.boss.actionTimer = 60;
                 audioService.playCharge();
             } else if (rand < 0.1) { // Shoot
                 s.boss.action = 'SHOOT';
                 s.boss.actionTimer = 40;
             } else { // Move
                 s.boss.action = 'MOVE';
                 s.boss.actionTimer = 30;
             }
          } else {
              s.boss.actionTimer--;
              if (s.boss.action === 'MOVE') {
                  s.boss.y += dy * 0.02;
                  s.boss.x += dx * 0.01;
              } else if (s.boss.action === 'CHARGE') {
                  if (s.boss.actionTimer === 20) { 
                      s.boss.x += (dx / dist) * 200;
                      s.boss.y += (dy / dist) * 200;
                      s.shake = 10;
                      audioService.playSlam();
                  }
              } else if (s.boss.action === 'SHOOT' && s.boss.actionTimer % 10 === 0) {
                  const angle = Math.atan2(dy, dx);
                  s.projectiles.push({
                      x: s.boss.x + s.boss.w/2, y: s.boss.y + s.boss.h/2, w: 12, h: 12,
                      vx: Math.cos(angle)*6, vy: Math.sin(angle)*6, color: '#ff003c', damage: 10, friendly: false
                  });
              }
          }

          // Physics & Collisions
          for (let i = s.projectiles.length - 1; i >= 0; i--) {
              const p = s.projectiles[i];
              p.x += p.vx;
              p.y += p.vy;
              
              if (p.x < 0 || p.x > s.canvasWidth || p.y < 0 || p.y > s.canvasHeight) {
                  s.projectiles.splice(i, 1);
                  continue;
              }

              // Hit Boss
              if (p.friendly && checkRectCollide(p, s.boss)) {
                  s.boss.hp -= p.damage;
                  s.projectiles.splice(i, 1);
                  spawnParticle(p.x, p.y, '#ff003c');
                  s.shake = 5;
                  // Flash boss white briefly on hit
                  s.boss.action = 'HIT'; 
                  if (s.boss.hp <= 0) {
                      s.status = 'VICTORY';
                      setTimeout(() => onCombatComplete({ won: true, hp: s.player.hp, arrowsUsed: s.arrowsUsed }), 2000);
                  }
                  continue;
              }

              // Hit Player
              if (!p.friendly && checkRectCollide(p, s.player) && s.player.invuln <= 0) {
                  let finalDmg = p.damage;
                  if (s.player.armor > 0) {
                      const absorb = Math.ceil(p.damage * 0.5);
                      if (s.player.armor >= absorb) {
                          s.player.armor -= absorb;
                          finalDmg -= absorb;
                      } else {
                          s.player.armor = 0;
                          finalDmg -= (absorb - s.player.armor);
                      }
                  }
                  
                  s.player.hp -= finalDmg;
                  s.projectiles.splice(i, 1);
                  spawnParticle(p.x, p.y, '#00f3ff');
                  s.shake = 10;
                  audioService.playExplosion();

                  if (s.player.hp <= 0) {
                      s.status = 'DEFEAT';
                      setTimeout(() => onCombatComplete({ won: false, hp: 0, arrowsUsed: s.arrowsUsed }), 2000);
                  }
                  continue;
              }
          }

          // Boss Body Collision
          if (checkRectCollide(s.player, s.boss) && s.player.invuln <= 0) {
               s.player.hp -= 1; 
               if (s.tick % 10 === 0) {
                    s.shake = 5;
                    audioService.playCombatHit();
               }
          }
      }

      // Particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 0.05;
          if (p.life <= 0) s.particles.splice(i, 1);
      }
      if (s.shake > 0) s.shake *= 0.9;


      // --- DRAW ---
      ctx.save();
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, s.canvasWidth, s.canvasHeight);

      // Grid
      ctx.strokeStyle = '#1a1f26';
      ctx.beginPath();
      for(let i=0; i<s.canvasWidth; i+=40) { ctx.moveTo(i,0); ctx.lineTo(i, s.canvasHeight); }
      for(let i=0; i<s.canvasHeight; i+=40) { ctx.moveTo(0,i); ctx.lineTo(s.canvasWidth, i); }
      ctx.stroke();

      // Shake
      if (s.shake > 0.5) {
          ctx.translate((Math.random()-0.5)*s.shake, (Math.random()-0.5)*s.shake);
      }

      if (s.status === 'INTRO') {
           ctx.fillStyle = `rgba(255, 0, 60, ${Math.abs(Math.sin(s.tick * 0.1)) * 0.2})`;
           ctx.fillRect(0, 0, s.canvasWidth, s.canvasHeight);
           
           // Intro Animation
           const scale = Math.min(1, Math.max(0, (s.tick - 60) / 60));
           if (scale > 0) {
               ctx.save();
               ctx.translate(s.canvasWidth/2, s.canvasHeight/2);
               ctx.scale(scale * 2, scale * 2);
               ctx.translate(-s.boss.w/2 - s.boss.x, -s.boss.h/2 - s.boss.y); // Centering trick logic simplified below
               // Actually just draw boss at center
               drawBossSprite(ctx, { ...s.boss, x: -s.boss.w/2, y: -s.boss.h/2, action: 'CHARGE' }, s.tick, false);
               ctx.restore();
           }

           if (s.tick > 20) {
               ctx.fillStyle = '#ff003c';
               ctx.font = '900 48px monospace';
               ctx.textAlign = 'center';
               ctx.fillText(s.tick < 100 ? "WARNING" : "CLASS-5 ENTITY", s.canvasWidth/2, s.canvasHeight/2);
           }
      } else {
          
          // Draw Boss
          const isHit = s.boss.action === 'HIT' && s.tick % 4 < 2;
          drawBossSprite(ctx, s.boss, s.tick, isHit);
          if (s.boss.action === 'HIT') s.boss.action = 'IDLE'; // Reset frame

          // Draw Player
          if (s.player.invuln > 0 && s.tick % 4 === 0) ctx.globalAlpha = 0.5;
          drawPlayerSprite(ctx, s.player, s.tick);
          ctx.globalAlpha = 1;

          // Boss HP Bar (World Space)
          ctx.fillStyle = '#333';
          ctx.fillRect(s.boss.x, s.boss.y - 15, s.boss.w, 6);
          ctx.fillStyle = '#ff003c';
          ctx.fillRect(s.boss.x, s.boss.y - 15, s.boss.w * (s.boss.hp / s.boss.maxHp), 6);
          ctx.strokeStyle = '#000';
          ctx.strokeRect(s.boss.x, s.boss.y - 15, s.boss.w, 6);

          // Projectiles
          s.projectiles.forEach(p => {
              ctx.fillStyle = p.color;
              ctx.shadowColor = p.color;
              ctx.shadowBlur = 5;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.w/2, 0, Math.PI*2);
              ctx.fill();
          });
          ctx.shadowBlur = 0;

          // Particles
          s.particles.forEach(p => {
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.life;
              ctx.fillRect(p.x, p.y, p.w, p.h);
          });
          ctx.globalAlpha = 1;

          // Victory/Defeat Text
          if (s.status === 'VICTORY') {
              ctx.fillStyle = '#0aff0a';
              ctx.font = '900 64px monospace';
              ctx.textAlign = 'center';
              ctx.fillText("VICTORY", s.canvasWidth/2, s.canvasHeight/2);
          }
          if (s.status === 'DEFEAT') {
              ctx.fillStyle = '#ff003c';
              ctx.font = '900 64px monospace';
              ctx.textAlign = 'center';
              ctx.fillText("FATAL ERROR", s.canvasWidth/2, s.canvasHeight/2);
          }
      }

      ctx.restore();
      animationFrameId = requestAnimationFrame(loop);
    };
    
    // Helpers
    const spawnParticle = (x: number, y: number, color: string) => {
        state.current.particles.push({
            x, y, w: 4, h: 4, color, life: 1.0,
            vx: (Math.random()-0.5)*10, vy: (Math.random()-0.5)*10
        });
    }

    const checkRectCollide = (a: Entity, b: Entity) => {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    loop();
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('resize', updateSize);
        cancelAnimationFrame(animationFrameId);
    };
  }, [gameState, onCombatComplete]);

  return (
    <div ref={containerRef} className="relative w-full h-96 bg-black border-4 border-neon-red rounded-lg overflow-hidden shadow-[0_0_50px_rgba(255,0,60,0.5)] cursor-crosshair">
      <canvas ref={canvasRef} className="block" />
      
      {/* HUD Overlay for Controls hint */}
      <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none opacity-50 text-[10px] font-mono text-white">
          WASD: MOVE • SPACE: SHOOT • SHIFT: DASH
      </div>
    </div>
  );
};

export default CombatView;