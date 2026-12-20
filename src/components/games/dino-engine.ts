/** A small, canvas-only Chrome Dino inspired runner. */

export const W = 900;
export const H = 360;
const GROUND_Y = 282;
const DINO_X = 112;
const GRAVITY = 0.00235;
const JUMP_SPEED = -0.86;

export type DinoStatus = "ready" | "playing" | "paused" | "over";
export type DinoColors = {
  ink: string;
  canvas: string;
  line: string;
  muted: string;
  green: string;
};

type Obstacle = { kind: "cactus" | "bird"; x: number; y: number; w: number; h: number; variant: number };

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function overlaps(a: { x: number; y: number; w: number; h: number }, b: Obstacle) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class DinoGame {
  status: DinoStatus = "ready";
  score = 0;
  distance = 0;
  speed = 1;
  ducking = false;
  grounded = true;
  playerY = GROUND_Y - 48;
  obstacles: Obstacle[] = [];
  time = 0;

  private velocityY = 0;
  private spawnDistance = 360;
  legPhase = 0;
  private readonly changed: () => void;

  constructor(changed: () => void) {
    this.changed = changed;
  }

  start() {
    this.status = "playing";
    this.score = 0;
    this.distance = 0;
    this.speed = 1;
    this.ducking = false;
    this.grounded = true;
    this.playerY = GROUND_Y - 48;
    this.velocityY = 0;
    this.spawnDistance = 360;
    this.obstacles = [];
    this.time = 0;
    this.legPhase = 0;
    this.changed();
  }

  pause() {
    if (this.status === "playing") {
      this.status = "paused";
      this.ducking = false;
      this.changed();
    }
  }

  togglePause() {
    if (this.status === "playing") this.pause();
    else if (this.status === "paused") {
      this.status = "playing";
      this.changed();
    }
  }

  jump() {
    if (this.status === "ready" || this.status === "over") {
      this.start();
      return;
    }
    if (this.status !== "playing" || !this.grounded) return;
    this.ducking = false;
    this.grounded = false;
    this.velocityY = JUMP_SPEED;
  }

  duck(down: boolean) {
    if (this.status === "playing" && this.grounded) this.ducking = down;
  }

  update(dt: number) {
    if (this.status !== "playing") return;
    this.time += dt;
    this.speed = Math.min(1.95, 1 + this.score / 850);
    const pixels = (0.36 + this.speed * 0.28) * dt;
    this.distance += pixels;
    this.score = Math.floor(this.distance / 10);
    this.legPhase += dt * (this.speed * 0.014);

    if (!this.grounded) {
      this.velocityY += GRAVITY * dt;
      this.playerY += this.velocityY * dt;
      const height = this.ducking ? 30 : 48;
      if (this.playerY >= GROUND_Y - height) {
        this.playerY = GROUND_Y - height;
        this.velocityY = 0;
        this.grounded = true;
      }
    } else {
      this.playerY = GROUND_Y - (this.ducking ? 30 : 48);
    }

    this.spawnDistance -= pixels;
    if (this.spawnDistance <= 0) {
      const bird = this.score > 240 && Math.random() < 0.24;
      if (bird) {
        const y = GROUND_Y - (Math.random() < 0.5 ? 74 : 45);
        this.obstacles.push({ kind: "bird", x: W + 24, y, w: 46, h: 26, variant: Math.floor(this.time / 120) % 2 });
      } else {
        const variant = Math.floor(Math.random() * 3);
        const w = variant === 2 ? 42 : variant === 1 ? 30 : 18;
        const h = variant === 2 ? 58 : variant === 1 ? 48 : 40;
        this.obstacles.push({ kind: "cactus", x: W + 24, y: GROUND_Y - h, w, h, variant });
      }
      this.spawnDistance = rand(300, 460) + this.speed * 90;
    }

    this.obstacles.forEach((obstacle) => {
      obstacle.x -= pixels;
    });
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -20);

    const playerHeight = this.ducking ? 30 : 48;
    const playerBox = { x: DINO_X + 7, y: this.playerY + 5, w: this.ducking ? 42 : 31, h: playerHeight - 9 };
    if (this.obstacles.some((obstacle) => overlaps(playerBox, obstacle))) {
      this.status = "over";
      this.ducking = false;
      this.changed();
      return;
    }
    this.changed();
  }
}

function pixel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawDino(ctx: CanvasRenderingContext2D, x: number, y: number, ducking: boolean, phase: number, colors: DinoColors) {
  const ink = colors.ink;
  const cut = colors.canvas;
  if (ducking) {
    pixel(ctx, x + 7, y + 9, 31, 19, ink);
    pixel(ctx, x + 31, y + 1, 17, 18, ink);
    pixel(ctx, x + 42, y + 4, 9, 8, ink);
    pixel(ctx, x + 48, y + 12, 8, 4, ink);
    pixel(ctx, x + 13, y + 28, 7, 6, ink);
    pixel(ctx, x + 34, y + 27, 7, 7, ink);
    pixel(ctx, x + 43, y + 6, 3, 3, cut);
    return;
  }
  pixel(ctx, x + 8, y + 20, 26, 24, ink);
  pixel(ctx, x + 17, y + 12, 25, 28, ink);
  pixel(ctx, x + 28, y + 3, 20, 24, ink);
  pixel(ctx, x + 40, y + 10, 12, 17, ink);
  pixel(ctx, x + 7, y + 27, 11, 7, ink);
  pixel(ctx, x + 1, y + 33, 13, 5, ink);
  pixel(ctx, x + 29, y + 43, 8, 9, ink);
  const step = Math.floor(phase) % 2;
  pixel(ctx, x + (step ? 12 : 17), y + 43, 8, 9, ink);
  pixel(ctx, x + 44, y + 12, 4, 4, cut);
  pixel(ctx, x + 20, y + 14, 6, 5, cut);
}

function drawCactus(ctx: CanvasRenderingContext2D, obstacle: Obstacle, colors: DinoColors) {
  const c = colors.green;
  const x = obstacle.x;
  const y = obstacle.y;
  const w = obstacle.w;
  pixel(ctx, x + w * 0.35, y, w * 0.32, obstacle.h, c);
  if (obstacle.variant !== 0) {
    pixel(ctx, x, y + obstacle.h * 0.37, w * 0.35, 7, c);
    pixel(ctx, x, y + obstacle.h * 0.17, 7, obstacle.h * 0.22, c);
  }
  if (obstacle.variant === 2) {
    pixel(ctx, x + w * 0.66, y + obstacle.h * 0.24, w * 0.34, 7, c);
    pixel(ctx, x + w - 7, y + obstacle.h * 0.05, 7, obstacle.h * 0.2, c);
  }
  pixel(ctx, x + w * 0.35, y + obstacle.h - 5, w * 0.32, 5, colors.ink);
}

function drawBird(ctx: CanvasRenderingContext2D, obstacle: Obstacle, colors: DinoColors) {
  const c = colors.ink;
  pixel(ctx, obstacle.x + 7, obstacle.y + 8, 28, 11, c);
  pixel(ctx, obstacle.x + 32, obstacle.y + 4, 12, 10, c);
  pixel(ctx, obstacle.x + 43, obstacle.y + 9, 7, 5, c);
  if (obstacle.variant === 0) pixel(ctx, obstacle.x + 13, obstacle.y + 18, 14, 8, c);
  else pixel(ctx, obstacle.x + 18, obstacle.y, 13, 8, c);
  pixel(ctx, obstacle.x + 39, obstacle.y + 6, 3, 3, colors.canvas);
}

export function renderDino(ctx: CanvasRenderingContext2D, game: DinoGame, colors: DinoColors) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = colors.canvas;
  ctx.fillRect(0, 0, W, H);

  // Light clouds keep the field from feeling empty while staying close to the original.
  ctx.globalAlpha = 0.55;
  pixel(ctx, 220 - (game.distance * 0.08) % 1200, 72, 38, 3, colors.line);
  pixel(ctx, 245 - (game.distance * 0.08) % 1200, 66, 26, 3, colors.line);
  pixel(ctx, 670 - (game.distance * 0.05) % 1200, 118, 48, 3, colors.line);
  pixel(ctx, 697 - (game.distance * 0.05) % 1200, 112, 24, 3, colors.line);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = colors.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, GROUND_Y + 7);
  ctx.lineTo(W - 24, GROUND_Y + 7);
  ctx.stroke();
  const dashOffset = -(game.distance % 44);
  ctx.fillStyle = colors.muted;
  for (let x = dashOffset; x < W; x += 44) ctx.fillRect(x, GROUND_Y + 12, (x / 44) % 3 === 0 ? 22 : 12, 2);

  game.obstacles.forEach((obstacle) => {
    if (obstacle.kind === "bird") drawBird(ctx, obstacle, colors);
    else drawCactus(ctx, obstacle, colors);
  });
  drawDino(ctx, DINO_X, game.playerY, game.ducking, game.legPhase, colors);

  ctx.fillStyle = colors.muted;
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`HI ${String(Math.max(game.score, 0)).padStart(5, "0")}  ${String(game.score).padStart(5, "0")}`, W - 28, 32);
  ctx.textAlign = "left";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`${game.speed.toFixed(1)}×`, 28, 32);
}
