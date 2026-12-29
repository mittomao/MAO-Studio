import { useEffect, useRef, useState } from "react";
import { CircleHelp, X } from "lucide-react";
import { useStored } from "../hooks/useStored";

export type Ask = (message: string, action: string, accept: () => void) => void;
export function useConfirmation() {
  const [request, setRequest] = useState<{ message: string; action: string; accept: () => void } | null>(
    null,
  );
  const ref = useRef<HTMLDialogElement>(null);
  const ask: Ask = (message, action, accept) => {
    setRequest({ message, action, accept });
    ref.current?.showModal();
  };
  const modal = (
    <dialog className="actions" aria-label="Xác nhận" ref={ref}>
      <div className="stack">
        <strong>{request?.message}</strong>
        <button className="secondary" onClick={() => ref.current?.close()}>
          Hủy
        </button>
        <button
          className="secondary danger"
          onClick={() => {
            ref.current?.close();
            request?.accept();
          }}
        >
          {request?.action}
        </button>
      </div>
    </dialog>
  );
  return { ask, modal };
}

export function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  const [seen, setSeen] = useStored("started", false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key === "?" &&
        !document.querySelector("dialog[open]") &&
        !(e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]"))
      )
        ref.current?.showModal();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <button className="icon" title="Hướng dẫn và phím tắt (?)" onClick={() => ref.current?.showModal()}>
        <CircleHelp />
      </button>
      {!seen && (
        <div className="welcome cluster">
          <span>
            <strong>Bắt đầu nhanh</strong>　1. Nhập ý tưởng　2. Chọn mẫu và giọng　3. Tạo video
          </span>
          <button title="Bỏ qua" className="icon" onClick={() => setSeen(true)}>
            <X />
          </button>
        </div>
      )}
      <dialog ref={ref} className="actions" aria-label="Hướng dẫn">
        <div className="stack">
          <strong>Tạo video đầu tiên</strong>
          <p>1. Tại Tạo mới, nhập chủ đề và người xem. Bạn có thể nhờ Gemini cải thiện mô tả.</p>
          <p>2. Chọn tỷ lệ, mở ảnh mẫu để xem chuyển động và nghe thử giọng đọc.</p>
          <p>3. Chọn Tạo video AI. Khi hoàn tất, xem lại và tải MP4 ở thanh trên.</p>
          <strong>Phím tắt</strong>
          <p>
            Space　Phát hoặc tạm dừng
            <br />← / →　Tua 5 giây
            <br />[ / ]　Cảnh trước hoặc sau
            <br />⌘ / Ctrl + Enter　Tạo từ ô mô tả
            <br />
            ?　Mở hướng dẫn
          </p>
          <p>Nhấp đúp vào cảnh trên timeline để chỉnh sửa. Kéo trên thước thời gian để tua.</p>
          <button
            className="primary"
            onClick={() => {
              setSeen(true);
              ref.current?.close();
            }}
          >
            Đã hiểu
          </button>
        </div>
      </dialog>
    </>
  );
}
