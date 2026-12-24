import { Download, Video } from "lucide-react";
import { VideoItem } from "../types/studio";

interface TopBarProps {
  aiStatus: { state: "loading" | "ready" | "no_key" | "offline"; model: string };
  activeVideo: VideoItem | null;
}

export function TopBar({ aiStatus, activeVideo }: TopBarProps) {
  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-sky-400/15 bg-gradient-to-r from-[#080b14]/95 via-[#0f1526]/95 to-[#080b14]/95 px-3.5 shadow-[0_1px_14px_rgba(0,229,255,0.08)]">
      <div className="flex min-w-0 shrink-0 items-center gap-2.5">
        <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-cyan-400 to-purple-500 text-[#040711] shadow-[0_0_10px_rgba(0,229,255,0.35)]">
            <Video className="h-3.5 w-3.5 stroke-[2.5]" />
          </span>
          <span className="whitespace-nowrap text-[13px] font-extrabold tracking-wider text-slate-100">
            MAO STUDIO
          </span>
        </div>
        <span
          className={`hidden whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold sm:inline-block ${
            aiStatus.state === "ready"
              ? "border-cyan-400/35 bg-cyan-400/10 text-cyan-300"
              : aiStatus.state === "offline"
                ? "border-red-400/35 bg-red-400/10 text-red-300"
                : "border-amber-400/35 bg-amber-400/10 text-amber-300"
          }`}
        >
          {aiStatus.state === "ready"
            ? `AI: ${aiStatus.model}`
            : aiStatus.state === "offline"
              ? "Backend chưa chạy (4173)"
              : aiStatus.state === "loading"
                ? "Đang kiểm tra AI..."
                : "Chưa có GEMINI_API_KEY"}
        </span>
        <span className="hidden whitespace-nowrap rounded border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-purple-300 md:inline-block">
          1080p · 30fps · -14 LUFS
        </span>
      </div>

      <div className="flex items-center gap-2">
        {activeVideo && (
          <a
            href={activeVideo.mp4Url}
            download={`${activeVideo.id}.mp4`}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-gradient-to-r from-cyan-400 to-purple-500 px-3 text-[11.5px] font-bold text-[#040711] shadow-[0_0_14px_rgba(0,229,255,0.35)] transition hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải xuống MP4</span>
          </a>
        )}
      </div>
    </header>
  );
}
