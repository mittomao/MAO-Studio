import { useMemo, useRef } from "react";
import { Eye, Lock, Mic, Music, Sparkles, Type } from "lucide-react";
import { SceneItem } from "../types/studio";

interface TimelineDockProps {
  scenes: SceneItem[];
  duration: number;
  currentTime: number;
  posterUrl?: string;
  selectedSceneIdx: number;
  onSeekScene: (idx: number, startSec: number) => void;
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function WaveformSvg({ color, seed }: { color: string; seed: number }) {
  const bars = useMemo(() => {
    const out = [];
    const n = 340;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * 1000;
      const env = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.045 + seed) * Math.cos(i * 0.019));
      const spike = Math.abs(Math.sin(i * 1.93 + seed * 3) * Math.cos(i * 0.71) + Math.sin(i * 3.7) * 0.4);
      const h = Math.min(12.5, Math.max(1.2, spike * env * 11));
      out.push(
        <rect
          key={i}
          x={x.toFixed(1)}
          y={(13 - h).toFixed(1)}
          width="1.8"
          height={(h * 2).toFixed(1)}
          rx="0.6"
          fill={color}
          opacity="0.9"
        />
      );
    }
    return out;
  }, [color, seed]);

  return (
    <svg viewBox="0 0 1000 26" preserveAspectRatio="none" className="block h-full w-full">
      <line x1="0" y1="13" x2="1000" y2="13" stroke={color} strokeWidth="0.6" opacity="0.45" />
      {bars}
    </svg>
  );
}

export function TimelineDock({
  scenes,
  duration,
  currentTime,
  posterUrl,
  selectedSceneIdx,
  onSeekScene,
}: TimelineDockProps) {
  const laneRef = useRef<HTMLDivElement>(null);
  const safeDur = Math.max(1, duration || 30);
  const pct = Math.min(1, Math.max(0, currentTime / safeDur));
  const laneWidth = laneRef.current ? laneRef.current.clientWidth - 20 : 800;
  const playheadLeft = 82 + pct * Math.max(0, laneWidth);

  return (
    <section
      aria-label="Timeline đa track"
      className="flex h-[186px] shrink-0 flex-col border-t border-sky-400/15 bg-[#080b14]/95"
    >
      {/* Time Ruler */}
      <div className="flex h-[22px] items-center border-b border-sky-400/15 bg-[#060811] pl-[72px] text-[10px] tabular-nums text-slate-500">
        <div className="flex flex-1 justify-between px-3">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span key={f}>{fmtTime(safeDur * f)}</span>
          ))}
        </div>
      </div>

      {/* 4 Neon Tracks */}
      <div className="relative flex flex-1 flex-col justify-evenly py-1">
        {/* Neon Cyan Playhead */}
        <div
          className="pointer-events-none absolute -top-3 bottom-0 z-10 w-[2px] bg-cyan-300 shadow-[0_0_10px_#00e5ff]"
          style={{ left: `${playheadLeft}px` }}
        >
          <span
            className="absolute -left-[5px] top-0 h-2.5 w-3 bg-cyan-300"
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 55%, 50% 100%, 0 55%)" }}
          />
        </div>

        {/* Track 1: Video Scenes */}
        <div className="flex h-[34px] w-full items-center">
          <div className="flex h-full w-[72px] shrink-0 items-center justify-between border-r border-sky-400/15 px-2 text-[10.5px] text-slate-500">
            <Eye className="h-3 w-3" />
            <Lock className="h-3 w-3" />
          </div>
          <div ref={laneRef} className="flex h-full min-w-0 flex-1 items-center gap-0.5 px-2.5">
            {scenes.map((sc, i) => {
              const wPct = Math.max(8, ((sc.end - sc.start) / safeDur) * 100);
              return (
                <div key={i} className="contents">
                  {i > 0 && (
                    <span className="z-[3] -mx-1 inline-flex h-[15px] w-[11px] shrink-0 items-center justify-center rounded-sm border border-sky-400/65 bg-sky-400/20 text-[8px] text-sky-100">
                      ⧖
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onSeekScene(i, sc.start)}
                    style={{ width: `${wPct}%` }}
                    className={`relative flex h-[30px] items-end overflow-hidden rounded border bg-[#0f172a] px-1.5 pb-0.5 text-left transition ${
                      selectedSceneIdx === i
                        ? "border-cyan-300 shadow-[0_0_10px_rgba(0,229,255,0.4)]"
                        : "border-sky-400/45 hover:border-cyan-300"
                    }`}
                  >
                    {posterUrl && (
                      <img
                        src={posterUrl}
                        alt=""
                        style={{ filter: `hue-rotate(${(i * 38) % 360}deg) contrast(1.08)` }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
                      />
                    )}
                    <span className="relative z-[1] truncate text-[10px] font-semibold text-white drop-shadow">
                      {sc.heading || `Cảnh ${i + 1}`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 2: Neon Purple Subtitles */}
        <div className="flex h-[34px] w-full items-center">
          <div className="flex h-full w-[72px] shrink-0 items-center justify-between border-r border-sky-400/15 px-2 text-[10.5px] text-slate-500">
            <Type className="h-3 w-3" />
            <Sparkles className="h-3 w-3" />
          </div>
          <div className="flex h-full min-w-0 flex-1 items-center gap-0.5 px-2.5">
            {scenes.map((sc, i) => {
              const wPct = Math.max(8, ((sc.end - sc.start) / safeDur) * 100);
              return (
                <div
                  key={i}
                  style={{ width: `${wPct}%` }}
                  className="flex h-6 items-center justify-between overflow-hidden whitespace-nowrap rounded border border-purple-400/65 bg-gradient-to-r from-purple-500/40 to-violet-500/25 px-2 text-[10px] text-purple-100 shadow-[0_0_8px_rgba(168,85,247,0.2)]"
                >
                  <span className="truncate">{sc.text}</span>
                  <span className="ml-1 shrink-0 text-[9px] text-purple-200 opacity-85">◆</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 3: Neon Cyan Voice Waveform */}
        <div className="flex h-[34px] w-full items-center">
          <div className="flex h-full w-[72px] shrink-0 items-center justify-between border-r border-sky-400/15 px-2 text-[10.5px] text-slate-500">
            <Mic className="h-3 w-3" />
            <span>A1</span>
          </div>
          <div className="flex h-full min-w-0 flex-1 items-center px-2.5">
            <div className="flex h-[26px] w-full items-center overflow-hidden rounded border border-cyan-400/45 bg-cyan-400/10">
              <WaveformSvg color="#38BDF8" seed={0.5} />
            </div>
          </div>
        </div>

        {/* Track 4: Neon Green Music Waveform */}
        <div className="flex h-[34px] w-full items-center">
          <div className="flex h-full w-[72px] shrink-0 items-center justify-between border-r border-sky-400/15 px-2 text-[10.5px] text-slate-500">
            <Music className="h-3 w-3" />
            <span>A2</span>
          </div>
          <div className="flex h-full min-w-0 flex-1 items-center px-2.5">
            <div className="flex h-[26px] w-full items-center overflow-hidden rounded border border-emerald-400/45 bg-emerald-500/10">
              <WaveformSvg color="#22C55E" seed={2.1} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
