"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useThemeColors } from "@/components/theme";

import {
  Btn,
  Card,
  Kbd,
  KeysCard,
  LeaderboardCard,
  OverlayCard,
  OverlayHint,
  OverlayKeys,
  PadButton,
  PadIcon,
  ScoreForm,
  Stage,
  StatsCard,
  TouchPad,
  type Control,
} from "./GameUI";
import { useBoard } from "./globalScores";
import { keyBelongsToGame, useAnimationFrame, useHiDpiCanvas } from "./hooks";
import { qualifiesFor, useScores } from "./leaderboard";
import { DinoGame, H, renderDino, W, type DinoColors, type DinoStatus } from "./dino-engine";

type Hud = { status: DinoStatus; score: number; distance: number; speed: number };
const INITIAL_HUD: Hud = { status: "ready", score: 0, distance: 0, speed: 1 };

const READY_KEYS: readonly Control[] = [
  { keys: ["Space", "↑"], label: "Jump" },
  { keys: ["↓"], label: "Duck" },
  { keys: ["P"], label: "Pause" },
];

const CONTROLS: readonly Control[] = [
  { keys: ["Space", "↑"], label: "Jump" },
  { keys: ["↓"], label: "Duck" },
  { keys: ["P"], label: "Pause" },
  { keys: ["R"], label: "Restart" },
];

const fmt = (n: number) => n.toLocaleString("en-US");

export function Dino({ title, blurb }: { title: string; blurb: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { ref: boardRef, ctx: boardCtx } = useHiDpiCanvas(W, H);
  const gameRef = useRef<DinoGame | null>(null);
  const colors = useThemeColors<DinoColors>({
    ink: "--color-ink",
    canvas: "--color-canvas",
    line: "--color-line",
    muted: "--color-muted",
    green: "--color-arcade-green",
  });
  const scores = useScores("dino");
  const board = useBoard("dino");
  const [hud, setHud] = useState<Hud>(INITIAL_HUD);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const game = new DinoGame(() =>
      setHud({ status: game.status, score: game.score, distance: Math.floor(game.distance), speed: game.speed }),
    );
    gameRef.current = game;
    return () => {
      gameRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    setSavedId(null);
    setSkipped(false);
    game.start();
    rootRef.current?.focus({ preventScroll: true });
    if (window.matchMedia("(pointer: coarse)").matches) {
      rootRef.current?.querySelector(".game-stats")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const game = gameRef.current;
      if (!game || !keyBelongsToGame(e)) return;
      const playing = game.status === "playing";
      let used = true;
      switch (e.code) {
        case "ArrowUp":
        case "Space":
          if (!e.repeat) {
            if (game.status === "ready" || game.status === "over") start();
            else if (game.status === "paused") game.togglePause();
            else game.jump();
          }
          break;
        case "ArrowDown":
          game.duck(true);
          used = playing;
          break;
        case "KeyP":
        case "Escape":
          used = playing || game.status === "paused";
          if (used && !e.repeat) game.togglePause();
          break;
        case "KeyR":
          used = game.status === "paused" || game.status === "over";
          if (used) start();
          break;
        case "Enter":
        case "NumpadEnter":
          if (game.status === "paused") game.togglePause();
          else if (!playing) start();
          else used = false;
          break;
        default:
          used = false;
      }
      if (used) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown") gameRef.current?.duck(false);
    };
    const onBlur = () => gameRef.current?.pause();
    const onVisibility = () => {
      if (document.hidden) onBlur();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [start]);

  useAnimationFrame((dt) => {
    const game = gameRef.current;
    if (!game) return;
    game.update(dt);
    if (boardCtx.current) renderDino(boardCtx.current, game, colors.current);
  });

  const best = scores[0]?.score ?? 0;
  const detail = `${fmt(hud.distance)}m run`;
  const canSave = hud.status === "over" && !savedId && !skipped && qualifiesFor(board.scores, hud.score);

  let overlay = null;
  if (hud.status === "ready") {
    overlay = (
      <OverlayCard label="Chrome Dino" title="Ready?"><OverlayKeys items={READY_KEYS} />
        <p className="m-0 hidden text-[13px] text-muted pointer-coarse:block">Tap jump to start running.</p>
        <Btn onClick={start} className="w-full">Start game</Btn>
        <OverlayHint>or press Space</OverlayHint>
      </OverlayCard>
    );
  } else if (hud.status === "paused") {
    overlay = (
      <OverlayCard label="Paused" title={fmt(hud.score)} sub={detail}>
        <Btn onClick={() => gameRef.current?.togglePause()} className="w-full">Resume</Btn>
        <Btn variant="secondary" onClick={start} className="w-full">Restart</Btn>
        <OverlayHint>P to resume, R to restart</OverlayHint>
      </OverlayCard>
    );
  } else if (hud.status === "over") {
    overlay = (
      <OverlayCard label="Game over" title={fmt(hud.score)} sub={detail}>
        {canSave && (
          <ScoreForm game="dino" score={hud.score} detail={detail} shared={board.shared} onSaved={setSavedId} onSkip={() => setSkipped(true)} />
        )}
        {savedId && <p className="m-0 text-[13px] text-muted">{board.shared ? "Saved to the leaderboard." : "Saved on this device."}</p>}
        <Btn variant={canSave ? "secondary" : "primary"} onClick={start} className="w-full">Play again</Btn>
      </OverlayCard>
    );
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="game-dino scroll-mt-3 outline-none">
      <header className="dino-header">
        <div>
          <h1 className="m-0 text-[clamp(34px,4vw,44px)] font-semibold leading-none tracking-[-0.035em]">{title}</h1>
          <p className="m-0 mt-3 max-w-[54ch] text-[15px] leading-[1.5] text-muted">{blurb}</p>
        </div>
      </header>

      <section className="dino-top" aria-label="Game information and controls">
        <StatsCard
          score={hud.score}
          items={[
            { label: "Best", value: fmt(Math.max(best, hud.score)) },
            { label: "Distance", value: `${fmt(hud.distance)}m` },
            { label: "Speed", value: `${hud.speed.toFixed(1)}×` },
          ]}
        />
        <div className="dino-info">
          <Card label="How to play" meta={<Kbd>Space</Kbd>}>
            <p className="m-0 text-[14px] leading-[1.5] text-muted">Jump the cacti, duck under birds, and keep the run alive.</p>
          </Card>
          <Card label="Distance">
            <p className="m-0 text-[28px] font-semibold leading-none tabular-nums">{fmt(hud.distance)}m</p>
          </Card>
        </div>
        <div className="dino-controls">
          <div className="dino-keyboard"><KeysCard items={CONTROLS} /></div>
          <div className="dino-touch">
            <TouchPad>
              <PadButton label="Jump" primary span={2} onPress={() => gameRef.current?.jump()}>Jump</PadButton>
              <PadButton label="Duck" onPress={() => gameRef.current?.duck(true)} onRelease={() => gameRef.current?.duck(false)}>Duck</PadButton>
              <PadButton label={hud.status === "paused" ? "Resume" : "Pause"} onPress={() => gameRef.current?.togglePause()}>
                <PadIcon name="pause" />
              </PadButton>
            </TouchPad>
          </div>
        </div>
      </section>

      <section className="dino-board" aria-label="Chrome Dino game">
        <Stage ratio={W / H} overlay={overlay}>
          <canvas ref={boardRef} role="img" aria-label="Chrome Dino playfield" />
        </Stage>
      </section>

      <div className="dino-leaderboard">
        <LeaderboardCard game="dino" highlightId={savedId} />
      </div>
    </div>
  );
}
