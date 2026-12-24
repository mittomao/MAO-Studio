import { useState } from "react";
import { Image as ImageIcon, Layers, Music, Pencil, Search, Trash2, Type } from "lucide-react";
import { VideoItem } from "../types/studio";

interface MediaLibraryProps {
  videos: VideoItem[];
  activeVideoId: string | null;
  onSelect: (video: VideoItem) => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
}

export function MediaLibrary({ videos, activeVideoId, onSelect, onEdit, onDelete }: MediaLibraryProps) {
  const [search, setSearch] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(6);

  const q = search.trim().toLowerCase();
  const filtered = q ? videos.filter((v) => (v.title || v.id).toLowerCase().includes(q)) : videos;
  const shown = q ? filtered : filtered.slice(0, visibleLimit);
  const remaining = filtered.length - shown.length;

  return (
    <div className="flex min-h-0 flex-col lg:flex-row">
      {/* Left Neon Icon Rail */}
      <nav
        aria-label="Danh mục"
        className="hidden w-[42px] shrink-0 flex-col items-center gap-2 border-r border-sky-400/15 bg-[#080b14]/90 py-2.5 lg:flex"
      >
        <button
          type="button"
          title="Thư viện Media"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-cyan-400/45 bg-cyan-400/15 text-cyan-300 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Âm thanh"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:text-slate-200"
        >
          <Music className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Chữ & Phụ đề"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:text-slate-200"
        >
          <Type className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Lớp cảnh"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:text-slate-200"
        >
          <Layers className="h-3.5 w-3.5" />
        </button>
      </nav>

      {/* 2-Column Media Grid */}
      <aside
        aria-label="Thư viện Media"
        className="flex w-full shrink-0 flex-col border-b border-sky-400/15 bg-[#0b0f1b]/90 lg:w-[252px] lg:border-b-0 lg:border-r"
      >
        <div className="flex items-center justify-between border-b border-sky-400/15 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <span>Thư viện Media</span>
          <span className="text-cyan-300">{filtered.length}</span>
        </div>

        <div className="relative px-2.5 pt-2">
          <Search className="pointer-events-none absolute left-4.5 top-4 h-3.5 w-3.5 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm video..."
            aria-label="Tìm kiếm video"
            className="h-7 w-full rounded-md border border-sky-400/15 bg-[#080b14] pl-7 pr-2 text-[11.5px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="grid max-h-[260px] flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-2.5 lg:max-h-none">
          {!shown.length && (
            <div className="col-span-2 py-4 text-center text-[11.5px] text-slate-500">
              {videos.length ? "Không có video phù hợp." : "Chưa có video nào."}
            </div>
          )}
          {shown.map((v) => {
            const isActive = v.id === activeVideoId;
            return (
              <div
                key={v.id}
                onClick={() => onSelect(v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && onSelect(v)}
                className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-md border bg-[#080b14] text-left transition ${
                  isActive
                    ? "border-cyan-400 shadow-[0_0_12px_rgba(0,229,255,0.28)]"
                    : "border-sky-400/15 hover:border-purple-400/60"
                }`}
              >
                {v.posterUrl ? (
                  <img
                    src={v.posterUrl}
                    alt={v.title}
                    className="block h-[66px] w-full bg-[#04060b] object-cover"
                  />
                ) : (
                  <div className="h-[66px] w-full bg-[#04060b]" />
                )}
                <div className="absolute left-1 top-1 flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    title="Sửa video này"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(v);
                    }}
                    className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#05070e]/85 text-cyan-300 hover:bg-cyan-400 hover:text-[#040711]"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    title="Xóa video"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(v);
                    }}
                    className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#05070e]/85 text-red-400 hover:bg-red-500 hover:text-white"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
                <span className="absolute right-1 top-1 rounded bg-[#05070e]/85 px-1 py-0.5 text-[9.5px] font-bold text-cyan-300">
                  {v.duration ? `${Math.round(v.duration)}s` : "MP4"}
                </span>
                <div className="px-1.5 py-1">
                  <div className="truncate text-[10.5px] font-medium text-slate-200">{v.title || v.id}</div>
                </div>
              </div>
            );
          })}

          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 6)}
              className="col-span-2 mt-0.5 h-7 rounded-md border border-dashed border-sky-400/45 bg-cyan-400/5 text-[11.5px] font-semibold text-cyan-300 transition hover:bg-cyan-400/15"
            >
              Xem thêm (+{remaining} video)
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
