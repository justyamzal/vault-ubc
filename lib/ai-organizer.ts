import Groq from "groq-sdk";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || '',
});

export async function organizeBookmark(title: string, description: string | null) {
    if (!title && !description) {
        return {category: 'Uncategorized', tags: ['uncategorized']};
    }

    try {
        const chatCompletion = await groq.chat.completions.create({
        messages: [
            {
            role: "system",
            // This is prompt strict, we ask AI to return the pure JSON 
            content: `You are a helpful assistant that categorizes and tags web content. 
            Analyze the title and description. 
            Return ONLY a valid JSON object with exactly this format:
            {
                "category": "One broad category (e.g., Coding, Bussiness, Fashion, Learn, News, Finance, Entertainment, Politics)",
                "tags": ["tag1", "tag2", "tag3"] 
            }
            Rules for tags: 3 to 5 specific, lowercase, single-word or two-word tags. 
            Do NOT include markdown formatting like \`\`\`json. Just raw JSON.`
            },
            {
            role: "user",
            content: `Title: "${title}"\nDescription: "${description?.slice(0, 1000) || 'No description'}"`
            }
        ],
        model: "llama3-8b-8192", // Model cepat dan gratis di Groq
        temperature: 0.3, // Rendah agar hasil konsisten dan tidak halusinasi
        max_tokens: 150,
        });

        const rawResponse = chatCompletion.choice[0]?.message?.content || '{}';
        const cleanJson = rawResponse.replace(/```json/g,'').replace(/```/g,'').trim();
        const parsedData = JSON.parse(cleanJson);

        return {
            category: parsedData.category || 'Uncategorized',
            tags: Array.isArray(parsedData.tags) ? parsedData.tags : ['uncategorized']            
        };


    } catch (error) {
        console.error('[Groq AI Organizer Error]:',error);
        return {category: 'Uncategorized', tags: ['uncategorized']};
    }
    
}
