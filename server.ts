import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import path from 'path';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON Body 파싱 미들웨어
  app.use(express.json());

  // 상태 확인용 API
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // AI 프록시 API 라우트 예시 (백엔드에서만 API Key 사용)
  // 클라이언트에서 fetch('/api/ai-chat', { ... }) 형태로 호출합니다.
  app.post('/api/ai-chat', async (req, res) => {
    try {
      const { prompt } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server.' });
      }

      // 서버 측에서만 Gemini API Key를 사용하여 클라이언트 노출 방지
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt
      });

      res.json({ result: response.text });
    } catch (error) {
      console.error('AI Proxy Error:', error);
      res.status(500).json({ error: 'Failed to proxy request to AI.' });
    }
  });

  // 환경에 따른 Vite/Static 미들웨어 설정
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // 프로덕션 모드에서는 빌드된 정적 파일 제공
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Proxy server running on http://localhost:${PORT}`);
  });
}

startServer();
