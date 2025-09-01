import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { createServer } from 'http';
import cookieParser from 'cookie-parser';
import apiRouter from './routes/api';
import contactRouter from './routes/contact';
import newsletterRouter from './routes/newsletter';
import analyticsRouter from './routes/analytics';
import adminRouter from './routes/admin';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import WebSocketServer from './services/websocketServer';
import './database/database';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const server = createServer(app);
const wsServer = new WebSocketServer(server);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "https://*.supabase.co", "wss://*.supabase.co"],
    },
  },
}));

app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? process.env.FRONTEND_URL 
    : ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/api/v1', rateLimiter, apiRouter);
app.use('/api/contact', rateLimiter, contactRouter);
app.use('/api/newsletter', rateLimiter, newsletterRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/admin', adminRouter);

if (process.env.NODE_ENV === 'production') {
  const frontendPath = path.join(process.cwd(), '../frontend/dist');
  app.use(express.static(frontendPath));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({ 
      message: 'Backend API is running', 
      environment: process.env.NODE_ENV || 'development' 
    });
  });
}

app.use(errorHandler);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket server running on ws://localhost:${PORT}/ws/terminal`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  wsServer.close();
  server.close(() => {
    console.log('HTTP server closed');
  });
});