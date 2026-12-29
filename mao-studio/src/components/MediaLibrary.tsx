import { useRef, useMemo, useState } from "react";
import {
  Ellipsis,
  Heart,
  Copy,
  List,
  LayoutGrid,
  Library,
  Film,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { MediaFolder, VideoItem } from "../types/studio";

import { useStored } from "../hooks/useStored";
import { Ask } from "./Dialogs";
type QuickFilter = "all" | "9:16" | "16:9" | "bilingual";

interface MediaLibraryProps {
  ask: Ask;
  busy: boolean;
  onAction: (id: string, action: "rename" | "duplicate", title?: string) => void;
  loading: boolean;
  failed: boolean;
  videos: VideoItem[];
  folders: MediaFolder[];
  activeFolderId: string;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (name: string) => Promise<void> | void;
  onDeleteFolder: (folderId: string) => Promise<void> | void;
  onMoveVideoFolder: (videoId: string, folderId: string | null) => Promise<void> | void;
  activeVideoId: string | null;
  onSelect: (video: VideoItem) => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (video: VideoItem) => void;
}

const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "9:16", label: "9:16 Dọc" },
  { id: "16:9", label: "16:9 Ngang" },
  { id: "bilingual", label: "Song ngữ" },
];

export function MediaLibrary({
  ask,
  busy,
  onAction,
  loading,
  failed,
  videos,
  folders,
  activeFolderId,
  onSelectFolder,
  onCreateFolder,
  onDeleteFolder,
  onMoveVideoFolder,
  activeVideoId,
  onSelect,
  onEdit,
  onDelete,
}: MediaLibraryProps) {
  const [favorites, setFavorites] = useStored<string[]>("favorites", []);
  const [list, setList] = useStored("list", false);
  const [liked, setLiked] = useState(false);
  const [sort, setSort] = useState("date");
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [treeOpen, setTreeOpen] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(6);

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = { all: videos.length, unassigned: 0 };
    for (const f of folders) counts[f.id] = 0;
    for (const v of videos) {
      if (v.folderId && counts[v.folderId] !== undefined) {
        counts[v.folderId]++;
      } else {
        counts.unassigned++;
      }
    }
    return counts;
  }, [videos, folders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos
      .filter((v) => {
        if (liked && !favorites.includes(v.id)) return false;
        if (activeFolderId === "unassigned") {
          if (v.folderId) return false;
        } else if (activeFolderId !== "all") {
          if (v.folderId !== activeFolderId) return false;
        }
        if (quickFilter === "9:16" && v.aspect !== "9:16") return false;
        if (quickFilter === "16:9" && v.aspect !== "16:9") return false;
        if (quickFilter === "bilingual" && v.style !== "bilingual-shadowing-reel") return false;
        if (q && !(v.title || v.id).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) =>
        sort === "title"
          ? a.title.localeCompare(b.title, "vi")
          : sort === "duration"
            ? b.duration - a.duration
            : String(b.createdAt).localeCompare(String(a.createdAt)),
      );
  }, [videos, activeFolderId, quickFilter, search, favorites, liked, sort]);

  const shown = search.trim() ? filtered : filtered.slice(0, visibleLimit);
  const remaining = filtered.length - shown.length;

  const submitNewFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    await onCreateFolder(name);
    setNewFolderName("");
    setCreating(false);
  };

  const dialog = useRef<HTMLDialogElement>(null);
  const [menuId, setMenuId] = useState("");
  const item = videos.find((v) => v.id === menuId);

  return (
    <aside aria-label="Thư viện" className="library">
      <div className="panelHeader">
        <Library />
        Thư viện <span className="badge">{videos.length}</span>
        <button
          className="icon ml-auto heart"
          title="Chỉ xem video yêu thích"
          aria-pressed={liked}
          onClick={() => setLiked(!liked)}
        >
          <Heart />
        </button>
        <button className="icon" title={list ? "Dạng lưới" : "Dạng danh sách"} onClick={() => setList(!list)}>
          {list ? <LayoutGrid /> : <List />}
        </button>
      </div>
      <div className="stack">
        <div className="searchBox">
          <Search />
          <input
            type="search"
            aria-label="Tìm video"
            placeholder="Tìm video…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filters">
          {QUICK_FILTERS.map((f) => (
            <button key={f.id} aria-pressed={quickFilter === f.id} onClick={() => setQuickFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="cluster">
          <button className="folder flex-1" aria-expanded={treeOpen} onClick={() => setTreeOpen(!treeOpen)}>
            {treeOpen ? <ChevronDown /> : <ChevronRight />}Thư mục
          </button>
          <button
            className="icon"
            title="Tạo thư mục"
            onClick={() => {
              setCreating(!creating);
              setTreeOpen(true);
            }}
          >
            {creating ? <X /> : <FolderPlus />}
          </button>
        </div>
        {creating && (
          <div className="cluster">
            <input
              autoFocus
              className="field min-w-0 flex-1"
              value={newFolderName}
              placeholder="Tên thư mục"
              onKeyDown={(e) => e.key === "Enter" && submitNewFolder()}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
            <button className="secondary" onClick={submitNewFolder}>
              Tạo
            </button>
          </div>
        )}
        {treeOpen && (
          <div className="folders">
            {[
              { id: "all", name: "Tất cả video", color: "" },
              ...folders,
              ...(folders.length ? [{ id: "unassigned", name: "Chưa phân loại", color: "" }] : []),
            ].map((f) => (
              <div className="cluster" key={f.id}>
                <button
                  className="folder flex-1 min-w-0"
                  aria-pressed={activeFolderId === f.id}
                  onClick={() => onSelectFolder(f.id)}
                >
                  <Folder style={{ color: f.color }} />
                  <span className="truncate">{f.name}</span>
                  <span className="ml-auto">{folderCounts[f.id]}</span>
                </button>
                {f.id !== "all" && f.id !== "unassigned" && (
                  <button
                    className="icon danger"
                    title={"Xóa thư mục " + f.name}
                    onClick={() =>
                      ask("Xóa thư mục " + f.name + "? Video sẽ được giữ lại.", "Xóa thư mục", () =>
                        onDeleteFolder(f.id),
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="sorting cluster">
        <span>{filtered.length} video</span>
        <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="date">Mới nhất</option>
          <option value="title">Tên A–Z</option>
          <option value="duration">Dài nhất</option>
        </select>
      </div>
      <div className={"mediaGrid" + (list ? " asList" : "")}>
        {!shown.length && (
          <p className="col-span-full muted text-center" role="status">
            {loading
              ? "Đang tải video…"
              : failed
                ? "Thư viện chưa khả dụng."
                : videos.length
                  ? "Không có video phù hợp."
                  : "Chưa có video nào."}
          </p>
        )}
        {shown.map((v) => (
          <article key={v.id}>
            <button
              className="card"
              title={v.title || v.id}
              aria-pressed={activeVideoId === v.id}
              onClick={() => onSelect(v)}
            >
              <span className="thumb">
                {v.posterUrl ? <img src={v.posterUrl} loading="lazy" alt="" /> : <Film />}
                <span>
                  {v.aspect} · {v.duration ? Math.floor(v.duration) + "s" : "MP4"}
                </span>
              </span>
              <span className="block truncate p-2">{v.title || v.id}</span>
            </button>
            <button
              className="icon more"
              title={"Tùy chọn " + (v.title || v.id)}
              onClick={() => {
                setTitle(v.title);
                setMenuId(v.id);
                dialog.current?.showModal();
              }}
            >
              <Ellipsis />
            </button>
          </article>
        ))}
        {remaining > 0 && (
          <button className="secondary col-span-full" onClick={() => setVisibleLimit((n) => n + 6)}>
            Xem thêm ({remaining})
          </button>
        )}
      </div>
      <dialog
        className="actions"
        ref={dialog}
        aria-label="Tùy chọn video"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {item && (
          <div className="stack">
            <div className="cluster">
              <strong className="truncate">{item.title || item.id}</strong>
              <button className="icon ml-auto" title="Đóng" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
            <button
              className="secondary"
              onClick={() => {
                dialog.current?.close();
                onEdit(item);
              }}
            >
              <Pencil />
              Chỉnh sửa video
            </button>
            <button
              className="secondary heart"
              aria-pressed={favorites.includes(item.id)}
              onClick={() =>
                setFavorites((old) =>
                  old.includes(item.id) ? old.filter((id) => id !== item.id) : [item.id, ...old],
                )
              }
            >
              <Heart />
              {favorites.includes(item.id) ? "Bỏ yêu thích" : "Yêu thích"}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                dialog.current?.close();
                onAction(item.id, "duplicate");
              }}
            >
              <Copy />
              Nhân bản video
            </button>
            <form
              className="cluster"
              onSubmit={(e) => {
                e.preventDefault();
                dialog.current?.close();
                onAction(item.id, "rename", title.trim());
              }}
            >
              <input
                className="field flex-1 min-w-0"
                aria-label="Tên video"
                value={title}
                maxLength={160}
                onChange={(e) => setTitle(e.target.value)}
              />
              <button className="secondary" disabled={busy || !title.trim() || title.trim() === item.title}>
                Đổi tên
              </button>
            </form>
            {!!folders.length && (
              <label>
                Chuyển thư mục
                <select
                  className="field w-full mt-2"
                  value={item.folderId || ""}
                  onChange={(e) => {
                    onMoveVideoFolder(item.id, e.target.value || null);
                    dialog.current?.close();
                  }}
                >
                  <option value="">Chưa phân loại</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              disabled={busy}
              className="secondary danger"
              onClick={() => {
                dialog.current?.close();
                onDelete(item);
              }}
            >
              <Trash2 />
              Xóa video
            </button>
          </div>
        )}
      </dialog>
    </aside>
  );
}
