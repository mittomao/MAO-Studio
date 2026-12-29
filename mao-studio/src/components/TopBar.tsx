import { Help } from "./Dialogs";
import { Clapperboard, Download, PanelLeft } from "lucide-react";
import { VideoItem } from "../types/studio";

interface TopBarProps {
  aiStatus: { state: "loading" | "ready" | "no_key" | "offline"; model: string };
  activeVideo: VideoItem | null;
  expanded: boolean;
  toggle: () => void;
}

export function TopBar({ aiStatus, activeVideo, expanded, toggle }: TopBarProps) {
  const status = {
    loading: "Đang kết nối",
    ready: "AI sẵn sàng",
    offline: "Mất kết nối",
    no_key: "Thiếu khóa Gemini",
  }[aiStatus.state];
  return (
    <header className="topbar">
      <button className="desktop icon" onClick={toggle} aria-expanded={expanded} title="Đóng/mở thư viện">
        <PanelLeft />
      </button>
      <div className="brand">
        <Clapperboard />
        MAO STUDIO
      </div>
      <span className="project truncate">{activeVideo?.title || activeVideo?.id || "Dự án mới"}</span>
      <span
        className={"status " + aiStatus.state}
        title={aiStatus.state === "ready" ? aiStatus.model : status}
      >
        {status}
      </span>
      <Help />
      {activeVideo && (
        <a
          className="secondary"
          href={activeVideo.mp4Url}
          download={activeVideo.id + ".mp4"}
          aria-label="Tải MP4"
        >
          <Download />
          <span>Tải MP4</span>
        </a>
      )}
    </header>
  );
}
