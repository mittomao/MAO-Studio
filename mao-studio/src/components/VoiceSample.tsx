import { useState, useEffect, useRef } from "react";
import { Volume2 } from "lucide-react";
export function VoiceSample({
  voiceId,
  speechRate,
  character,
}: {
  voiceId: string;
  speechRate: number;
  character?: string;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => {
    const player = ref.current;
    return () => {
      job.current?.abort();
      if (player) {
        player.pause();
        URL.revokeObjectURL(player.src);
      }
    };
  }, []);
  async function listen() {
    const player = ref.current;
    if (!player) return;
    if (player.src) {
      player.currentTime = 0;
      await player.play().catch(() => setMessage("Hãy nhấn phát ở thanh âm thanh."));
      return;
    }
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voiceId, speechRate, dialogue: !!character }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      player.src = URL.createObjectURL(blob);
      player.hidden = false;
      const source = response.headers.get("X-Voice");
      setMessage(
        source?.endsWith("Neural")
          ? "Giọng phát thực tế · " + source
          : "Edge TTS chưa phản hồi. Đang nghe giọng dự phòng " + source + ".",
      );
      await player.play().catch(() => {});
    } catch {
      if (!controller.signal.aborted)
        setMessage("Không tạo được mẫu. Kiểm tra kết nối hoặc chọn giọng khác.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3">
      <button className="secondary w-full" disabled={busy} onClick={listen}>
        <Volume2 />
        {busy ? "Đang tạo mẫu…" : character ? "Nghe thử " + character : "Nghe thử giọng"}
      </button>
      {voiceId.includes(":") && <p className="muted">Cấu hình này đang dùng giọng Edge thay thế.</p>}
      <p className="muted" role="status">
        {message}
      </p>
      <audio
        ref={ref}
        onPlay={(e) => {
          e.currentTarget
            .closest(".voiceOptions")
            ?.querySelectorAll("audio")
            .forEach((other) => {
              if (other !== e.currentTarget) other.pause();
            });
        }}
        hidden
        controls
        className="w-full h-10"
      />
    </div>
  );
}
