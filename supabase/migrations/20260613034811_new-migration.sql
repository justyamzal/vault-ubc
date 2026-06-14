-- ==========================================
-- VAULT-UBC INITIAL DATABASE SCHEMA
-- Clean & Idempotent Migration Script
-- ==========================================

-- 1. BERSIHKAN TABEL LAMA (Clean Slate)
-- CASCADE memastikan tabel yang bergantung (seperti bookmark_tags) dihapus terlebih dahulu
DROP TABLE IF EXISTS public.bookmark_tags CASCADE;
DROP TABLE IF EXISTS public.tags CASCADE;
DROP TABLE IF EXISTS public.bookmarks CASCADE;
DROP TABLE IF EXISTS public.collections CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- ==========================================
-- 2. BUAT TABEL USERS (Konvensional)
-- ==========================================
CREATE TABLE public.users (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT, -- Bisa null jika nanti implementasi OAuth
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==========================================
-- 3. BUAT TABEL COLLECTIONS
-- ==========================================
CREATE TABLE public.collections (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==========================================
-- 4. BUAT TABEL BOOKMARKS
-- ==========================================
CREATE TABLE public.bookmarks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  title TEXT,
  description TEXT,
  thumbnail TEXT,
  platform TEXT DEFAULT 'other',
  ai_summary TEXT,
  is_favorite BOOLEAN DEFAULT FALSE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  collection_id UUID REFERENCES public.collections(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==========================================
-- 5. BUAT TABEL TAGS
-- ==========================================
-- UNIQUE(name, user_id) mencegah user membuat tag dengan nama sama (case-sensitive)
CREATE TABLE public.tags (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  UNIQUE(name, user_id)
);

-- ==========================================
-- 6. BUAT TABEL BOOKMARK_TAGS (Jembatan Many-to-Many)
-- ==========================================
CREATE TABLE public.bookmark_tags (
  bookmark_id UUID REFERENCES public.bookmarks(id) ON DELETE CASCADE,
  tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (bookmark_id, tag_id)
);

-- ==========================================
-- 7. INDEXES (Optimasi Performa Query)
-- ==========================================
CREATE INDEX idx_bookmarks_user_id ON public.bookmarks(user_id);
CREATE INDEX idx_bookmarks_collection_id ON public.bookmarks(collection_id);
CREATE INDEX idx_bookmarks_platform ON public.bookmarks(platform);
CREATE INDEX idx_bookmarks_created_at ON public.bookmarks(created_at DESC);
CREATE INDEX idx_tags_user_id ON public.tags(user_id);
CREATE INDEX idx_collections_user_id ON public.collections(user_id);

-- ==========================================
-- 8. ROW LEVEL SECURITY (RLS) & POLICIES
-- ==========================================
-- Aktifkan RLS di semua tabel
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmark_tags ENABLE ROW LEVEL SECURITY;

-- Policies untuk MVP (Izinkan akses penuh untuk memudahkan testing & development)
-- CATATAN: Untuk production, ganti 'true' dengan 'auth.uid() = user_id' jika menggunakan Supabase Auth
CREATE POLICY "Enable all access for users" ON public.users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for collections" ON public.collections FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for bookmarks" ON public.bookmarks FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for tags" ON public.tags FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for bookmark_tags" ON public.bookmark_tags FOR ALL USING (true) WITH CHECK (true);