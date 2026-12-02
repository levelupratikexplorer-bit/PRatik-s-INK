import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '24mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: "PRATIK'S INK" });
  });

  // 1. Handwriting & Mathematical Expression OCR
  app.post('/api/recognize', async (req, res) => {
    try {
      const { imageDataUrl, mode } = req.body as {
        imageDataUrl?: string;
        mode?: 'text' | 'math' | 'auto';
      };

      if (!imageDataUrl || !imageDataUrl.includes(',')) {
        res.status(400).json({ error: 'A valid canvas image payload is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
        return;
      }

      const [header, base64Data] = imageDataUrl.split(',');
      const mimeMatch = header.match(/data:(.*?);base64/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';

      const prompt =
        mode === 'math'
          ? 'Transcribe all handwritten or sketched mathematical expressions in this notebook page into clean LaTeX equations and readable text.'
          : 'Transcribe all handwritten notes, diagrams, and mathematical expressions visible on this digital notebook page accurately.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction:
            'You are a precision handwriting OCR and mathematical expression parser. Extract only what is written on the page. Return structured JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedText: {
                type: Type.STRING,
                description: 'Plain text transcription of all handwritten notes.',
              },
              mathExpressions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Any mathematical formulas converted to LaTeX or clean notation.',
              },
              summary: {
                type: Type.STRING,
                description: 'A concise one-sentence summary of the page content.',
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({
        recognizedText: parsed.recognizedText || '',
        mathExpressions: Array.isArray(parsed.mathExpressions) ? parsed.mathExpressions : [],
        summary: parsed.summary || '',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Handwriting recognition failed.';
      res.status(500).json({ error: message });
    }
  });

  // 2. AI Note Assistant (Summarize, Key Points, Flashcards, Mind Map, Quiz, Chat)
  app.post('/api/ai-assist', async (req, res) => {
    try {
      const { action, noteTitle, noteText, pageImageDataUrl, question } = req.body as {
        action: 'summary' | 'keypoints' | 'flashcards' | 'mindmap' | 'quiz' | 'chat';
        noteTitle?: string;
        noteText?: string;
        pageImageDataUrl?: string;
        question?: string;
      };

      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in environment secrets.' });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (pageImageDataUrl && pageImageDataUrl.includes(',')) {
        const [hdr, b64] = pageImageDataUrl.split(',');
        const mimeMatch = hdr.match(/data:(.*?);base64/);
        parts.push({
          inlineData: {
            mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
            data: b64,
          },
        });
      }

      const contextText = `Document Title: ${noteTitle || 'Untitled'}\nExtracted/Typed Content:\n${
        noteText || '(Analyze handwritten ink and content visible in attached page image)'
      }`;

      if (action === 'flashcards') {
        parts.push({
          text: `${contextText}\n\nGenerate 5 to 8 concise study flashcards with question (front), answer (back), and short hint.`,
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction: 'Create accurate study flashcards from the provided notebook content.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                cards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      front: { type: Type.STRING },
                      back: { type: Type.STRING },
                      hint: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ action, cards: Array.isArray(parsed.cards) ? parsed.cards : [] });
        return;
      }

      if (action === 'mindmap') {
        parts.push({
          text: `${contextText}\n\nCreate a structured mind map hierarchy with a central topic and 4-8 clear branch nodes.`,
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction: 'Organize the notebook content into a crisp central topic and branches.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                centralTopic: { type: Type.STRING },
                branches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      subtopics: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ action, mindmap: parsed });
        return;
      }

      if (action === 'quiz') {
        parts.push({
          text: `${contextText}\n\nGenerate 4 multiple-choice practice questions with 4 options each and the correct option index (0-3).`,
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction: 'Create accurate practice quiz questions strictly grounded in the note content.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ action, questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
        return;
      }

      const instructionMap: Record<string, string> = {
        summary: 'Provide a clear, structured summary of the note and key takeaways.',
        keypoints: 'Extract key concepts, definitions, and important formulas as clear bullet points.',
        chat: `Answer the user question accurately based on this note. Question: ${question || 'Explain this page'}`,
      };

      parts.push({
        text: `${contextText}\n\nTask: ${instructionMap[action] || instructionMap.summary}`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'You are a concise, accurate study assistant inside a digital notebook. Be clear, direct, and grounded in the note.',
        },
      });
      res.json({ action, text: response.text || '' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI assistant request failed.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Audio Transcription & Summary
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64) {
        res.status(400).json({ error: 'Audio data is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in environment secrets.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: audioBase64,
              },
            },
            { text: 'Transcribe this voice note accurately and provide a short 1-sentence summary.' },
          ],
        },
      });

      const transcript = (response.text || '').trim();
      res.json({ transcript });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      res.status(500).json({ error: message });
    }
  });

  // 4. Web Article Clipper
  app.post('/api/clip-url', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        res.status(400).json({ error: 'A valid HTTP/HTTPS URL is required.' });
        return;
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          throw new Error('Invalid protocol');
        }
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }

      const response = await fetch(parsedUrl.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; PratiksInkClipper/1.0)',
          Accept: 'text/html,application/xhtml+xml,text/plain',
        },
      });

      if (!response.ok) {
        res.status(400).json({ error: `Unable to fetch page (status ${response.status}).` });
        return;
      }

      const html = await response.text();
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const rawTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : parsedUrl.hostname;

      const cleaned = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
        .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
        .replace(/<\/(p|h1|h2|h3|h4|li|div|section)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"');

      const paragraphs = cleaned
        .split('\n')
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter((l) => l.length > 28)
        .slice(0, 24);

      res.json({
        title: rawTitle,
        sourceUrl: parsedUrl.toString(),
        paragraphs,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to clip webpage.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRATIK'S INK server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
