import { GoogleGenAI, Type } from "@google/genai";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
if (!GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY is missing in environment variables.");
}
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

export async function getAIFeedback(artworkDescription: string, studentDescription: string) {
  try {
    const prompt = `
      당신은 초등학생을 대상으로 하는 전문 미술 교육자입니다. 
      학생이 명화를 보고 묘사한 텍스트를 분석하여 격려와 함께 구체적인 피드백을 제공해주세요.
      
      [분석 대상]
      - 원본 작품 제목: ${artworkDescription}
      - 학생의 묘사: "${studentDescription}"
      
      [응답 형식]
      1. 칭찬 한마디: 학생의 관찰력이나 표현력 중 좋았던 점을 한 문장으로 칭찬해주세요.
      2. 관찰 분석: 학생이 작품의 어떤 요소(색감, 구도, 인물, 분위기 등)를 잘 포착했는지 설명해주세요.
      3. 더 나은 표현 제안: 작품의 특징을 더 풍부하게 표현할 수 있는 어휘나 관찰 포인트를 하나 제안해주세요.
      
      모든 응답은 초등학생이 이해하기 쉬운 친절하고 따뜻한 말투(~해요, ~네요)로 작성해주세요.
      한국어로 응답해주세요.
    `;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    console.log(`[${new Date().toISOString()}] AI Feedback generated successfully`);
    return response.text || "피드백을 생성할 수 없습니다.";
  } catch (error: any) {
    console.error(`[${new Date().toISOString()}] Gemini API Error:`, error);
    return `피드백 생성 중 오류가 발생했습니다: ${error.message || '알 수 없는 오류'}`;
  }
}

async function resizeImage(base64Str: string, maxWidth = 800, maxHeight = 800): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      // Use jpeg with 0.7 quality to significantly reduce size
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
  });
}

export async function generateAIImage(description: string) {
  try {
    const prompt = `A high-quality, detailed artistic painting based on this description: ${description}. The style should be classical fine art, like a museum masterpiece.`;
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: prompt,
    });

    console.log(`[${new Date().toISOString()}] AI Image generated successfully`);
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const rawBase64 = `data:image/png;base64,${part.inlineData.data}`;
          // Resize to ensure it fits in Firestore (1MB limit)
          return await resizeImage(rawBase64);
        }
      }
    }
    return "ERROR: No image data returned from model";
  } catch (error: any) {
    console.error(`[${new Date().toISOString()}] Imagen API Error:`, error);
    return `ERROR: ${error.message || '알 수 없는 오류'}`;
  }
}
