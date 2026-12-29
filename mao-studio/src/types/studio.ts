export type SpeakerVoices = { A: string; B: string };
export interface SceneItem {
  speaker?: "A" | "B";
  voice?: string;
  viText?: string;
  start: number;
  end: number;
  heading: string;
  text: string;
  mood?: string;
  palette?: string;
}

export interface MediaFolder {
  id: string;
  name: string;
  color: string;
}

export interface VideoItem {
  speakerVoices?: SpeakerVoices | null;
  speechRate?: number;
  voiceEnabled?: boolean;
  voiceLang?: string;
  id: string;
  title: string;
  aspect: string;
  style?: string;
  folderId?: string | null;
  duration: number;
  createdAt?: string;
  updatedAt?: string;
  mp4Url: string;
  posterUrl?: string;
  scenes?: SceneItem[];
}

export type StepStatus = "pending" | "in_progress" | "done" | "failed";

export interface StepItem {
  id: string;
  title: string;
  status: StepStatus;
  detail: string;
}

export interface TemplateItem {
  id: string;
  order: number;
  station: string;
  stationTitle: string;
  title: string;
  tagline: string;
  palette: string[];
  bgm: string;
  bestFor: string[];
  duration: number;
  supports: string[];
}

export const DEFAULT_STEPS: StepItem[] = [
  { id: "script", title: "Phân tích yêu cầu & Lập kịch bản", status: "pending", detail: "Chờ lệnh từ bạn" },
  { id: "tts", title: "Tạo giọng đọc & Căn chỉnh phụ đề", status: "pending", detail: "Chờ kịch bản" },
  { id: "scene", title: "Vẽ minh họa Canvas & Vision QA", status: "pending", detail: "Chờ giọng đọc" },
  { id: "audio", title: "Trộn nhạc nền & SFX -14 LUFS", status: "pending", detail: "Chờ scene" },
  { id: "render", title: "Render video MP4 1080p", status: "pending", detail: "Chờ âm thanh" },
];
