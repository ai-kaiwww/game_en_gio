# Én Gió

Game đu dây 3D chạy trên trình duyệt. Bạn là Én, người đưa thư của Vân Cảng, thành phố kênh nước giữa núi đá vôi.

## Chạy

```
npm install
npm start
```

Mở `http://localhost:5180/?demo` để xem Én tự bay.

## Phím

| Phím | Tác dụng |
| --- | --- |
| Giữ Space hoặc chuột trái | Phóng dây và đu, thả ra để văng đi |
| W A S D, chuột | Lái và nhìn |
| Giữ Shift | Trên không: xoè diều lượn. Dưới đất: chạy nhanh |
| E hoặc chuột phải | Kéo thẳng tới điểm đang nhìn |
| Giữ C | Bổ nhào |
| T / M / R / Esc | Đổi giờ / tắt tiếng / về điểm đầu / tạm dừng |

Nút loa ở góc phải trên cũng tắt/bật tiếng, game nhớ lựa chọn cho lần sau.

## Điện thoại

Chơi được cả màn ngang và màn dọc. Ngón trái kéo để lái, ngón phải vuốt để nhìn, giữ nút **Đu** để phóng dây. Các nút còn lại: **Lượn**, **Kéo**, **Bổ nhào**. Trên máy tính, thêm `?touch` vào địa chỉ để bật giao diện này.

## Mời ghé kênh

Lúc vào chơi, game mở lần lượt kênh YouTube và TikTok ở tab mới, mỗi lần bấm nút một link. Chơi đủ 2 phút thì game tự dừng và mời lại một lần nữa. Đổi link và thời gian ở `KENH`, `NGHI` trong `src/main.js`.

## Mã nguồn

- `src/city.js`, `src/builder.js`: sinh thành phố
- `src/materials.js`, `src/sky.js`, `src/water.js`, `src/post.js`: shader và hậu kỳ
- `src/hero.js`: nhân vật, vải, diều, dây
- `src/player.js`: vật lý đu dây
- `src/touch.js`: điều khiển cảm ứng
- `src/main.js`: camera, nhiệm vụ, tự bay
- `tools/play.mjs`, `tools/touch.mjs`, `tools/kenh.mjs`, `tools/tieng.mjs`, `tools/muot.mjs`, `tools/sim.mjs`: kiểm thử tự động (cần `npm run dev` đang chạy)

Hình khối, nhạc và âm thanh đều sinh bằng mã, không dùng tài nguyên ngoài trừ hai phông chữ Phudu và Be Vietnam Pro.
