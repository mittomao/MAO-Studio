import { memo, useEffect, useState } from "react";
import {
  AudioLines,
  Check,
  Clapperboard,
  Clock3,
  FileText,
  Film,
  Images,
  Mic,
  Minimize2,
} from "lucide-react";
import type { StepItem } from "../types/studio";
import "./RenderProgress.css";

const stages = {
  script: {
    icon: FileText,
    label: "Kịch bản",
    title: "Đang chuẩn bị kịch bản",
    detail: "Sắp xếp nội dung và chia video thành từng cảnh.",
  },
  tts: {
    icon: Mic,
    label: "Giọng đọc",
    title: "Đang tạo giọng đọc",
    detail: "Đồng bộ lời thoại và phụ đề theo từng cảnh.",
  },
  scene: {
    icon: Images,
    label: "Hình ảnh",
    title: "Đang dựng hình ảnh",
    detail: "Tạo chuyển động và kiểm tra bố cục từng cảnh.",
  },
  audio: {
    icon: AudioLines,
    label: "Âm thanh",
    title: "Đang phối âm",
    detail: "Cân bằng âm lượng và ghép hiệu ứng âm thanh.",
  },
  render: {
    icon: Film,
    label: "Xuất MP4",
    title: "Đang xuất video",
    detail: "Kết hợp hình ảnh và âm thanh thành video MP4 1080p.",
  },
};

function stage(step: StepItem) {
  return (
    stages[step.id as keyof typeof stages] ?? {
      icon: Clapperboard,
      label: step.title,
      title: step.title,
      detail: step.detail,
    }
  );
}

function Elapsed() {
  const [start] = useState(() => performance.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [start]);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="renderClock" title="Thời gian đã chạy">
      <Clock3 />
      {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
    </span>
  );
}

const Waves = memo(function Waves() {
  return (
    <svg className="renderWaves" viewBox="0 0 1000 260" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="waveInk">
          <stop stopColor="#00d5ed" />
          <stop offset=".32" stopColor="#32e5ff" />
          <stop offset=".6" stopColor="#518eff" />
          <stop offset="1" stopColor="#9980ff" />
        </linearGradient>
      </defs>
      {[0, 1].map((layer) => (
        <g key={layer} stroke="url(#waveInk)" fill="none" opacity={layer ? 0.28 : 0.52}>
          {Array.from({ length: 26 }, (_, i) => {
            const offset = i * (layer ? -1 : 1);
            return (
              <path
                key={i}
                opacity={1 - i / 32}
                d={`M -30 ${118 + offset * 4} C 160 ${-60 + offset * 9}, 245 ${315 - offset * 3}, 510 126 S 780 ${20 + offset * 12}, 1030 ${147 - offset * 4}`}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
});

interface Props {
  steps: StepItem[];
  onMinimize: () => void;
}
export function RenderProgress({ steps, onMinimize }: Props) {
  const complete = steps.filter((s) => s.status === "done").length;
  const active = steps.find((s) => s.status === "in_progress");
  const current = active ?? steps.find((s) => s.status === "pending");
  const info = current && stage(current);
  const Symbol = info?.icon ?? Check;
  const silent = active?.id === "tts" && active.detail.includes("không lời");
  const sceneCount = active?.detail.match(/(\d+) cảnh/)?.[1];
  return (
    <section className="renderScreen" aria-label="Tiến trình dựng video">
      <header>
        <Clapperboard />
        Đang dựng video
        <Elapsed />
        <button
          className="icon"
          onClick={onMinimize}
          title="Thu gọn để xem video"
          aria-label="Thu gọn tiến trình"
        >
          <Minimize2 />
        </button>
      </header>
      <div className="renderBody">
        <div className="renderArt" aria-hidden="true">
          <Waves />
          <div className="renderOrbit">
            <div>
              <Symbol key={current?.id} />
            </div>
          </div>
        </div>
        <div className="renderCopy" role="status" aria-atomic="true">
          <span>
            {current ? `Bước ${Math.min(complete + 1, steps.length)} / ${steps.length}` : "Hoàn tất"}
          </span>
          <h2>{silent ? "Đang căn thời lượng" : (info?.title ?? "Đang lưu video")}</h2>
          <p>
            {silent
              ? "Điều chỉnh thời lượng cho các cảnh không lời."
              : active?.id === "tts" && /^(Luna|Milo) · /.test(active.detail)
                ? active.detail
                : active?.id === "tts" && sceneCount
                  ? `Đồng bộ lời thoại và phụ đề cho ${sceneCount} cảnh.`
                  : (info?.detail ?? "Video sẽ xuất hiện tại đây.")}
          </p>
        </div>
        <ol className="renderSteps" aria-label={`Đã hoàn thành ${complete} trên ${steps.length} bước`}>
          {steps.map((s) => {
            const { icon: Icon, label } = stage(s);
            const done = s.status === "done";
            return (
              <li
                key={s.id}
                data-state={done ? "done" : s === current ? "active" : "waiting"}
                aria-current={s === current ? "step" : undefined}
              >
                <span>{done ? <Check /> : <Icon />}</span>
                {label}
                {done && <span className="sr-only"> đã hoàn thành</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
