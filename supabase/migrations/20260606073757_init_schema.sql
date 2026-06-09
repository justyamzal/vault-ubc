-- ==========================================
-- VAULT-UBC DATABASE SCHEMA
-- Generated for Supabase Migration
-- ==========================================

-- 1. TABEL COLLECTIONS (Pengelompokan Bookmark)
-- Setiap collection dimiliki oleh satu user (user_id)
CREATE TABLE collections (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. TABEL BOOKMARKS (Data Link yang Disimpan)
-- Platform disimpan sebagai string (misal: 'youtube', 'x', 'instagram') untuk efisiensi
CREATE TABLE bookmarks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  title TEXT,
  description TEXT,
  thumbnail TEXT,
  platform TEXT DEFAULT 'other',
  ai_summary TEXT,
  is_favorite BOOLEAN DEFAULT FALSE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. TABEL TAGS (Label/Kategori)
-- PENTING: UNIQUE(name, user_id) mencegah user membuat tag duplikat (misal: "react" dan "React")
CREATE TABLE tags (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  UNIQUE(name, user_id) 
);

-- 4. TABEL BOOKMARK_TAGS (Jembatan Many-to-Many)
-- Menghubungkan Bookmark dan Tag. Satu bookmark bisa punya banyak tag, satu tag bisa di banyak bookmark.
CREATE TABLE bookmark_tags (
  bookmark_id UUID REFERENCES bookmarks(id) ON DELETE CASCADE,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (bookmark_id, tag_id)
);

-- ==========================================
-- 5. ROW LEVEL SECURITY (RLS) & POLICIES
-- ==========================================
-- WAJIB: Mengaktifkan RLS agar user HANYA bisa melihat/mengedit data miliknya sendiri.

-- Aktifkan RLS di semua tabel
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmark_tags ENABLE ROW LEVEL SECURITY;

-- Policies untuk Collections
CREATE POLICY "Users can view own collections" ON collections FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own collections" ON collections FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own collections" ON collections FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own collections" ON collections FOR DELETE USING (auth.uid() = user_id);

-- Policies untuk Bookmarks
CREATE POLICY "Users can view own bookmarks" ON bookmarks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own bookmarks" ON bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own bookmarks" ON bookmarks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own bookmarks" ON bookmarks FOR DELETE USING (auth.uid() = user_id);

-- Policies untuk Tags
CREATE POLICY "Users can view own tags" ON tags FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own tags" ON tags FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own tags" ON tags FOR DELETE USING (auth.uid() = user_id);

-- Policies untuk Bookmark_Tags (Memastikan user hanya bisa mengelola relasi tag dari bookmark miliknya)
CREATE POLICY "Users can view own bookmark_tags" ON bookmark_tags FOR SELECT USING (
  EXISTS (SELECT 1 FROM bookmarks WHERE bookmarks.id = bookmark_tags.bookmark_id AND bookmarks.user_id = auth.uid())
);
CREATE POLICY "Users can insert own bookmark_tags" ON bookmark_tags FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM bookmarks WHERE bookmarks.id = bookmark_tags.bookmark_id AND bookmarks.user_id = auth.uid())
);
CREATE POLICY "Users can delete own bookmark_tags" ON bookmark_tags FOR DELETE USING (
  EXISTS (SELECT 1 FROM bookmarks WHERE bookmarks.id = bookmark_tags.bookmark_id AND bookmarks.user_id = auth.uid())
);