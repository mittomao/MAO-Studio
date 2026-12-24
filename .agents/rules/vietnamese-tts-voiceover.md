---
description: Quy tắc chuẩn để tích hợp tính năng Giọng đọc AI tiếng Việt (TTS Voiceover) đa nguồn, miễn phí mặc định với Edge Neural TTS và hậu kỳ âm thanh bằng FFmpeg.
---

# Rule: Tích Hợp Giọng Đọc AI Tiếng Việt (Vietnamese TTS Voiceover)

Áp dụng kiến trúc này khi xây dựng tính năng lồng tiếng / thuyết minh tiếng Việt tự động cho video hoặc web app Next.js/Node.js.

## 1. Nguồn Giọng Đọc & Thứ Tự Ưu Tiên

### Nguồn mặc định (Miễn phí, không cần API Key)
- **Microsoft Edge Neural TTS** qua package npm `msedge-tts` (`OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3`).
- Danh sách giọng chuẩn:
  - `vi-VN-HoaiMyNeural` — Nữ VN, tự nhiên (mặc định)
  - `vi-VN-NamMinhNeural` — Nam VN, trầm ấm
  - `en-US-AriaNeural`, `en-US-GuyNeural` — Tiếng Anh dự phòng
- Tốc độ đọc hỗ trợ: `0.75` đến `1.4` (mặc định `1.02`), truyền vào `msedge-tts` dạng phần trăm delta (`+2%`, `-10%`).
- **Local Fallback (khi mất mạng):** Trên macOS thử lệnh `say` (`.aiff` → `.m4a` AAC, kiểm tra dung lượng file > 2KB trước khi dùng); nếu thất bại thì tạo track âm thanh im lặng hợp lệ bằng FFmpeg (`anullsrc`) để pipeline ghép video không bị gãy.

### Nguồn mở rộng tùy chọn (khi người dùng cung cấp API Key)
1. **FPT.AI TTS v5** (`POST https://api.fpt.ai/hmi/tts/v5`, poll URL `async` trả về):
   - 5 giọng 3 miền: `fpt:banmai`, `fpt:lannhi`, `fpt:leminh`, `fpt:minhquang`, `fpt:myan`.
   - Quy đổi tốc độ `rate` sang tham số `speed` của FPT từ `-3` đến `+3`.
2. **Gemini 2.5 Flash TTS** (`gemini-2.5-flash-preview-tts` qua `@google/genai`, `responseModalities: ['AUDIO']`):
   - Giọng: `gemini:Kore`, `gemini:Puck`, `gemini:Aoede`.
   - Kèm chỉ dẫn cảm xúc tiếng Việt (`storytelling`, `energetic`, `emotional`, `comedy`).
   - Output PCM `s16le` 24kHz mono → convert sang AAC `.m4a` bằng FFmpeg.
3. **ElevenLabs Multilingual v2** (`POST https://api.elevenlabs.io/v1/text-to-speech/{voiceId}`, `model_id: 'eleven_multilingual_v2'`).

## 2. Pipeline Xử Lý Bắt Buộc

1. **Chuẩn hóa văn bản tiếng Việt trước khi đọc:**
   - Thay `\r?\n+` → `. ` và `\.\.\.+` → `, `.
   - Chuyển ký hiệu viết tắt sang chữ để TTS đọc đúng: `50%` → `50 phần trăm`, `99k` → `99 nghìn`, `2tr` → `2 triệu`, `9:16` → `chín chia mười sáu`.
2. **Hậu kỳ âm thanh chuẩn Broadcast bằng FFmpeg (`ffmpeg-static` qua `execFile`):**
   - Áp dụng chuỗi filter:
     `highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=50:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11`
   - Nếu có `maxDurationSec` và file đọc dài hơn `maxDurationSec * 1.04`, tự động thêm `atempo` (giới hạn `1.04`–`1.28`) để khớp thời lượng cảnh.
   - Xuất file `.m4a` (codec `aac`, `44100Hz`, stereo, `160k`).
3. **Trộn âm thanh khi ghép video:**
   - Giảm âm lượng audio gốc của clip xuống `0.30`, nâng voiceover lên `1.35` (`amix=inputs=2:duration=first`).
   - Nếu có nhạc nền (BGM), dùng `sidechaincompress` để tự động hạ nhạc nền (auto-ducking) khi giọng đọc cất tiếng.

## 3. Ràng Buộc Kỹ Thuật (Next.js / Node.js)

- Nếu dùng **Next.js App Router**, bắt buộc khai báo trong `next.config.ts`:
  ```ts
  serverExternalPackages: ['ffmpeg-static', 'msedge-tts']
  ```
- Luôn gọi `ffmpeg-static` qua `child_process.execFile` (tuyệt đối không dùng `exec` nối chuỗi shell).
- Lưu file âm thanh tạo ra trong thư mục dữ liệu local có kiểm tra path traversal trước khi phục vụ qua API.
