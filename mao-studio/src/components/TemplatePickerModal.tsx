import { useEffect, useRef, useState } from "react";
import { Heart, Play, X, Check, ArrowLeft, Sparkles } from "lucide-react";
import { TemplateItem } from "../types/studio";
import { useStored } from "../hooks/useStored";

const groups = [
  "Sản phẩm và ứng dụng",
  "Video ngắn",
  "AI và công nghệ",
  "Phim tài liệu",
  "Tài chính và bản đồ",
  "Khoa học và 3D",
  "Học tập và sách",
  "Sáng tạo và thương hiệu",
];
const labels = [
  "Ra mắt laptop titan|Giao diện kính không gian|Ứng dụng di động|Thanh lệnh tìm kiếm|Thành phố lập trình|Lưới thuyết trình|Ngày ra mắt|Trước và sau|So sánh gói dịch vụ|Cột mốc doanh thu",
  "Chữ theo nhịp|Phân tích trò chuyện|Tổng kết năm|Châm biếm hài hước|Đố vui 5 giây|Hóa đơn chi tiết|Thử thách 30 ngày|Trích dẫn sách|Mở đầu 3 giây|Người que tối giản|Đồ họa phẳng",
  "Mạng tác nhân AI|So sánh mã nguồn|Cửa sổ dòng lệnh|Ma trận toán học 3D|Hạ tầng đám mây|Mô phỏng thuật toán|Vật lý 3D|Áp phích dữ liệu|Cuộc đua biểu đồ|Truyện ngụ ngôn|Tự động hóa nội dung|Thủ công và AI|Nội dung đa kênh|Xếp hạng hiệu quả|Chi phí phần mềm|AI đám mây và cục bộ|Công cụ sáng tạo|Cấu tạo vi mạch",
  "Đế chế công nghệ|Bản đồ địa hình|Bảng chứng cứ|Dòng thời gian vụ trộm|Thăng trầm nhà sáng tạo|Hộp đen máy bay|Hiện trường 3D|Sự sụp đổ của Ponzi|Mực đen và đỏ|Cấu tạo máy bay|Kế hoạch bằng giấy cắt|Hồ sơ bí ẩn|Chiến dịch lịch sử|Bí ẩn đêm tối",
  "Cáp biển và vệ tinh|Địa chính trị 3D|Lãi kép|Kinh tế vĩ mô|Sơ đồ dòng tiền|Sức mua và lạm phát|Bản đồ địa hình tối|Mở rộng thị trường|Bản đồ chiến thuật|Câu chuyện tài sản|Mạng lưới tàu điện|Radar hải quân|Biên chế quân đội|Sơ đồ pháo đài|Đoàn tàu hộ tống|Bản đồ chính trị|Dòng thời gian đế chế|Đường biên giới|Đố vui địa lý|Biên niên sử quốc gia|Nhân vật lịch sử|Văn minh cổ đại|Sơ đồ nghị viện|Hải trình hạm đội|Lịch sử tài chính|Kinh tế màu pastel|So sánh tượng đài|Bản đồ giấy da|Diễn biến mặt trận|Thay đổi biên giới|Lịch sử truyện tranh",
  "Hố đen tương đối tính|Cấu tạo máy tính|Vũ trụ đồ họa phẳng|Giải phẫu tế bào|So sánh quy mô đô thị|Đường dẫn thần kinh|Minh họa vector|Phân tích đua xe|Kiến trúc di sản|Mô cơ thể 3D|Đền cổ 3D|Khám phá hành tinh|Thế giới vi mô|Quỹ đạo và va chạm|Mô phỏng tiến hóa|Xây dựng 3D|Cơ điện 3D|Quy mô vũ trụ|Dược lý trên bảng|Mặt cắt kỹ thuật|Sơ đồ lực|Hạ tầng đô thị|Phác thảo kết cấu|Quy trình công nghiệp|Kỹ thuật hàng hải|Giải phẫu 3D|Tuần hoàn máu|Y khoa và sinh nở|Du hành vũ trụ|Hệ thống tàu tương lai|Mô hình tàu xoay|So sánh kích thước 3D|Mô phỏng quỹ đạo|Hiệu ứng domino",
  "Năng suất và đòn bẩy|Người que trên máy tính|Tư duy tối giản|Hỏi đáp lịch sử|Lịch sử bảng phấn|Bản đồ kiến thức|Logic người que|Cắt dán cổ điển|Sóng ánh kim|Chữ lưới Thụy Sĩ|Giao diện nhiễu kỹ thuật|Kính lỏng và chữ có chân|Truyện tranh giấy cắt|Chiến thuật thể thao|Hội thoại tiếng Anh hai giọng",
]
  .join("|")
  .split("|");
export const templateName = (t: TemplateItem) => labels[t.order - 1] || t.title;
const group = (t: TemplateItem) => groups[parseInt(t.station) - 1] || t.stationTitle;
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
interface Props {
  open: boolean;
  onClose: () => void;
  templates: TemplateItem[];
  selectedStyle: string;
  onSelect: (style: string) => void;
  prompt: string;
  aspect: string;
}
export function TemplatePickerModal({
  open,
  onClose,
  templates,
  selectedStyle,
  onSelect,
  prompt,
  aspect,
}: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [favorites, setFavorites] = useStored<string[]>("styles", []);
  const [recent, setRecent] = useStored<string[]>("recent", []);
  const [preview, setPreview] = useState<TemplateItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    node.showModal();
    node.querySelector("input")?.focus();
    return () => node.close();
  }, [open]);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [query, category]);
  if (!open) return null;
  const tokens =
    fold(prompt)
      .match(/[a-z0-9]{2,}/g)
      ?.filter(
        (w) =>
          ![
            "tao",
            "moi",
            "cho",
            "cua",
            "mot",
            "video",
            "hay",
            "ve",
            "voi",
            "nhung",
            "trong",
            "nguoi",
          ].includes(w),
      ) || [];
  const words = new Set(tokens);
  const ranks = new Map(
    templates.map((t) => [
      t.id,
      fold(templateName(t) + " " + group(t) + " " + t.title)
        .split(/[^a-z0-9]+/)
        .filter((w) => words.has(w)).length,
    ]),
  );
  const score = (t: TemplateItem) => ranks.get(t.id) || 0;
  const filtered = templates.filter(
    (t) =>
      (category === "all" ||
        category === group(t) ||
        (category === "liked" && favorites.includes(t.id)) ||
        (category === "recent" && recent.includes(t.id))) &&
      fold(
        [group(t), templateName(t), t.title, t.id, t.tagline, t.stationTitle, ...t.bestFor].join(" "),
      ).includes(fold(query.trim())),
  );
  if (category === "recent") filtered.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
  else if (tokens.length) filtered.sort((a, b) => score(b) - score(a));
  function choose(id: string) {
    if (id !== "auto") setRecent((old) => [id, ...old.filter((v) => v !== id)].slice(0, 12));
    onSelect(id);
    setPreview(null);
    onClose();
  }
  return (
    <dialog
      ref={dialog}
      className="picker"
      aria-label="Thư viện phong cách"
      onCancel={(e) => {
        if (preview) {
          e.preventDefault();
          setPreview(null);
        } else onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) {
          setPreview(null);
          onClose();
        }
      }}
    >
      <div className="gallery">
        <div className="cluster">
          <strong>Phong cách video</strong>
          <span className="badge">{templates.length} mẫu</span>
          <button
            title="Đóng"
            className="icon ml-auto"
            onClick={() => {
              setPreview(null);
              onClose();
            }}
          >
            <X />
          </button>
        </div>
        {preview ? (
          <>
            <div className="cluster">
              <button className="icon" title="Quay lại" onClick={() => setPreview(null)}>
                <ArrowLeft />
              </button>
              {templateName(preview)}
            </div>
            <iframe
              title="Chuyển động mẫu"
              src={"/styles/" + preview.id + "/demo/index.html?hud=0&aspect=" + encodeURIComponent(aspect)}
              style={{ aspectRatio: aspect.replace(":", "/") }}
            />
            <button className="primary" onClick={() => choose(preview.id)}>
              Áp dụng phong cách
            </button>
          </>
        ) : (
          <>
            <div className="searchStyles">
              <input
                className="field min-w-0"
                aria-label="Tìm mẫu"
                placeholder="Tìm chủ đề, phong cách…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select
                aria-label="Nhóm phong cách"
                className="field min-w-0"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">Tất cả chủ đề</option>
                <option value="liked">Yêu thích</option>
                <option value="recent">Đã chọn gần đây</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              <button className="secondary" onClick={() => choose("auto")}>
                <Sparkles />
                AI tự chọn
              </button>
            </div>
            <div ref={list} className="styleGrid">
              {filtered.map((t, i) => (
                <article key={t.id} className={selectedStyle === t.id ? "chosen" : ""}>
                  <button
                    className="styleThumb"
                    title={"Xem chuyển động · " + templateName(t)}
                    onClick={() => setPreview(t)}
                  >
                    <img loading="lazy" src={"/assets/templates/" + t.id + ".jpg"} alt={t.title} />
                    <Play />
                  </button>
                  <div className="cluster">
                    <button
                      className="styleName"
                      title={t.title}
                      onClick={() => choose(t.id)}
                      aria-pressed={selectedStyle === t.id}
                    >
                      <span className="muted">
                        {category === "all" && i < 3 && score(t) > 0 ? "Gợi ý cho bạn" : group(t)}
                      </span>
                      <strong>
                        {selectedStyle === t.id && <Check />}
                        {templateName(t)}
                      </strong>
                    </button>
                    <button
                      className="icon heart"
                      aria-pressed={favorites.includes(t.id)}
                      title="Yêu thích"
                      onClick={() =>
                        setFavorites((v) => (v.includes(t.id) ? v.filter((x) => x !== t.id) : [t.id, ...v]))
                      }
                    >
                      <Heart />
                    </button>
                  </div>
                </article>
              ))}
              {!filtered.length && <p className="col-span-full muted">Không tìm thấy mẫu phù hợp.</p>}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
