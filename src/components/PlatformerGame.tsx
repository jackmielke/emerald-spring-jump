import { useEffect, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { formatTime, getTopScores, submitScore, type Score, type WorldKey } from "@/lib/leaderboard";

type Vec = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type Platform = Rect & { kind: "ground" | "block" | "brick" };
type QBlock = { pl: Platform; hit: boolean };
type Coin = { x: number; y: number; taken: boolean; bob: number };
type EnemyKind = "walker" | "jumper" | "flyer";
type Enemy = {
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  alive: boolean;
  minX: number; maxX: number;
  kind: EnemyKind;
  baseY: number;
  phase: number;
  onGround: boolean;
  jumpTimer: number;
};
type Hazard =
  | { kind: "spike"; x: number; y: number; w: number; h: number }
  | { kind: "fireball"; x: number; baseY: number; w: number; h: number; phase: number; amp: number }
  | { kind: "tornado"; baseX: number; y: number; w: number; h: number; phase: number; amp: number }
  | { kind: "quicksand"; x: number; y: number; w: number; h: number; phase: number }
  | { kind: "icicle"; x: number; baseY: number; w: number; h: number; falling: boolean; vy: number; triggerX: number };

const TILE = 32;
const GRAVITY = 0.6;
const MOVE = 0.7;
const FRICTION = 0.82;
const MAX_VX = 4.2;
const JUMP = 12;

type Theme = {
  id: WorldId;
  name: string;
  sky1: string; sky2: string;
  cloud: string;
  mtnFar: string; mtnNear: string;
  groundTop: string; groundDark: string;
  groundDirt: string; groundDirtDark: string;
  brick: string; brickDark: string;
  block: string; blockDark: string;
  coin: string; coinDark: string;
  player: string; playerDark: string; playerSkin: string;
  enemy: string; enemyDark: string; enemyFoot: string;
  flag: string; pole: string;
  aurora?: boolean; // sky FX
  stars?: boolean;
  lava?: boolean;
};

export type WorldId = "meadow" | "aurora" | "lava" | "sky" | "desert" | "ice";

const THEMES: Record<WorldId, Theme> = {
  meadow: {
    id: "meadow", name: "Esmeralda Meadow",
    sky1: "#7BC4D9", sky2: "#A8DCC6", cloud: "#F4F1E4",
    mtnFar: "#3E7A5E", mtnNear: "#2C5C46",
    groundTop: "#5BAE6E", groundDark: "#2D5B3B",
    groundDirt: "#7A4E2B", groundDirtDark: "#4E3018",
    brick: "#C8682E", brickDark: "#7E3D17",
    block: "#E8B84A", blockDark: "#9C7820",
    coin: "#FFE066", coinDark: "#C99A1C",
    player: "#E8523A", playerDark: "#8B2A1C", playerSkin: "#F4D2A8",
    enemy: "#5C3A22", enemyDark: "#2E1D10", enemyFoot: "#F4D2A8",
    flag: "#E8523A", pole: "#D8D8D8",
  },
  aurora: {
    id: "aurora", name: "Aurora Cavern",
    sky1: "#0a0824", sky2: "#1a1147", cloud: "#cfe9ff",
    mtnFar: "#1b1640", mtnNear: "#0d0a26",
    groundTop: "#f4f6ff",       // snow top
    groundDark: "#2a1147",
    groundDirt: "#5a2a7a",      // purple crystal
    groundDirtDark: "#2a1147",
    brick: "#7a3aa8", brickDark: "#3a1860",
    block: "#ffd24a", blockDark: "#a07020",
    coin: "#fff0a0", coinDark: "#c99a1c",
    player: "#ff5fa8", playerDark: "#7a1f55", playerSkin: "#ffd9c2",
    enemy: "#3a2266", enemyDark: "#160a30", enemyFoot: "#cfe9ff",
    flag: "#5cffd0", pole: "#cfe9ff",
    aurora: true, stars: true,
  },
  lava: {
    id: "lava", name: "Lava Fortress",
    sky1: "#2a0808", sky2: "#6a1a08", cloud: "#ffb070",
    mtnFar: "#1a0404", mtnNear: "#0a0202",
    groundTop: "#4a1a0a", groundDark: "#1a0604",
    groundDirt: "#6a2410", groundDirtDark: "#2a0a05",
    brick: "#8a3a1a", brickDark: "#4a1a0a",
    block: "#ffaa3a", blockDark: "#8a4a10",
    coin: "#ffd24a", coinDark: "#a06010",
    player: "#f0f0f0", playerDark: "#6a6a6a", playerSkin: "#f4d2a8",
    enemy: "#2a0a05", enemyDark: "#100404", enemyFoot: "#ffaa3a",
    flag: "#ffe066", pole: "#cfcfcf",
    lava: true,
  },
  sky: {
    id: "sky", name: "Sky Kingdom",
    sky1: "#9be7ff", sky2: "#e6f6ff", cloud: "#ffffff",
    mtnFar: "#c6e8ff", mtnNear: "#9ccff0",
    groundTop: "#ffffff", groundDark: "#bcd9ec",
    groundDirt: "#dcecfa", groundDirtDark: "#9bb9d0",
    brick: "#7ec6f0", brickDark: "#3a78a8",
    block: "#ffe066", blockDark: "#a07820",
    coin: "#fff0a0", coinDark: "#c99a1c",
    player: "#ff7ab0", playerDark: "#a02060", playerSkin: "#ffd9c2",
    enemy: "#6a4aa8", enemyDark: "#2a1860", enemyFoot: "#fff0a0",
    flag: "#ff5fa8", pole: "#ffffff",
  },
  desert: {
    id: "desert", name: "Sunbaked Dunes",
    sky1: "#f4c98a", sky2: "#f7e6b8", cloud: "#fff4d8",
    mtnFar: "#c89060", mtnNear: "#9a6038",
    groundTop: "#e8b86a", groundDark: "#8a5a28",
    groundDirt: "#c08850", groundDirtDark: "#6a4020",
    brick: "#b8784a", brickDark: "#6a3a1a",
    block: "#ffd060", blockDark: "#a06820",
    coin: "#ffe066", coinDark: "#a07020",
    player: "#3a7ac8", playerDark: "#1a3a78", playerSkin: "#f4d2a8",
    enemy: "#5c3a22", enemyDark: "#2e1d10", enemyFoot: "#ffd060",
    flag: "#e84a30", pole: "#f0e0c0",
  },
  ice: {
    id: "ice", name: "Glacier Peaks",
    sky1: "#a8d8f0", sky2: "#dcf0fa", cloud: "#ffffff",
    mtnFar: "#6a9ac0", mtnNear: "#3a6a90",
    groundTop: "#e8f6ff", groundDark: "#6a9ac0",
    groundDirt: "#a8c8e0", groundDirtDark: "#5a7a98",
    brick: "#6ab0d8", brickDark: "#2a5a80",
    block: "#a8e0ff", blockDark: "#4080a8",
    coin: "#bff0ff", coinDark: "#3a90b8",
    player: "#c83a3a", playerDark: "#701818", playerSkin: "#f4d2a8",
    enemy: "#1a3a5a", enemyDark: "#08182a", enemyFoot: "#a8e0ff",
    flag: "#3a90ff", pole: "#ffffff",
  },
};

// Level layout — string grid. Each char = TILE.
// G=ground, B=brick, Q=block(? style), C=coin, .=empty
// Enemies: E=walker, J=jumper, Y=flyer. P=player start, F=flag.
// S=spike (lava), ^=fireball spawner (lava).
const LEVEL_W = 280;
function row(len: number, ...spans: [number, string][]): string {
  const chars = new Array(len).fill(".");
  for (const [start, str] of spans) {
    for (let i = 0; i < str.length && start + i < len; i++) chars[start + i] = str[i];
  }
  return chars.join("");
}
const GROUND_GAPS: [number, number][] = [
  [39, 2], [109, 2], [164, 2], [200, 3], [238, 2],
];
function groundRow(len: number): string {
  const chars = new Array(len).fill("G");
  for (const [start, w] of GROUND_GAPS) {
    for (let i = 0; i < w; i++) chars[start + i] = ".";
  }
  return chars.join("");
}
const LEVEL = [
  row(LEVEL_W),
  row(LEVEL_W),
  row(LEVEL_W),
  row(LEVEL_W),
  row(LEVEL_W, [13, "C"], [54, "C..C..C"], [94, "C.C.C"], [150, "Y"], [190, "C..C..C"], [232, "Y"]),
  row(LEVEL_W, [12, "CCC"], [23, "QBQ"], [52, "BBBBBBBB"], [66, "QQQ"], [91, "BBBBBBB"], [115, "QBQBQ"], [150, "BBBB"], [180, "QBQ"], [220, "BBBBBB"], [255, "QQQ"]),
  row(LEVEL_W, [7, "C"], [12, "CCC"], [32, "CCC"], [84, "CCC"], [130, "CC"], [170, "Y"], [205, "CCC"], [260, "CC"]),
  row(LEVEL_W, [6, "BQB"], [31, "BBB"], [39, "C..C..C"], [60, "Q"], [84, "BBB"], [97, "CCC"], [109, "BBB"], [117, "QQQ"], [155, "BB"], [195, "QBQ"], [240, "BBBB"]),
  row(LEVEL_W, [52, "BB"], [142, "BBBB"], [180, "B"], [225, "BB"]),
  row(LEVEL_W,
    [3, "P"],
    [16, "E"], [26, "J"], [34, "BBBB"], [45, "E"], [54, "Y"], [64, "EE"], [74, "J"],
    [86, "E.E"], [98, "BBBB"], [115, "J"], [120, "E"], [128, "E"], [140, "J"],
    [152, "E"], [162, "Y"], [172, "BBB"], [184, "E"], [195, "J"], [206, "EE"],
    [218, "Y"], [228, "BB"], [240, "J"], [250, "E"], [262, "E"], [LEVEL_W - 2, "F"]),
  groundRow(LEVEL_W),
  groundRow(LEVEL_W),
];

// Lava world derives from the base level but sprinkles spikes on the ground
// row and fireball spawners up in the sky row.
const LAVA_LEVEL = LEVEL.map((row, r) => {
  const chars = row.split("");
  if (r === 9) {
    const spikeCols = [
      22, 23, 46, 47, 48, 64, 65, 88, 89, 90, 108, 109, 118, 119, 120,
      150, 151, 168, 169, 188, 189, 210, 211, 212, 230, 231, 252, 253, 268, 269,
    ];
    for (const c of spikeCols) if (chars[c] === ".") chars[c] = "S";
  }
  if (r === 3) {
    const fbCols = [18, 36, 54, 72, 90, 108, 126, 148, 166, 184, 202, 220, 238, 256, 274];
    for (const c of fbCols) if (chars[c] === ".") chars[c] = "^";
  }
  return chars.join("");
});

// Sky Kingdom: tall tornado columns sway across the sky between platforms.
const SKY_LEVEL = LEVEL.map((row, r) => {
  const chars = row.split("");
  if (r === 5) {
    const cloudCols = [20, 21, 22, 76, 77, 134, 135, 136, 178, 179, 215, 216, 217, 260, 261];
    for (const c of cloudCols) if (chars[c] === ".") chars[c] = "B";
  }
  if (r === 9) {
    // Fewer, more widely spaced tornadoes so there's always a clear run between sways.
    const tornadoCols = [60, 105, 150, 200, 250];
    for (const c of tornadoCols) if (chars[c] === ".") chars[c] = "T";
  }
  return chars.join("");
});

// Sunbaked Dunes: ground-level quicksand pools you can't stand on.
const DESERT_LEVEL = LEVEL.map((row, r) => {
  const chars = row.split("");
  if (r === 9) {
    const qsCols = [20, 50, 80, 100, 130, 156, 180, 215, 246, 264];
    for (const c of qsCols) if (chars[c] === ".") chars[c] = "~";
  }
  return chars.join("");
});

// Glacier Peaks: icicles dangle from above and drop when you walk under them.
const ICE_LEVEL = LEVEL.map((row, r) => {
  const chars = row.split("");
  if (r === 0) {
    const iciCols = [18, 32, 56, 78, 102, 126, 148, 172, 198, 222, 244, 268];
    for (const c of iciCols) if (chars[c] === ".") chars[c] = "I";
  }
  return chars.join("");
});

// Aurora Cavern: swarming bats — extra flyers in the upper cave rows.
const AURORA_LEVEL = LEVEL.map((row, r) => {
  const chars = row.split("");
  if (r === 4) {
    const batCols = [20, 70, 100, 130, 175, 215, 250];
    for (const c of batCols) if (chars[c] === ".") chars[c] = "Y";
  }
  if (r === 9) {
    const jumpyCols = [45, 120, 184, 250];
    for (const c of jumpyCols) if (chars[c] === "E") chars[c] = "J";
  }
  return chars.join("");
});

const LEVELS: Record<WorldId, string[]> = {
  meadow: LEVEL,
  aurora: AURORA_LEVEL,
  lava: LAVA_LEVEL,
  sky: SKY_LEVEL,
  desert: DESERT_LEVEL,
  ice: ICE_LEVEL,
};

function buildLevel(worldId: WorldId) {
  const platforms: Platform[] = [];
  const coins: Coin[] = [];
  const enemies: Enemy[] = [];
  const qblocks: QBlock[] = [];
  const hazards: Hazard[] = [];
  let player: Vec = { x: 64, y: 0 };
  let flag: Vec = { x: 0, y: 0 };

  const grid = LEVELS[worldId];
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const ch = grid[row][col];
      const x = col * TILE;
      const y = row * TILE;
      if (ch === "G") platforms.push({ x, y, w: TILE, h: TILE, kind: "ground" });
      else if (ch === "B") platforms.push({ x, y, w: TILE, h: TILE, kind: "brick" });
      else if (ch === "Q") {
        const pl: Platform = { x, y, w: TILE, h: TILE, kind: "block" };
        platforms.push(pl);
        qblocks.push({ pl, hit: false });
      }
      else if (ch === "C") coins.push({ x: x + TILE / 2, y: y + TILE / 2, taken: false, bob: Math.random() * Math.PI * 2 });
      else if (ch === "E" || ch === "J" || ch === "Y") {
        const minX = Math.max(0, x - TILE * 3);
        const maxX = x + TILE * 3;
        const kind: EnemyKind = ch === "J" ? "jumper" : ch === "Y" ? "flyer" : "walker";
        const baseY = ch === "Y" ? y - TILE * 2 : y + 4;
        enemies.push({
          x,
          y: baseY,
          w: TILE - 4,
          h: TILE - 4,
          vx: kind === "flyer" ? -1.6 : -1.1,
          vy: 0,
          alive: true,
          minX,
          maxX,
          kind,
          baseY,
          phase: (col * 0.5) % (Math.PI * 2),
          onGround: false,
          jumpTimer: Math.floor(Math.random() * 90),
        });
      } else if (ch === "S") {
        // spike sits on the surface — small dangerous rect
        hazards.push({ kind: "spike", x: x + 2, y: y + TILE - 14, w: TILE - 4, h: 14 });
      } else if (ch === "^") {
        hazards.push({
          kind: "fireball",
          x: x + TILE / 2 - 8,
          baseY: y + TILE * 2,
          w: 16,
          h: 16,
          phase: (col * 0.7 + row) % (Math.PI * 2),
          amp: TILE * 3 + (col % 3) * TILE,
        });
      } else if (ch === "T") {
        const isThird = col === 150;
        hazards.push({
          kind: "tornado",
          baseX: x,
          y: isThird ? 10 * TILE - 24 : y - TILE * 2,
          w: isThird ? 18 : 14,
          h: isThird ? 24 : TILE * 4,
          phase: (col * 0.6) % (Math.PI * 2),
          amp: isThird ? TILE * 0.3 : TILE * 1.1,
        });
      } else if (ch === "~") {
        // desert quicksand: ground-level deadly pit patch
        hazards.push({
          kind: "quicksand",
          x,
          y: y + TILE - 12,
          w: TILE,
          h: 12,
          phase: (col * 0.4) % (Math.PI * 2),
        });
      } else if (ch === "I") {
        // ice icicle: hangs from ceiling, falls when player nears
        hazards.push({
          kind: "icicle",
          x: x + 4,
          baseY: y,
          w: TILE - 8,
          h: TILE,
          falling: false,
          vy: 0,
          triggerX: x + TILE / 2,
        });
      } else if (ch === "P") player = { x, y };
      else if (ch === "F") flag = { x: x + TILE / 2, y };
    }
  }
  const worldW = grid[0].length * TILE;
  const worldH = grid.length * TILE;
  return { platforms, coins, enemies, qblocks, hazards, player, flag, worldW, worldH };
}

function aabb(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export default function PlatformerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resetRef = useRef<() => void>(() => {});
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(10);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const stateRef = useRef({ score: 0, lives: 10, status: "playing" as "playing" | "won" | "lost" });
  const [world, setWorld] = useState<WorldId | null>(null);
  const [speed, setSpeed] = useState(1);
  const speedRef = useRef(1);
  useEffect(() => { speedRef.current = speed; }, [speed]);

  // Run timer
  const startTimeRef = useRef<number>(0);
  const finalTimeRef = useRef<number | null>(null);
  const [displayMs, setDisplayMs] = useState(0);
  const [finalMs, setFinalMs] = useState<number | null>(null);

  useEffect(() => {
    if (!world) return;
    const C = THEMES[world];
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;

    const VIEW_W = 640;
    const VIEW_H = 384;
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;

    let level = buildLevel(world);
    let p = { x: level.player.x, y: level.player.y, w: 24, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, anim: 0 };
    const keys: Record<string, boolean> = {};
    let cameraX = 0;
    let raf = 0;
    let t = 0;

    // ===== Boss arena =====
    // Boss stands on the ground near the end of the level. A tall brick
    // barrier blocks the flag until the boss is defeated.
    const BOSS_W = 64, BOSS_H = 56;
    const BOSS_MAX_HP = 4;
    const bossArenaMinX = (LEVEL_W - 30) * TILE;
    const bossArenaMaxX = (LEVEL_W - 5) * TILE - BOSS_W;
    type BossProjectile = { x: number; y: number; vx: number; vy: number; w: number; h: number; life: number };
    const boss = {
      x: (LEVEL_W - 14) * TILE,
      y: 10 * TILE - BOSS_H,
      w: BOSS_W,
      h: BOSS_H,
      vx: -1.5,
      vy: 0,
      onGround: false,
      hp: BOSS_MAX_HP,
      alive: true,
      defeated: false,
      invul: 0,
      attackTimer: 90,
      jumpTimer: 120,
      projectiles: [] as BossProjectile[],
    };
    // Tall barrier in front of the flag (a single tall platform rect)
    const bossBarrier: Platform = {
      x: (LEVEL_W - 4) * TILE,
      y: 5 * TILE,
      w: TILE,
      h: 5 * TILE,
      kind: "brick",
    };
    level.platforms.push(bossBarrier);
    let barrierActive = true;
    let bossTriggered = false;
    const checkpoint = { x: 0, y: 0, active: false };

    const onKey = (e: KeyboardEvent, down: boolean) => {
      // Don't hijack keys while typing in an input (name entry)
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA")) return;
      const k = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "a", "d", "w", "s"].includes(k)) {
        e.preventDefault();
        keys[k] = down;
      }
      if (down && (k === "r" || (stateRef.current.status !== "playing" && k === "enter"))) {
        reset();
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    // touch controls
    const setKey = (k: string, v: boolean) => { keys[k] = v; };
    const touchHandlers: { el: HTMLElement; on: string; fn: (e: Event) => void }[] = [];
    const bindTouch = (id: string, key: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      const start = (e: Event) => { e.preventDefault(); setKey(key, true); };
      const end = (e: Event) => { e.preventDefault(); setKey(key, false); };
      el.addEventListener("touchstart", start, { passive: false });
      el.addEventListener("touchend", end, { passive: false });
      el.addEventListener("touchcancel", end, { passive: false });
      el.addEventListener("mousedown", start);
      el.addEventListener("mouseup", end);
      el.addEventListener("mouseleave", end);
      touchHandlers.push({ el, on: "touchstart", fn: start });
    };
    bindTouch("btn-left", "arrowleft");
    bindTouch("btn-right", "arrowright");
    bindTouch("btn-jump", "arrowup");
    bindTouch("btn-down", "arrowdown");

    // initialize run timer for first life of this world
    startTimeRef.current = performance.now();
    finalTimeRef.current = null;
    setDisplayMs(0);
    setFinalMs(null);

    function resetBoss() {
      boss.x = (LEVEL_W - 14) * TILE;
      boss.y = 10 * TILE - BOSS_H;
      boss.vx = -1.5;
      boss.vy = 0;
      boss.onGround = false;
      boss.hp = BOSS_MAX_HP;
      boss.alive = true;
      boss.defeated = false;
      boss.invul = 0;
      boss.attackTimer = 90;
      boss.jumpTimer = 120;
      boss.projectiles = [];
      if (!barrierActive) {
        level.platforms.push(bossBarrier);
        barrierActive = true;
      }
      bossTriggered = true;
    }

    function reset() {
      level = buildLevel(world!);
      p = { x: level.player.x, y: level.player.y, w: 24, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, anim: 0 };
      cameraX = 0;
      stateRef.current = { score: 0, lives: 10, status: "playing" };
      setScore(0); setLives(10); setStatus("playing");
      startTimeRef.current = performance.now();
      finalTimeRef.current = null;
      setDisplayMs(0);
      setFinalMs(null);
      resetBoss();
      checkpoint.active = false;
    }
    resetRef.current = reset;

    let deathTimer = 0;

    function loseLife() {
      stateRef.current.lives -= 1;
      setLives(stateRef.current.lives);
      if (stateRef.current.lives <= 0) {
        stateRef.current.status = "lost";
        setStatus("lost");
        deathTimer = 120; // ~2 seconds at 60fps
      } else {
        if (checkpoint.active) {
          p.x = checkpoint.x;
          p.y = checkpoint.y;
          p.vx = 0;
          p.vy = 0;
          resetBoss();
        } else {
          p.x = level.player.x; p.y = level.player.y; p.vx = 0; p.vy = 0;
        }
        startTimeRef.current = performance.now();
        finalTimeRef.current = null;
        setDisplayMs(0);
        setFinalMs(null);
      }
    }

    function update() {
      if (stateRef.current.status === "lost") {
        deathTimer--;
        if (deathTimer <= 0) { reset(); }
        return;
      }
      if (stateRef.current.status !== "playing") return;
      t++;

      const left = keys["arrowleft"] || keys["a"];
      const right = keys["arrowright"] || keys["d"];
      const jump = keys["arrowup"] || keys["w"] || keys[" "];
      const down = keys["arrowdown"] || keys["s"];

      // crouch: shrink hitbox so player can duck under flyers/jumpers
      const STAND_H = 28;
      const CROUCH_H = 16;
      const wantCrouch = down && p.onGround;
      if (wantCrouch && p.h === STAND_H) {
        p.y += STAND_H - CROUCH_H;
        p.h = CROUCH_H;
      } else if (!wantCrouch && p.h === CROUCH_H) {
        const newY = p.y - (STAND_H - CROUCH_H);
        const test = { x: p.x, y: newY, w: p.w, h: STAND_H };
        let blocked = false;
        for (const pl of level.platforms) { if (aabb(test, pl)) { blocked = true; break; } }
        if (!blocked) { p.y = newY; p.h = STAND_H; }
      }
      const crouching = p.h === CROUCH_H;
      const moveAccel = crouching ? MOVE * 0.35 : MOVE;

      if (left) { p.vx -= moveAccel; p.facing = -1; }
      if (right) { p.vx += moveAccel; p.facing = 1; }
      if (!left && !right) p.vx *= FRICTION;
      const maxVx = crouching ? MAX_VX * 0.5 : MAX_VX;
      p.vx = Math.max(-maxVx, Math.min(maxVx, p.vx));

      if (jump && p.onGround && !crouching) { p.vy = -JUMP; p.onGround = false; }
      p.vy += GRAVITY;
      if (p.vy > 16) p.vy = 16;

      // horizontal
      p.x += p.vx;
      for (const pl of level.platforms) {
        if (aabb(p, pl)) {
          if (p.vx > 0) p.x = pl.x - p.w;
          else if (p.vx < 0) p.x = pl.x + pl.w;
          p.vx = 0;
        }
      }
      // vertical
      p.y += p.vy;
      p.onGround = false;
      for (const pl of level.platforms) {
        if (aabb(p, pl)) {
          if (p.vy > 0) { p.y = pl.y - p.h; p.vy = 0; p.onGround = true; }
          else if (p.vy < 0) {
            p.y = pl.y + pl.h; p.vy = 0;
            // hit a ? block from below
            const qb = level.qblocks.find(q => q.pl === pl && !q.hit);
            if (qb) {
              qb.hit = true;
              qb.pl.kind = "brick";
              level.coins.push({ x: pl.x + TILE / 2, y: pl.y - TILE / 2, taken: false, bob: 0 });
              stateRef.current.score += 10;
              setScore(stateRef.current.score);
            }
          }
        }
      }

      if (Math.abs(p.vx) > 0.5 && p.onGround) p.anim += 0.25;

      // fall off world
      if (p.y > level.worldH) loseLife();
      if (p.x < 0) p.x = 0;

      // coins
      for (const c of level.coins) {
        if (c.taken) continue;
        c.bob += 0.1;
        if (p.x < c.x + 10 && p.x + p.w > c.x - 10 && p.y < c.y + 10 && p.y + p.h > c.y - 10) {
          c.taken = true;
          stateRef.current.score += 10;
          setScore(stateRef.current.score);
        }
      }

      // enemies
      for (const e of level.enemies) {
        if (!e.alive) continue;
        if (e.kind === "flyer") {
          // sine-wave horizontal patrol with gentle vertical bob
          e.x += e.vx;
          if (e.x < e.minX) { e.x = e.minX; e.vx *= -1; }
          if (e.x > e.maxX) { e.x = e.maxX; e.vx *= -1; }
          e.y = e.baseY + Math.sin(t * 0.05 + e.phase) * 18;
        } else if (e.kind === "jumper") {
          // walks and periodically hops
          e.x += e.vx;
          if (e.x < e.minX) { e.x = e.minX; e.vx *= -1; }
          if (e.x > e.maxX) { e.x = e.maxX; e.vx *= -1; }
          e.vy += GRAVITY;
          if (e.vy > 14) e.vy = 14;
          e.y += e.vy;
          e.onGround = false;
          for (const pl of level.platforms) {
            if (aabb(e, pl)) {
              if (e.vy > 0) { e.y = pl.y - e.h; e.vy = 0; e.onGround = true; }
              else if (e.vy < 0) { e.y = pl.y + pl.h; e.vy = 0; }
            }
          }
          e.jumpTimer--;
          if (e.jumpTimer <= 0 && e.onGround) {
            e.vy = -10;
            e.jumpTimer = 70 + Math.floor(Math.random() * 40);
          }
        } else {
          e.x += e.vx;
          if (e.x < e.minX) { e.x = e.minX; e.vx *= -1; }
          if (e.x > e.maxX) { e.x = e.maxX; e.vx *= -1; }
        }
        if (aabb(p, e)) {
          // stomp
          if (p.vy > 2 && p.y + p.h - e.y < 16) {
            e.alive = false;
            p.vy = -8;
            stateRef.current.score += 50;
            setScore(stateRef.current.score);
          } else {
            loseLife();
          }
        }
      }

      // ===== Boss =====
      if (boss.alive) {
        if (!bossTriggered && p.x + p.w > bossArenaMinX) {
          bossTriggered = true;
          checkpoint.active = true;
          // Safe respawn just inside the arena entrance, standing on the ground row.
          checkpoint.x = bossArenaMinX + TILE;
          checkpoint.y = 10 * TILE - p.h;
        }
        if (bossTriggered) {
          const phase2 = boss.hp <= Math.ceil(BOSS_MAX_HP / 2);
          const walkSpeed = phase2 ? 2.6 : 1.5;
          if (boss.vx < 0) boss.vx = -walkSpeed;
          else boss.vx = walkSpeed;
          boss.x += boss.vx;
          if (boss.x < bossArenaMinX) { boss.x = bossArenaMinX; boss.vx = walkSpeed; }
          if (boss.x > bossArenaMaxX) { boss.x = bossArenaMaxX; boss.vx = -walkSpeed; }
          boss.vy += GRAVITY;
          if (boss.vy > 14) boss.vy = 14;
          boss.y += boss.vy;
          boss.onGround = false;
          for (const pl of level.platforms) {
            if (pl === bossBarrier) continue;
            if (aabb(boss, pl)) {
              if (boss.vy > 0) { boss.y = pl.y - boss.h; boss.vy = 0; boss.onGround = true; }
              else if (boss.vy < 0) { boss.y = pl.y + pl.h; boss.vy = 0; }
            }
          }
          boss.jumpTimer--;
          if (boss.jumpTimer <= 0 && boss.onGround) {
            boss.vy = phase2 ? -14 : -10;
            boss.jumpTimer = phase2 ? 70 : 110;
          }
          if (phase2) {
            boss.attackTimer--;
            if (boss.attackTimer <= 0) {
              boss.attackTimer = 75;
              const sx = boss.x + boss.w / 2 - 7;
              const sy = boss.y + 8;
              const dir = p.x < boss.x ? -1 : 1;
              boss.projectiles.push({ x: sx, y: sy, vx: 2.4 * dir, vy: -4, w: 14, h: 14, life: 180 });
            }
          }
          if (boss.invul > 0) boss.invul--;
          if (aabb(p, boss)) {
            if (p.vy > 2 && p.y + p.h - boss.y < 20 && boss.invul === 0) {
              boss.hp -= 1;
              boss.invul = 40;
              p.vy = -10;
              stateRef.current.score += 100;
              setScore(stateRef.current.score);
              if (boss.hp <= 0) {
                boss.alive = false;
                boss.defeated = true;
                stateRef.current.score += 500;
                setScore(stateRef.current.score);
                if (barrierActive) {
                  const idx = level.platforms.indexOf(bossBarrier);
                  if (idx >= 0) level.platforms.splice(idx, 1);
                  barrierActive = false;
                }
              }
            } else if (boss.invul === 0) {
              loseLife();
            }
          }
        }
        for (const pr of boss.projectiles) {
          pr.life--;
          pr.vy += GRAVITY * 0.6;
          pr.x += pr.vx;
          pr.y += pr.vy;
          if (aabb(p, pr)) { pr.life = 0; loseLife(); break; }
        }
        boss.projectiles = boss.projectiles.filter((pr) => pr.life > 0 && pr.y < level.worldH);
      }

      // flag
      if (Math.abs(p.x - level.flag.x) < 20 && !boss.alive) {
        if (stateRef.current.status === "playing") {
          const elapsed = performance.now() - startTimeRef.current;
          finalTimeRef.current = elapsed;
          setFinalMs(elapsed);
          setDisplayMs(elapsed);
        }
        stateRef.current.status = "won";
        setStatus("won");
      }

      // hazards
      let killed = false;
      for (const h of level.hazards) {
        let rect: Rect;
        if (h.kind === "spike") {
          rect = { x: h.x, y: h.y, w: h.w, h: h.h };
        } else if (h.kind === "fireball") {
          const y = h.baseY + Math.sin(t * 0.05 + h.phase) * h.amp;
          rect = { x: h.x, y, w: h.w, h: h.h };
        } else if (h.kind === "tornado") {
          const x = h.baseX + Math.sin(t * 0.03 + h.phase) * h.amp;
          rect = { x, y: h.y, w: h.w, h: h.h };
        } else if (h.kind === "quicksand") {
          rect = { x: h.x, y: h.y, w: h.w, h: h.h };
        } else {
          // icicle: trigger fall when player approaches; advance gravity
          if (!h.falling && Math.abs(p.x - h.triggerX) < TILE * 3) {
            h.falling = true;
          }
          if (h.falling) {
            h.vy += GRAVITY * 0.9;
            h.baseY += h.vy;
            if (h.baseY > level.worldH) {
              // reset above original spawn to fall again
              h.baseY = -TILE;
              h.vy = 0;
              h.falling = false;
            }
          }
          rect = { x: h.x, y: h.baseY, w: h.w, h: h.h };
        }
        if (aabb(p, rect)) { loseLife(); killed = true; break; }
      }
      if (killed) { /* loseLife handled */ }

      // camera
      cameraX = Math.max(0, Math.min(level.worldW - VIEW_W, p.x - VIEW_W / 2 + p.w / 2));
    }

    function drawSky() {
      const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      g.addColorStop(0, C.sky1);
      g.addColorStop(1, C.sky2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (C.stars) {
        // starfield (pseudo-random fixed)
        for (let i = 0; i < 60; i++) {
          const sx = ((i * 73) % VIEW_W);
          const sy = ((i * 131) % (VIEW_H - 140));
          const tw = (Math.sin(t * 0.05 + i) + 1) * 0.5;
          ctx.fillStyle = `rgba(255,255,255,${0.3 + tw * 0.6})`;
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
      if (C.lava) {
        // distant lava glow on horizon + heat shimmer specks
        const grad = ctx.createLinearGradient(0, VIEW_H - 140, 0, VIEW_H);
        grad.addColorStop(0, "rgba(255,80,20,0)");
        grad.addColorStop(1, "rgba(255,140,40,0.55)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, VIEW_H - 140, VIEW_W, 140);
        for (let i = 0; i < 40; i++) {
          const sx = (i * 97 + Math.floor(t * 0.5)) % VIEW_W;
          const sy = VIEW_H - 60 - ((Math.sin(t * 0.03 + i) + 1) * 40);
          ctx.fillStyle = i % 2 ? "#ffb060" : "#ff5020";
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
      if (C.aurora) {
        // pixel aurora bands
        ctx.save();
        const bandColors = ["#5cffd0", "#7affb0", "#6aa8ff", "#b48aff"];
        for (let b = 0; b < 4; b++) {
          ctx.fillStyle = bandColors[b];
          ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 0.02 + b);
          for (let x = 0; x < VIEW_W; x += 4) {
            const h = 60 + Math.sin(x * 0.03 + t * 0.04 + b) * 40 + Math.sin(x * 0.01 + t * 0.02) * 30;
            ctx.fillRect(x, 20 + b * 8, 4, Math.max(20, h));
          }
        }
        ctx.restore();
      } else if (!C.lava) {
        // sun
        ctx.fillStyle = C.coin;
        ctx.beginPath(); ctx.arc(VIEW_W - 80, 70, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255, 224, 102, 0.35)";
        ctx.beginPath(); ctx.arc(VIEW_W - 80, 70, 42, 0, Math.PI * 2); ctx.fill();
        // clouds (parallax)
        const cx = -((cameraX * 0.2) % 320);
        ctx.fillStyle = C.cloud;
        for (let i = 0; i < 5; i++) {
          const x = cx + i * 180;
          const y = 50 + (i % 2) * 30;
          ctx.fillRect(x, y, 36, 10);
          ctx.fillRect(x + 6, y - 6, 28, 10);
          ctx.fillRect(x - 6, y + 4, 48, 8);
        }
      }
      // far mountains
      const mx = -((cameraX * 0.4) % 280);
      ctx.fillStyle = C.mtnFar;
      for (let i = 0; i < 6; i++) {
        const x = mx + i * 220;
        ctx.beginPath();
        ctx.moveTo(x, VIEW_H - 64);
        ctx.lineTo(x + 110, VIEW_H - 168);
        ctx.lineTo(x + 220, VIEW_H - 64);
        ctx.closePath(); ctx.fill();
      }
      const m2 = -((cameraX * 0.6) % 200);
      ctx.fillStyle = C.mtnNear;
      for (let i = 0; i < 8; i++) {
        const x = m2 + i * 160;
        ctx.beginPath();
        ctx.moveTo(x, VIEW_H - 64);
        ctx.lineTo(x + 80, VIEW_H - 128);
        ctx.lineTo(x + 160, VIEW_H - 64);
        ctx.closePath(); ctx.fill();
      }
    }

    function px(x: number, y: number, w: number, h: number, color: string) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
    }

    function drawTile(pl: Platform) {
      const x = pl.x - cameraX;
      const y = pl.y;
      if (x + TILE < 0 || x > VIEW_W) return;
      if (pl.kind === "ground") {
        px(x, y, TILE, 6, C.groundTop);
        px(x, y + 6, TILE, TILE - 6, C.groundDirt);
        px(x, y + TILE - 4, TILE, 4, C.groundDirtDark);
        // grass tufts
        px(x + 4, y - 2, 4, 2, C.groundTop);
        px(x + 20, y - 2, 4, 2, C.groundTop);
        // dirt pixels
        px(x + 6, y + 12, 3, 3, C.groundDirtDark);
        px(x + 20, y + 18, 3, 3, C.groundDirtDark);
      } else if (pl.kind === "brick") {
        px(x, y, TILE, TILE, C.brick);
        px(x, y, TILE, 3, "#E89B5C");
        px(x, y + TILE - 3, TILE, 3, C.brickDark);
        // brick lines
        ctx.fillStyle = C.brickDark;
        ctx.fillRect(x, y + TILE / 2 - 1, TILE, 2);
        ctx.fillRect(x + TILE / 2 - 1, y, 2, TILE / 2);
        ctx.fillRect(x + 6, y + TILE / 2, 2, TILE / 2);
        ctx.fillRect(x + TILE - 8, y + TILE / 2, 2, TILE / 2);
      } else {
        px(x, y, TILE, TILE, C.block);
        px(x, y, TILE, 3, "#FFE08A");
        px(x, y + TILE - 3, TILE, 3, C.blockDark);
        px(x, y, 3, TILE, "#FFE08A");
        px(x + TILE - 3, y, 3, TILE, C.blockDark);
        // ? mark
        ctx.fillStyle = C.blockDark;
        ctx.fillRect(x + 12, y + 8, 8, 3);
        ctx.fillRect(x + 18, y + 11, 3, 5);
        ctx.fillRect(x + 14, y + 16, 5, 3);
        ctx.fillRect(x + 14, y + 22, 5, 3);
      }
    }

    function drawCoin(c: Coin) {
      if (c.taken) return;
      const x = c.x - cameraX;
      const y = c.y + Math.sin(c.bob) * 3;
      const w = 4 + Math.abs(Math.sin(c.bob * 1.3)) * 6;
      ctx.fillStyle = C.coinDark;
      ctx.fillRect(Math.floor(x - w / 2 - 1), Math.floor(y - 8), w + 2, 16);
      ctx.fillStyle = C.coin;
      ctx.fillRect(Math.floor(x - w / 2), Math.floor(y - 7), w, 14);
      ctx.fillStyle = "#FFF4B8";
      ctx.fillRect(Math.floor(x - w / 2 + 1), Math.floor(y - 5), Math.max(1, w - 4), 3);
    }

    function drawEnemy(e: Enemy) {
      if (!e.alive) return;
      const x = e.x - cameraX;
      const y = e.y;
      if (e.kind === "flyer") {
        // bat-like flyer with flapping wings
        const flap = Math.floor(t / 6) % 2;
        // wings
        ctx.fillStyle = C.enemy;
        if (flap) {
          px(x - 8, y + 6, 8, 4, C.enemy);
          px(x + e.w, y + 6, 8, 4, C.enemy);
        } else {
          px(x - 6, y + 2, 6, 6, C.enemy);
          px(x + e.w, y + 2, 6, 6, C.enemy);
        }
        // body
        px(x + 2, y + 6, e.w - 4, e.h - 10, C.enemy);
        px(x + 4, y + 6, e.w - 8, 3, C.enemyDark);
        // eyes (red)
        px(x + 6, y + 12, 4, 3, "#ff3a3a");
        px(x + e.w - 10, y + 12, 4, 3, "#ff3a3a");
        // fangs
        px(x + 8, y + 18, 2, 3, "#fff");
        px(x + e.w - 10, y + 18, 2, 3, "#fff");
      } else if (e.kind === "jumper") {
        // springy frog-like enemy in green
        const squash = e.onGround ? 0 : -3;
        const bodyH = e.h - 10 - squash;
        ctx.fillStyle = "#3aa84a";
        px(x + 2, y + 6 - squash, e.w - 4, bodyH, "#3aa84a");
        px(x, y + 10 - squash, 2, bodyH - 4, "#3aa84a");
        px(x + e.w - 2, y + 10 - squash, 2, bodyH - 4, "#3aa84a");
        // back highlight
        px(x + 4, y + 6 - squash, e.w - 8, 3, "#1f6a2a");
        // big bug eyes on top
        px(x + 5, y + 2 - squash, 5, 5, "#fff");
        px(x + e.w - 10, y + 2 - squash, 5, 5, "#fff");
        px(x + 6, y + 3 - squash, 2, 2, "#000");
        px(x + e.w - 9, y + 3 - squash, 2, 2, "#000");
        // feet
        px(x + 1, y + e.h - 3, 6, 3, "#1f6a2a");
        px(x + e.w - 7, y + e.h - 3, 6, 3, "#1f6a2a");
      } else {
        // walker (original)
        px(x + 2, y + 6, e.w - 4, e.h - 10, C.enemy);
        px(x, y + 10, 2, e.h - 14, C.enemy);
        px(x + e.w - 2, y + 10, 2, e.h - 14, C.enemy);
        px(x + 4, y + 6, e.w - 8, 3, C.enemyDark);
        px(x + 7, y + 14, 4, 4, "#fff");
        px(x + e.w - 11, y + 14, 4, 4, "#fff");
        px(x + 8, y + 15, 2, 2, "#000");
        px(x + e.w - 10, y + 15, 2, 2, "#000");
        const f = Math.floor(t / 10) % 2;
        px(x + 2, y + e.h - 4, 8, 4, C.enemyFoot);
        px(x + e.w - 10, y + e.h - 4, 8, 4, C.enemyFoot);
        if (f) {
          px(x + 2, y + e.h - 2, 4, 2, C.enemyDark);
        } else {
          px(x + e.w - 6, y + e.h - 2, 4, 2, C.enemyDark);
        }
      }
    }

    function drawHazard(h: Hazard) {
      if (h.kind === "spike") {
        const x = h.x - cameraX;
        if (x + h.w < 0 || x > VIEW_W) return;
        const base = h.y + h.h;
        // 3 triangular spikes
        ctx.fillStyle = "#cfd4dc";
        for (let i = 0; i < 3; i++) {
          const sx = x + i * 9 + 2;
          ctx.beginPath();
          ctx.moveTo(sx, base);
          ctx.lineTo(sx + 4, h.y);
          ctx.lineTo(sx + 8, base);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = "#6a7080";
        ctx.fillRect(x, base - 2, h.w, 2);
      } else if (h.kind === "fireball") {
        const y = h.baseY + Math.sin(t * 0.05 + h.phase) * h.amp;
        const x = h.x - cameraX;
        if (x + h.w < 0 || x > VIEW_W) return;
        // outer flame
        ctx.fillStyle = "rgba(255,80,20,0.55)";
        ctx.fillRect(x - 2, y - 2, h.w + 4, h.h + 4);
        ctx.fillStyle = "#ff7020";
        ctx.fillRect(x, y, h.w, h.h);
        ctx.fillStyle = "#ffd060";
        ctx.fillRect(x + 3, y + 3, h.w - 6, h.h - 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + 6, y + 6, 4, 4);
      } else if (h.kind === "tornado") {
        const wx = h.baseX + Math.sin(t * 0.03 + h.phase) * h.amp;
        const x = wx - cameraX;
        if (x + h.w < 0 || x > VIEW_W) return;
        // swirling funnel — stacked ovals widening downward
        for (let i = 0; i < h.h; i += 6) {
          const sway = Math.sin(t * 0.2 + i * 0.3 + h.phase) * 4;
          const widen = 4 + (i / h.h) * (h.w - 4);
          const cx = x + h.w / 2 + sway;
          ctx.fillStyle = i % 12 === 0 ? "rgba(220,235,255,0.85)" : "rgba(180,210,240,0.6)";
          ctx.fillRect(cx - widen / 2, h.y + i, widen, 4);
        }
        // debris specks
        for (let i = 0; i < 6; i++) {
          const sy = h.y + ((t * 4 + i * 23) % h.h);
          const sx = x + h.w / 2 + Math.sin(t * 0.3 + i) * (h.w / 2 - 4);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx, sy, 2, 2);
        }
      } else if (h.kind === "quicksand") {
        const x = h.x - cameraX;
        if (x + h.w < 0 || x > VIEW_W) return;
        // dark sand pool with rippling surface
        ctx.fillStyle = "#5a3a18";
        ctx.fillRect(x, h.y + 2, h.w, h.h - 2);
        ctx.fillStyle = "#3a2410";
        ctx.fillRect(x, h.y + h.h - 3, h.w, 3);
        ctx.fillStyle = "#8a5a28";
        for (let i = 0; i < h.w; i += 4) {
          const ry = h.y + 2 + Math.sin(t * 0.1 + i * 0.4 + h.phase) * 1.5;
          ctx.fillRect(x + i, ry, 3, 2);
        }
        // bubble
        const bx = x + ((t * 0.7) % h.w);
        ctx.fillStyle = "#c08850";
        ctx.fillRect(bx, h.y + 4 + Math.sin(t * 0.2) * 2, 3, 3);
      } else {
        // icicle
        const x = h.x - cameraX;
        if (x + h.w < 0 || x > VIEW_W) return;
        // shadow on ground when falling
        if (h.falling) {
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(x, 12 * TILE - 4, h.w, 3);
        }
        ctx.fillStyle = "#bfeaff";
        ctx.beginPath();
        ctx.moveTo(x, h.baseY);
        ctx.lineTo(x + h.w, h.baseY);
        ctx.lineTo(x + h.w / 2, h.baseY + h.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#7fc8ec";
        ctx.fillRect(x + 2, h.baseY + 2, h.w - 4, 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + h.w / 2 - 1, h.baseY + 2, 2, h.h - 6);
      }
    }

    function drawBoss() {
      if (!boss.alive && !boss.defeated) return;
      // projectiles always drawn while present
      for (const pr of boss.projectiles) {
        const px0 = pr.x - cameraX;
        ctx.fillStyle = "rgba(255,80,20,0.55)";
        ctx.fillRect(px0 - 2, pr.y - 2, pr.w + 4, pr.h + 4);
        ctx.fillStyle = "#ff7020";
        ctx.fillRect(px0, pr.y, pr.w, pr.h);
        ctx.fillStyle = "#ffd060";
        ctx.fillRect(px0 + 3, pr.y + 3, pr.w - 6, pr.h - 6);
      }
      if (!boss.alive) return;
      const x = Math.floor(boss.x - cameraX);
      const y = Math.floor(boss.y);
      if (x + boss.w < -20 || x > VIEW_W + 20) return;
      const phase2 = boss.hp <= Math.ceil(BOSS_MAX_HP / 2);
      const flicker = boss.invul > 0 && Math.floor(t / 3) % 2 === 0;
      const body = phase2 ? "#7a1f1f" : "#3a1a4a";
      const bodyDark = phase2 ? "#3a0a0a" : "#1a0824";
      const accent = phase2 ? "#ff5a3a" : "#9a5cff";
      if (flicker) {
        ctx.globalAlpha = 0.5;
      }
      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x + 4, y + boss.h - 3, boss.w - 8, 4);
      // body
      px(x, y + 8, boss.w, boss.h - 12, body);
      px(x, y + 8, boss.w, 3, accent);
      px(x, y + boss.h - 7, boss.w, 3, bodyDark);
      // spikes on top
      ctx.fillStyle = bodyDark;
      for (let i = 0; i < 5; i++) {
        const sx = x + 6 + i * 12;
        ctx.beginPath();
        ctx.moveTo(sx, y + 8);
        ctx.lineTo(sx + 5, y);
        ctx.lineTo(sx + 10, y + 8);
        ctx.closePath();
        ctx.fill();
      }
      // eyes
      const eyeY = y + 18;
      px(x + 14, eyeY, 10, 8, "#fff");
      px(x + boss.w - 24, eyeY, 10, 8, "#fff");
      const pupilDir = boss.vx < 0 ? -2 : 2;
      px(x + 16 + pupilDir, eyeY + 2, 4, 5, "#000");
      px(x + boss.w - 22 + pupilDir, eyeY + 2, 4, 5, "#000");
      // mouth / fangs
      px(x + 18, y + boss.h - 18, boss.w - 36, 5, bodyDark);
      px(x + 20, y + boss.h - 13, 3, 4, "#fff");
      px(x + boss.w - 23, y + boss.h - 13, 3, 4, "#fff");
      ctx.globalAlpha = 1;
      // HP bar
      const barW = boss.w;
      const barX = x;
      const barY = y - 10;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
      ctx.fillStyle = "#3a0a0a";
      ctx.fillRect(barX, barY, barW, 4);
      ctx.fillStyle = phase2 ? "#ff5a3a" : "#5cff80";
      ctx.fillRect(barX, barY, Math.max(0, (barW * boss.hp) / BOSS_MAX_HP), 4);
    }

    function drawFlag() {
      const x = level.flag.x - cameraX;
      // pole
      px(x, level.flag.y - TILE * 5, 3, TILE * 6, C.pole);
      px(x - 2, level.flag.y - TILE * 5 - 4, 7, 4, C.coin);
      // flag
      const wave = Math.sin(t * 0.1) * 2;
      ctx.fillStyle = C.flag;
      ctx.beginPath();
      ctx.moveTo(x + 3, level.flag.y - TILE * 5 + 2);
      ctx.lineTo(x + 30 + wave, level.flag.y - TILE * 5 + 10);
      ctx.lineTo(x + 3, level.flag.y - TILE * 5 + 18);
      ctx.closePath(); ctx.fill();
    }

    function drawPlayer() {
      const x = Math.floor(p.x - cameraX);
      const y = Math.floor(p.y);
      const f = p.facing;
      if (p.h <= 20) {
        // crouched sprite (~16px tall)
        px(x + 4, y, 16, 3, C.player);          // hat brim
        px(x + 2, y + 3, 20, 2, C.player);
        px(x + 4, y + 5, 16, 4, C.playerSkin);  // squashed face
        px(x + (f > 0 ? 14 : 7), y + 6, 3, 2, "#1a1a1a"); // eye
        px(x + 6, y + 8, 12, 1, C.enemyDark);   // mustache
        px(x + 3, y + 9, 18, 5, C.player);      // body
        px(x + 5, y + 10, 14, 4, "#2D5B9E");    // overalls
        px(x + 4, y + 14, 7, 2, C.playerDark);  // feet
        px(x + 14, y + 14, 7, 2, C.playerDark);
        return;
      }
      // hat
      px(x + 4, y, 16, 4, C.player);
      px(x + 2, y + 4, 20, 3, C.player);
      // face
      px(x + 4, y + 7, 16, 8, C.playerSkin);
      // eye
      px(x + (f > 0 ? 14 : 7), y + 9, 3, 4, "#1a1a1a");
      // mustache
      px(x + 6, y + 13, 12, 2, C.enemyDark);
      // body / overalls
      px(x + 3, y + 15, 18, 9, C.player);
      px(x + 5, y + 17, 14, 7, "#2D5B9E"); // overalls blue
      // button
      px(x + 9, y + 19, 2, 2, C.coin);
      px(x + 14, y + 19, 2, 2, C.coin);
      // legs (animated)
      const step = Math.floor(p.anim) % 2;
      if (p.onGround && Math.abs(p.vx) > 0.5) {
        px(x + 4, y + 24, 7, 4, step ? C.playerDark : C.player);
        px(x + 14, y + 24, 7, 4, step ? C.player : C.playerDark);
      } else {
        px(x + 4, y + 24, 7, 4, C.playerDark);
        px(x + 14, y + 24, 7, 4, C.playerDark);
      }
    }

    function drawCheckpoint() {
      if (!checkpoint.active) return;
      const x = checkpoint.x - cameraX;
      if (x + TILE < 0 || x > VIEW_W) return;
      const poleX = x + 10;
      const topY = checkpoint.y - 32;
      ctx.fillStyle = "#54d38a";
      ctx.fillRect(poleX, topY, 3, 32);
      ctx.beginPath();
      ctx.moveTo(poleX + 3, topY);
      ctx.lineTo(poleX + 22, topY + 8);
      ctx.lineTo(poleX + 3, topY + 16);
      ctx.closePath();
      ctx.fill();
    }

    function draw() {
      drawSky();
      for (const pl of level.platforms) drawTile(pl);
      for (const c of level.coins) drawCoin(c);
      for (const e of level.enemies) drawEnemy(e);
      for (const h of level.hazards) drawHazard(h);
      drawCheckpoint();
      drawBoss();
      drawFlag();
      drawPlayer();

      if (stateRef.current.status !== "playing") {
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 28px monospace";
        ctx.textAlign = "center";
        ctx.fillText(stateRef.current.status === "won" ? "YOU WIN!" : "GAME OVER", VIEW_W / 2, VIEW_H / 2 - 10);
        ctx.font = "14px monospace";
        ctx.fillText(stateRef.current.status === "won" ? "Press R or Enter to restart" : "Restarting...", VIEW_W / 2, VIEW_H / 2 + 20);
      }
    }

    const STEP_MS = 1000 / 60;
    const MAX_STEPS = 12; // support up to ~7.5× speed
    let last = performance.now();
    let acc = 0;
    let timerTick = 0;
    function loop(now: number) {
      const dt = Math.min(now - last, 250); // clamp big gaps (alt-tab)
      last = now;
      acc += dt * speedRef.current;
      let steps = 0;
      while (acc >= STEP_MS && steps < MAX_STEPS) {
        update();
        acc -= STEP_MS;
        steps++;
      }
      if (steps === MAX_STEPS) acc = 0;
      draw();
      // tick the on-screen timer ~10x/sec while playing
      timerTick += dt;
      if (timerTick >= 80) {
        timerTick = 0;
        if (stateRef.current.status === "playing") {
          setDisplayMs(performance.now() - startTimeRef.current);
        }
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [world]);

  if (!world) {
    return <WorldSelect onPick={setWorld} />;
  }

  return (
    <div className="flex flex-col items-center gap-3 md:gap-4 w-full">
      <div className="grid grid-cols-2 md:flex md:items-center md:justify-between w-full max-w-[640px] font-mono text-xs md:text-sm tracking-widest text-foreground gap-2 md:gap-3">
        <span>SCORE <span className="text-[color:var(--sun-gold)]">{score.toString().padStart(4, "0")}</span></span>
        <span className="text-right md:text-left">LIVES <span className="text-[color:var(--coral-pop)]">{"♥".repeat(Math.max(0, lives))}</span></span>
        <span>
          TIME{" "}
          <span className="text-[color:var(--emerald-glow)] tabular-nums">
            {formatTime(finalMs ?? displayMs)}
          </span>
        </span>
        <span className="opacity-70 text-right md:text-left">{status === "playing" ? "GO!" : status.toUpperCase()}</span>
      </div>
      <div className="relative w-full max-w-[640px]">
        <div className="rounded-lg overflow-hidden border-4 border-[color:var(--emerald-bright)] shadow-[0_0_40px_rgba(0,0,0,0.4)] w-full">
          <canvas
            ref={canvasRef}
            style={{ imageRendering: "pixelated", width: "100%", height: "auto", display: "block", background: THEMES[world].sky1 }}
          />
        </div>
        {status === "won" && finalMs != null && (
          <WinOverlay
            world={world}
            timeMs={finalMs}
            onPlayAgain={() => resetRef.current()}
            onWorlds={() => setWorld(null)}
          />
        )}
      </div>
      <div className="flex gap-2 w-full max-w-[640px] md:hidden select-none touch-none">
        <button id="btn-left" className="flex-[1.5] h-16 rounded-md bg-[color:var(--emerald-bright)] text-foreground font-mono text-2xl active:scale-95">◀</button>
        <div className="flex flex-col gap-2 flex-1">
          <button id="btn-jump" className="w-full h-16 rounded-md bg-[color:var(--coral-pop)] text-foreground font-mono text-lg active:scale-95">JUMP</button>
          <button id="btn-down" className="w-full h-16 rounded-md bg-[color:var(--emerald-bright)] text-foreground font-mono text-lg active:scale-95">DUCK</button>
        </div>
        <button id="btn-right" className="flex-[1.5] h-16 rounded-md bg-[color:var(--emerald-bright)] text-foreground font-mono text-2xl active:scale-95">▶</button>
      </div>
      <div className="flex gap-2 md:gap-3 w-full max-w-[640px] justify-center">
        <button
          onClick={() => resetRef.current()}
          className="flex-1 md:flex-none px-4 md:px-6 py-2.5 md:py-3 rounded-md bg-[color:var(--sun-gold)] text-[color:var(--ground-dark)] font-mono font-bold tracking-widest text-sm md:text-base active:scale-95"
        >
          ↻ RESTART
        </button>
        <button
          onClick={() => setWorld(null)}
          className="flex-1 md:flex-none px-4 md:px-6 py-2.5 md:py-3 rounded-md border-2 border-[color:var(--emerald-bright)] text-foreground font-mono font-bold tracking-widest text-sm md:text-base active:scale-95"
        >
          ◄ WORLDS
        </button>
      </div>
      <div className="w-full max-w-[640px] flex items-center gap-3 md:gap-4 font-mono text-xs tracking-widest text-foreground px-1">
        <span className="opacity-70">SPEED</span>
        <Slider
          value={[speed]}
          min={0.5}
          max={7.5}
          step={0.1}
          onValueChange={(v) => setSpeed(v[0])}
          className="flex-1"
          aria-label="Game speed"
        />
        <span className="w-14 text-right tabular-nums text-[color:var(--sun-gold)]">{speed.toFixed(2)}x</span>
      </div>
      <p className="hidden md:block font-mono text-xs opacity-70 text-center max-w-[640px]">
        ← → / A D to move · ↑ / W / Space to jump · R to restart
      </p>
    </div>
  );
}

function WorldSelect({ onPick }: { onPick: (w: WorldId) => void }) {
  const [topByWorld, setTopByWorld] = useState<Record<WorldId, Score[]>>({
    meadow: [], aurora: [], lava: [], sky: [], desert: [], ice: [],
  });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids: WorldId[] = ["meadow", "aurora", "lava", "sky", "desert", "ice"];
      const results = await Promise.all(ids.map((id) => getTopScores(id, 3).catch(() => [])));
      if (cancelled) return;
      setTopByWorld({
        meadow: results[0], aurora: results[1], lava: results[2],
        sky: results[3], desert: results[4], ice: results[5],
      });
    })();
    return () => { cancelled = true; };
  }, []);

  const worlds: { id: WorldId; title: string; sub: string; accent: string; preview: React.ReactNode }[] = [
    {
      id: "meadow",
      title: "ESMERALDA MEADOW",
      sub: "Sunny hills · classic platforming",
      accent: "#54d38a",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#7BC4D9,#A8DCC6)" }}>
          <div className="absolute right-4 top-3 w-6 h-6 rounded-full" style={{ background: "#FFE066", boxShadow: "0 0 16px #FFE066" }} />
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#5BAE6E" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1" style={{ background: "#2D5B3B" }} />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a] animate-pulse" />
          </div>
        </div>
      ),
    },
    {
      id: "aurora",
      title: "AURORA CAVERN",
      sub: "Swarming bats · crystal cliffs",
      accent: "#7dd3fc",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#1e1b4b,#4338ca)" }}>
          <div className="absolute inset-x-0 top-0 h-20 opacity-80" style={{
            background: "linear-gradient(180deg, transparent, #5cffd0 30%, #6aa8ff 60%, transparent), repeating-linear-gradient(90deg, transparent 0 18px, rgba(92,255,208,0.15) 18px 22px)",
            filter: "blur(2px)",
          }} />
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#2a1147" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1" style={{ background: "#f4f6ff" }} />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a]" />
          </div>
        </div>
      ),
    },
    {
      id: "lava",
      title: "LAVA FORTRESS",
      sub: "Spike pits · fireballs · scorched stone",
      accent: "#fb923c",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#450a0a,#7f1d1d)" }}>
          <div className="absolute inset-x-0 bottom-10 h-16" style={{
            background: "linear-gradient(180deg, transparent, rgba(255,140,40,0.55))",
          }} />
          <div className="absolute left-6 bottom-12 w-3 h-3 rounded-full" style={{ background: "#ffd060", boxShadow: "0 0 10px #ff7020" }} />
          <div className="absolute right-10 bottom-16 w-3 h-3 rounded-full" style={{ background: "#ffd060", boxShadow: "0 0 10px #ff7020" }} />
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#1a0604" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1" style={{ background: "#4a1a0a" }} />
          <svg className="absolute bottom-10 left-8" width="40" height="10" viewBox="0 0 40 10"><polygon points="0,10 4,0 8,10 12,10 16,0 20,10 24,10 28,0 32,10" fill="#cfd4dc"/></svg>
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a] animate-pulse" />
          </div>
        </div>
      ),
    },
    {
      id: "sky",
      title: "SKY KINGDOM",
      sub: "Swirling tornadoes · cloud bricks",
      accent: "#ff7ab0",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#9be7ff,#e6f6ff)" }}>
          <div className="absolute top-3 left-4 w-10 h-3 rounded-full bg-white/90" />
          <div className="absolute top-6 right-6 w-14 h-4 rounded-full bg-white/80" />
          <div className="absolute top-12 left-12 w-8 h-3 rounded-full bg-white/70" />
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#bcd9ec" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1 bg-white" />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a] animate-pulse" />
          </div>
        </div>
      ),
    },
    {
      id: "desert",
      title: "SUNBAKED DUNES",
      sub: "Deadly quicksand pools",
      accent: "#e8b86a",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#f4c98a,#f7e6b8)" }}>
          <div className="absolute right-5 top-3 w-6 h-6 rounded-full" style={{ background: "#ffd060", boxShadow: "0 0 18px #ffaa50" }} />
          <svg className="absolute bottom-10 left-0 right-0" width="100%" height="24" viewBox="0 0 100 24" preserveAspectRatio="none"><path d="M0,24 Q25,8 50,18 T100,12 L100,24 Z" fill="#c89060"/></svg>
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#8a5a28" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1" style={{ background: "#e8b86a" }} />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a]" />
          </div>
        </div>
      ),
    },
    {
      id: "ice",
      title: "GLACIER PEAKS",
      sub: "Falling icicles from above",
      accent: "#a8e0ff",
      preview: (
        <div className="relative w-full h-32 overflow-hidden" style={{ background: "linear-gradient(#a8d8f0,#dcf0fa)" }}>
          <svg className="absolute bottom-10 left-0 right-0" width="100%" height="40" viewBox="0 0 100 40" preserveAspectRatio="none">
            <polygon points="0,40 20,10 35,28 55,5 75,22 100,8 100,40" fill="#6a9ac0" />
            <polygon points="20,10 25,18 30,12" fill="#ffffff" />
            <polygon points="55,5 60,14 65,8" fill="#ffffff" />
          </svg>
          <div className="absolute bottom-0 left-0 right-0 h-10" style={{ background: "#6a9ac0" }} />
          <div className="absolute bottom-10 left-0 right-0 h-1 bg-white" />
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-[#0a2e21]/40 backdrop-blur-sm border-t border-white/10 flex items-center px-2">
            <div className="w-2 h-2 bg-[#54d38a] animate-pulse" />
          </div>
        </div>
      ),
    },
  ];
  return (
    <div className="w-full max-w-4xl mx-auto bg-[#0a2e21]/80 border-4 border-[#54d38a] p-6 md:p-8 shadow-[8px_8px_0_0_#064e3b]">
      <h2
        className="text-white text-xl text-center mb-8 md:mb-10 tracking-widest uppercase"
        style={{ fontFamily: "'Silkscreen', sans-serif" }}
      >
        Choose Your World
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {worlds.map((w) => (
          <button
            key={w.id}
            onClick={() => onPick(w.id)}
            className="group text-left border-2 border-[#54d38a]/30 hover:border-[#54d38a] hover:shadow-[4px_4px_0_0_#54d38a] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all bg-[#051c14] active:translate-x-0 active:translate-y-0 active:shadow-none"
          >
            {w.preview}
            <div className="p-4">
              <h3
                className="text-[10px] md:text-xs mb-2 leading-relaxed"
                style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace", color: w.accent }}
              >
                {w.title}
              </h3>
              <p
                className="text-[#54d38a]/70 text-xs leading-relaxed"
                style={{ fontFamily: "'Silkscreen', sans-serif" }}
              >
                {w.sub}
              </p>
              <div className="mt-3 pt-3 border-t border-[#54d38a]/20">
                <div
                  className="text-[9px] uppercase tracking-widest text-[#54d38a]/60 mb-1"
                  style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
                >
                  Top Times
                </div>
                {topByWorld[w.id].length === 0 ? (
                  <div
                    className="text-[#54d38a]/40 text-xs"
                    style={{ fontFamily: "'Silkscreen', sans-serif" }}
                  >
                    No runs yet — be first!
                  </div>
                ) : (
                  <ol className="space-y-0.5" style={{ fontFamily: "'Silkscreen', sans-serif" }}>
                    {topByWorld[w.id].map((s, i) => (
                      <li key={s.id} className="flex justify-between text-xs text-[#54d38a]/80">
                        <span className="text-[#54d38a]">
                          {i + 1}. <span className="font-bold">{s.name}</span>
                        </span>
                        <span className="tabular-nums" style={{ color: w.accent }}>
                          {formatTime(s.time_ms)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-8 md:mt-10 text-center">
        <p
          className="text-[#54d38a] text-[10px] animate-pulse tracking-widest uppercase"
          style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
        >
          Tap a world to start
        </p>
      </div>
    </div>
  );
}

function WinOverlay({
  world,
  timeMs,
  onPlayAgain,
  onWorlds,
}: {
  world: WorldId;
  timeMs: number;
  onPlayAgain: () => void;
  onWorlds: () => void;
}) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scores, setScores] = useState<Score[] | null>(null);

  const loadScores = async () => {
    try {
      const top = await getTopScores(world as WorldKey, 10);
      setScores(top);
    } catch {
      setScores([]);
    }
  };

  useEffect(() => { loadScores(); }, [world]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submitted) return;
    const cleaned = name.trim().toUpperCase().slice(0, 12);
    if (!cleaned) { setError("Enter your initials"); return; }
    setSubmitting(true);
    setError(null);
    try {
      await submitScore(world as WorldKey, cleaned, timeMs);
      setSubmitted(true);
      await loadScores();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="absolute inset-0 z-20 flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-sm rounded-lg p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#0a2e21] border-2 sm:border-4 border-[#54d38a] shadow-[4px_4px_0_0_#064e3b] sm:shadow-[8px_8px_0_0_#064e3b] p-3 sm:p-5 my-auto">
        <div className="text-center mb-3 sm:mb-4">
          <div
            className="text-[#54d38a] text-lg sm:text-2xl mb-2"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace", textShadow: "0 3px 0 #064e3b" }}
          >
            YOU WIN!
          </div>
          <div
            className="text-white text-2xl sm:text-3xl tabular-nums"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
          >
            {formatTime(timeMs)}
          </div>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 mb-4">
            <label
              className="text-[#54d38a] text-[10px] uppercase tracking-widest text-center"
              style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
            >
              Enter your initials
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))}
              maxLength={12}
              placeholder="AAA"
              className="w-full text-center bg-[#051c14] border-2 border-[#54d38a]/40 focus:border-[#54d38a] outline-none text-white text-xl sm:text-2xl py-2.5 sm:py-3 tracking-[0.3em] sm:tracking-[0.4em] uppercase"
              style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
            />
            {error && (
              <div className="text-[#fb923c] text-xs text-center" style={{ fontFamily: "'Silkscreen', sans-serif" }}>
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#54d38a] text-[#02140e] font-bold tracking-widest uppercase text-xs hover:bg-[#7fe6a8] active:translate-y-0.5 disabled:opacity-50"
              style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
            >
              {submitting ? "Saving..." : "Submit Score"}
            </button>
          </form>
        ) : (
          <div
            className="text-center text-[#54d38a] text-xs mb-4 animate-pulse"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
          >
            Score saved!
          </div>
        )}

        <div className="border-t-2 border-[#54d38a]/30 pt-3 mb-4">
          <div
            className="text-[#54d38a] text-[10px] uppercase tracking-widest text-center mb-2"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
          >
            Leaderboard
          </div>
          {scores === null ? (
            <div className="text-[#54d38a]/60 text-xs text-center" style={{ fontFamily: "'Silkscreen', sans-serif" }}>
              Loading...
            </div>
          ) : scores.length === 0 ? (
            <div className="text-[#54d38a]/60 text-xs text-center" style={{ fontFamily: "'Silkscreen', sans-serif" }}>
              No scores yet
            </div>
          ) : (
            <ol className="space-y-1 max-h-36 sm:max-h-48 overflow-y-auto pr-1" style={{ fontFamily: "'Silkscreen', sans-serif" }}>
              {scores.map((s, i) => (
                <li
                  key={s.id}
                  className={`flex justify-between items-baseline text-sm px-2 py-1 ${
                    submitted && Math.round(s.time_ms) === Math.round(timeMs) && s.name === name.trim().toUpperCase().slice(0, 12)
                      ? "bg-[#54d38a]/15 border border-[#54d38a]/60"
                      : ""
                  }`}
                >
                  <span className="text-[#54d38a]">
                    <span className="opacity-60 mr-2 tabular-nums">{(i + 1).toString().padStart(2, "0")}</span>
                    <span className="font-bold">{s.name}</span>
                  </span>
                  <span className="tabular-nums text-white">{formatTime(s.time_ms)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={onPlayAgain}
            className="flex-1 py-2 bg-[#fbbf24] text-[#02140e] font-bold tracking-widest uppercase text-[10px] hover:brightness-110 active:translate-y-0.5"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
          >
            Play Again
          </button>
          <button
            onClick={onWorlds}
            className="flex-1 py-2 border-2 border-[#54d38a] text-[#54d38a] font-bold tracking-widest uppercase text-[10px] hover:bg-[#54d38a]/10 active:translate-y-0.5"
            style={{ fontFamily: "'Press Start 2P', ui-monospace, monospace" }}
          >
            Worlds
          </button>
        </div>
      </div>
    </div>
  );
}