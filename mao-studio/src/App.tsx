import { useCallback, useEffect, useRef, useState } from "react";
import { useConfirmation } from "./components/Dialogs";
import { TopBar } from "./components/TopBar";
import { MediaLibrary } from "./components/MediaLibrary";
import { VideoMonitor } from "./components/VideoMonitor";
import { InspectorPanel } from "./components/InspectorPanel";
import { TimelineDock } from "./components/TimelineDock";
import { useSseStream } from "./hooks/useSseStream";
import { MediaFolder, SceneItem, VideoItem } from "./types/studio";

const emptyScenes: SceneItem[] = [];

export function App() {
  const layout = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const adjust = () => {
      if (viewport.scale !== 1) return;
      layout.current?.style.setProperty("--app-height", viewport.height + "px");
      layout.current?.classList.toggle("typing", window.innerHeight - viewport.height > 120);
    };
    adjust();
    viewport.addEventListener("resize", adjust);
    return () => viewport.removeEventListener("resize", adjust);
  }, []);
  const { ask, modal } = useConfirmation();
  const dirty = useRef(false);
  const [draftVersion, resetDraft] = useState(0);
  const [finished, setFinished] = useState<VideoItem | null>(null);
  function guarded(action: () => void) {
    if (!dirty.current) return action();
    ask("Bạn có thay đổi chưa lưu. Bỏ các thay đổi này để tiếp tục?", "Bỏ thay đổi", () => {
      dirty.current = false;
      resetDraft((n) => n + 1);
      action();
    });
  }
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, []);
  const [aiStatus, setAiStatus] = useState<{
    state: "loading" | "ready" | "no_key" | "offline";
    model: string;
  }>({
    state: "loading",
    model: "gemini-3.5-flash-lite",
  });
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string>("all");
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(-1);
  const [inspectorMode, setInspectorMode] = useState<"create" | "edit">("create");
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [panel, setPanel] = useState<"library" | "inspector" | "timeline">("inspector");
  const [expanded, setExpanded] = useState(window.innerWidth >= 1280);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1280px)");
    const resize = () => setExpanded(wide.matches);
    wide.addEventListener("change", resize);
    return () => wide.removeEventListener("change", resize);
  }, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mediaDuration, setMediaDuration] = useState(0);
  const duration = mediaDuration || activeVideo?.duration || 0;
  const showInspector = (mode: "create" | "edit") => {
    setPanel("inspector");
    setInspectorMode(mode);
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchVideos = useCallback(async (autoSelect = false) => {
    try {
      const res = await fetch("/api/videos");
      if (!res.ok) throw new Error();
      const data = await res.json();
      const list: VideoItem[] = data.videos || [];
      setVideos(list);
      if (autoSelect && list.length > 0) {
        setActiveVideo((prev) => prev ?? list[0]);
      }
    } catch {
      setError("Không tải được danh sách video.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchFolders = useCallback(async () => {
    try {
      const res = await fetch("/api/folders");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setFolders(Array.isArray(data.folders) ? data.folders : []);
    } catch {
      setError("Không tải được thư mục.");
    }
  }, []);

  const refresh = useCallback(() => {
    setError("");
    setLoading(true);
    fetch("/api/status")
      .then((r) => {
        if (!r.ok) throw new Error("offline");
        return r.json();
      })
      .then((d) =>
        setAiStatus({
          state: d.geminiConfigured ? "ready" : "no_key",
          model: d.model || "gemini-3.5-flash-lite",
        }),
      )
      .catch(() => setAiStatus((s) => ({ ...s, state: "offline" })));
    fetchVideos(true);
    fetchFolders();
  }, [fetchVideos, fetchFolders]);

  useEffect(refresh, [refresh]);

  const save = async (url: string, options: RequestInit) => {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
    } catch {
      /* Network unavailable */
    }
    setError("Không lưu được thay đổi trong thư viện.");
    return null;
  };

  const handleCreateFolder = async (name: string) => {
    const res = await save("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res?.ok) {
      const data = await res.json();
      if (Array.isArray(data.folders)) setFolders(data.folders);
      if (data.folder?.id) setActiveFolderId(data.folder.id);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    const res = await save(`/api/folders/${encodeURIComponent(folderId)}`, { method: "DELETE" });
    if (res?.ok) {
      const data = await res.json();
      if (Array.isArray(data.folders)) setFolders(data.folders);
      if (activeFolderId === folderId) setActiveFolderId("all");
      fetchVideos(false);
    }
  };

  const handleMoveVideoFolder = async (videoId: string, folderId: string | null) => {
    const res = await save(`/api/videos/${encodeURIComponent(videoId)}/folder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderId }),
    });
    if (res?.ok) {
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, folderId } : v)));
      if (activeVideo?.id === videoId) setActiveVideo((v) => (v ? { ...v, folderId } : v));
    }
  };

  const handleVideoDone = useCallback(
    (video: VideoItem) => {
      dirty.current = false;
      resetDraft((n) => n + 1);
      setFinished(video);
      handleSelectVideo(video);
      fetchVideos(false);
    },
    [fetchVideos],
  );

  const { steps, isRunning, runSse, retry } = useSseStream(handleVideoDone);

  const scenes = activeVideo?.scenes ?? emptyScenes;

  useEffect(() => {
    setMediaDuration(0);
    setIsPlaying(false);
  }, [activeVideo?.mp4Url]);

  function handleSelectVideo(v: VideoItem) {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setActiveVideo(v);
    setSelectedSceneIdx(-1);
    setCurrentTime(0);
  }

  const libraryAction = async (id: string, action: "duplicate" | "rename", title?: string) => {
    const res = await save("/api/library-item", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, title }),
    });
    if (!res) return;
    const { video } = await res.json();
    if (action === "duplicate") setVideos((prev) => [video, ...prev]);
    else {
      setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, title: video.title } : v)));
      setActiveVideo((prev) => (prev?.id === id ? { ...prev, title: video.title } : prev));
    }
  };

  const handleEditFromLibrary = (v: VideoItem) => {
    handleSelectVideo(v);
    showInspector("edit");
  };

  const handleDeleteFromLibrary = async (v: VideoItem) => {
    const res = await save(`/api/videos/${encodeURIComponent(v.id)}`, { method: "DELETE" });
    if (!res?.ok) return;
    const next = videos.filter((item) => item.id !== v.id);
    setVideos(next);
    if (activeVideo?.id === v.id) {
      setActiveVideo(next[0] || null);
      setSelectedSceneIdx(-1);
      setCurrentTime(0);
    }
  };

  const selectScene = (idx: number, edit = false) => {
    const apply = () => {
      setSelectedSceneIdx(idx);
      if (edit) showInspector("edit");
      if (videoRef.current && idx >= 0) {
        videoRef.current.pause();
        videoRef.current.currentTime = scenes[idx].start;
      }
    };
    if (idx === selectedSceneIdx) apply();
    else guarded(apply);
  };
  const handleSeekScene = (idx: number, startSec: number) => {
    if (!dirty.current) setSelectedSceneIdx(idx);
    if (videoRef.current) {
      videoRef.current.currentTime = startSec;
      videoRef.current.play().catch(() => {});
    }
  };

  return (
    <div ref={layout} className="studio" data-panel={panel} data-expanded={expanded}>
      {modal}
      <TopBar
        aiStatus={aiStatus}
        activeVideo={activeVideo}
        expanded={expanded}
        toggle={() => setExpanded(!expanded)}
      />
      {error && (
        <div role="alert" className="notice">
          {error} <button onClick={refresh}>Tải lại</button>
          <button onClick={() => setError("")}>Đóng</button>
        </div>
      )}
      <nav className="mobileNav">
        <button aria-pressed={panel === "library"} onClick={() => setPanel("library")}>
          Thư viện
        </button>
        <button
          aria-pressed={panel === "inspector" && inspectorMode === "create"}
          onClick={() => showInspector("create")}
        >
          Tạo mới
        </button>
        <button
          aria-pressed={panel === "inspector" && inspectorMode === "edit"}
          onClick={() => showInspector("edit")}
        >
          Chỉnh sửa
        </button>
        <button aria-pressed={panel === "timeline"} onClick={() => setPanel("timeline")}>
          Timeline
        </button>
      </nav>
      <div className="workspace">
        <MediaLibrary
          ask={ask}
          onAction={libraryAction}
          busy={isRunning}
          loading={loading}
          failed={!!error}
          videos={videos}
          folders={folders}
          activeFolderId={activeFolderId}
          onSelectFolder={setActiveFolderId}
          onCreateFolder={handleCreateFolder}
          onDeleteFolder={handleDeleteFolder}
          onMoveVideoFolder={handleMoveVideoFolder}
          activeVideoId={activeVideo?.id || null}
          onSelect={(v) => guarded(() => handleSelectVideo(v))}
          onEdit={(v) => guarded(() => handleEditFromLibrary(v))}
          onDelete={(v) =>
            ask(
              "Xóa vĩnh viễn video “" +
                v.title +
                "”" +
                (v.id === activeVideo?.id && dirty.current ? " và các thay đổi chưa lưu" : "") +
                "?",
              "Xóa video",
              () => handleDeleteFromLibrary(v),
            )
          }
        />

        <VideoMonitor
          steps={steps}
          finished={finished?.id === activeVideo?.id ? finished : null}
          dismiss={() => setFinished(null)}
          onEdit={() => showInspector("edit")}
          onDuration={setMediaDuration}
          onCreate={() => {
            showInspector("create");
            requestAnimationFrame(() => document.getElementById("prompt")?.focus());
          }}
          videoRef={videoRef}
          activeVideo={activeVideo}
          scenes={scenes}
          currentTime={currentTime}
          duration={duration}
          isPlaying={isPlaying}
          isRunning={isRunning}
          onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
          onPlayStateChange={setIsPlaying}
          onConvertAspect={(targetAspect) => {
            setPanel("inspector");
            if (activeVideo)
              guarded(() => runSse("/api/convert-aspect", { id: activeVideo.id, targetAspect }));
          }}
        />

        <InspectorPanel
          dirty={dirty}
          draftVersion={draftVersion}
          aiReady={aiStatus.state === "ready"}
          retry={() => guarded(retry)}
          mode={inspectorMode}
          onModeChange={setInspectorMode}
          activeVideo={activeVideo}
          scenes={scenes}
          selectedSceneIdx={selectedSceneIdx}
          onSelectSceneIdx={(idx) => selectScene(idx)}
          steps={steps}
          isRunning={isRunning}
          onCreateVideo={(p) =>
            guarded(() =>
              runSse("/api/prompt-render", {
                ...p,
                folderId: activeFolderId !== "all" && activeFolderId !== "unassigned" ? activeFolderId : null,
              }),
            )
          }
          onEditVideo={(p) => runSse("/api/edit-video", p)}
          onRegenerateVoiceAll={(p) => guarded(() => runSse("/api/voiceover-all", p))}
        />
      </div>

      <TimelineDock
        src={activeVideo?.mp4Url}
        playing={isPlaying}
        onEdit={(idx) => selectScene(idx, true)}
        onScrub={(t) => {
          if (videoRef.current) videoRef.current.currentTime = t;
        }}
        scenes={scenes}
        duration={duration}
        currentTime={currentTime}
        hasVideo={!!activeVideo}
        selectedSceneIdx={selectedSceneIdx}
        onSeekScene={handleSeekScene}
      />
    </div>
  );
}
