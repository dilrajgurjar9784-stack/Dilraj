import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Timer, Target, Sparkles } from 'lucide-react';
import { Bubble, BubbleType, Projectile, Particle, GameMode, Difficulty, FloatingText } from '../types';
import { soundManager } from '../services/soundManager';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  BUBBLE_RADIUS, 
  GRID_ROWS, 
  GRID_COLS, 
  COLORS,
  PRO_POWERUPS 
} from '../constants';

interface GameCanvasProps {
  mode: GameMode;
  difficulty: Difficulty;
  onGameOver: (score: number) => void;
  onScoreUpdate: (score: number) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ mode, difficulty, onGameOver, onScoreUpdate }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [nextColor, setNextColor] = useState(COLORS[0]);
  const [shake, setShake] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [shotsRemaining, setShotsRemaining] = useState(0);
  const [level, setLevel] = useState(1);
  const [timeLeft, setTimeLeft] = useState(60);
  const [movesLeft, setMovesLeft] = useState(30);
  const [showProIntro, setShowProIntro] = useState(mode === GameMode.PRO);
  const [targetColor, setTargetColor] = useState<string | null>(null);
  
  // Game state refs to avoid re-renders and closure issues in the loop
  const bubblesRef = useRef<Bubble[]>([]);
  const projectileRef = useRef<Projectile | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const mousePosRef = useRef({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 50 });
  const isGameOverRef = useRef(false);
  const scoreRef = useRef(0);
  const multiplierRef = useRef(1);
  const lastMatchTimeRef = useRef(Date.now());
  const shotsFiredRef = useRef(0);
  const COMBO_TIMEOUT = 3000; // 3 seconds to keep the combo

  const dropThreshold = difficulty === Difficulty.EASY ? 10 : (difficulty === Difficulty.HARD ? 5 : 7);
  const levelDropThreshold = Math.max(dropThreshold - Math.floor(level / 50), 3);

  const initGrid = useCallback(() => {
    const newBubbles: Bubble[] = [];
    
    let initialRows = mode === GameMode.PRO ? 6 : 4;
    // Scale rows with level
    initialRows += Math.floor(level / 20);
    initialRows = Math.min(initialRows, 12);

    if (difficulty === Difficulty.EASY) initialRows -= 1;
    if (difficulty === Difficulty.HARD) initialRows += 2;

    const powerUpMultiplier = difficulty === Difficulty.EASY ? 1.5 : (difficulty === Difficulty.HARD ? 0.5 : 1);
    
    // Scale colors with level
    const colorsToUse = COLORS.slice(0, Math.min(3 + Math.floor(level / 30), COLORS.length));

    for (let row = 0; row < initialRows; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const isOffset = row % 2 !== 0;
        if (isOffset && col === GRID_COLS - 1) continue;

        let type = BubbleType.NORMAL;
        if (mode === GameMode.PRO || level > 10) {
          const rand = Math.random();
          // Pro features start appearing in Classic mode after level 10
          const bombChance = (mode === GameMode.PRO ? PRO_POWERUPS.BOMB_CHANCE : 0.01) * powerUpMultiplier;
          const rainbowChance = (mode === GameMode.PRO ? PRO_POWERUPS.RAINBOW_CHANCE : 0.01) * powerUpMultiplier;
          const stoneChance = (mode === GameMode.PRO ? PRO_POWERUPS.STONE_CHANCE : 0.005) / powerUpMultiplier;

          if (rand < bombChance) type = BubbleType.BOMB;
          else if (rand < bombChance + rainbowChance) type = BubbleType.RAINBOW;
          else if (rand < bombChance + rainbowChance + stoneChance) type = BubbleType.STONE;
        }

        newBubbles.push({
          x: col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS + (isOffset ? BUBBLE_RADIUS : 0),
          y: row * BUBBLE_RADIUS * Math.sqrt(3) + BUBBLE_RADIUS,
          radius: BUBBLE_RADIUS,
          color: type === BubbleType.STONE ? '#888' : colorsToUse[Math.floor(Math.random() * colorsToUse.length)],
          type,
          row,
          col
        });
      }
    }
    bubblesRef.current = newBubbles;
    setNextColor(colorsToUse[Math.floor(Math.random() * colorsToUse.length)]);
    shotsFiredRef.current = 0;
    setShotsRemaining(levelDropThreshold);
    
    if (mode === GameMode.PRO) {
      setTimeLeft(difficulty === Difficulty.EASY ? 90 : (difficulty === Difficulty.HARD ? 45 : 60));
      setMovesLeft(difficulty === Difficulty.EASY ? 40 : (difficulty === Difficulty.HARD ? 20 : 30));
    }
  }, [mode, difficulty, levelDropThreshold, level]);

  const dropGrid = useCallback(() => {
    const rowHeight = BUBBLE_RADIUS * Math.sqrt(3);
    
    // Shift existing bubbles
    bubblesRef.current.forEach(b => {
      b.row += 1;
      const isOffset = b.row % 2 !== 0;
      b.y += rowHeight;
      b.x = b.col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS + (isOffset ? BUBBLE_RADIUS : 0);
    });

    // Add new row at the top
    const newRowBubbles: Bubble[] = [];
    const powerUpMultiplier = difficulty === Difficulty.EASY ? 1.5 : (difficulty === Difficulty.HARD ? 0.5 : 1);
    
    for (let col = 0; col < GRID_COLS; col++) {
      let type = BubbleType.NORMAL;
      if (mode === GameMode.PRO) {
        const rand = Math.random();
        const bombChance = PRO_POWERUPS.BOMB_CHANCE * powerUpMultiplier;
        const rainbowChance = PRO_POWERUPS.RAINBOW_CHANCE * powerUpMultiplier;
        const stoneChance = PRO_POWERUPS.STONE_CHANCE / powerUpMultiplier;

        if (rand < bombChance) type = BubbleType.BOMB;
        else if (rand < bombChance + rainbowChance) type = BubbleType.RAINBOW;
        else if (rand < bombChance + rainbowChance + stoneChance) type = BubbleType.STONE;
      }

      newRowBubbles.push({
        x: col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS,
        y: BUBBLE_RADIUS,
        radius: BUBBLE_RADIUS,
        color: type === BubbleType.STONE ? '#888' : COLORS[Math.floor(Math.random() * COLORS.length)],
        type,
        row: 0,
        col
      });
    }
    
    bubblesRef.current = [...newRowBubbles, ...bubblesRef.current];
    shotsFiredRef.current = 0;
    setShotsRemaining(dropThreshold);
    setShake(5); // Small shake to indicate drop
  }, [difficulty, mode, dropThreshold]);

  const createParticles = (x: number, y: number, color: string, intensity = 1) => {
    const count = 12 * intensity;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + (Math.random() - 0.5) * 0.5;
      const speed = (2 + Math.random() * 4) * (intensity > 1 ? intensity * 0.7 : 1);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (Math.random() * 2), // Initial upward burst
        radius: Math.random() * (2 * intensity) + 1.5,
        color,
        life: 1,
        maxLife: 1
      });
    }
  };

  useEffect(() => {
    if (mode !== GameMode.PRO || isGameOverRef.current) return;

    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          if (!isGameOverRef.current) {
            isGameOverRef.current = true;
            soundManager.playGameOver();
            onGameOver(scoreRef.current);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, onGameOver]);

  useEffect(() => {
    if (mode === GameMode.PRO) {
      const timer = setTimeout(() => setShowProIntro(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== GameMode.PRO || isGameOverRef.current) return;
    
    const pickTarget = () => {
      if (bubblesRef.current.length > 0) {
        const colorsInGrid = Array.from(new Set(bubblesRef.current.map(b => b.color)));
        if (colorsInGrid.length > 0) {
          setTargetColor(colorsInGrid[Math.floor(Math.random() * colorsInGrid.length)]);
        }
      }
    };

    pickTarget();
    const interval = setInterval(pickTarget, 10000); // Rotate every 10s
    return () => clearInterval(interval);
  }, [mode]);

  useEffect(() => {
    initGrid();
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const update = () => {
      if (isGameOverRef.current) return;

      // Update projectile
      if (projectileRef.current) {
        const p = projectileRef.current;
        p.x += p.vx;
        p.y += p.vy;

        // Wall bounce
        if (p.x - BUBBLE_RADIUS < 0 || p.x + BUBBLE_RADIUS > CANVAS_WIDTH) {
          p.vx *= -1;
        }

        // Check collision with bubbles
        let collided = false;
        for (const b of bubblesRef.current) {
          const dist = Math.hypot(p.x - b.x, p.y - b.y);
          if (dist < BUBBLE_RADIUS * 1.8) {
            collided = true;
            break;
          }
        }

        // Check collision with top
        if (p.y - BUBBLE_RADIUS < 0) collided = true;

        if (collided) {
          handleCollision(p);
          projectileRef.current = null;
          setNextColor(COLORS[Math.floor(Math.random() * COLORS.length)]);
        }

        // Out of bounds or missed top
        if (p.y < -50) {
          projectileRef.current = null;
          multiplierRef.current = 1;
          setMultiplier(1);
        }
      }

      // Update particles
      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // Gravity
        p.vx *= 0.98; // Air resistance
        p.life -= 0.015;
        return p.life > 0;
      });

      // Update popping bubbles
      bubblesRef.current.forEach(b => {
        if (b.isPopping) {
          b.popProgress = (b.popProgress || 0) + 0.1;
        }
      });
      bubblesRef.current = bubblesRef.current.filter(b => !b.isPopping || (b.popProgress || 0) < 1);

      if (shake > 0) setShake(s => Math.max(0, s - 0.5));

      // Combo timeout check
      if (multiplierRef.current > 1 && Date.now() - lastMatchTimeRef.current > COMBO_TIMEOUT) {
        multiplierRef.current = 1;
        setMultiplier(1);
        setShake(5); // Small shake on combo break
      }
      
      // Update floating texts
      floatingTextsRef.current = floatingTextsRef.current.filter(t => {
        t.y -= 0.5;
        t.life -= 0.02;
        return t.life > 0;
      });

      // Check game over
      for (const b of bubblesRef.current) {
        if (b.y + BUBBLE_RADIUS > CANVAS_HEIGHT - 100) {
          isGameOverRef.current = true;
          soundManager.playGameOver();
          onGameOver(scoreRef.current);
        }
      }
    };

    const handleCollision = (p: Projectile) => {
      // Find nearest grid position
      const row = Math.round((p.y - BUBBLE_RADIUS) / (BUBBLE_RADIUS * Math.sqrt(3)));
      const isOffset = row % 2 !== 0;
      const col = Math.round((p.x - BUBBLE_RADIUS - (isOffset ? BUBBLE_RADIUS : 0)) / (BUBBLE_RADIUS * 2));
      
      const newBubble: Bubble = {
        x: col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS + (isOffset ? BUBBLE_RADIUS : 0),
        y: row * BUBBLE_RADIUS * Math.sqrt(3) + BUBBLE_RADIUS,
        radius: BUBBLE_RADIUS,
        color: p.color,
        type: p.type,
        row,
        col
      };

      bubblesRef.current.push(newBubble);
      checkMatches(newBubble);
    };

    const checkMatches = (startBubble: Bubble) => {
      const matches = new Set<Bubble>();
      const queue = [startBubble];
      matches.add(startBubble);

      while (queue.length > 0) {
        const current = queue.shift()!;
        const neighbors = getNeighbors(current);
        
        for (const neighbor of neighbors) {
          if (!matches.has(neighbor) && (neighbor.color === startBubble.color || startBubble.type === BubbleType.RAINBOW || neighbor.type === BubbleType.RAINBOW)) {
            matches.add(neighbor);
            queue.push(neighbor);
          }
        }
      }

      if (matches.size >= 3 || startBubble.type === BubbleType.BOMB) {
        let toRemove = Array.from(matches);
        const isBomb = startBubble.type === BubbleType.BOMB;
        
        if (isBomb) {
          const bombNeighbors = getNeighbors(startBubble);
          toRemove = [...toRemove, ...bombNeighbors];
          // Extra explosion particles for the bomb itself
          createParticles(startBubble.x, startBubble.y, '#ff4400', 6);
          createParticles(startBubble.x, startBubble.y, '#ffcc00', 4);
          createParticles(startBubble.x, startBubble.y, '#ffffff', 2);
          setShake(40);
          soundManager.playExplosion();
        }

        const uniqueToRemove = Array.from(new Set(toRemove));
        uniqueToRemove.forEach(b => {
          createParticles(b.x, b.y, b.color);
          b.isPopping = true;
          b.popProgress = 0;
        });
        
        if (uniqueToRemove.length > 3 || isBomb) {
          if (!isBomb) {
            setShake(10);
            soundManager.playMatch();
          }
        } else {
          soundManager.playPop();
        }

        // Update multiplier
        multiplierRef.current += 0.5;
        if (uniqueToRemove.length > 5) multiplierRef.current += 1; // Extra bonus for large clears
        setMultiplier(Math.floor(multiplierRef.current));
        lastMatchTimeRef.current = Date.now();
        
        let points = Math.floor(uniqueToRemove.length * 10 * multiplierRef.current);
        
        // Pro Mode: Target Color Bonus & Resource Recovery
        if (mode === GameMode.PRO && targetColor && uniqueToRemove.some(b => b.color === targetColor)) {
          points *= 2;
          setTimeLeft(t => Math.min(t + 3, 120)); // Small time boost
          setMovesLeft(m => Math.min(m + 1, 60)); // Small move boost
        }

        scoreRef.current += points;
        setScore(scoreRef.current);
        onScoreUpdate(scoreRef.current);

        // Add floating score text
        const avgX = uniqueToRemove.reduce((sum, b) => sum + b.x, 0) / uniqueToRemove.length;
        const avgY = uniqueToRemove.reduce((sum, b) => sum + b.y, 0) / uniqueToRemove.length;
        floatingTextsRef.current.push({
          x: avgX,
          y: avgY,
          text: `+${points}${multiplierRef.current > 1 ? ` (x${Math.floor(multiplierRef.current)})` : ''}`,
          color: multiplierRef.current > 2 ? '#fbbf24' : '#ffffff',
          life: 1,
          size: 16 + Math.min(multiplierRef.current * 2, 10)
        });

        // Drop floating bubbles
        dropFloating();
        
        // Check if level is cleared
        setTimeout(() => {
          if (bubblesRef.current.filter(b => !b.isPopping).length === 0) {
            setLevel(prev => {
              const nextLevel = Math.min(prev + 1, 1000);
              floatingTextsRef.current.push({
                x: CANVAS_WIDTH / 2,
                y: CANVAS_HEIGHT / 2,
                text: `LEVEL ${nextLevel} REACHED!`,
                color: '#10b981',
                life: 2,
                size: 32
              });
              return nextLevel;
            });
            setTimeout(initGrid, 1000);
          }
        }, 500);
      } else {
        // No match made, reset multiplier
        multiplierRef.current = 1;
        setMultiplier(1);
      }
    };

    const getNeighbors = (b: Bubble) => {
      const neighbors: Bubble[] = [];
      const isOffset = b.row % 2 !== 0;
      
      const directions = isOffset 
        ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
        : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];

      for (const [dr, dc] of directions) {
        const nr = b.row + dr;
        const nc = b.col + dc;
        const neighbor = bubblesRef.current.find(nb => nb.row === nr && nb.col === nc);
        if (neighbor) neighbors.push(neighbor);
      }
      return neighbors;
    };

    const dropFloating = () => {
      const connected = new Set<Bubble>();
      const topBubbles = bubblesRef.current.filter(b => b.row === 0);
      const queue = [...topBubbles];
      topBubbles.forEach(b => connected.add(b));

      while (queue.length > 0) {
        const current = queue.shift()!;
        const neighbors = getNeighbors(current);
        for (const neighbor of neighbors) {
          if (!connected.has(neighbor)) {
            connected.add(neighbor);
            queue.push(neighbor);
          }
        }
      }

      const floating = bubblesRef.current.filter(b => !connected.has(b) && !b.isPopping);
      if (floating.length > 0) {
        floating.forEach(b => {
          createParticles(b.x, b.y, b.color);
          soundManager.playPop();
          b.isPopping = true;
          b.popProgress = 0;
        });
        
        // Floating bubbles also benefit from and boost multiplier
        multiplierRef.current += 0.2 * floating.length;
        setMultiplier(Math.floor(multiplierRef.current));
        
        const points = Math.floor(floating.length * 20 * multiplierRef.current);
        scoreRef.current += points;
        setScore(scoreRef.current);
        onScoreUpdate(scoreRef.current);
      }
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.save();
      if (shake > 0) {
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;
        ctx.translate(sx, sy);
      }

      // Draw background grid lines (subtle)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i < CANVAS_WIDTH; i += 40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke();
      }

      // Draw bubbles
      bubblesRef.current.forEach(b => {
        const bob = Math.sin(time / 500 + b.col + b.row) * 2;
        const bx = b.x;
        const by = b.y + bob;
        let radius = b.radius - 2;
        let opacity = 1;

        if (b.isPopping && b.popProgress) {
          radius *= (1 + b.popProgress * 0.5);
          opacity = 1 - b.popProgress;
        }

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.shadowBlur = 10 * opacity;
        ctx.shadowColor = b.color + '44';
        
        ctx.beginPath();
        ctx.arc(bx, by, radius, 0, Math.PI * 2);
        
        const gradient = ctx.createRadialGradient(
          bx - b.radius/3, by - b.radius/3, b.radius/10,
          bx, by, b.radius
        );
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.1, b.color);
        gradient.addColorStop(0.8, b.color);
        gradient.addColorStop(1, 'rgba(0,0,0,0.5)');
        
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.restore();

        // Special types
        if (b.type === BubbleType.BOMB) {
          // Pulsing glow
          const pulse = (Math.sin(time / 200) + 1) / 2;
          ctx.save();
          ctx.shadowBlur = 15 + pulse * 10;
          ctx.shadowColor = '#ff4400';
          ctx.strokeStyle = `rgba(255, 68, 0, ${0.5 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, radius + 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Draw bomb body (darker)
          ctx.beginPath();
          ctx.arc(bx, by, radius, 0, Math.PI * 2);
          const bombGrad = ctx.createRadialGradient(bx - radius/3, by - radius/3, radius/10, bx, by, radius);
          bombGrad.addColorStop(0, '#444');
          bombGrad.addColorStop(1, '#000');
          ctx.fillStyle = bombGrad;
          ctx.fill();

          // Fuse Animation Logic
          const burnSpeed = 1500; // ms for a full burn cycle
          const burnProgress = (time % burnSpeed) / burnSpeed;
          const fuseLength = 1 - (burnProgress * 0.8); // Fuse gets shorter then resets
          
          const p0 = { x: bx, y: by - radius };
          const p1 = { x: bx + 10, y: by - radius - 10 };
          const p2 = { x: bx + 5, y: by - radius - 15 };

          // Draw animated fuse
          ctx.strokeStyle = '#8b4513';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          
          // Draw only a portion of the quadratic curve
          for (let t = 0; t <= fuseLength; t += 0.1) {
            const tx = Math.pow(1 - t, 2) * p0.x + 2 * (1 - t) * t * p1.x + Math.pow(t, 2) * p2.x;
            const ty = Math.pow(1 - t, 2) * p0.y + 2 * (1 - t) * t * p1.y + Math.pow(t, 2) * p2.y;
            ctx.lineTo(tx, ty);
          }
          ctx.stroke();

          // Spark position at the end of the current fuse
          const st = fuseLength;
          const sx = Math.pow(1 - st, 2) * p0.x + 2 * (1 - st) * st * p1.x + Math.pow(st, 2) * p2.x;
          const sy = Math.pow(1 - st, 2) * p0.y + 2 * (1 - st) * st * p1.y + Math.pow(st, 2) * p2.y;

          // Intermittent Spark Flicker
          const flicker = Math.random() > 0.3; // 70% chance to be bright
          if (flicker) {
            const sparkSize = 2 + Math.random() * 3;
            ctx.save();
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#ffcc00';
            ctx.fillStyle = Math.random() > 0.5 ? '#ffff00' : '#ffaa00';
            ctx.beginPath();
            ctx.arc(sx, sy, sparkSize, 0, Math.PI * 2);
            ctx.fill();
            
            // Extra inner spark
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(sx, sy, sparkSize / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else if (b.type === BubbleType.RAINBOW) {
          ctx.strokeStyle = 'white';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      // Draw floating texts
      floatingTextsRef.current.forEach(t => {
        ctx.save();
        ctx.globalAlpha = t.life;
        ctx.fillStyle = t.color;
        ctx.font = `black ${t.size}px Inter`;
        ctx.textAlign = 'center';
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      });

      // Draw particles
      particlesRef.current.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Draw shooter
      const shooterX = CANVAS_WIDTH / 2;
      const shooterY = CANVAS_HEIGHT - 40;
      
      // Aim line
      const angle = Math.atan2(mousePosRef.current.y - shooterY, mousePosRef.current.x - shooterX);
      ctx.setLineDash([5, 10]);
      ctx.lineDashOffset = -time / 20;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shooterX, shooterY);
      ctx.lineTo(shooterX + Math.cos(angle) * 150, shooterY + Math.sin(angle) * 150);
      ctx.stroke();
      ctx.setLineDash([]);

      // Current bubble in shooter
      const pulse = Math.sin(time / 200) * 2;
      ctx.beginPath();
      ctx.arc(shooterX, shooterY, BUBBLE_RADIUS + pulse, 0, Math.PI * 2);
      const shooterGradient = ctx.createRadialGradient(
        shooterX - BUBBLE_RADIUS/3, shooterY - BUBBLE_RADIUS/3, BUBBLE_RADIUS/10,
        shooterX, shooterY, BUBBLE_RADIUS + pulse
      );
      shooterGradient.addColorStop(0, '#fff');
      shooterGradient.addColorStop(0.1, nextColor);
      shooterGradient.addColorStop(0.8, nextColor);
      shooterGradient.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = shooterGradient;
      ctx.fill();

      // Draw projectile
      if (projectileRef.current) {
        const p = projectileRef.current;
        ctx.beginPath();
        ctx.arc(p.x, p.y, BUBBLE_RADIUS, 0, Math.PI * 2);
        
        const pGradient = ctx.createRadialGradient(
          p.x - BUBBLE_RADIUS/3, p.y - BUBBLE_RADIUS/3, BUBBLE_RADIUS/10,
          p.x, p.y, BUBBLE_RADIUS
        );
        pGradient.addColorStop(0, '#fff');
        pGradient.addColorStop(0.1, p.color);
        pGradient.addColorStop(0.8, p.color);
        pGradient.addColorStop(1, 'rgba(0,0,0,0.5)');
        
        ctx.fillStyle = pGradient;
        ctx.fill();
      }

      ctx.restore();

      update();
      animationFrameId = requestAnimationFrame(draw);
    };

    animationFrameId = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(animationFrameId);
  }, [initGrid, mode, nextColor, onGameOver, onScoreUpdate]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      mousePosRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const handleClick = () => {
    if (projectileRef.current || isGameOverRef.current) return;

    if (mode === GameMode.PRO) {
      setMovesLeft(m => {
        const nextMoves = m - 1;
        if (nextMoves <= 0) {
          if (!isGameOverRef.current) {
            isGameOverRef.current = true;
            soundManager.playGameOver();
            onGameOver(scoreRef.current);
          }
          return 0;
        }
        return nextMoves;
      });
    }

    const shooterX = CANVAS_WIDTH / 2;
    const shooterY = CANVAS_HEIGHT - 40;
    const angle = Math.atan2(mousePosRef.current.y - shooterY, mousePosRef.current.x - shooterX);
    
    let speed = 10;
    if (difficulty === Difficulty.EASY) speed = 12;
    if (difficulty === Difficulty.HARD) speed = 8;

    soundManager.playShoot();
    shotsFiredRef.current += 1;
    setShotsRemaining(dropThreshold - shotsFiredRef.current);
    
    if (shotsFiredRef.current >= dropThreshold) {
      dropGrid();
    }

    projectileRef.current = {
      x: shooterX,
      y: shooterY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: nextColor,
      type: BubbleType.NORMAL // Projectiles are always normal for now
    };
  };

  return (
    <div className="relative flex flex-col items-center">
      <div className="mb-4 text-2xl font-mono text-white flex justify-between items-end w-full px-4">
        <div className="flex flex-col">
          <span className="text-zinc-500 text-xs uppercase tracking-widest">Score</span>
          <span>{score}</span>
        </div>
        {multiplier > 1 && (
          <div className="flex flex-col items-center animate-bounce">
            <div className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 text-xs uppercase font-black">Combo</span>
            </div>
            <span className="text-3xl font-black text-emerald-500">x{multiplier}</span>
            {/* Combo Timer Bar */}
            <div className="w-16 h-1 bg-zinc-800 rounded-full mt-1 overflow-hidden">
              <motion.div 
                className="h-full bg-emerald-500"
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                key={lastMatchTimeRef.current}
                transition={{ duration: COMBO_TIMEOUT / 1000, ease: 'linear' }}
              />
            </div>
          </div>
        )}
        <div className="flex flex-col items-end">
          <span className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">Level</span>
          <span className="text-emerald-400 font-black">{level}</span>
        </div>
      </div>

      {mode === GameMode.PRO && (
        <div className="absolute top-20 left-4 right-4 flex justify-between pointer-events-none z-10">
          <div className={`flex flex-col items-start transition-all duration-300 ${movesLeft < 5 ? 'text-red-500 scale-110' : 'text-white'}`}>
            <div className="flex items-center gap-1.5">
              <Target className={`w-3 h-3 opacity-50 ${movesLeft < 5 ? 'animate-spin' : ''}`} />
              <span className="text-[10px] font-black uppercase tracking-widest opacity-50">Moves</span>
            </div>
            <span className="text-2xl font-black">{movesLeft}</span>
          </div>
          <div className={`flex flex-col items-end transition-all duration-300 ${timeLeft < 10 ? 'text-red-500 scale-110' : 'text-white'}`}>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest opacity-50">Time</span>
              <Timer className={`w-3 h-3 opacity-50 ${timeLeft < 10 ? 'animate-pulse' : ''}`} />
            </div>
            <span className="text-2xl font-black">{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
          </div>
        </div>
      )}

      {mode === GameMode.PRO && targetColor && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none z-10">
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
            <div 
              className="w-3 h-3 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)] animate-pulse"
              style={{ backgroundColor: targetColor }}
            />
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/70">Bonus Target</span>
          </div>
        </div>
      )}

      <AnimatePresence>
        {showProIntro && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.2 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-8 text-center rounded-lg"
          >
            <div className="space-y-6">
              <div className="flex justify-center">
                <motion.div 
                  animate={{ rotate: [0, -10, 10, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="p-4 bg-red-500 rounded-2xl shadow-[0_0_30px_rgba(239,68,68,0.5)]"
                >
                  <Zap className="w-12 h-12 text-white fill-white" />
                </motion.div>
              </div>
              <div className="space-y-2">
                <h2 className="text-4xl font-black uppercase tracking-tighter text-white">Pro Mode</h2>
                <p className="text-zinc-400 text-sm font-medium">High stakes. Limited resources. Ultimate pressure.</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">Time Limit</span>
                  <span className="text-2xl font-black text-white">{timeLeft}s</span>
                </div>
                <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">Moves</span>
                  <span className="text-2xl font-black text-white">{movesLeft}</span>
                </div>
              </div>
              <p className="text-emerald-400 text-xs font-black uppercase tracking-[0.2em] animate-pulse">Good Luck</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        onMouseMove={handleMouseMove}
        onClick={handleClick}
        className="bg-zinc-900 rounded-lg shadow-2xl border-4 border-zinc-800 cursor-crosshair"
      />
      
      {/* Shots remaining indicator */}
      <div className="absolute top-[100px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
        <div className="flex gap-1">
          {Array.from({ length: dropThreshold }).map((_, i) => (
            <div 
              key={i}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                i < shotsRemaining ? 'bg-white/20' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)] scale-110'
              }`}
            />
          ))}
        </div>
        <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Next Drop</p>
      </div>
    </div>
  );
};

export default GameCanvas;
