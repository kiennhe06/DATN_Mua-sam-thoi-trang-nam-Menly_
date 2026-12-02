-- Thêm trạng thái "confirmed" (Đã xác nhận) vào flow đơn hàng.
--
-- Flow mới: processing → confirmed → shipping → delivered → completed
-- Admin xác nhận đã kiểm hàng và sẵn sàng giao trước khi bàn giao cho vận chuyển.

alter type order_status add value if not exists 'confirmed' before 'shipping';
