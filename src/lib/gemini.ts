import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getAIFeedback(artworkDescription: string, studentDescription: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        원본 작품 묘사: ${artworkDescription}
        학생의 묘사: ${studentDescription}
        
        학생의 묘사가 원본 작품을 얼마나 정확하고 풍부하게 표현했는지 분석하고, 
        더 나은 표현을 위한 구체적인 피드백을 친절한 말투로 제공해줘. 
        한국어로 응답해줘.
      `,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "피드백을 생성하는 중 오류가 발생했습니다.";
  }
}

export async function generateAIImage(description: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{ text: `A high quality artistic painting based on this description: ${description}` }],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Imagen API Error:", error);
    return null;
  }
}
