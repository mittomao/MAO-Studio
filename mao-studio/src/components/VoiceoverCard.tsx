import { SpeakerVoices } from "../types/studio";
import { VoiceSample } from "./VoiceSample";
import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Mic } from "lucide-react";

export const englishPair: SpeakerVoices = { A: "en-US-AnaNeural", B: "en-US-AndrewNeural" };
export const vietnamesePair: SpeakerVoices = { A: "vi-VN-HoaiMyNeural", B: "vi-VN-NamMinhNeural" };
const VOICE_SHORT_NAMES: Record<string, string> = {
  "vi-VN-HoaiMyNeural": "Hoài My",
  "vi-VN-NamMinhNeural": "Nam Minh",
  "en-US-AnaNeural": "Ana",
  "en-US-AndrewNeural": "Andrew",
  "en-US-AriaNeural": "Aria",
  "en-US-GuyNeural": "Guy",
  "gemini:Kore": "Kore",
  "gemini:Puck": "Puck",
  "gemini:Aoede": "Aoede",
  "fpt:banmai": "Ban Mai",
  "fpt:lannhi": "Lan Nhi",
  "fpt:leminh": "Lê Minh",
  "fpt:minhquang": "Minh Quang",
  "fpt:myan": "Mỹ An",
};

interface VoiceoverCardProps {
  pair: SpeakerVoices | null;
  fixedPair: boolean;
  onPair: (pair: SpeakerVoices | null) => void;
  activeDialogue: boolean;
  editing: boolean;
  onSwitchToEdit: () => void;
  voiceId: string;
  onVoiceChange: (v: string) => void;
  speechRate: number;
  onRateChange: (r: number) => void;
  voiceEnabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  canGenerateAll: boolean;
  isRunning: boolean;
  onGenerateAll: () => void;
}

export function VoiceoverCard({
  pair,
  fixedPair,
  onPair,
  activeDialogue,
  editing,
  onSwitchToEdit,
  voiceId,
  onVoiceChange,
  speechRate,
  onRateChange,
  voiceEnabled,
  onToggleEnabled,
  canGenerateAll,
  isRunning,
  onGenerateAll,
}: VoiceoverCardProps) {
  const [open, setOpen] = useState(false);
  const english = (pair?.A ?? voiceId).startsWith("en");
  const editExisting = !editing && activeDialogue;
  const ratePct = ((speechRate - 0.75) / (1.4 - 0.75)) * 100;
  const shortVoice = VOICE_SHORT_NAMES[voiceId] || "Hoài My";

  return (
    <div className="rounded-xl border border-white/10 bg-[#12161f] p-3 shadow-inner">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
          <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="truncate text-[12px] font-bold text-slate-100">
            {pair ? "Hai nhân vật" : "Giọng đọc AI"}
          </span>
          {!open && (
            <span className="truncate font-mono text-[12px] text-emerald-300/90">
              {pair
                ? VOICE_SHORT_NAMES[pair.A] + " + " + VOICE_SHORT_NAMES[pair.B]
                : "· " + shortVoice + " " + speechRate.toFixed(2) + "x"}
            </span>
          )}
        </button>
        <button
          type="button"
          aria-label="Bật giọng đọc khi ghép"
          aria-pressed={voiceEnabled}
          onClick={() => onToggleEnabled(!voiceEnabled)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-slate-300"
        >
          <span
            className={`inline-flex h-4 w-4 items-center justify-center rounded border transition ${
              voiceEnabled
                ? "border-emerald-400 bg-emerald-500 text-[#05120d]"
                : "border-slate-600 bg-[#0b0e14] text-transparent"
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
          <span>{voiceEnabled ? "Bật" : "Tắt"}</span>
        </button>
      </div>

      {open && (
        <div className="voiceOptions">
          <button className="mobileOnly secondary" onClick={() => setOpen(false)}>
            Xong
          </button>
          {!fixedPair && (
            <div className="switcher mt-3">
              <button aria-pressed={!pair} onClick={() => onPair(null)}>
                Một giọng
              </button>
              <button aria-pressed={!!pair} onClick={() => onPair(english ? englishPair : vietnamesePair)}>
                Hai nhân vật
              </button>
            </div>
          )}
          {fixedPair ? (
            <p className="muted mt-3">Hội thoại tiếng Anh · Phụ đề tiếng Việt</p>
          ) : (
            <div className="switcher mt-3">
              <button
                aria-pressed={!english}
                onClick={() => (pair ? onPair(vietnamesePair) : onVoiceChange(vietnamesePair.A))}
              >
                Tiếng Việt
              </button>
              <button
                aria-pressed={english}
                onClick={() => (pair ? onPair(englishPair) : onVoiceChange("en-US-AriaNeural"))}
              >
                Tiếng Anh
              </button>
            </div>
          )}
          {pair ? (
            <div className="cast">
              {(["A", "B"] as const).map((role) => {
                const ids = english
                  ? role === "A"
                    ? [englishPair.A, "en-US-AriaNeural"]
                    : [englishPair.B, "en-US-GuyNeural"]
                  : [vietnamesePair[role]];
                const name = role === "A" ? "Luna" : "Milo";
                return (
                  <div key={role} className="castRow">
                    <div className="cluster">
                      <span className="badge">{role}</span>
                      <strong>{name}</strong>
                      <span className="muted">{role === "A" ? "Nữ · Bên trái" : "Nam · Bên phải"}</span>
                    </div>
                    <select
                      aria-label={"Giọng " + name}
                      className="field w-full"
                      value={pair[role]}
                      onChange={(e) => onPair({ ...pair, [role]: e.target.value })}
                    >
                      {ids.map((id) => (
                        <option key={id} value={id}>
                          {VOICE_SHORT_NAMES[id]} · {english ? "Anh Mỹ" : "Tiếng Việt"}
                        </option>
                      ))}
                    </select>
                    <VoiceSample
                      key={pair[role] + speechRate}
                      voiceId={pair[role]}
                      speechRate={speechRate}
                      character={name}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-3">
              <label className="mb-1 block text-[12px] font-medium text-slate-300">Giọng đọc</label>
              <select
                value={voiceId}
                onChange={(e) => onVoiceChange(e.target.value)}
                aria-label="Giọng đọc"
                className="h-8 w-full rounded-lg border border-white/10 bg-[#090c12] px-2.5 text-[12.5px] text-slate-100 focus:border-emerald-400 focus:outline-none"
              >
                <optgroup label="Edge Neural TTS (Miễn phí)">
                  <option value="vi-VN-HoaiMyNeural">Hoài My (Nữ VN · Tự nhiên)</option>
                  <option value="vi-VN-NamMinhNeural">Nam Minh (Nam VN · Trầm ấm)</option>
                  <option value="en-US-AriaNeural">Aria (Nữ US · Tự nhiên)</option>
                  <option value="en-US-GuyNeural">Guy (Nam US · Tự nhiên)</option>
                </optgroup>
                <optgroup label="Gemini · giọng thay thế">
                  <option value="gemini:Kore">Kore (Nữ · Gemini TTS)</option>
                  <option value="gemini:Puck">Puck (Nam · Gemini TTS)</option>
                  <option value="gemini:Aoede">Aoede (Truyền cảm · Gemini TTS)</option>
                </optgroup>
                <optgroup label="FPT · giọng thay thế">
                  <option value="fpt:banmai">Ban Mai (Nữ Bắc · FPT.AI)</option>
                  <option value="fpt:lannhi">Lan Nhi (Nữ Nam · FPT.AI)</option>
                  <option value="fpt:leminh">Lê Minh (Nam Bắc · FPT.AI)</option>
                  <option value="fpt:minhquang">Minh Quang (Nam Nam · FPT.AI)</option>
                  <option value="fpt:myan">Mỹ An (Nữ Trung · FPT.AI)</option>
                </optgroup>
              </select>
            </div>
          )}
          {/* Speed Slider */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-medium text-slate-300">Tốc độ đọc</span>
              <span className="font-mono font-semibold text-slate-200">{speechRate.toFixed(2)}x</span>
            </div>
            <div className="relative flex h-4 items-center focus-within:ring-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700/80">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${ratePct}%` }} />
              </div>
              <input
                type="range"
                min="0.75"
                max="1.40"
                step="0.01"
                value={speechRate}
                onChange={(e) => onRateChange(Number(e.target.value))}
                aria-label="Tốc độ đọc"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span
                className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                style={{ left: `${ratePct}%` }}
              />
            </div>
          </div>

          {!pair && <VoiceSample key={voiceId + speechRate} voiceId={voiceId} speechRate={speechRate} />}
          {/* Regenerate Voiceover All Button */}
          <button
            type="button"
            disabled={!canGenerateAll || isRunning}
            onClick={() => {
              setOpen(false);
              if (editExisting) onSwitchToEdit();
              else onGenerateAll();
            }}
            className="mt-3.5 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/10 text-[12px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Mic className="h-3.5 w-3.5" />
            <span>
              {editExisting
                ? "Chỉnh giọng video đang xem"
                : !voiceEnabled
                  ? "Tắt lời thoại toàn bộ cảnh"
                  : pair
                    ? "Ghép lại giọng Luna và Milo"
                    : "Tạo giọng đọc toàn bộ cảnh"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
