// app/api/bookmarks/auto/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { organizeBookmark } from '@/lib/ai-organizer';
import { fetchMetadata } from '@/lib/fetch-metadata';
import { getCurrentUser } from '@/lib/auth';

// ==========================================
// 📖 GET: Ambil semua bookmarks milik user (dengan relasi Collection & Tags)
// ==========================================
export async function GET(req: NextRequest) {
  try {

    // 1. Get current user dari token
    const currentUser = await getCurrentUser(req);
    
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const collectionId = searchParams.get('collectionId'); // Opsional: filter by collection

    if (!userId) {
      return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 });
    }

    // Query Supabase dengan Relasi (Nested Select)
    // Ini seperti SQL JOIN, tapi jauh lebih mudah dibaca
    let query = supabase
      .from('bookmarks')
      .select(`
        *,
        collections (
          id,
          name
        ),
        bookmark_tags (
          tags (
            id,
            name
          )
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    // Jika ada filter collectionId, tambahkan ke query
    if (collectionId) {
      query = query.eq('collection_id', collectionId);
    }

    const { data: bookmarks, error } = await query;

    if (error) throw error;

    // Format data agar lebih rapi untuk frontend (Flattening)
    const formattedBookmarks = bookmarks.map((bm: any) => ({
      id: bm.id,
      url: bm.url,
      title: bm.title,
      description: bm.description,
      thumbnail: bm.thumbnail,
      platform: bm.platform,
      is_favorite: bm.is_favorite,
      collection: bm.collections, // Object { id, name }
      // Ubah array nested bookmark_tags menjadi array tags sederhana: [{id, name}, ...]
      tags: bm.bookmark_tags.map((bt: any) => bt.tags), 
      created_at: bm.created_at,
      updated_at: bm.updated_at
    }));

    return NextResponse.json({
      success: true,
      data: formattedBookmarks,
      count: formattedBookmarks.length
    });

  } catch (error: any) {
    console.error('[Get Bookmarks Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

// ==========================================
// 💾 POST: Simpan bookmark baru (Auto-fetch + AI Tagging)
// ==========================================
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  
  try {
    const body = await req.json();
    const { url, userId } = body;

    if (!url || !userId) {
      return NextResponse.json({ success: false, error: 'URL and User ID are required' }, { status: 400 });
    }

    // 1. Fetch Metadata
    const metadata = await fetchMetadata(url);
    if (!metadata.success && metadata.status === 'partial' && !metadata.thumbnail) {
      return NextResponse.json({ success: false, error: 'Could not fetch metadata', url }, { status: 400 });
    }

    // 2. AI Processing
    let finalCollectionId = null;
    let aiTags: string[] = [];
    
    const { data: userCollections } = await supabase.from('collections').select('id, name').eq('user_id', userId);
    const existingCollectionNames = userCollections?.map((c: any) => c.name) || [];

    if (metadata.title || metadata.description) {
      const aiResult = await organizeBookmark(metadata.title || 'No title', metadata.description || null, existingCollectionNames);
      aiTags = aiResult.tags;
      
      if (aiResult.matchedCollection !== 'Uncategorized' && userCollections) {
        const matchedColl = userCollections.find((c: any) => c.name === aiResult.matchedCollection);
        if (matchedColl) finalCollectionId = matchedColl.id;
      }
    }

    // 3. Save Bookmark
    const { data: newBookmark, error: bookmarkError } = await supabase
      .from('bookmarks')
      .insert({
        url: metadata.url || url,
        title: metadata.title || 'Untitled',
        description: metadata.description || null,
        thumbnail: metadata.thumbnail || null,
        platform: metadata.platform || 'other',
        user_id: userId,
        collection_id: finalCollectionId,
      })
      .select()
      .single();

    if (bookmarkError) {
      if (bookmarkError.code === '23505') return NextResponse.json({ success: false, error: 'Bookmark already exists' }, { status: 409 });
      throw new Error(bookmarkError.message);
    }

    // 4. Process Tags
    const savedTags: Array<{ id: string; name: string }> = [];
    if (aiTags.length > 0 && aiTags[0] !== 'general') {
      for (const tagName of aiTags) {
        const { data: tagData } = await supabase
          .from('tags')
          .upsert({ name: tagName.toLowerCase().trim(), user_id: userId }, { onConflict: 'name, user_id' })
          .select()
          .single();

        if (tagData) {
          await supabase.from('bookmark_tags').insert({ bookmark_id: newBookmark.id, tag_id: tagData.id });
          savedTags.push({ id: tagData.id, name: tagData.name });
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Bookmark saved successfully',
      data: { bookmark: newBookmark, tags: savedTags }
    });

  } catch (error: any) {
    console.error('[Save Bookmark Error]', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// ==========================================
// ✏️ PATCH: Update data bookmark (Judul, Deskripsi, Collection, Favorite)
// ==========================================
export async function PATCH(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bookmarkId = searchParams.get('id');
    const userId = searchParams.get('userId');

    // 1. Validasi Input
    if (!bookmarkId || !userId) {
      return NextResponse.json(
        { success: false, error: 'Bookmark ID and User ID are required' },
        { status: 400 }
      );
    }

    const body = await req.json();
    
    // 2. Ambil hanya field yang diizinkan untuk diupdate
    // Ini mencegah user iseng mengupdate field seperti 'created_at' atau 'user_id'
    const { title, description, thumbnail, collection_id, is_favorite } = body;

    // Buat object update yang hanya berisi field yang benar-benar dikirim (tidak undefined)
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
    if (collection_id !== undefined) updateData.collection_id = collection_id;
    if (is_favorite !== undefined) updateData.is_favorite = is_favorite;

    // Jika tidak ada data yang valid untuk diupdate
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid fields provided for update' },
        { status: 400 }
      );
    }

    console.log(`[Update Bookmark] Updating bookmark ${bookmarkId} for user ${userId}`);

    // 3. Eksekusi Update
    // PENTING: .eq('user_id', userId) memastikan user HANYA bisa update bookmark miliknya sendiri
    const { data, error } = await supabase
      .from('bookmarks')
      .update(updateData)
      .eq('id', bookmarkId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      console.error('[Update Bookmark DB Error]', error);
      throw error;
    }

    // Jika data null, berarti ID tidak ditemukan atau bukan milik user ini
    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Bookmark not found or you do not have permission to update it' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Bookmark updated successfully',
      data: data
    });

  } catch (error: any) {
    console.error('[Update Bookmark Critical Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}


// ==========================================
// 🗑️ DELETE: Hapus bookmark
// ==========================================
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bookmarkId = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!bookmarkId || !userId) {
      return NextResponse.json({ success: false, error: 'Bookmark ID and User ID are required' }, { status: 400 });
    }

    // Hapus bookmark. 
    // CATATAN: Karena kita pakai ON DELETE CASCADE di schema, 
    // relasi di tabel bookmark_tags akan otomatis terhapus.
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('id', bookmarkId)
      .eq('user_id', userId); // Keamanan: pastikan user hanya bisa hapus miliknya sendiri

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Bookmark deleted successfully'
    });

  } catch (error: any) {
    console.error('[Delete Bookmark Error]', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
} 