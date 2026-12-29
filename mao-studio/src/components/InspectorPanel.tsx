import { useEffect, useState, useRef, RefObject } from "react";

import {
  Check,
  Undo2,
  Redo2,
  ChevronLeft,
  Circle,
  LayoutGrid,
  Loader2,
  Pencil,
  RectangleHorizontal,
  RectangleVertical,
  ChevronRight,
  Sparkles,
  XCircle,
} from "lucide-react";
import { SpeakerVoices, SceneItem, StepItem, TemplateItem, VideoItem } from "../types/studio";
import { VoiceoverCard, englishPair, vietnamesePair } from "./VoiceoverCard";
import { useStored } from "../hooks/useStored";
import { TemplatePickerModal, templateName } from "./TemplatePickerModal";

interface InspectorPanelProps {
  dirty: RefObject<boolean>;
  draftVersion: number;
  aiReady: boolean;
  retry: () => void;
  mode: "create" | "edit";
  onModeChange: (m: "create" | "edit") => void;
  activeVideo: VideoItem | null;
  scenes: SceneItem[];
  selectedSceneIdx: number;
  onSelectSceneIdx: (idx: number) => void;
  steps: StepItem[];
  isRunning: boolean;
  onCreateVideo: (payload: {
    prompt: string;
    aspect: string;
    style: string;
    voiceLang: string;
    speakerVoices: SpeakerVoices | null;
    speechRate: number;
    voiceEnabled: boolean;
  }) => void;
  onEditVideo: (payload: {
    id: string;
    editPrompt: string;
    targetSceneIdx: number;
    quickSpeaker: "A" | "B" | null;
    voiceLang?: string;
    speakerVoices: SpeakerVoices | null;
    quickHeading: string | null;
    quickText: string | null;
    quickPalette: string | null;
  }) => void;
  onRegenerateVoiceAll: (payload: {
    id: string;
    voiceLang: string;
    speakerVoices: SpeakerVoices | null;
    speechRate: number;
    voiceEnabled: boolean;
  }) => void;
}

const CREATE_CHIPS = [
  {
    label: "Học Tiếng Anh (2 giọng)",
    prompt: "Hội thoại tiếng Anh cho người mới bắt đầu về chủ đề trời sắp mưa và đàn kiến",
    style: "bilingual-shadowing-reel",
  },
  { label: "Rau củ quả", prompt: "Tạo video rau củ quả chia sẻ mẹo vặt cuộc sống" },
  { label: "Điện thoại TikTok", prompt: "Chiếc điện thoại phàn nàn vì chủ nhân nghiện TikTok" },
  { label: "Trái Đất dừng quay", prompt: "Nếu Trái Đất dừng quay trong 1 giây?" },
];

const EDIT_CHIPS = [
  { label: "Nền hoàng hôn ấm", prompt: "Đổi toàn bộ bối cảnh sang hoàng hôn ấm áp với ánh nắng vàng" },
  { label: "Đeo kính & mũ", prompt: "Thêm nhân vật đeo kính râm và đội mũ vui nhộn hơn" },
  { label: "Màu tươi sáng hơn", prompt: "Làm màu sắc tươi sáng, rực rỡ và nhiều chi tiết trang trí hơn" },
];

export function InspectorPanel({
  dirty,
  draftVersion,
  aiReady,
  retry,
  mode,
  onModeChange,
  activeVideo,
  scenes,
  selectedSceneIdx,
  onSelectSceneIdx,
  steps,
  isRunning,
  onCreateVideo,
  onEditVideo,
  onRegenerateVoiceAll,
}: InspectorPanelProps) {
  const [prompt, setPrompt] = useStored("prompt", "");
  const [improving, setImproving] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [notice, setNotice] = useState("");
  const [previous, setPrevious] = useState("");
  const options = useRef<HTMLDivElement>(null);
  async function improve() {
    setImproving(true);
    setNotice("");
    setSuggestion("");
    try {
      const res = await fetch("/api/improve-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspect }),
        signal: AbortSignal.timeout(45000),
      });
      if (res.status === 404) {
        setNotice("Máy chủ Studio chưa có API cải thiện mô tả. Hãy khởi động lại Studio bằng npm run dev.");
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.ok && typeof data?.prompt === "string" && data.prompt.trim()) {
        setSuggestion(data.prompt);
      } else {
        setNotice(
          typeof data?.error === "string"
            ? data.error
            : `Phản hồi không hợp lệ từ máy chủ Studio (HTTP ${res.status}). Hãy kiểm tra máy chủ và thử lại.`,
        );
      }
    } catch (error) {
      setNotice(
        error instanceof Error && error.name === "TimeoutError"
          ? "Yêu cầu cải thiện mô tả quá 45 giây. Vui lòng thử lại."
          : "Không kết nối được với máy chủ Studio. Mô tả ban đầu vẫn được giữ lại.",
      );
    } finally {
      setImproving(false);
    }
  }
  const [aspect, setAspect] = useStored("aspect", "9:16");
  const [style, setStyle] = useStored("style", "auto");
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useStored("voice", "vi-VN-HoaiMyNeural");
  const [speechRate, setSpeechRate] = useStored("speed", 1.02);
  const [voiceEnabled, setVoiceEnabled] = useStored("voiceEnabled", true);

  const [templateError, setTemplateError] = useState(false);
  const loadTemplates = () => {
    setTemplateError(false);
    fetch("/api/templates")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data?.templates)) setTemplates(data.templates);
      })
      .catch(() => setTemplateError(true));
  };
  useEffect(loadTemplates, []);

  const selectedTemplate = templates.find((t) => t.id === style);

  const create = mode === "create";
  const bilingual = activeVideo?.style === "bilingual-shadowing-reel" || scenes.some((s) => s.viText);
  const fixedPair = create ? style === "bilingual-shadowing-reel" : bilingual;
  const [twoVoices, setTwoVoices] = useStored("twoVoices", false);
  const [newEnglish, setNewEnglish] = useStored("englishPair", englishPair);
  const [editingPair, setEditingPair] = useState<SpeakerVoices | null>(null);
  useEffect(() => {
    setEditingPair(activeVideo?.speakerVoices ?? (bilingual ? englishPair : null));
  }, [activeVideo?.id, activeVideo?.speakerVoices, bilingual]);
  const pair = create
    ? fixedPair
      ? newEnglish
      : twoVoices
        ? voiceLang.startsWith("en")
          ? newEnglish
          : vietnamesePair
        : null
    : editingPair;
  function choosePair(value: SpeakerVoices | null) {
    if (!create) {
      setEditingPair(value);
      return;
    }
    if (!fixedPair) setTwoVoices(!!value);
    if (value?.A.startsWith("en")) setNewEnglish(value);
    if (value && !fixedPair) setVoiceLang(value.A);
  }
  const [editSpeed, setEditSpeed] = useState(1.02);
  const [editEnabled, setEditEnabled] = useState(true);
  useEffect(() => {
    setEditSpeed(activeVideo?.speechRate ?? 1.02);
    setEditEnabled(activeVideo?.voiceEnabled ?? true);
  }, [activeVideo?.id, activeVideo?.speechRate, activeVideo?.voiceEnabled]);
  const scene = scenes[selectedSceneIdx];
  const initial = {
    editPrompt: "",
    quickPalette: scene?.palette || "",
    quickHeading: scene?.heading || "",
    quickText: scene?.text || "",
    quickSpeaker: scene?.speaker ?? (selectedSceneIdx % 2 === 0 ? ("A" as const) : ("B" as const)),
  };
  const [history, setHistory] = useState([initial]);
  const [cursor, setCursor] = useState(0);
  const draft = history[cursor];
  const { editPrompt, quickPalette, quickHeading, quickText } = draft;
  const changed = Object.keys(initial).some(
    (key) => draft[key as keyof typeof draft] !== initial[key as keyof typeof initial],
  );
  useEffect(() => {
    dirty.current = changed;
  }, [changed, dirty]);
  function change(patch: Partial<typeof draft>) {
    const next = [...history.slice(0, cursor + 1), { ...draft, ...patch }].slice(-80);
    setHistory(next);
    setCursor(next.length - 1);
  }
  function reset() {
    setHistory([initial]);
    setCursor(0);
    dirty.current = false;
  }
  useEffect(reset, [selectedSceneIdx, scenes, draftVersion, activeVideo?.id]);
  useEffect(() => {
    options.current?.scrollTo(0, 0);
  }, [mode, selectedSceneIdx, activeVideo?.id]);

  const handleCreate = () => {
    if (!prompt.trim() || isRunning) return;
    onCreateVideo({
      prompt: prompt.trim(),
      aspect,
      style,
      voiceLang: pair?.A ?? voiceLang,
      speakerVoices: pair,
      speechRate,
      voiceEnabled,
    });
  };

  const handleEdit = () => {
    if (!activeVideo || isRunning) return;
    onEditVideo({
      id: activeVideo.id,
      editPrompt: editPrompt.trim(),
      targetSceneIdx: selectedSceneIdx,
      quickSpeaker: pair && scene ? draft.quickSpeaker : null,
      voiceLang: !pair && activeVideo.speakerVoices ? voiceLang : undefined,
      speakerVoices: pair,
      quickHeading: selectedSceneIdx >= 0 ? quickHeading : null,
      quickText: selectedSceneIdx >= 0 ? quickText : null,
      quickPalette: quickPalette || null,
    });
  };

  const blockedEdit = !!editPrompt.trim() && !aiReady;
  const failed = steps.some((s) => s.status === "failed");
  const progress = steps.find((s) => s.status === "in_progress");
  return (
    <aside className="inspector" aria-label="Tạo và chỉnh sửa video">
      <div className="switcher desktop">
        <button aria-pressed={create} onClick={() => onModeChange("create")}>
          <Sparkles />
          Tạo mới
        </button>
        <button aria-pressed={!create} onClick={() => onModeChange("edit")}>
          <Pencil />
          Chỉnh sửa
        </button>
      </div>
      <div className="options stack" ref={options} inert={isRunning && mode === "edit"}>
        {create ? (
          <>
            <div>
              <label className="caption" htmlFor="prompt">
                Mô tả video
              </label>
              <textarea
                id="prompt"
                className="field w-full"
                rows={4}
                maxLength={12000}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleCreate();
                }}
                placeholder="Bạn muốn kể câu chuyện gì? Mô tả chủ đề, nhân vật và bối cảnh…"
              />
              <div className="promptTools cluster">
                {previous && (
                  <button
                    className="icon"
                    title="Khôi phục mô tả trước"
                    onClick={() => {
                      setPrompt(previous);
                      setPrevious("");
                    }}
                  >
                    <Undo2 />
                  </button>
                )}
                <button
                  className="assist ml-auto"
                  disabled={improving || !prompt.trim()}
                  onClick={improve}
                  title="Gửi mô tả đến Gemini để đề xuất phiên bản mới"
                >
                  <Sparkles />
                  {improving ? "Đang viết…" : "Cải thiện mô tả"}
                </button>
              </div>
              {notice && (
                <p role="alert" className="danger">
                  {notice}
                </p>
              )}
              {suggestion && (
                <div className="suggestion stack">
                  <strong>Gợi ý từ Gemini</strong>
                  <p>{suggestion}</p>
                  <div className="cluster">
                    <button className="secondary" onClick={() => setSuggestion("")}>
                      Bỏ qua
                    </button>
                    <button
                      className="secondary"
                      onClick={() => {
                        setPrevious(prompt);
                        setPrompt(suggestion);
                        setSuggestion("");
                      }}
                    >
                      Dùng gợi ý
                    </button>
                  </div>
                </div>
              )}
              <div className="chips">
                {CREATE_CHIPS.map((c) => (
                  <button
                    key={c.label}
                    title={c.prompt}
                    onClick={() => {
                      setPrevious(prompt);
                      setPrompt(c.prompt);
                      setSuggestion("");
                      if (c.style) setStyle(c.style);
                      else if (style === "bilingual-shadowing-reel") setStyle("auto");
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="caption">Tỷ lệ khung hình</h3>
              <div className="switcher">
                <button aria-pressed={aspect === "9:16"} onClick={() => setAspect("9:16")}>
                  <RectangleVertical />
                  <span>
                    Dọc 9:16<small>TikTok · Reels</small>
                  </span>
                </button>
                <button aria-pressed={aspect === "16:9"} onClick={() => setAspect("16:9")}>
                  <RectangleHorizontal />
                  <span>
                    Ngang 16:9<small>YouTube</small>
                  </span>
                </button>
              </div>
            </div>
            <div>
              <h3 className="caption">
                Phong cách <span className="muted">{templates.length} mẫu</span>
              </h3>
              <button className="secondary w-full" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
                {selectedTemplate ? (
                  <img
                    src={"/assets/templates/" + selectedTemplate.id + ".jpg"}
                    className="chosenPreview"
                    alt=""
                  />
                ) : (
                  <LayoutGrid />
                )}
                <span className="truncate">
                  {selectedTemplate ? templateName(selectedTemplate) : "AI tự chọn"}
                </span>
                <span className="flex ml-auto">
                  {selectedTemplate?.palette.slice(0, 5).map((color, i) => (
                    <span key={i} style={{ backgroundColor: color, width: 10, height: 16 }} />
                  ))}
                </span>
                <ChevronRight />
              </button>
              {templateError && (
                <button className="danger" onClick={loadTemplates}>
                  Lỗi tải mẫu · Thử lại
                </button>
              )}
              <TemplatePickerModal
                prompt={prompt}
                aspect={aspect}
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                templates={templates}
                selectedStyle={style}
                onSelect={setStyle}
              />
            </div>
          </>
        ) : activeVideo ? (
          <>
            <div className="cluster">
              <strong className="truncate">{activeVideo.title}</strong>
              <button
                className="icon ml-auto"
                disabled={!cursor}
                title="Hoàn tác"
                onClick={() => setCursor(cursor - 1)}
              >
                <Undo2 />
              </button>
              <button
                className="icon"
                disabled={cursor === history.length - 1}
                title="Làm lại"
                onClick={() => setCursor(cursor + 1)}
              >
                <Redo2 />
              </button>
            </div>
            <div className="cluster">
              <span className="scope">
                {scene ? "Cảnh " + (selectedSceneIdx + 1) + " / " + scenes.length : "Toàn bộ video"}
              </span>
              <button
                className="icon ml-auto"
                title="Sửa cảnh trước"
                disabled={selectedSceneIdx <= 0}
                onClick={() => onSelectSceneIdx(selectedSceneIdx - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                title="Sửa cảnh tiếp theo"
                disabled={selectedSceneIdx >= scenes.length - 1}
                onClick={() => onSelectSceneIdx(selectedSceneIdx + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div>
              {pair && scene && (
                <div className="mb-3">
                  <label className="caption">Nhân vật đang nói</label>
                  <div className="switcher">
                    {(["A", "B"] as const).map((role) => (
                      <button
                        key={role}
                        aria-pressed={draft.quickSpeaker === role}
                        onClick={() => change({ quickSpeaker: role })}
                      >
                        {role === "A" ? "Luna · Nữ" : "Milo · Nam"}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <textarea
                rows={4}
                aria-label="Yêu cầu chỉnh sửa"
                value={editPrompt}
                onChange={(e) => change({ editPrompt: e.target.value })}
                placeholder="Nhập lệnh sửa nhân vật, bối cảnh, màu sắc... (VD: Đổi nhân vật cảnh 2 thành đầu bếp, nền hoàng hôn ấm áp)"
                className="field w-full min-w-0"
              />
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <select
                  value={String(selectedSceneIdx)}
                  onChange={(e) => onSelectSceneIdx(Number(e.target.value))}
                  aria-label="Phạm vi sửa"
                  className="field w-full min-w-0"
                >
                  <option value="-1">Phạm vi: Toàn video</option>
                  {scenes.map((sc, i) => (
                    <option key={i} value={String(i)}>
                      Cảnh {i + 1}: {(sc.heading || "").slice(0, 18)}
                    </option>
                  ))}
                </select>
                <select
                  value={quickPalette}
                  onChange={(e) => change({ quickPalette: e.target.value })}
                  aria-label="Màu nền"
                  className="field w-full min-w-0"
                >
                  <option value="">Màu nền: Giữ nguyên</option>
                  <option value="slate">Xanh xám (Slate)</option>
                  <option value="sunset">Hoàng hôn (Sunset)</option>
                  <option value="dark">Đêm tối (Dark)</option>
                  <option value="crimson">Đỏ kịch tính (Crimson)</option>
                </select>
              </div>

              {selectedSceneIdx >= 0 && (
                <div className="mt-2 space-y-1.5">
                  <div>
                    <label className="mb-0.5 block text-[12px] text-slate-400">Tiêu đề cảnh</label>
                    <input
                      aria-label="Tiêu đề cảnh"
                      value={quickHeading}
                      onChange={(e) => change({ quickHeading: e.target.value })}
                      className="field w-full min-w-0"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[12px] text-slate-400">
                      Lời thoại & Phụ đề (đổi sẽ tạo lại giọng)
                    </label>
                    <textarea
                      rows={4}
                      aria-label="Lời thoại"
                      value={quickText}
                      onChange={(e) => change({ quickText: e.target.value })}
                      className="field w-full min-w-0"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="chips">
              {EDIT_CHIPS.map((c) => (
                <button key={c.label} onClick={() => change({ editPrompt: c.prompt })}>
                  {c.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">Chọn video từ thư viện để chỉnh sửa.</p>
        )}
        <div>
          <VoiceoverCard
            pair={pair}
            fixedPair={fixedPair}
            onPair={choosePair}
            editing={!create}
            activeDialogue={!!(bilingual || activeVideo?.speakerVoices)}
            onSwitchToEdit={() => onModeChange("edit")}
            voiceId={voiceLang}
            onVoiceChange={setVoiceLang}
            speechRate={create ? speechRate : editSpeed}
            onRateChange={create ? setSpeechRate : setEditSpeed}
            voiceEnabled={create ? voiceEnabled : editEnabled}
            onToggleEnabled={create ? setVoiceEnabled : setEditEnabled}
            canGenerateAll={Boolean(activeVideo)}
            isRunning={isRunning}
            onGenerateAll={() =>
              activeVideo &&
              onRegenerateVoiceAll({
                id: activeVideo.id,
                voiceLang: pair?.A ?? voiceLang,
                speakerVoices: pair,
                speechRate: create ? speechRate : editSpeed,
                voiceEnabled: create ? voiceEnabled : editEnabled,
              })
            }
          />
        </div>
      </div>
      <div className="footer">
        {(isRunning || steps.some((s) => s.status !== "pending")) && (
          <details className="progress" open={failed}>
            <summary aria-live="polite">
              {failed
                ? "Không hoàn tất · Xem lỗi"
                : isRunning
                  ? progress?.title || "Đang xử lý…"
                  : "Đã hoàn tất"}
            </summary>
            <div className="space-y-1 py-2">
              {steps.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-start gap-2 rounded-md border px-2.5 py-1.5 ${
                    s.status === "in_progress"
                      ? "border-cyan-400 bg-cyan-400/10"
                      : s.status === "done"
                        ? "border-emerald-500/40 bg-[#080b14]"
                        : s.status === "failed"
                          ? "border-red-500/55 bg-[#080b14]"
                          : "border-sky-400/15 bg-[#080b14]"
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {s.status === "done" && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                    {s.status === "in_progress" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                    )}
                    {s.status === "failed" && <XCircle className="h-3.5 w-3.5 text-red-400" />}
                    {s.status === "pending" && <Circle className="h-3.5 w-3.5 text-slate-500" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-slate-100">{s.title}</div>
                    <div className="text-[12px] text-slate-400">{s.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
        {failed && (
          <p role="alert" className="hint">
            {/mất kết nối|fetch/i.test(steps.find((s) => s.status === "failed")?.detail || "")
              ? "Kiểm tra thư viện trước khi thử lại để tránh tạo bản trùng."
              : "Kiểm tra kết nối và cấu hình dịch vụ, sau đó thử lại."}
          </p>
        )}
        {failed && (
          <button className="secondary w-full mb-2" disabled={isRunning} onClick={retry}>
            Thử lại yêu cầu trước
          </button>
        )}
        {!isRunning && !failed && (
          <div className="hint">
            {create ? (
              !prompt.trim() ? (
                "Nhập mô tả hoặc chọn gợi ý để bắt đầu."
              ) : !aiReady ? (
                "Chưa có AI · Có thể tạo bản mẫu."
              ) : (
                "Bản nháp lưu trên thiết bị này."
              )
            ) : blockedEdit ? (
              "Cần kết nối Gemini để sửa bằng mô tả."
            ) : !scenes.length ? (
              "Video chưa có dữ liệu cảnh."
            ) : scene && (!quickHeading.trim() || !quickText.trim()) ? (
              "Nhập đủ tiêu đề và lời thoại."
            ) : changed ? (
              <>
                <span>Chưa lưu · Sẽ dựng lại MP4</span>
                <button onClick={reset}>Hủy thay đổi</button>
              </>
            ) : (
              "Chỉnh nội dung hoặc màu nền để lưu."
            )}
          </div>
        )}
        <button
          className="primary w-full"
          disabled={
            isRunning ||
            (create
              ? !prompt.trim()
              : !activeVideo ||
                !changed ||
                blockedEdit ||
                !scenes.length ||
                (scene && (!quickHeading.trim() || !quickText.trim())))
          }
          onClick={create ? handleCreate : handleEdit}
        >
          {isRunning ? <Loader2 className="animate-spin" /> : create ? <Sparkles /> : <Pencil />}
          {isRunning ? "Đang xử lý…" : create ? "Tạo video AI" : "Lưu và dựng lại MP4"}
        </button>
      </div>
    </aside>
  );
}
