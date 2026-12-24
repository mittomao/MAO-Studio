import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "./components/TopBar";
import { MediaLibrary } from "./components/MediaLibrary";
import { VideoMonitor } from "./components/VideoMonitor";
import { InspectorPanel } from "./components/InspectorPanel";
import { TimelineDock } from "./components/TimelineDock";
import { useSseStream } from "./hooks/useSseStream";
import { SceneItem, VideoItem } from "./types/studio";

export function App() {
  const [aiStatus, setAiStatus] = useState<{ state: "loading" | "ready" | "no_key" | "offline"; model: string }>({
    state: "loading",
    model: "gemini-3.5-flash-lite",
  });
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(-1);
  const [inspectorMode, setInspectorMode] = useState<"create" | "edit">("create");
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchVideos = useCallback(async (autoSelect = false) => {
    try {
      const res = await fetch("/api/videos");
      const data = await res.json();
      const list: VideoItem[] = data.videos || [];
      setVideos(list);
      if (autoSelect && list.length > 0) {
        setActiveVideo(list[0]);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => {
        if (!r.ok) throw new Error("offline");
        return r.json();
      })
      .then((d) =>
        setAiStatus({
          state: d.geminiConfigured ? "ready" : "no_key",
          model: d.model || "gemini-3.5-flash-lite",
        })
      )
      .catch(() => setAiStatus((s) => ({ ...s, state: "offline" })));
    fetchVideos(true);
  }, [fetchVideos]);

  const handleVideoDone = useCallback(
    (video: VideoItem) => {
      setActiveVideo(video);
      fetchVideos(false);
    },
    [fetchVideos]
  );

  const { steps, isRunning, runSse } = useSseStream(handleVideoDone);

  const scenes: SceneItem[] = useMemo(() => {
    if (activeVideo?.scenes?.length) return activeVideo.scenes;
    const dur = Math.max(1, activeVideo?.duration || 30);
    return Array.from({ length: 6 }, (_, i) => ({
      start: (dur / 6) * i,
      end: (dur / 6) * (i + 1),
      heading: `Cảnh ${i + 1}`,
      text: `Phân đoạn ${i + 1}`,
    }));
  }, [activeVideo]);

  const handleSelectVideo = (v: VideoItem) => {
    setActiveVideo(v);
    setSelectedSceneIdx(-1);
    setCurrentTime(0);
  };

  const handleEditFromLibrary = (v: VideoItem) => {
    handleSelectVideo(v);
    setInspectorMode("edit");
  };

  const handleDeleteFromLibrary = async (v: VideoItem) => {
    if (!window.confirm(`Xóa video "${v.title || v.id}"?`)) return;
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(v.id)}`, { method: "DELETE" });
      if (!res.ok) return;
      const next = videos.filter((item) => item.id !== v.id);
      setVideos(next);
      if (activeVideo?.id === v.id) {
        setActiveVideo(next[0] || null);
        setSelectedSceneIdx(-1);
        setCurrentTime(0);
      }
    } catch {}
  };

  const handleSeekScene = (idx: number, startSec: number) => {
    setSelectedSceneIdx(idx);
    if (videoRef.current) {
      videoRef.current.currentTime = startSec;
      videoRef.current.play().catch(() => {});
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <TopBar aiStatus={aiStatus} activeVideo={activeVideo} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <MediaLibrary
          videos={videos}
          activeVideoId={activeVideo?.id || null}
          onSelect={handleSelectVideo}
          onEdit={handleEditFromLibrary}
          onDelete={handleDeleteFromLibrary}
        />

        <VideoMonitor
          videoRef={videoRef}
          activeVideo={activeVideo}
          scenes={scenes}
          currentTime={currentTime}
          duration={activeVideo?.duration || 30}
          isPlaying={isPlaying}
          isRunning={isRunning}
          onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
          onPlayStateChange={setIsPlaying}
          onConvertAspect={(targetAspect) =>
            activeVideo && runSse("/api/convert-aspect", { id: activeVideo.id, targetAspect })
          }
        />

        <InspectorPanel
          mode={inspectorMode}
          onModeChange={setInspectorMode}
          activeVideo={activeVideo}
          scenes={scenes}
          selectedSceneIdx={selectedSceneIdx}
          onSelectSceneIdx={setSelectedSceneIdx}
          steps={steps}
          isRunning={isRunning}
          onCreateVideo={(p) => runSse("/api/prompt-render", p)}
          onEditVideo={(p) => runSse("/api/edit-video", p)}
          onRegenerateVoiceAll={(p) => runSse("/api/voiceover-all", p)}
        />
      </div>

      <TimelineDock
        scenes={scenes}
        duration={activeVideo?.duration || 30}
        currentTime={currentTime}
        posterUrl={activeVideo?.posterUrl}
        selectedSceneIdx={selectedSceneIdx}
        onSeekScene={handleSeekScene}
      />
    </div>
  );
}
