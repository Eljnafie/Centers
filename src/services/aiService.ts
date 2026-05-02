import { GoogleGenAI, Type } from "@google/genai";

let aiClient: GoogleGenAI | null = null;
function getAI() {
  if (!aiClient) aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return aiClient;
}

export async function translateAnswer(
  nativeAnswer: string, 
  targetLanguage: string, 
  nativeLanguage: string, 
  prompt: string,
  basePoints: number
) {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `
      The child was given this challenge: "${prompt}".
      They responded in their native language (${nativeLanguage}): "${nativeAnswer}".
      The maximum base points for this challenge is ${basePoints}.
      
      First, translate their response strictly into the target language (${targetLanguage}).
      Second, act as a gentle, encouraging educator and provide brief feedback 
      about their effort, in their native language (${nativeLanguage}), correcting 
      their message slightly if applicable but keeping it very supportive and 
      appropriate for young learners.
      Third, evaluate the quality, effort, and relevance of their answer and suggest points between 1 and ${basePoints}.
      Fourth, provide a simplified version of the translation in the target language (${targetLanguage}) that is easier for kids or semi-integrated users to grasp.
      Fifth, provide a very short language learning hint in the child's native language (${nativeLanguage}), like "In Spanish, you could say: [translation]".
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translatedAnswer: {
            type: Type.STRING,
            description: `The raw translation of the child's input into the target language (${targetLanguage}).`
          },
          simplifiedTranslation: {
            type: Type.STRING,
            description: `A highly simplified version of the translation in the target language (${targetLanguage}).`
          },
          languageHint: {
            type: Type.STRING,
            description: `A short language learning hint for the child (e.g. "In Spanish, you could say: ...").`
          },
          aiFeedback: {
            type: Type.STRING,
            description: `Brief, encouraging feedback for the child in their native language (${nativeLanguage}).`
          },
          aiReasoning: {
            type: Type.STRING,
            description: `A detailed explanation to the educator on WHY this score was suggested, and any patterns or errors to watch out for.`
          },
          aiSuggestedPoints: {
            type: Type.NUMBER,
            description: `Suggested points to award the child based on their answer quality, max ${basePoints}.`
          }
        },
        required: ["translatedAnswer", "simplifiedTranslation", "languageHint", "aiFeedback", "aiReasoning", "aiSuggestedPoints"]
      }
    }
  });

  if (response.text) {
    return JSON.parse(response.text);
  }
  throw new Error("Failed to translate answer.");
}

export async function suggestPoints(prompt: string, type: string) {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Evaluate the given challenge: "${prompt}" of type "${type}". 
    Return an appropriate base point value for this challenge based on general difficulty (between 5 and 50 points).`,
    config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                points: {
                    type: Type.NUMBER,
                    description: "Suggested base points for completing this challenge."
                }
            },
            required: ["points"]
        }
    }
  });
  if (response.text) return JSON.parse(response.text);
  return { points: 10 };
}

export async function recommendChallenges(stageId: string, pastSubmissions: any[], availableChallenges: any[]) {
  const ai = getAI();
  const uncompletedChallenges = availableChallenges.filter(
    (chal) => !pastSubmissions.some((sub) => sub.challengeId === chal.challengeId && sub.status === "approved")
  );

  if (uncompletedChallenges.length === 0) {
    return { recommendedChallengeId: null, reasoning: "You've finished everything here!" };
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview", // Use flash since it's just selecting a recommendation
    contents: `
      A language learning child is currently in stage "${stageId}".
      Their completed/pending challenges submissions: ${JSON.stringify(pastSubmissions)}
      Available challenges they haven't completed: ${JSON.stringify(uncompletedChallenges)}
      
      Analyze their progress and choose exactly one 'recommendedChallengeId' from the available challenges. 
      Also provide a 1-2 sentence 'reasoning' why they should try it next, keeping it fun and encouraging!
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recommendedChallengeId: {
            type: Type.STRING,
            description: "The challengeId chosen from the available challenges list."
          },
          reasoning: {
            type: Type.STRING,
            description: "A fun and brief explanation of why this challenge is recommended."
          }
        },
        required: ["recommendedChallengeId", "reasoning"]
      }
    }
  });

  if (response.text) {
    return JSON.parse(response.text);
  }
  return { 
    recommendedChallengeId: uncompletedChallenges[0].challengeId, 
    reasoning: "Here is a great challenge to tackle next!" 
  };
}
