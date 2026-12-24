import { useMemo, useState } from "react";
import { Check, Search, Sparkles, X } from "lucide-react";
import { TemplateItem } from "../types/studio";

interface TemplatePickerModalProps {
  open: boolean;
  onClose: () => void;
  templates: TemplateItem[];
  selectedStyle: string;
  onSelect: (styleId: string) => void;
}

export function TemplatePickerModal({
  open,
  onClose,
  templates,
  selectedStyle,
  onSelect,
}: TemplatePickerModalProps) {
  const [query, setQuery] = useState("");
  const [activeStation, setActiveStation] = useState("all");

  const stations = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of templates) {
      if (!map.has(t.station)) map.set(t.station, t.stationTitle);
    }
    return [{ id: "all", label: `Tất cả (${templates.length})` }].concat(
      Array.from(map.entries()).map(([id, label]) => ({ id, label })),
    );
  }, [templates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((t) => {
      if (activeStation !== "all" && t.station !== activeStation) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.stationTitle.toLowerCase().includes(q) ||
        t.bestFor.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [templates, activeStation, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thư viện 132 mẫu phong cách video"
    >
      <div
        className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-cyan-400/25 bg-[#090d1a] shadow-[0_0_40px_rgba(34,211,238,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-sky-400/15 bg-[#0b1020] px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <h2 className="text-[13.5px] font-bold text-slate-100">
              Chọn khung Template mẫu ({templates.length} mẫu)
            </h2>
            <span className="rounded bg-cyan-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
              Khung màu & Bố cục sẵn
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-sky-400/10 bg-[#0c1224] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên, chủ đề (TikTok, 3D, map, SaaS, minimalist...)"
                className="h-8 w-full rounded-md border border-sky-400/20 bg-[#12182b] pl-8 pr-3 text-[12px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onSelect("auto");
                onClose();
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[11.5px] font-semibold transition ${
                selectedStyle === "auto"
                  ? "border-cyan-400 bg-cyan-400/15 text-cyan-300"
                  : "border-sky-400/20 bg-[#12182b] text-slate-300 hover:border-cyan-400/50"
              }`}
            >
              {selectedStyle === "auto" && <Check className="h-3.5 w-3.5" />}
              <span>Tự động (AI tự chọn)</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {stations.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStation(st.id)}
                className={`rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition ${
                  activeStation === st.id
                    ? "border-cyan-400 bg-cyan-400/15 text-cyan-300"
                    : "border-sky-400/15 bg-[#12182b] text-slate-400 hover:border-sky-400/35 hover:text-slate-200"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => {
            const active = selectedStyle === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onSelect(tpl.id);
                  onClose();
                }}
                className={`group flex flex-col justify-between rounded-lg border p-3 text-left transition ${
                  active
                    ? "border-cyan-400 bg-cyan-400/10 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                    : "border-sky-400/15 bg-[#0f1629] hover:border-cyan-400/50 hover:bg-[#131c33]"
                }`}
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-cyan-400/90">
                      #{String(tpl.order).padStart(2, "0")} · {tpl.stationTitle}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" />}
                  </div>
                  <div className="text-[12.5px] font-bold text-slate-100 group-hover:text-cyan-200">
                    {tpl.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                    {tpl.tagline}
                  </p>
                </div>

                <div className="mt-2.5 space-y-1.5 pt-2 border-t border-sky-400/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" title={`Bảng màu: ${tpl.palette.join(", ")}`}>
                      {tpl.palette.map((hex) => (
                        <span
                          key={hex}
                          className="h-3.5 w-3.5 rounded-sm border border-white/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="rounded bg-[#12182b] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-400">
                      {tpl.bgm}
                    </span>
                  </div>
                  {tpl.bestFor[0] && (
                    <div className="truncate text-[10px] text-slate-500">
                      Phù hợp: {tpl.bestFor[0]}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-10 text-center text-[12px] text-slate-500">
              Không tìm thấy template phù hợp với "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
