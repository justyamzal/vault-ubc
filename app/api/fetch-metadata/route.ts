import { NextRequest, NextResponse } from "next/server";
import { getYoutubeVideoDetails } from "@/lib/youtube-api";

//Domain platform
const Platform_Map: Record<string, string> = {
    'youtube.com':'youtube','youtu.be':'youtube',
    'twitter.com':'x', 'x.com': 'x',
    'instagram.com': 'instagram',
    'tiktok.com': 'tiktok',
    'threads.com': 'threads',
    'github.com': 'github',
    'medium.com': 'medium',
    'dev.to': 'dev'
};

//Helper for getting ID from URL Youtube
function extractYoutubeId(url:string):string | null {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([^&\n?#]+)/);
    return match?.[1] || null;
}
function isYoutubeUrl(url: string): boolean {
    return url.includes('youtube.com') || url.includes('youtu.be');  
}

//Handling fallback youtube
async function handleYoutubeFallback(url: string, startTime: number) {
    const videoId = extractYoutubeId(url);
    if (!videoId) 
        return NextResponse.json({
        success: false,
        error: 'Invalid YouTube URL — video ID not found',
        url,
        hint: 'Please check the URL and try again',
        platform: 'youtube'
     }, { status: 400 });

    //try youtube api first
    const ytData = await getYoutubeVideoDetails(videoId);
    if (ytData?.title) {
        return NextResponse.json({
            ...ytData,
            platform: 'youtube',
            status: 'full',
            source: 'youtube-api',
            debug: {fetchtime:`${Date.now() - startTime}ms`}
        });
    }

    //Fallback thumbnail if Youtube API fail
    return NextResponse.json({
        success: true,
        url,
        platform: 'youtube',
        title: null,
        description: null,
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        hasImage: true,
        hasDescription: false,
        hasTitle: false,
        status: 'partial',
        hint: 'YouTube metadata limited. Title & description can be filled manually.',
        debug: {videoId, fallbackUsed: true, fetchTime: `${Date.now() - startTime}ms` }
    });
}
//Main API Route, handler request when POST to api
export async function POST(req: NextRequest) {
        const startTime = Date.now();

        //validation input
        let requestBody: {url?: string};
        try {
            requestBody = await req.json();
        } catch {
            return NextResponse.json({ success:false, error:'Invalid JSON body'}, { status: 400 });
        }

        const url = requestBody.url;
        if (!url || !URL.canParse(url)){
            return NextResponse.json({ success: false, error: 'Valid URL is required' },{ status: 400 });
        }

        console.log(`[Vault] Fetching metadata for: ${url}`);

        



        try {
            // Get Microlink API
            const apiUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}&meta=true`;
            const response = await fetch(apiUrl, { headers: { 'User-Agent': 'Vault-App/1.0' } });

            if(!response.ok){
                throw new Error(`Microlink API error: ${response.status}`);
            }

            const microlinkData = await response.json();
            
            if (microlinkData.status !== 'success' || !microlinkData.data){
                if(isYoutubeUrl(url)) {
                    return await handleYoutubeFallback(url,startTime);
                }
                return NextResponse.json({
                    success: false,
                    error: 'Microlink failed',
                    url,
                    hint: "Try manual input"
                },{status: 200});
            }

            //Microlink success, showing the result 
            const data = microlinkData.data;
            const hostname = new URL(url).hostname.replace('www.','');
            const platform = Platform_Map[hostname] || hostname.split('.')[0];

            return NextResponse.json({
                success: true,
                url: data.url || url,
                title: data.title || null,
                description: data.description || null,
                thumbnail: data.image?.url ||null,
                logo: data.logo?.url || null,
                author: data.author || null,
                publisher: data.publisher || null,
                date: data.date || null,
                lang: data.lang || 'en',
                platform,
                hasImage: !!data.image?.url,
                hasDescription: !!data.description,
                hasTitle: !!data.title,
                status: 'success',
                timestamp: new Date().toISOString(),
                debug: {fetchTime: `${Date.now() - startTime}ms`}
            });
            
        } catch (error: any) {
            console.error('[Vault Fetch Error]',{message: error.message,url});
            
            if(isYoutubeUrl(url)) {
                return await handleYoutubeFallback(url, startTime);            
            } 

            const hostname = url ? new URL(url).hostname.replace('www.','') : '';
            const platform = Platform_Map[hostname] || hostname.split('.')[0] || 'unknown';

            return NextResponse.json({
                success: false,
                url,
                platform,
                error: error.message || 'Unknown error',
                hint: 'Request failed. Please fill details manually',
                timestamp: new Date().toISOString()
            },{status:200});

        }

}



