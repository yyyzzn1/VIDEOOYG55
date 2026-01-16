
import { GoogleGenAI } from "@google/genai";

export class GeminiService {
  private static getAI() {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  static async analyzeAndRefineVideo(
    instruction: string,
    imageB64?: string,
    aspectRatio: '16:9' | '9:16' = '16:9'
  ) {
    const ai = this.getAI();
    
    // Explicit instructions as requested: Do exactly what's asked + add professional flair if missing
    const enhancedPrompt = `
      User Task: ${instruction}
      Guidelines:
      1. Execute the user's request with absolute precision.
      2. If you feel the video is missing some professional elements (like lighting, dynamic background, or visual polish), add them to make it look "sweeter" and "better" for YouTube.
      3. Ensure the aesthetic is high-end and attractive.
    `.trim();

    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: enhancedPrompt,
      image: imageB64 ? {
        imageBytes: imageB64.split(',')[1] || imageB64,
        mimeType: 'image/png'
      } : undefined,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: aspectRatio
      }
    });

    // Increased timeout slightly for better stability
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      operation = await ai.operations.getVideosOperation({ operation: operation });
      
      if (operation.error) {
        throw new Error(`خطأ في محرك الفيديو: ${operation.error.message}`);
      }
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("فشل في الحصول على رابط الفيديو من الخادم");

    const fetchResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    if (!fetchResponse.ok) throw new Error("فشل تحميل الفيديو النهائي");
    
    const blob = await fetchResponse.blob();
    return URL.createObjectURL(blob);
  }
}
