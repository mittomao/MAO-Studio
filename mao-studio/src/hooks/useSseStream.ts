import { useCallback, useState } from "react";
import { DEFAULT_STEPS, StepItem, VideoItem } from "../types/studio";

export function useSseStream(onVideoDone: (video: VideoItem) => void) {
  const [steps, setSteps] = useState<StepItem[]>(DEFAULT_STEPS);
  const [isRunning, setIsRunning] = useState(false);

  const runSse = useCallback(
    async (endpoint: string, payload: Record<string, unknown>) => {
      setIsRunning(true);
      if (endpoint === "/api/convert-aspect") {
        setSteps(
          DEFAULT_STEPS.map((s) =>
            s.id === "render"
              ? { ...s, status: "in_progress", detail: "Đang render lại MP4 với tỷ lệ mới..." }
              : { ...s, status: "done", detail: "Đã có sẵn — bỏ qua" },
          ),
        );
      } else {
        setSteps(DEFAULT_STEPS.map((s) => ({ ...s })));
      }

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok || !res.body) {
          const msg = await res.text().catch(() => res.statusText);
          throw new Error(`HTTP ${res.status}: ${msg}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() || "";

          for (const block of blocks) {
            const evMatch = block.match(/^event:\s*(.+)$/m);
            const dataMatch = block.match(/^data:\s*(.+)$/m);
            if (!evMatch || !dataMatch) continue;
            const ev = evMatch[1].trim();
            const data = JSON.parse(dataMatch[1]);

            if (ev === "step") {
              setSteps((prev) =>
                prev.map((s) =>
                  s.id === data.step ? { ...s, status: data.status, detail: data.detail || "" } : s
                )
              );
            } else if (ev === "done") {
              onVideoDone(data as VideoItem);
            } else if (ev === "error") {
              setSteps((prev) => {
                const idx = prev.findIndex((s) => s.status === "in_progress");
                const targetIdx = idx >= 0 ? idx : 0;
                return prev.map((s, i) =>
                  i === targetIdx ? { ...s, status: "failed", detail: data.error || "Có lỗi xảy ra" } : s
                );
              });
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSteps((prev) => {
          const idx = prev.findIndex((s) => s.status === "in_progress");
          const targetIdx = idx >= 0 ? idx : 0;
          return prev.map((s, i) => (i === targetIdx ? { ...s, status: "failed", detail: msg } : s));
        });
      } finally {
        setIsRunning(false);
      }
    },
    [onVideoDone]
  );

  return { steps, isRunning, runSse };
}
