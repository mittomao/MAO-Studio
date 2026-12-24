import { Check, Mic } from "lucide-react";

interface VoiceoverCardProps {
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
  const ratePct = ((speechRate - 0.75) / (1.4 - 0.75)) * 100;

  return (
    <div className="rounded-xl border border-white/10 bg-[#12161f] p-3.5 shadow-inner">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic className="h-4 w-4 text-emerald-400" />
          <span className="text-[12.5px] font-bold text-slate-100">Giọng đọc AI (Voiceover)</span>
        </div>
        <button
          type="button"
          onClick={() => onToggleEnabled(!voiceEnabled)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] text-slate-300"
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
          <span>Bật khi ghép</span>
        </button>
      </div>

      {/* Voice Select */}
      <div className="mt-3">
        <label className="mb-1 block text-[11px] font-medium text-slate-400">Giọng đọc</label>
        <select
          value={voiceId}
          onChange={(e) => onVoiceChange(e.target.value)}
          aria-label="Giọng đọc"
          className="h-8 w-full rounded-lg border border-white/10 bg-[#090c12] px-2.5 text-[12px] text-slate-100 focus:border-emerald-400 focus:outline-none"
        >
          <optgroup label="Edge Neural TTS (Miễn phí)">
            <option value="vi-VN-HoaiMyNeural">Hoài My (Nữ VN · Tự nhiên)</option>
            <option value="vi-VN-NamMinhNeural">Nam Minh (Nam VN · Trầm ấm)</option>
            <option value="en-US-AriaNeural">Aria (Nữ US · Tự nhiên)</option>
            <option value="en-US-GuyNeural">Guy (Nam US · Tự nhiên)</option>
          </optgroup>
          <optgroup label="Gemini TTS (Dùng GEMINI_API_KEY)">
            <option value="gemini:Kore">Kore (Nữ · Gemini TTS)</option>
            <option value="gemini:Puck">Puck (Nam · Gemini TTS)</option>
            <option value="gemini:Aoede">Aoede (Truyền cảm · Gemini TTS)</option>
          </optgroup>
          <optgroup label="FPT.AI TTS v5 (Cần FPT_API_KEY)">
            <option value="fpt:banmai">Ban Mai (Nữ Bắc · FPT.AI)</option>
            <option value="fpt:lannhi">Lan Nhi (Nữ Nam · FPT.AI)</option>
            <option value="fpt:leminh">Lê Minh (Nam Bắc · FPT.AI)</option>
            <option value="fpt:minhquang">Minh Quang (Nam Nam · FPT.AI)</option>
            <option value="fpt:myan">Mỹ An (Nữ Trung · FPT.AI)</option>
          </optgroup>
        </select>
      </div>

      {/* Speed Slider */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-400">Tốc độ đọc</span>
          <span className="font-mono font-semibold text-slate-200">{speechRate.toFixed(2)}x</span>
        </div>
        <div className="relative flex h-4 items-center">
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

      {/* Regenerate Voiceover All Button */}
      <button
        type="button"
        disabled={!canGenerateAll || isRunning}
        onClick={onGenerateAll}
        className="mt-3.5 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/10 text-[12px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Mic className="h-3.5 w-3.5" />
        <span>Tạo giọng đọc toàn bộ cảnh</span>
      </button>
    </div>
  );
}
