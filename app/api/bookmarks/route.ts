// app/api/bookmarks/auto/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { organizeBookmark } from '@/lib/ai-organizer';
import { fetchMetadata } from '@/lib/fetch-metadata'; // ← IMPORT LANGSUNG

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  
  try {
    const body = await req.json();
    const { url, userId } = body;

    console.log('[Auto Bookmark] Starting process for:', url);

    if (!url || !userId) {
      return NextResponse.json(
        { success: false, error: 'URL and User ID are required' },
        { status: 400 }
      );
    }

    // ==========================================
    // STEP 1: FETCH METADATA (Panggil fungsi langsung, bukan via HTTP!)
    // ==========================================
    console.log('[Auto Bookmark] Step 1: Fetching metadata...');
    
    const metadata = await fetchMetadata(url); // ← PANGGIL LANGSUNG
    console.log('[Auto Bookmark] Metadata fetched:', metadata.status);

    if (!metadata.success && metadata.status === 'partial' && !metadata.thumbnail) {
      return NextResponse.json({
        success: false,
        error: 'Could not fetch any metadata from this URL',
        hint: 'Please try a different URL or use manual mode',
        url
      }, { status: 400 });
    }

    // ==========================================
    // STEP 2: AI TAGGING & COLLECTION MATCHING
    // ==========================================
    console.log('[Auto Bookmark] Step 2: AI processing...');
    
    let finalCollectionId = null;
    let aiTags: string[] = [];
    let aiCollection = 'Uncategorized';

    const { data: userCollections } = await supabase
      .from('collections')
      .select('id, name')
      .eq('user_id', userId);

    const existingCollectionNames = userCollections?.map(c => c.name) || [];

    if (metadata.title || metadata.description) {
      const aiResult = await organizeBookmark(
        metadata.title || 'No title',
        metadata.description || null,
        existingCollectionNames
      );
      
      console.log('[Auto Bookmark] AI Result:', aiResult);
      
      aiTags = aiResult.tags;
      aiCollection = aiResult.matchedCollection;

      if (aiCollection !== 'Uncategorized' && userCollections) {
        const matchedColl = userCollections.find(c => c.name === aiCollection);
        if (matchedColl) {
          finalCollectionId = matchedColl.id;
        }
      }
    }

    // ==========================================
    // STEP 3: SAVE TO DATABASE
    // ==========================================
    console.log('[Auto Bookmark] Step 3: Saving to database...');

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
      if (bookmarkError.code === '23505') {
        return NextResponse.json(
          { success: false, error: 'Bookmark with this URL already exists' },
          { status: 409 }
        );
      }
      throw new Error(bookmarkError.message);
    }

    // ==========================================
    // STEP 4: PROCESS TAGS
    // ==========================================
    const savedTags: Array<{ id: string; name: string }> = [];

    if (aiTags.length > 0 && aiTags[0] !== 'general') {
      console.log('[Auto Bookmark] Step 4: Processing tags:', aiTags);

      for (const tagName of aiTags) {
        const { data: tagData } = await supabase
          .from('tags')
          .upsert(
            { name: tagName.toLowerCase().trim(), user_id: userId },
            { onConflict: 'name, user_id' }
          )
          .select()
          .single();

        if (tagData) {
          await supabase.from('bookmark_tags').insert({
            bookmark_id: newBookmark.id,
            tag_id: tagData.id
          });

          savedTags.push({ id: tagData.id, name: tagData.name });
        }
      }
    }

    // ==========================================
    // STEP 5: RETURN COMPLETE RESPONSE
    // ==========================================
    const totalTime = Date.now() - startTime;
    console.log(`[Auto Bookmark] ✅ Complete in ${totalTime}ms`);

    return NextResponse.json({
      success: true,
      message: 'Bookmark saved successfully with AI tagging',
      data: {
        bookmark: newBookmark,
        tags: savedTags,
        aiAnalysis: {
          matchedCollection: aiCollection,
          generatedTags: aiTags
        },
        metadata: {
          title: metadata.title,
          description: metadata.description,
          thumbnail: metadata.thumbnail,
          platform: metadata.platform,
          status: metadata.status
        }
      },
      debug: {
        totalTime: `${totalTime}ms`,
        metadataStatus: metadata.status,
        aiUsed: !!(metadata.title || metadata.description)
      }
    });

  } catch (error: any) {
    console.error('[Auto Bookmark API Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}