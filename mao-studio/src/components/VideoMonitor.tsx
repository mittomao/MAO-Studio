import { RenderProgress } from "./RenderProgress";
import { RefObject, useState, useEffect, useRef } from "react";
import {
  Film,
  X,
  ChevronUp,
  ChevronDown,
  Maximize,
  Volume2,
  VolumeX,
  Plus,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { SceneItem, VideoItem, StepItem } from "../types/studio";

interface VideoMonitorProps {
  steps: StepItem[];
  finished: VideoItem | null;
  dismiss: () => void;
  onEdit: () => void;
  onCreate: () => void;
  onDuration: (value: number) => void;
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

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function VideoMonitor({
  steps,
  finished,
  dismiss,
  onEdit,
  videoRef,
  activeVideo,
  scenes,
  currentTime,
  duration,
  isPlaying,
  isRunning,
  onCreate,
  onDuration,
  onTimeUpdate,
  onPlayStateChange,
  onConvertAspect,
}: VideoMonitorProps) {
  const [small, setSmall] = useState(false);
  const [hidden, setHidden] = useState(false);
  const showProgress = isRunning && !hidden;
  useEffect(() => {
    if (showProgress) {
      videoRef.current?.pause();
      setSmall(false);
    }
  }, [showProgress, videoRef]);
  useEffect(() => {
    setHidden(false);
    if (isRunning) dismiss();
  }, [isRunning]);
  useEffect(() => {
    if (!finished) return;
    const id = window.setTimeout(dismiss, 9000);
    return () => window.clearTimeout(id);
  }, [finished]);
  const container = useRef<HTMLElement>(null);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState("");
  const next = activeVideo?.aspect === "16:9" ? "9:16" : "16:9";

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume, activeVideo?.mp4Url, videoRef]);

  useEffect(() => {
    setError("");
    const video = videoRef.current;
    if (!video || showProgress) return;
    function shortcut(e: KeyboardEvent) {
      if (
        !video ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof Element &&
          e.target.closest("input,textarea,select,button,a,summary,[contenteditable]"))
      )
        return;
      if (e.code === "Space") toggle(video);
      else if (e.key === "[" || e.key === "]") jump(e.key === "[");
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        video.currentTime = Math.max(0, video.currentTime + (e.key === "ArrowLeft" ? -5 : 5));
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [activeVideo?.mp4Url, videoRef, scenes, duration, showProgress]);

  function toggle(video: HTMLVideoElement | null) {
    if (!video) return;
    if (video.paused) video.play().catch(() => setError("Không phát được video."));
    else video.pause();
  }

  function jump(back: boolean) {
    const video = videoRef.current;
    if (!video) return;
    const scene = back
      ? [...scenes].reverse().find((s) => s.start < video.currentTime - 0.5)
      : scenes.find((s) => s.start > video.currentTime + 0.1);
    video.currentTime = scene?.start ?? (back ? 0 : duration);
  }

  async function fullscreen() {
    try {
      const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (container.current?.requestFullscreen) await container.current.requestFullscreen();
      else if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else throw new Error();
    } catch {
      setError("Không thể mở toàn màn hình.");
    }
  }

  return (
    <main ref={container} className={"monitor" + (small ? " minimized" : "")} aria-label="Xem trước">
      {isRunning && (
        <div className="renderLayer" hidden={hidden}>
          <RenderProgress steps={steps} onMinimize={() => setHidden(true)} />
        </div>
      )}
      <div className="monitorHead">
        <Film /> Xem trước
        {isRunning && (
          <button
            className="secondary ml-auto"
            onClick={() => {
              setSmall(false);
              setHidden(false);
            }}
          >
            Xem tiến trình
          </button>
        )}
        {!isRunning && activeVideo && (
          <>
            <span className="badge">{activeVideo.aspect}</span>
            <button disabled={isRunning} className="secondary ml-auto" onClick={() => onConvertAspect(next)}>
              <RefreshCw />
              Đổi sang {next}
            </button>
          </>
        )}
        <button
          className="icon mobileOnly"
          title={small ? "Mở xem trước" : "Thu nhỏ xem trước"}
          onClick={() => setSmall(!small)}
        >
          {small ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      <div className="stage">
        {!isRunning && finished && (
          <div className="success cluster" role="status">
            Video đã sẵn sàng
            <button
              onClick={() => {
                dismiss();
                toggle(videoRef.current);
              }}
            >
              Xem
            </button>
            <button
              onClick={() => {
                dismiss();
                onEdit();
              }}
            >
              Sửa
            </button>
            <a href={finished.mp4Url} download={finished.id + ".mp4"}>
              Tải
            </a>
            <button title="Đóng thông báo" className="icon" onClick={dismiss}>
              <X />
            </button>
          </div>
        )}
        {!activeVideo ? (
          <div className="empty">
            <Film size={36} />
            <h2>Bắt đầu video đầu tiên</h2>
            <p>Nhập ý tưởng hoặc chọn video trong thư viện.</p>
            <button className="primary" onClick={onCreate}>
              <Plus />
              Tạo video mới
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            key={activeVideo.mp4Url}
            src={activeVideo.mp4Url}
            poster={activeVideo.posterUrl}
            playsInline
            onClick={() => toggle(videoRef.current)}
            onTimeUpdate={onTimeUpdate}
            onDurationChange={(e) =>
              Number.isFinite(e.currentTarget.duration) && onDuration(e.currentTarget.duration)
            }
            onPlay={() => {
              if (showProgress) setHidden(true);
              setError("");
              onPlayStateChange(true);
            }}
            onPause={() => onPlayStateChange(false)}
            onError={() => setError("Không tải được video.")}
          />
        )}
        {error && (
          <div className="notice absolute" role="alert">
            {error}
            <button
              onClick={() => {
                setError("");
                videoRef.current?.load();
              }}
            >
              Tải lại
            </button>
          </div>
        )}
      </div>
      {activeVideo && (
        <div className="transport">
          <input
            className="seek"
            style={{
              backgroundSize:
                (duration ? Math.min(100, (currentTime * 100) / duration) : 0) + "% 4px,100% 4px",
            }}
            aria-label="Tua video"
            type="range"
            min="0"
            max={duration}
            step=".01"
            value={currentTime}
            onChange={(e) => {
              if (videoRef.current) videoRef.current.currentTime = Number(e.target.value);
            }}
          />
          <div className="transportRow">
            <div className="time">
              {fmtTime(currentTime)} <span>/ {fmtTime(duration)}</span>
            </div>
            <div className="cluster">
              <button
                className="icon"
                disabled={!scenes.length}
                title="Cảnh trước"
                onClick={() => jump(true)}
              >
                <SkipBack />
              </button>
              <button
                className="icon play"
                title={isPlaying ? "Tạm dừng" : "Phát"}
                onClick={() => toggle(videoRef.current)}
              >
                {isPlaying ? <Pause /> : <Play />}
              </button>
              <button className="icon" disabled={!scenes.length} title="Cảnh sau" onClick={() => jump(false)}>
                <SkipForward />
              </button>
            </div>
            <div className="cluster justify-end">
              <button
                className="icon"
                title={volume ? "Tắt tiếng" : "Bật tiếng"}
                onClick={() => setVolume(volume ? 0 : 1)}
              >
                {volume ? <Volume2 /> : <VolumeX />}
              </button>
              <input
                type="range"
                aria-label="Âm lượng"
                min="0"
                max="1"
                step=".01"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
              />
              <button title="Toàn màn hình" className="icon" onClick={fullscreen}>
                <Maximize />
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
