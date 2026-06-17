// app/api/bookmarks/all/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const confirm = searchParams.get('confirm'); // Safeguard: Wajib ada konfirmasi

    // 1. Validasi Wajib
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'User ID is required' },
        { status: 400 }
      );
    }

    // 2. Safeguard: Mencegah penghapusan tidak sengaja
    // Frontend harus secara eksplisit mengirim ?confirm=true
    if (confirm !== 'true') {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Confirmation required. Add ?confirm=true to the URL to delete all bookmarks.' 
        },
        { status: 403 }
      );
    }

    console.log(`[Delete All] Initiating mass deletion for user: ${userId}`);

    // 3. Eksekusi Hapus Massal
    // CATATAN: Karena schema kita menggunakan ON DELETE CASCADE, 
    // semua relasi di tabel 'bookmark_tags' untuk bookmark user ini 
    // akan otomatis terhapus juga. Sangat aman dan rapi!
    const { data, error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId);

    if (error) {
      console.error('[Delete All Error]', error);
      throw error;
    }

    return NextResponse.json({
      success: true,
      message: 'All bookmarks and their associated tags have been successfully deleted.',
      deletedCount: data?.length || 0 // Supabase kadang tidak return length saat delete, tapi ini good practice
    });

  } catch (error: any) {
    console.error('[Delete All Bookmarks Critical Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}