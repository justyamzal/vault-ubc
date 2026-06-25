import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { getCurrentUser } from '@/lib/auth'; 

// ==========================================
// GET: Ambil semua collections milik user
// ==========================================
export async function GET(req: NextRequest) {
  try {

    const currentUser = await getCurrentUser(req);
    
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'User ID is required' },
        { status: 400 }
      );
    }

    const { data: collections, error } = await supabase
      .from('collections')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data: collections,
      count: collections.length
    });

  } catch (error: any) {
    console.error('[Get Collections Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

// ==========================================
// POST: Buat collection baru
// ==========================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, userId } = body;

    if (!name || !userId) {
      return NextResponse.json(
        { success: false, error: 'Name and User ID are required' },
        { status: 400 }
      );
    }

    // Cek apakah collection dengan nama sama sudah ada untuk user ini
    const { data: existing } = await supabase
      .from('collections')
      .select('id')
      .eq('name', name)
      .eq('user_id', userId)
      .single();

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Collection with this name already exists' },
        { status: 409 }
      );
    }

    // Buat collection baru
    const { data: newCollection, error } = await supabase
      .from('collections')
      .insert({
        name: name.trim(),
        user_id: userId
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Collection created successfully',
      data: newCollection
    });

  } catch (error: any) {
    console.error('[Create Collection Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE: Hapus collection
// ==========================================
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const collectionId = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!collectionId || !userId) {
      return NextResponse.json(
        { success: false, error: 'Collection ID and User ID are required' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('collections')
      .delete()
      .eq('id', collectionId)
      .eq('user_id', userId);

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Collection deleted successfully'
    });

  } catch (error: any) {
    console.error('[Delete Collection Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}