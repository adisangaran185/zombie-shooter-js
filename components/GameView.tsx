
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  GameState, Vector, Player, Bullet, Zombie, Particle 
} from '../types';
import { 
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HP, PISTOL_FIRE_RATE, 
  RELOAD_TIME, MAGAZINE_SIZE, ZOMBIE_RADIUS, ZOMBIE_SPAWN_INTERVAL_MAX, 
  ZOMBIE_SPAWN_INTERVAL_MIN, ZOMBIE_DAMAGE, ZOMBIE_MAX_HP, 
  BULLET_SPEED, BULLET_RADIUS, COLORS 
} from '../constants';
import { audioService } from '../services/audioService';

interface GameViewProps {
  isActive: boolean;
  onGameOver: (score: number, time: number) => void;
}

const GameView: React.FC<GameViewProps> = ({ isActive, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  
  // Game State Refs (to avoid closures in loop)
  const playerRef = useRef<Player>({
    pos: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    angle: 0,
    hp: PLAYER_MAX_HP,
    ammo: MAGAZINE_SIZE,
    maxAmmo: MAGAZINE_SIZE,
    isReloading: false,
    reloadTimer: 0,
    lastShot: 0
  });

  const keysRef = useRef<{ [key: string]: boolean }>({});
  const mouseRef = useRef<Vector>({ x: 0, y: 0 });
  const isMouseDownRef = useRef(false);
  
  const zombiesRef = useRef<Zombie[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  
  const scoreRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastSpawnRef = useRef(0);
  const shakeRef = useRef(0);

  // Setup/Reset
  useEffect(() => {
    if (isActive) {
      playerRef.current = {
        pos: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
        angle: 0,
        hp: PLAYER_MAX_HP,
        ammo: MAGAZINE_SIZE,
        maxAmmo: MAGAZINE_SIZE,
        isReloading: false,
        reloadTimer: 0,
        lastShot: 0
      };
      zombiesRef.current = [];
      bulletsRef.current = [];
      particlesRef.current = [];
      scoreRef.current = 0;
      startTimeRef.current = performance.now();
      lastSpawnRef.current = performance.now();
      shakeRef.current = 0;
    }
  }, [isActive]);

  const spawnZombie = useCallback(() => {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    const padding = 100;
    
    if (side === 0) { // Top
      x = Math.random() * window.innerWidth;
      y = -padding;
    } else if (side === 1) { // Right
      x = window.innerWidth + padding;
      y = Math.random() * window.innerHeight;
    } else if (side === 2) { // Bottom
      x = Math.random() * window.innerWidth;
      y = window.innerHeight + padding;
    } else { // Left
      x = -padding;
      y = Math.random() * window.innerHeight;
    }

    const timeFactor = Math.min(1, (performance.now() - startTimeRef.current) / 120000); // 2 mins to max difficulty
    const speed = 1.5 + (timeFactor * 2.5);

    zombiesRef.current.push({
      id: Math.random().toString(36).substr(2, 9),
      pos: { x, y },
      hp: ZOMBIE_MAX_HP,
      speed,
      radius: ZOMBIE_RADIUS
    });
  }, []);

  const createParticles = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const force = 1 + Math.random() * 4;
      particlesRef.current.push({
        pos: { x, y },
        vel: { x: Math.cos(angle) * force, y: Math.sin(angle) * force },
        life: 1,
        maxLife: 0.5 + Math.random() * 1.5,
        color
      });
    }
  };

  const shoot = () => {
    const p = playerRef.current;
    if (p.isReloading || p.ammo <= 0) return;
    
    const now = performance.now();
    if (now - p.lastShot < PISTOL_FIRE_RATE) return;

    audioService.playShot();
    shakeRef.current = 8;
    p.ammo--;
    p.lastShot = now;

    const angle = p.angle;
    bulletsRef.current.push({
      pos: { 
        x: p.pos.x + Math.cos(angle) * (PLAYER_RADIUS + 10), 
        y: p.pos.y + Math.sin(angle) * (PLAYER_RADIUS + 10) 
      },
      vel: { x: Math.cos(angle) * BULLET_SPEED, y: Math.sin(angle) * BULLET_SPEED },
      radius: BULLET_RADIUS
    });

    if (p.ammo === 0) {
      reload();
    }
  };

  const reload = () => {
    const p = playerRef.current;
    if (p.isReloading || p.ammo === MAGAZINE_SIZE) return;
    p.isReloading = true;
    p.reloadTimer = performance.now();
    audioService.playReload();
  };

  const update = (dt: number) => {
    if (!isActive) return;

    const p = playerRef.current;
    const now = performance.now();

    // 1. Movement
    let dx = 0;
    let dy = 0;
    if (keysRef.current['w'] || keysRef.current['ArrowUp']) dy -= 1;
    if (keysRef.current['s'] || keysRef.current['ArrowDown']) dy += 1;
    if (keysRef.current['a'] || keysRef.current['ArrowLeft']) dx -= 1;
    if (keysRef.current['d'] || keysRef.current['ArrowRight']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      p.pos.x += (dx / length) * PLAYER_SPEED;
      p.pos.y += (dy / length) * PLAYER_SPEED;
    }

    // Bounds
    p.pos.x = Math.max(PLAYER_RADIUS, Math.min(window.innerWidth - PLAYER_RADIUS, p.pos.x));
    p.pos.y = Math.max(PLAYER_RADIUS, Math.min(window.innerHeight - PLAYER_RADIUS, p.pos.y));

    // 2. Aiming
    p.angle = Math.atan2(mouseRef.current.y - p.pos.y, mouseRef.current.x - p.pos.x);

    // 3. Shooting
    if (isMouseDownRef.current) shoot();
    if (keysRef.current['r']) reload();

    // 4. Reload Logic
    if (p.isReloading) {
      if (now - p.reloadTimer >= RELOAD_TIME) {
        p.ammo = MAGAZINE_SIZE;
        p.isReloading = false;
      }
    }

    // 5. Spawn Zombies
    const timeFactor = Math.min(1, (now - startTimeRef.current) / 120000);
    const spawnInterval = ZOMBIE_SPAWN_INTERVAL_MAX - (timeFactor * (ZOMBIE_SPAWN_INTERVAL_MAX - ZOMBIE_SPAWN_INTERVAL_MIN));
    if (now - lastSpawnRef.current > spawnInterval) {
      spawnZombie();
      lastSpawnRef.current = now;
    }

    // 6. Update Entities
    // Bullets
    bulletsRef.current = bulletsRef.current.filter(b => {
      b.pos.x += b.vel.x;
      b.pos.y += b.vel.y;
      return b.pos.x > -50 && b.pos.x < window.innerWidth + 50 && b.pos.y > -50 && b.pos.y < window.innerHeight + 50;
    });

    // Zombies
    zombiesRef.current.forEach(z => {
      const angle = Math.atan2(p.pos.y - z.pos.y, p.pos.x - z.pos.x);
      z.pos.x += Math.cos(angle) * z.speed;
      z.pos.y += Math.sin(angle) * z.speed;

      // Player collision
      const dist = Math.sqrt(Math.pow(p.pos.x - z.pos.x, 2) + Math.pow(p.pos.y - z.pos.y, 2));
      if (dist < PLAYER_RADIUS + z.radius) {
        p.hp -= ZOMBIE_DAMAGE;
        if (p.hp <= 0) {
          onGameOver(scoreRef.current, performance.now() - startTimeRef.current);
        }
      }
    });

    // Bullet-Zombie Collision
    bulletsRef.current = bulletsRef.current.filter(b => {
      let hit = false;
      zombiesRef.current = zombiesRef.current.filter(z => {
        const dist = Math.sqrt(Math.pow(b.pos.x - z.pos.x, 2) + Math.pow(b.pos.y - z.pos.y, 2));
        if (dist < b.radius + z.radius) {
          z.hp--;
          hit = true;
          createParticles(b.pos.x, b.pos.y, COLORS.BLOOD, 5);
          audioService.playHit();
          if (z.hp <= 0) {
            scoreRef.current += 100;
            createParticles(z.pos.x, z.pos.y, COLORS.BLOOD, 15);
            return false;
          }
        }
        return true;
      });
      return !hit;
    });

    // Particles
    particlesRef.current = particlesRef.current.filter(part => {
      part.pos.x += part.vel.x;
      part.pos.y += part.vel.y;
      part.life -= 0.02;
      return part.life > 0;
    });

    // Shake decay
    if (shakeRef.current > 0) shakeRef.current *= 0.9;
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    
    ctx.save();
    // Screen Shake
    if (shakeRef.current > 0.1) {
      ctx.translate((Math.random() - 0.5) * shakeRef.current, (Math.random() - 0.5) * shakeRef.current);
    }

    // Particles
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Bullets
    ctx.fillStyle = '#fde047';
    bulletsRef.current.forEach(b => {
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Zombies
    zombiesRef.current.forEach(z => {
      ctx.fillStyle = COLORS.ZOMBIE;
      ctx.beginPath();
      ctx.arc(z.pos.x, z.pos.y, z.radius, 0, Math.PI * 2);
      ctx.fill();

      // Zombie details
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(z.pos.x - 5, z.pos.y - 5, 2, 0, Math.PI * 2);
      ctx.arc(z.pos.x + 5, z.pos.y - 5, 2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Player
    const p = playerRef.current;
    ctx.save();
    ctx.translate(p.pos.x, p.pos.y);
    ctx.rotate(p.angle);
    
    // Body
    ctx.fillStyle = COLORS.PLAYER;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Gun
    ctx.fillStyle = '#334155';
    ctx.fillRect(PLAYER_RADIUS - 5, -4, 20, 8);
    
    ctx.restore();

    ctx.restore();
  };

  const loop = (time: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      update(16); // Assuming 60fps for simplicity
      draw(ctx);
    }
    requestRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [isActive]);

  // Input Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    const handleMouseMove = (e: MouseEvent) => { mouseRef.current = { x: e.clientX, y: e.clientY }; };
    const handleMouseDown = () => { isMouseDownRef.current = true; };
    const handleMouseUp = () => { isMouseDownRef.current = false; };
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // UI State for HUD (we read from refs in a separate interval to keep HUD decoupled from game loop performance)
  const [hud, setHud] = useState({ hp: 100, ammo: 12, score: 0, reloading: false, time: 0 });
  useEffect(() => {
    const int = setInterval(() => {
      setHud({
        hp: playerRef.current.hp,
        ammo: playerRef.current.ammo,
        score: scoreRef.current,
        reloading: playerRef.current.isReloading,
        time: performance.now() - startTimeRef.current
      });
    }, 100);
    return () => clearInterval(int);
  }, [isActive]);

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="absolute inset-0" />
      
      {/* HUD Layer */}
      <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none select-none">
        <div className="flex flex-col gap-2">
          {/* HP Bar */}
          <div className="w-64 h-6 bg-gray-900 border-2 border-gray-700 rounded-full overflow-hidden shadow-lg">
            <div 
              className={`h-full transition-all duration-300 ${hud.hp < 30 ? 'bg-red-600' : 'bg-green-500'}`}
              style={{ width: `${Math.max(0, hud.hp)}%` }}
            />
          </div>
          <div className="text-xl font-bold tracking-widest text-white drop-shadow-md">
            HP: {Math.ceil(hud.hp)}
          </div>
        </div>

        <div className="text-right flex flex-col items-end gap-1">
          <div className="text-4xl font-black italic text-white drop-shadow-md">SCORE: {hud.score.toLocaleString()}</div>
          <div className="text-xl font-mono text-gray-400">T+{Math.floor(hud.time / 1000)}s</div>
        </div>
      </div>

      <div className="absolute bottom-6 right-6 text-right pointer-events-none select-none">
        <div className="flex items-baseline gap-2">
          <span className={`text-6xl font-black ${hud.ammo === 0 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
            {hud.ammo}
          </span>
          <span className="text-3xl font-bold text-gray-500">/ {MAGAZINE_SIZE}</span>
        </div>
        {hud.reloading && (
          <div className="text-yellow-500 font-bold tracking-widest uppercase animate-bounce mt-2">
            Reloading...
          </div>
        )}
      </div>
    </div>
  );
};

export default GameView;
