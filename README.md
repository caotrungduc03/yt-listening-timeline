# YT Listening Timeline — Luyện nghe tiếng Anh theo câu

Ứng dụng web chạy local giúp nhúng video/audio tiếng Anh từ YouTube, dán timeline các câu có sẵn để bấm nghe đúng từng câu, lặp lại câu, điều chỉnh tốc độ và lưu trực tiếp thành các file `.json` trong thư mục `data/`.

## Công nghệ sử dụng

- **pnpm** + **Vite** + **React** + **TypeScript** + **Tailwind CSS** + **Vitest**
- **Vite local middleware** (`server/localDataPlugin.ts`) đọc/ghi trực tiếp file `.json` trong `data/` (không cần backend tách rời hay cấp quyền trình duyệt).

## Cài đặt & Chạy local

```bash
pnpm install
pnpm dev
```

Mở trình duyệt tại địa chỉ Vite hiển thị (mặc định `http://localhost:5173`).

Các lệnh kiểm tra:

```bash
pnpm test
pnpm run build
```

## Lưu trữ dữ liệu (`data/*.json`)

- Mỗi bài học được lưu thành 1 file `data/<id>.json`.
- Khi dán lại link YouTube đã từng lưu, giao diện sẽ báo trùng và cho mở nhanh bản đã lưu.
- Video YouTube cần để chế độ **Công khai (Public)** hoặc **Không công khai (Unlisted)** và bật cho phép nhúng (Embed). Video **Riêng tư (Private)** sẽ bị YouTube chặn phát trên web ngoài.

## Phím tắt luyện nghe

| Phím | Chức năng |
| --- | --- |
| `Space` | Phát / Tạm dừng (tự phát lại câu nếu đang dừng ở cuối câu) |
| `R` | Nghe lại câu đang chọn |
| `←` / `→` | Tua lùi / tới 3 giây (`Shift + ←/→`: ±5 giây) |
| `↑` / `↓` | Chuyển và phát câu trước / câu sau |
| `L` | Bật / tắt chế độ Lặp lại câu |
| `Ctrl + S` | Lưu bài hiện tại xuống `data/<id>.json` |
