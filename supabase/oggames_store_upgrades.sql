-- =============================================================================
-- OGGAMES — Extensão SQL OPCIONAL (Banners 3 slots, Redes Sociais e Links por Produto)
-- Totalmente aditiva e idempotente. NÃO altera Auth, RLS, Pedidos nem Checkout Railbed.
-- Pode ser executada no SQL Editor do Supabase quando quiser sincronizar estes campos entre dispositivos.
-- =============================================================================

-- 1. Novos campos na tabela banners (slot + segmentação por categoria e jogo)
alter table public.banners
  add column if not exists slot text not null default 'main'
    check (slot in ('main', 'aux_top', 'aux_bottom')),
  add column if not exists target_categories text[] not null default '{}',
  add column if not exists target_games text[] not null default '{}';

-- 2. Novos campos na tabela brand_settings (X/Twitter e contactos globais de suporte)
alter table public.brand_settings
  add column if not exists twitter_url text not null default '',
  add column if not exists default_whatsapp_url text not null default '',
  add column if not exists default_telegram_url text not null default '',
  add column if not exists support_note text not null default '';

-- 3. Novos campos individuais na tabela products (WhatsApp, Telegram, garantia, aviso e vendida)
alter table public.products
  add column if not exists whatsapp_url text not null default '',
  add column if not exists telegram_url text not null default '',
  add column if not exists warranty_label text not null default 'Garantia verificada',
  add column if not exists important_note text not null default '',
  add column if not exists is_sold boolean not null default false;
