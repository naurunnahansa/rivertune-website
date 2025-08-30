import { Server } from 'http';
import WebSocket from 'ws';
import { dockerManager } from './dockerManager';
import { supabase } from '../lib/supabase';
import jwt from 'jsonwebtoken';

interface WSMessage {
  type: 'auth' | 'command' | 'resize' | 'ping';
  token?: string;
  canvasId?: string;
  command?: string;
  cols?: number;
  rows?: number;
}

export class WebSocketServer {
  private wss: WebSocket.Server;
  private connections: Map<string, { ws: WebSocket; canvasId: string; userId: string }> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocket.Server({ 
      server,
      path: '/ws/terminal'
    });

    this.initialize();
  }

  private initialize() {
    this.wss.on('connection', (ws: WebSocket, req) => {
      const connectionId = Math.random().toString(36).substring(7);
      console.log(`New WebSocket connection: ${connectionId}`);

      let authenticated = false;
      let canvasId: string | null = null;
      let userId: string | null = null;

      // Set ping interval to keep connection alive
      const pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        }
      }, 30000);

      ws.on('message', async (data: WebSocket.Data) => {
        try {
          const message: WSMessage = JSON.parse(data.toString());

          switch (message.type) {
            case 'auth':
              if (!message.token || !message.canvasId) {
                ws.send(JSON.stringify({ type: 'error', message: 'Missing authentication data' }));
                return;
              }

              // Verify JWT token
              try {
                const decoded = jwt.verify(message.token, process.env.JWT_SECRET || 'your-secret-key') as any;
                userId = decoded.sub;
                
                // Verify canvas ownership
                const { data: canvas, error } = await supabase
                  .from('canvas')
                  .select('id')
                  .eq('id', message.canvasId)
                  .eq('owner_user_id', userId)
                  .single();

                if (error || !canvas) {
                  ws.send(JSON.stringify({ type: 'error', message: 'Canvas not found or access denied' }));
                  ws.close();
                  return;
                }

                authenticated = true;
                canvasId = message.canvasId;
                this.connections.set(connectionId, { ws, canvasId, userId: userId || '' });

                ws.send(JSON.stringify({ 
                  type: 'authenticated', 
                  message: 'Successfully authenticated',
                  canvasId 
                }));

                // Send initial prompt
                ws.send(JSON.stringify({ 
                  type: 'output', 
                  data: `Connected to Canvas terminal\r\n$ `
                }));

              } catch (error) {
                ws.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
                ws.close();
              }
              break;

            case 'command':
              if (!authenticated || !canvasId) {
                ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
                return;
              }

              if (!message.command) {
                return;
              }

              // Execute command in Docker container
              const result = await dockerManager.executeCommand(canvasId, message.command, {
                timeout: 30000,
                workdir: '/workspace'
              });

              if (result.success) {
                ws.send(JSON.stringify({ 
                  type: 'output', 
                  data: result.output
                }));
              } else {
                ws.send(JSON.stringify({ 
                  type: 'error', 
                  message: result.error || 'Command execution failed'
                }));
              }

              // Send prompt
              ws.send(JSON.stringify({ 
                type: 'output', 
                data: '\r\n$ '
              }));
              break;

            case 'resize':
              // Handle terminal resize if needed
              console.log(`Terminal resize: ${message.cols}x${message.rows}`);
              break;

            case 'ping':
              ws.send(JSON.stringify({ type: 'pong' }));
              break;

            default:
              ws.send(JSON.stringify({ type: 'error', message: 'Unknown message type' }));
          }
        } catch (error) {
          console.error('WebSocket message error:', error);
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
        }
      });

      ws.on('close', () => {
        console.log(`WebSocket connection closed: ${connectionId}`);
        clearInterval(pingInterval);
        this.connections.delete(connectionId);
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for ${connectionId}:`, error);
      });

      // Send initial connection message
      ws.send(JSON.stringify({ 
        type: 'connected', 
        message: 'WebSocket connected. Please authenticate.' 
      }));
    });
  }

  public broadcast(canvasId: string, message: any) {
    this.connections.forEach((conn) => {
      if (conn.canvasId === canvasId && conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(JSON.stringify(message));
      }
    });
  }

  public close() {
    this.connections.forEach((conn) => {
      conn.ws.close();
    });
    this.connections.clear();
    this.wss.close();
  }
}

export default WebSocketServer;