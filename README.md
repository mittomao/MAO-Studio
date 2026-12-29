# MAO STUDIO

Studio tạo và chỉnh sửa video giải thích / short-form (16:9 & 9:16) bằng mã nguồn Canvas 2D / Three.js kết hợp AI Prompt (Gemini API), giọng đọc tiếng Việt Edge Neural TTS và hậu kỳ âm thanh chuẩn `-14 LUFS`.

---

## Cấu trúc dự án

```text
Video AI/
├── mao-studio/              # Mã nguồn Web Studio & Engine render video
│   ├── src/                 # Frontend (React 19, Vite, TypeScript, Tailwind CSS v4)
│   ├── core/                # Backend server, Gemini agent, TTS, FFmpeg mixer, Playwright render
│   ├── styles/              # 132 template phong cách chia theo 8 danh mục (INDEX.md)
│   ├── skills/              # Skill explainer-video cho AI Agent
│   ├── .env.example         # Mẫu biến môi trường (GEMINI_API_KEY, GEMINI_MODEL)
│   └── package.json
├── .agents/                 # Rules & Skills kết nối cho AI Agent
│   ├── rules/vietnamese-tts-voiceover.md
│   └── skills/explainer-video
└── projects/                # Thư mục lưu video tạo qua AI prompt (không push lên Git)
```

---

## Tính năng chính

- **Tạo video bằng AI Prompt**: Nhập 1 yêu cầu duy nhất, tự động lập kịch bản, tạo giọng đọc, vẽ minh họa Canvas 2D từng cảnh, trộn nhạc nền `-14 LUFS` và xuất MP4 1080p.
- **132 Template mẫu**: Tìm kiếm và lọc nhanh theo 8 nhóm danh mục để áp bảng màu, phong cách đồ họa và nhạc nền gợi ý ngay từ đầu.
- **Sửa video trực tiếp**: Chỉnh sửa theo AI Prompt hoặc chỉnh nhanh từng cảnh (tiêu đề, lời thoại, bảng màu).
- **Giọng đọc tiếng Việt tự nhiên**: Hỗ trợ Edge Neural TTS (`Hoài My`, `Nam Minh`), điều chỉnh tốc độ `0.75x – 1.4x` và tạo lại giọng đọc toàn bộ cảnh.
- **Chuyển tỷ lệ nhanh (`9:16` ↔ `16:9`)**: Chỉ chạy lại bước render MP4 cuối, giữ nguyên kịch bản và âm thanh đã có.

---

## Yêu cầu môi trường

- **Node.js** (khuyên dùng v20+)
- **Python 3** (trong `mao-studio/.venv` đã cài `edge-tts`, `numpy`, `pillow`, `scipy`)
- **FFmpeg** (có sẵn trong `PATH`, ví dụ `/opt/homebrew/bin/ffmpeg` trên macOS)

---

## Cài đặt & Chạy Studio

```bash
cd mao-studio
npm install
cp .env.example .env
```

Mở `mao-studio/.env` và cập nhật `GEMINI_API_KEY` của bạn:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Build giao diện và khởi chạy server:

```bash
npm run build
npm run serve
```

Mở trình duyệt tại: `http://localhost:4173/`

---

## Các lệnh hữu ích (trong `mao-studio/`)

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy môi trường dev |
| `npm run build` | Build giao diện React + Vite ra `dist/` |
| `npm run serve` | Chạy Web Studio server tại `http://localhost:4173/` |
| `npm run typecheck` | Kiểm tra type TypeScript (`tsc -p tsconfig.json --noEmit`) |
| `npm test` | Chạy toàn bộ 5 suite kiểm thử (`core/tests/run-all-tests.mjs`) |
| `npm run mcp` | Khởi chạy MCP Server (`core/mcp/server.mjs`) |
