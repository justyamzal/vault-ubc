// lib/ai-organizer.ts
import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || '',
});

export async function organizeBookmark(
  title: string, 
  description: string | null,
  existingCollections: string[]
) {
  if (!title && !description) {
    return { matchedCollection: 'Uncategorized', tags: ['general'] };
  }

  const collectionList = existingCollections.length > 0 
    ? existingCollections.join(', ') 
    : 'None';

  try {
    // ✅ PERHATIKAN: Nama variabel HARUS chatCompletion
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are a strict data extraction assistant. 
          
          TASK 1: Categorize
          Choose the BEST matching category from this EXACT list: [${collectionList}].
          If NONE fit well, you MUST return "Uncategorized". Do NOT invent new names.
          
          TASK 2: Tagging (STRICT RULES)
          Analyze the title and description. Generate tags based on the main topics.
          - You MUST generate a MINIMUM of 1 tag and a MAXIMUM of 3 tags.
          - Tags must be lowercase, concise (1-2 words max), and highly relevant.
          
          Return ONLY a valid JSON object with exactly this format:
          {
            "matchedCollection": "Name of chosen collection OR 'Uncategorized'",
            "tags": ["tag1", "tag2"] 
          }
          Do NOT include markdown formatting.`
        },
        {
          role: "user",
          content: `Title: "${title}"\nDescription: "${description?.slice(0, 1000) || 'No description'}"`
        }
      ],
      model: "llama-3.3-70b-versatile", // Model terbaru & tercepat
      temperature: 0.2,
      max_tokens: 150,
    });

    const rawResponse = chatCompletion.choices[0]?.message?.content || "{}";
    const cleanJson = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedData = JSON.parse(cleanJson);

    let finalTags: string[] = ['general'];

    if (Array.isArray(parsedData.tags) && parsedData.tags.length > 0) {
      finalTags = parsedData.tags
        .map((t: string) => t.toLowerCase().trim())
        .filter((t: string) => t.length > 0)
        .slice(0, 3); // 🛡️ Paksa maksimal 3 tags
      
      if (finalTags.length === 0) finalTags = ['general'];
    }

    return {
      matchedCollection: parsedData.matchedCollection || 'Uncategorized',
      tags: finalTags
    };

  } catch (error) {
    console.error('[Groq AI Organizer Error]:', error);
    return { matchedCollection: 'Uncategorized', tags: ['general'] };
  }
}