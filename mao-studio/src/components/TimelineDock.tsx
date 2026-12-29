import { useSceneFrames } from "../hooks/useSceneFrames";
import { useState, useRef, useEffect, PointerEvent } from "react";
import { Pencil, ChevronDown, ChevronUp, Film, Minus, Plus, Text, ListVideo } from "lucide-react";
import { SceneItem } from "../types/studio";
import { fmtTime } from "./VideoMonitor";

interface TimelineDockProps {
  src?: string;
  playing: boolean;
  onEdit: (idx: number) => void;
  onScrub: (t: number) => void;
  scenes: SceneItem[];
  duration: number;
  currentTime: number;
  hasVideo: boolean;
  selectedSceneIdx: number;
  onSeekScene: (idx: number, startSec: number) => void;
}

export function TimelineDock({
  src,
  playing,
  onEdit,
  onScrub,
  scenes,
  duration,
  currentTime,
  hasVideo,
  selectedSceneIdx,
  onSeekScene,
}: TimelineDockProps) {
  const [zoom, setZoom] = useState(1);
  const frames = useSceneFrames(src, scenes);
  const lanes = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  function scrub(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * duration;
    setHover(t);
    if (e.currentTarget.hasPointerCapture(e.pointerId) || e.type === "pointerdown") onScrub(t);
  }
  useEffect(() => {
    const track = lanes.current;
    if (!track || !duration || !playing || hover !== null) return;
    const x = (track.scrollWidth * currentTime) / duration;
    if (x < track.scrollLeft || x >= track.scrollLeft + track.clientWidth)
      track.scrollLeft = x - track.clientWidth * 0.15;
  }, [currentTime, duration, playing, zoom, hover]);
  const [closed, setClosed] = useState(false);
  const hasScenes = scenes.length > 0 && duration > 0;
  const dialogue = scenes.some((scene) => scene.text);
  const ticks = Math.max(1, Math.min(Math.floor(duration), 4 * zoom));
  const percent = (t: number) => Math.max(0, Math.min(100, (100 * t) / duration));
  return (
    <section className="timeline" aria-label="Timeline">
      <div className="timelineHead">
        <ListVideo />
        Timeline
        <span className="muted">
          {hasScenes ? scenes.length + " cảnh" : hasVideo ? "Chưa có dữ liệu cảnh" : "Chưa chọn video"}
        </span>
        <div className="cluster ml-auto">
          {hasScenes && selectedSceneIdx >= 0 && (
            <button
              className="icon"
              title={"Chỉnh sửa cảnh " + (selectedSceneIdx + 1)}
              onClick={() => onEdit(selectedSceneIdx)}
            >
              <Pencil />
            </button>
          )}
          {hasScenes && !closed && (
            <>
              <button
                className="icon"
                title="Thu nhỏ"
                disabled={zoom === 1}
                onClick={() => setZoom(zoom / 2)}
              >
                <Minus />
              </button>
              <input
                aria-label="Độ phóng đại"
                type="range"
                min="0"
                max="5"
                value={Math.log2(zoom)}
                onChange={(e) => setZoom(2 ** Number(e.target.value))}
              />
              <button
                className="icon"
                title="Phóng to"
                disabled={zoom === 32}
                onClick={() => setZoom(zoom * 2)}
              >
                <Plus />
              </button>
            </>
          )}
          {hasScenes && (
            <button
              className="icon"
              aria-expanded={!closed}
              title={closed ? "Mở timeline" : "Thu gọn timeline"}
              onClick={() => setClosed(!closed)}
            >
              {closed ? <ChevronUp /> : <ChevronDown />}
            </button>
          )}
        </div>
      </div>
      {hasScenes && !closed && (
        <div className="tracks">
          <div className="labels">
            <span />
            <span>
              <Film />
              Video
            </span>
            {dialogue && (
              <span>
                <Text />
                Lời thoại
              </span>
            )}
          </div>
          <div className="lanes" ref={lanes}>
            <div style={{ width: zoom * 100 + "%" }} className="ribbon">
              <div
                className="ruler"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scrub(e);
                }}
                onPointerMove={scrub}
                onPointerLeave={() => setHover(null)}
                onPointerUp={() => setHover(null)}
              >
                {hover !== null && (
                  <b
                    className="hoverTime"
                    style={{ left: "clamp(25px," + percent(hover) + "%,calc(100% - 25px))" }}
                  >
                    {fmtTime(hover)}
                  </b>
                )}
                {Array.from({ length: ticks + 1 }, (_, i) => (
                  <span style={{ left: (i / ticks) * 100 + "%" }} key={i}>
                    {fmtTime((duration * i) / ticks)}
                  </span>
                ))}
              </div>
              {scenes.map((s, i) => {
                const active = currentTime >= s.start && currentTime < s.end;
                const label = "Cảnh " + (i + 1) + " · " + s.heading;
                return (
                  <button
                    key={i}
                    title={label + " · Nhấp đúp để sửa"}
                    onDoubleClick={() => onEdit(i)}
                    aria-label={label}
                    aria-pressed={i === selectedSceneIdx}
                    data-current={active}
                    style={{ left: percent(s.start) + "%", width: percent(s.end) - percent(s.start) + "%" }}
                    onClick={() => onSeekScene(i, s.start)}
                  >
                    <span>
                      {frames[i] && <img src={frames[i]} alt="" />}
                      {String(i + 1).padStart(2, "0")}　{s.heading}
                    </span>
                    {dialogue && <span>{s.text}</span>}
                  </button>
                );
              })}
              <i className="playhead" style={{ left: percent(currentTime) + "%" }} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
