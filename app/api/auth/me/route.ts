// app/api/auth/me/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';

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

    // 2. Ambil data user dari database
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, created_at')
      .eq('id', currentUser.userId)
      .single();

    if (error || !user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    // 3. Return user data
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
    });

  } catch (error: any) {
    console.error('[Me API Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}