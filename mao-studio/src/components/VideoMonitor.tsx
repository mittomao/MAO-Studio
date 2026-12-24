import { RefObject } from "react";
import { Pause, Play, RefreshCw, SkipBack, SkipForward } from "lucide-react";
import { SceneItem, VideoItem } from "../types/studio";

interface VideoMonitorProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  activeVideo: VideoItem | null;
  scenes: SceneItem[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isRunning: boolean;
  onTimeUpdate: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onConvertAspect: (targetAspect: "16:9" | "9:16") => void;
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function VideoMonitor({
  videoRef,
  activeVideo,
  scenes,
  currentTime,
  duration,
  isPlaying,
  isRunning,
  onTimeUpdate,
  onPlayStateChange,
  onConvertAspect,
}: VideoMonitorProps) {
  const nextAspect: "16:9" | "9:16" = activeVideo?.aspect === "16:9" ? "9:16" : "16:9";
  const pct = Math.min(100, Math.max(0, (currentTime / Math.max(1, duration)) * 100));

  const seekByClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * (el.duration || duration);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  const jumpScene = (dir: -1 | 1) => {
    const el = videoRef.current;
    if (!el || !scenes.length) return;
    const cur = el.currentTime;
    if (dir === -1) {
      const prev = [...scenes].reverse().find((s) => s.start < cur - 0.5) || scenes[0];
      el.currentTime = prev.start;
    } else {
      const next = scenes.find((s) => s.start > cur + 0.3);
      if (next) el.currentTime = next.start;
    }
  };

  return (
    <main aria-label="Màn hình Monitor" className="flex min-h-[300px] min-w-0 flex-1 flex-col bg-[#04060c]">
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-2 pt-3">
        {!activeVideo ? (
          <div className="max-w-[300px] text-center text-[12.5px] text-slate-500">
            Chọn video từ <strong className="text-slate-300">Thư viện Media</strong> bên trái hoặc nhập Prompt bên phải
            để AI tạo video mới.
          </div>
        ) : (
          <video
            ref={videoRef}
            src={activeVideo.mp4Url}
            controls
            onTimeUpdate={onTimeUpdate}
            onPlay={() => onPlayStateChange(true)}
            onPause={() => onPlayStateChange(false)}
            className="max-h-full max-w-full rounded-md border border-sky-400/20 bg-black shadow-[0_18px_48px_rgba(0,0,0,0.75)]"
          />
        )}
      </div>

      {/* Neon Scrub Bar */}
      <div className="px-6 pb-0.5 pt-1.5">
        <div
          onClick={seekByClick}
          className="relative h-1 cursor-pointer rounded-full bg-white/15"
          role="slider"
          aria-label="Thanh tua video"
          aria-valuenow={Math.round(currentTime)}
        >
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 shadow-[0_0_10px_rgba(0,229,255,0.55)]"
            style={{ width: `${pct}%` }}
          >
            <span className="absolute -right-1 -top-[3px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_8px_#00e5ff]" />
          </div>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="flex h-9 items-center justify-between gap-3 px-4">
        <span className="truncate text-[11.5px] text-slate-400">
          {activeVideo ? `${activeVideo.title} (${activeVideo.aspect})` : "Chưa chọn video"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => jumpScene(-1)}
            title="Cảnh trước"
            className="inline-flex h-6 w-7 items-center justify-center rounded border border-sky-400/20 bg-[#12182b] text-slate-200 hover:border-cyan-400 hover:text-cyan-300"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            title="Phát / Tạm dừng"
            className="inline-flex h-6 w-7 items-center justify-center rounded border border-sky-400/20 bg-[#12182b] text-slate-200 hover:border-cyan-400 hover:text-cyan-300"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => jumpScene(1)}
            title="Cảnh sau"
            className="inline-flex h-6 w-7 items-center justify-center rounded border border-sky-400/20 bg-[#12182b] text-slate-200 hover:border-cyan-400 hover:text-cyan-300"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2.5">
          {activeVideo && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onConvertAspect(nextAspect)}
              title={`Chuyển đổi video sang tỷ lệ ${nextAspect}`}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-purple-400/45 bg-purple-500/15 px-2 text-[10.5px] font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Đổi sang {nextAspect}</span>
            </button>
          )}
          <span className="text-[11.5px] font-semibold tabular-nums text-cyan-300">
            {fmtTime(currentTime)} / {fmtTime(duration)}
          </span>
        </div>
      </div>
    </main>
  );
}
