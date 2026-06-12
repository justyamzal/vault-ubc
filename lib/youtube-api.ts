// (?) is optional, 
export async function getYoutubeVideoDetails(videoId: string): Promise<{
    title: string;
    description?: string;
    thumbnail?: string;
    channel?: string;
    publishedAt?: string;
    success: boolean;
} | null> {
    // api key check for youtube key in .env
    const apiKey = process.env.YOUTUBE_API_KEY;
    // if there is no APIkey, get the null so it can get the fallback for the image
    if (!apiKey || apiKey.startsWith('your_api_key')){
        console.warn('[YouTube API] API key is not configured. use manual fallback')
        return null;
    }
    // url req for videoId and api key for YT  
    const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${videoId}&key=${apiKey}`

    try {
        //revalidate 24 hours, for not wasting API quota for the same videos
        const res = await fetch(url, {next: {revalidate: 86400}})
        if (!res.ok) {
            throw new Error(`YouTube API responded with status:$${res.status}`);
        }  
        // chinging text into json
        const data = await res.json();
        const snippet = data.items?.[0]?.snippet;
        // snippet, saving data into hierarchy structure
        if(!snippet) return null;
        return {
            title: snippet.title,
            description: snippet.description?.slice(0,500) || null,
            thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || null,
            channel: snippet.channelTitle,
            publishedAt: snippet.publishedAt,
            success: true
        }

    } catch (error) {
        console.error('[YouTube API Error]', error);
        return null;
    }

}   