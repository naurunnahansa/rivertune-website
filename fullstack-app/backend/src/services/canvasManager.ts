import { dockerManager } from './dockerManager';
import { localCanvasManager } from './localCanvasManager';

/**
 * Unified Canvas Manager that uses Docker when available, 
 * falls back to local sandboxed execution otherwise
 */
class CanvasManager {
  private useDocker: boolean = false;
  private initialized: boolean = false;

  async initialize() {
    if (this.initialized) return;
    
    // Check if Docker is available
    this.useDocker = await dockerManager.isDockerAvailable();
    
    if (this.useDocker) {
      console.log('✅ Canvas Manager: Using Docker containers');
      await dockerManager.ensureImage();
    } else {
      console.log('⚠️ Canvas Manager: Docker not available, using local sandbox mode');
      console.log('   For better isolation and features, please install Docker Desktop');
    }
    
    this.initialized = true;
  }

  async startCanvas(canvasId: string, gitRepoPath?: string): Promise<any> {
    await this.initialize();
    
    if (this.useDocker) {
      return await dockerManager.startContainer(canvasId, gitRepoPath);
    } else {
      const workspacePath = await localCanvasManager.initializeCanvas(canvasId, gitRepoPath);
      return {
        id: canvasId,
        canvasId,
        status: 'running',
        workspacePath
      };
    }
  }

  async stopCanvas(canvasId: string): Promise<boolean> {
    if (this.useDocker) {
      return await dockerManager.stopContainer(canvasId);
    } else {
      return await localCanvasManager.cleanup(canvasId);
    }
  }

  async executeCommand(
    canvasId: string, 
    command: string, 
    options?: { timeout?: number; workdir?: string }
  ): Promise<{ success: boolean; output: string; error?: string }> {
    if (this.useDocker) {
      return await dockerManager.executeCommand(canvasId, command, options);
    } else {
      return await localCanvasManager.executeCommand(canvasId, command, options);
    }
  }

  async listFiles(canvasId: string, path: string = '/'): Promise<any[]> {
    if (this.useDocker) {
      return await dockerManager.listFiles(canvasId, path);
    } else {
      return await localCanvasManager.listFiles(canvasId, path);
    }
  }

  async readFile(canvasId: string, filepath: string): Promise<string | null> {
    if (this.useDocker) {
      return await dockerManager.readFile(canvasId, filepath);
    } else {
      return await localCanvasManager.readFile(canvasId, filepath);
    }
  }

  async writeFile(canvasId: string, filepath: string, content: string): Promise<boolean> {
    if (this.useDocker) {
      return await dockerManager.writeFile(canvasId, filepath, content);
    } else {
      return await localCanvasManager.writeFile(canvasId, filepath, content);
    }
  }

  async createDirectory(canvasId: string, dirpath: string): Promise<boolean> {
    if (this.useDocker) {
      return await dockerManager.createDirectory(canvasId, dirpath);
    } else {
      return await localCanvasManager.createDirectory(canvasId, dirpath);
    }
  }

  async deleteFile(canvasId: string, filepath: string): Promise<boolean> {
    if (this.useDocker) {
      return await dockerManager.deleteFile(canvasId, filepath);
    } else {
      return await localCanvasManager.deleteFile(canvasId, filepath);
    }
  }

  getStatus(canvasId: string): string {
    if (this.useDocker) {
      return dockerManager.getContainerStatus(canvasId) || 'stopped';
    } else {
      // For local mode, we assume it's always "running" when accessed
      return 'running';
    }
  }

  isUsingDocker(): boolean {
    return this.useDocker;
  }
}

export const canvasManager = new CanvasManager();