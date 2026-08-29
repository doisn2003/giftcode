-- ==============================================================================
-- HOTMATCH TELEMETRY & REMOTE CONTROL - SUPABASE DATABASE SCHEMA
-- Hướng dẫn: Mở Supabase Dashboard -> SQL Editor -> Dán toàn bộ script này -> Bấm RUN
-- ==============================================================================

-- 1. Bảng cấu hình hệ thống (Lưu công tắc tổng Master Switch)
CREATE TABLE IF NOT EXISTS public.system_config (
    id TEXT PRIMARY KEY,
    is_active BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Khởi tạo công tắc tổng mặc định là BẬT (true)
INSERT INTO public.system_config (id, is_active)
VALUES ('global', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Bảng quản lý thiết bị người dùng (Devices & Telemetry)
CREATE TABLE IF NOT EXISTS public.devices (
    device_id TEXT PRIMARY KEY,
    alias TEXT,                             -- Tên bạn bè do bạn đặt (Ví dụ: "Khánh", "Hùng")
    is_active BOOLEAN NOT NULL DEFAULT true,-- Công tắc riêng cho từng người dùng
    user_agent TEXT,                        -- Thông tin trình duyệt/máy tính
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sites_summary JSONB DEFAULT '[]'::jsonb,-- Danh sách site, username, số dư ví
    latest_run JSONB DEFAULT '{}'::jsonb,   -- Lịch sử đợt bắn code gần nhất
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Bật bảo mật Row Level Security (RLS)
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

-- 4. Tạo chính sách (Policies) cho phép Client Anon Key đọc/ghi
-- (Cho phép cả Extension và Website Dashboard giao tiếp an toàn qua Anon Key)

DROP POLICY IF EXISTS "Allow anon all on system_config" ON public.system_config;
CREATE POLICY "Allow anon all on system_config" ON public.system_config
    FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon all on devices" ON public.devices;
CREATE POLICY "Allow anon all on devices" ON public.devices
    FOR ALL TO anon USING (true) WITH CHECK (true);
