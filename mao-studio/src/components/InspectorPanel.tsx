import { useEffect, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Check, Circle, LayoutGrid, Loader2, Pencil, Play, Scissors, Sparkles, Target, XCircle } from "lucide-react";
import { SceneItem, StepItem, TemplateItem, VideoItem } from "../types/studio";
import { VoiceoverCard } from "./VoiceoverCard";
import { TemplatePickerModal } from "./TemplatePickerModal";

interface InspectorPanelProps {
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
    speechRate: number;
    voiceEnabled: boolean;
  }) => void;
  onEditVideo: (payload: {
    id: string;
    editPrompt: string;
    targetSceneIdx: number;
    quickHeading: string | null;
    quickText: string | null;
    quickPalette: string | null;
  }) => void;
  onRegenerateVoiceAll: (payload: {
    id: string;
    voiceLang: string;
    speechRate: number;
    voiceEnabled: boolean;
  }) => void;
}

const CREATE_CHIPS = [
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
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState("9:16");
  const [style, setStyle] = useState("auto");
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState("vi-VN-HoaiMyNeural");
  const [speechRate, setSpeechRate] = useState(1.02);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : { templates: [] }))
      .then((data) => {
        if (Array.isArray(data?.templates)) setTemplates(data.templates);
      })
      .catch(() => {});
  }, []);

  const selectedTemplate = templates.find((t) => t.id === style);

  const [editPrompt, setEditPrompt] = useState("");
  const [quickPalette, setQuickPalette] = useState("");
  const [quickHeading, setQuickHeading] = useState("");
  const [quickText, setQuickText] = useState("");

  useEffect(() => {
    if (selectedSceneIdx >= 0 && scenes[selectedSceneIdx]) {
      setQuickHeading(scenes[selectedSceneIdx].heading || "");
      setQuickText(scenes[selectedSceneIdx].text || "");
      setQuickPalette(scenes[selectedSceneIdx].palette || "");
    } else {
      setQuickPalette("");
    }
  }, [selectedSceneIdx, scenes]);

  const handleCreate = () => {
    if (!prompt.trim() || isRunning) return;
    onCreateVideo({ prompt: prompt.trim(), aspect, style, voiceLang, speechRate, voiceEnabled });
  };

  const handleEdit = () => {
    if (!activeVideo || isRunning) return;
    onEditVideo({
      id: activeVideo.id,
      editPrompt: editPrompt.trim(),
      targetSceneIdx: selectedSceneIdx,
      quickHeading: selectedSceneIdx >= 0 ? quickHeading : null,
      quickText: selectedSceneIdx >= 0 ? quickText : null,
      quickPalette: quickPalette || null,
    });
  };

  return (
    <div className="flex min-h-0 flex-row">
      {/* Slim Tool Strip */}
      <div
        aria-hidden="true"
        className="hidden w-[34px] shrink-0 flex-col items-center gap-2 border-l border-sky-400/15 bg-[#080b14]/90 py-2.5 lg:flex"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-cyan-400/45 bg-cyan-400/15 text-cyan-300">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500">
          <Scissors className="h-3.5 w-3.5" />
        </span>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500">
          <Target className="h-3.5 w-3.5" />
        </span>
      </div>

      {/* Right Inspector */}
      <aside
        aria-label="AI Prompt & Chỉnh sửa"
        className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-sky-400/15 bg-[#0b0f1b]/90 lg:w-[330px] lg:border-l lg:border-t-0"
      >
        <Tabs.Root value={mode} onValueChange={(v) => onModeChange(v as "create" | "edit")} className="flex flex-col">
          <Tabs.List className="grid grid-cols-2 gap-1.5 border-b border-sky-400/15 p-2">
            <Tabs.Trigger
              value="create"
              className="inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-sky-400/15 bg-[#080b14] text-[11.5px] font-semibold text-slate-400 data-[state=active]:border-cyan-400 data-[state=active]:bg-cyan-400/15 data-[state=active]:text-cyan-300"
            >
              <Sparkles className="h-3 w-3" />
              <span>Tạo mới</span>
            </Tabs.Trigger>
            <Tabs.Trigger
              value="edit"
              className="inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-sky-400/15 bg-[#080b14] text-[11.5px] font-semibold text-slate-400 data-[state=active]:border-cyan-400 data-[state=active]:bg-cyan-400/15 data-[state=active]:text-cyan-300"
            >
              <Pencil className="h-3 w-3" />
              <span>Sửa video này</span>
            </Tabs.Trigger>
          </Tabs.List>

          {/* Tab 1: Create New */}
          <Tabs.Content value="create" className="flex flex-col gap-2.5 p-3">
            <div className="rounded-lg border border-sky-400/20 bg-[#080b14] p-2.5 focus-within:border-cyan-400">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && handleCreate()}
                placeholder="Nhập yêu cầu tạo video cho AI... (VD: Tạo video rau củ quả chia sẻ mẹo vặt cuộc sống)"
                className="min-h-[76px] w-full resize-y bg-transparent text-[12.5px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <select
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value)}
                  aria-label="Tỷ lệ"
                  className="h-7 rounded border border-sky-400/15 bg-[#12182b] px-1.5 text-[11.5px] text-slate-200"
                >
                  <option value="9:16">9:16 (TikTok/Shorts)</option>
                  <option value="16:9">16:9 (YouTube)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  aria-label="Chọn phong cách từ 132 mẫu"
                  className="flex h-7 items-center justify-between gap-1.5 rounded border border-sky-400/20 bg-[#12182b] px-2 text-[11.5px] text-slate-200 transition hover:border-cyan-400 hover:text-cyan-200"
                >
                  <span className="truncate">
                    {selectedTemplate ? selectedTemplate.title : "Style: Tự động"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded bg-cyan-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                    <LayoutGrid className="h-2.5 w-2.5" />
                    {templates.length || 132}
                  </span>
                </button>
              </div>
              <TemplatePickerModal
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                templates={templates}
                selectedStyle={style}
                onSelect={setStyle}
              />
              <button
                type="button"
                disabled={isRunning}
                onClick={handleCreate}
                className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-cyan-400 to-purple-500 text-[12.5px] font-bold text-[#040711] shadow-[0_0_16px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-55"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Tạo Video AI</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CREATE_CHIPS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setPrompt(c.prompt)}
                  className="rounded-full border border-sky-400/15 bg-[#12182b] px-2.5 py-1 text-[11px] text-slate-400 hover:border-cyan-400 hover:text-cyan-300"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </Tabs.Content>

          {/* Tab 2: Edit Selected Video */}
          <Tabs.Content value="edit" className="flex flex-col gap-2.5 p-3">
            <div className="truncate text-[11.5px] font-semibold text-cyan-300">
              {activeVideo ? `Đang sửa: ${activeVideo.title}` : "Chưa chọn video nào"}
            </div>
            <div className="rounded-lg border border-sky-400/20 bg-[#080b14] p-2.5 focus-within:border-cyan-400">
              <textarea
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="Nhập lệnh sửa nhân vật, bối cảnh, màu sắc... (VD: Đổi nhân vật cảnh 2 thành đầu bếp, nền hoàng hôn ấm áp)"
                className="min-h-[64px] w-full resize-y bg-transparent text-[12.5px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <select
                  value={String(selectedSceneIdx)}
                  onChange={(e) => onSelectSceneIdx(Number(e.target.value))}
                  aria-label="Phạm vi sửa"
                  className="h-7 rounded border border-sky-400/15 bg-[#12182b] px-1.5 text-[11.5px] text-slate-200"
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
                  onChange={(e) => setQuickPalette(e.target.value)}
                  aria-label="Màu nền"
                  className="h-7 rounded border border-sky-400/15 bg-[#12182b] px-1.5 text-[11.5px] text-slate-200"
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
                    <label className="mb-0.5 block text-[10.5px] text-slate-400">Tiêu đề cảnh</label>
                    <input
                      value={quickHeading}
                      onChange={(e) => setQuickHeading(e.target.value)}
                      className="h-7 w-full rounded border border-sky-400/15 bg-[#12182b] px-2 text-[11.5px] text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10.5px] text-slate-400">
                      Lời thoại & Phụ đề (đổi sẽ tạo lại giọng)
                    </label>
                    <input
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      className="h-7 w-full rounded border border-sky-400/15 bg-[#12182b] px-2 text-[11.5px] text-slate-100"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isRunning || !activeVideo}
                onClick={handleEdit}
                className="mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-cyan-400 to-purple-500 text-[12.5px] font-bold text-[#040711] shadow-[0_0_16px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Lưu & Render lại MP4</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EDIT_CHIPS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setEditPrompt(c.prompt)}
                  className="rounded-full border border-sky-400/15 bg-[#12182b] px-2.5 py-1 text-[11px] text-slate-400 hover:border-cyan-400 hover:text-cyan-300"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </Tabs.Content>
        </Tabs.Root>

        {/* Dedicated Voiceover Card */}
        <div className="px-3 pb-2.5">
          <VoiceoverCard
            voiceId={voiceLang}
            onVoiceChange={setVoiceLang}
            speechRate={speechRate}
            onRateChange={setSpeechRate}
            voiceEnabled={voiceEnabled}
            onToggleEnabled={setVoiceEnabled}
            canGenerateAll={Boolean(activeVideo)}
            isRunning={isRunning}
            onGenerateAll={() =>
              activeVideo &&
              onRegenerateVoiceAll({
                id: activeVideo.id,
                voiceLang,
                speechRate,
                voiceEnabled,
              })
            }
          />
        </div>

        {/* Live 5-Step Agent Progress */}
        <div className="flex flex-col gap-1.5 px-3 pb-3">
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
                {s.status === "in_progress" && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />}
                {s.status === "failed" && <XCircle className="h-3.5 w-3.5 text-red-400" />}
                {s.status === "pending" && <Circle className="h-3.5 w-3.5 text-slate-500" />}
              </span>
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-slate-100">{s.title}</div>
                <div className="text-[10.5px] text-slate-400">{s.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
