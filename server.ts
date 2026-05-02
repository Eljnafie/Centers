import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/translate", async (req, res) => {
    try {
      const { nativeAnswer, targetLanguage, nativeLanguage, prompt } = req.body;
      const systemPrompt = `You are a helpful language translation assistant. Evaluate this translation. Native Language: ${nativeLanguage}. Target Language: ${targetLanguage}. Challenge prompt: "${prompt}". Native answer submitted: "${nativeAnswer}". Validate and translate it accurately. Respond in JSON with: "translatedAnswer", "isValidTranslation" (boolean), "aiFeedback".`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: systemPrompt,
        config: { responseMimeType: "application/json" }
      });
      res.json(JSON.parse(response.text!));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/suggest-points", async (req, res) => {
    try {
      const { prompt, type } = req.body;
      const systemPrompt = `You are an educator AI. Given the challenge type "${type}" and prompt: "${prompt}", estimate the difficulty ("easy", "medium", "hard"), completion time in seconds, and suggest a base point value between 10 and 100. Respond in JSON with: "basePoints", "aiEstimatedCompletionTime", "aiDifficulty".`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: systemPrompt,
        config: { responseMimeType: "application/json" }
      });
      res.json(JSON.parse(response.text!));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/recommend-challenges", async (req, res) => {
    try {
      const { stageId, pastSubmissions, availableChallenges } = req.body;
      const systemPrompt = `You are an AI tutor recommending the next challenge. The child is in stage ${stageId}. Past submissions: ${JSON.stringify(pastSubmissions)}. Available challenges: ${JSON.stringify(availableChallenges)}. Select the best challenge for them to practice next based on areas they need improvement. Respond in JSON with: "recommendedChallengeId", "reasoning".`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: systemPrompt,
        config: { responseMimeType: "application/json" }
      });
      res.json(JSON.parse(response.text!));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
