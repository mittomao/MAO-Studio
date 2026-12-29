import { useState, useEffect } from "react";
import { SceneItem } from "../types/studio";

// Use one muted decoder, independent of the user's playback position.
export function useSceneFrames(src: string | undefined, scenes: SceneItem[]) {
  const [frames, setFrames] = useState<string[]>([]);
  useEffect(() => {
    setFrames([]);
    if (!src || !scenes.length) return;
    const video = document.createElement("video");
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    video.muted = true;
    video.preload = "metadata";
    video.playsInline = true;
    let i = 0;
    function advance() {
      const scene = scenes[i];
      if (!scene || scene.start >= video.duration) return;
      video.currentTime = Math.min(scene.start + (scene.end - scene.start) * 0.35, video.duration - 0.01);
    }
    video.onloadedmetadata = advance;
    video.onseeked = () => {
      const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
      const w = video.videoWidth * scale,
        h = video.videoHeight * scale;
      ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      const image = canvas.toDataURL("image/jpeg", 0.75);
      setFrames((prev) => [...prev, image]);
      i++;
      advance();
    };
    video.src = src;
    return () => {
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [src, scenes]);
  return frames;
}
