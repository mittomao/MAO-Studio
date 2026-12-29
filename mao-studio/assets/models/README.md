# Thư mục Model Nhân Vật 3D (`.glb`)

Đặt 2 file nhân vật 3D của bạn vào thư mục này với đúng tên:

- `char_a.glb` — Nhân vật A (đứng bên trái, vai A)
- `char_b.glb` — Nhân vật B (đứng bên phải, vai B)

## Cách hoạt động tự động trong MAO STUDIO

1. Khi render template `bilingual-shadowing-reel`, hệ thống sẽ tự động kiểm tra `/assets/models/char_a.glb` và `/assets/models/char_b.glb`.
2. **Nếu có file `.glb`**:
   - Tự động căn kích thước (`Box3`) để nhân vật đứng chuẩn trên mặt sân khấu 3D, bất kể file gốc xuất theo mét hay centimet.
   - Tự động nhận diện `AnimationClip` có sẵn trong file `.glb`:
     - Khi nhân vật đang nói: ưu tiên animation có tên chứa `talk`, `speak`, `mouth`, `wave`, hoặc `happy`.
     - Khi nhân vật đang nghe: ưu tiên animation có tên chứa `idle`, `stand`, `breath`.
     - Nếu file `.glb` không có sẵn animation, hệ thống vẫn tự tạo chuyển động nhún nhẹ, gật đầu và xoay nhẹ về phía người nghe.
3. **Nếu chưa có file `.glb`**:
   - Hệ thống tự động dùng nhân vật **Stylized 3D** dựng bằng Three.js (đổ bóng mềm, chớp mắt, mấp máy miệng khi nói) để video vẫn render bình thường không bị lỗi.
