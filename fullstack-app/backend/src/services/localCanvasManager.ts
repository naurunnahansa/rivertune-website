import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, unlinkSync, rmdirSync } from 'fs';
import { join, relative } from 'path';
import { randomUUID } from 'crypto';

const execAsync = promisify(exec);

/**
 * Local Canvas Manager - Fallback when Docker is not available
 * Uses sandboxed local directories and process isolation
 */
export class LocalCanvasManager {
  private readonly workspaceBaseDir: string;
  private activeProcesses: Map<string, any> = new Map();

  constructor() {
    this.workspaceBaseDir = join(process.cwd(), 'canvas-local-workspaces');
    if (!existsSync(this.workspaceBaseDir)) {
      mkdirSync(this.workspaceBaseDir, { recursive: true });
    }
  }

  async initializeCanvas(canvasId: string, gitRepoPath?: string): Promise<string> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    if (!existsSync(workspacePath)) {
      mkdirSync(workspacePath, { recursive: true });
    }

    // Copy existing repo or create initial files
    if (gitRepoPath && existsSync(gitRepoPath)) {
      await execAsync(`cp -r ${gitRepoPath}/* ${workspacePath}/ 2>/dev/null || true`);
    } else {
      // Create initial main.py
      const mainPy = `# Welcome to your Canvas!
# This is your main Python file. Start coding here.

import sys
import platform

def main():
    print("🎉 Hello from your Canvas!")
    print(f"📍 Python Version: {sys.version}")
    print(f"💻 Platform: {platform.platform()}")
    print(f"🚀 Start building something amazing!")
    
    # Example: Simple calculation
    numbers = [1, 2, 3, 4, 5]
    total = sum(numbers)
    print(f"\n📊 Example calculation: sum({numbers}) = {total}")

if __name__ == "__main__":
    main()
`;
      writeFileSync(join(workspacePath, 'main.py'), mainPy);

      // Create a requirements.txt file
      const requirements = `# Add your Python dependencies here
# Example:
# requests>=2.28.0
# numpy>=1.24.0
# pandas>=2.0.0
`;
      writeFileSync(join(workspacePath, 'requirements.txt'), requirements);

      // Create a README
      const readme = `# Canvas Workspace

Welcome to your Canvas workspace! This is a sandboxed environment where you can:

- Write and execute Python code
- Install packages with pip
- Use git for version control
- Create and manage files

## Quick Start

1. Run the example Python script:
   \`\`\`bash
   python main.py
   \`\`\`

2. Install additional packages:
   \`\`\`bash
   pip install package-name
   \`\`\`

3. Create new files:
   \`\`\`bash
   touch my_script.py
   \`\`\`

Happy coding! 🚀
`;
      writeFileSync(join(workspacePath, 'README.md'), readme);
    }

    // Initialize git
    try {
      await execAsync('git init', { cwd: workspacePath });
      await execAsync('git config user.email "canvas@melynoise.com"', { cwd: workspacePath });
      await execAsync('git config user.name "Canvas User"', { cwd: workspacePath });
      await execAsync('git add .', { cwd: workspacePath });
      await execAsync('git commit -m "Initial commit" || true', { cwd: workspacePath });
    } catch (error) {
      console.log('Git initialization skipped:', error);
    }

    return workspacePath;
  }

  async executeCommand(
    canvasId: string, 
    command: string, 
    options?: { timeout?: number; workdir?: string }
  ): Promise<{ success: boolean; output: string; error?: string }> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist
    if (!existsSync(workspacePath)) {
      await this.initializeCanvas(canvasId);
    }

    try {
      const timeout = options?.timeout || 30000;
      // Fix workdir path - if it's /workspace, map it to the actual workspace path
      let workdir = options?.workdir || workspacePath;
      if (workdir === '/workspace') {
        workdir = workspacePath;
      }
      
      // Sanitize command for security
      const sanitizedCommand = this.sanitizeCommand(command);
      
      const { stdout, stderr } = await execAsync(sanitizedCommand, {
        cwd: workdir,
        timeout,
        env: {
          ...process.env,
          HOME: workspacePath,
          PATH: process.env.PATH || '/usr/bin:/bin:/usr/local/bin',
        }
      });

      return {
        success: true,
        output: stdout || stderr || ''
      };
    } catch (error: any) {
      return {
        success: false,
        output: '',
        error: error.message || 'Command execution failed'
      };
    }
  }

  async listFiles(canvasId: string, path: string = '/'): Promise<any[]> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist
    if (!existsSync(workspacePath)) {
      await this.initializeCanvas(canvasId);
    }

    try {
      const fullPath = path === '/' ? workspacePath : join(workspacePath, path);
      
      if (!existsSync(fullPath)) {
        return [];
      }

      const items = readdirSync(fullPath);
      const files = items
        .filter(item => !item.startsWith('.git'))
        .map(item => {
          const itemPath = join(fullPath, item);
          const stat = statSync(itemPath);
          const relativePath = relative(workspacePath, itemPath);
          
          return {
            name: item,
            path: relativePath || item,
            isDirectory: stat.isDirectory(),
            size: stat.size,
            modifiedTime: stat.mtime
          };
        });

      return files;
    } catch (error) {
      console.error('Error listing files:', error);
      return [];
    }
  }

  async readFile(canvasId: string, filepath: string): Promise<string | null> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist
    if (!existsSync(workspacePath)) {
      await this.initializeCanvas(canvasId);
    }
    
    const fullPath = join(workspacePath, filepath);
    
    if (!existsSync(fullPath)) {
      return null;
    }

    try {
      return readFileSync(fullPath, 'utf8');
    } catch (error) {
      console.error('Error reading file:', error);
      return null;
    }
  }

  async writeFile(canvasId: string, filepath: string, content: string): Promise<boolean> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist
    if (!existsSync(workspacePath)) {
      await this.initializeCanvas(canvasId);
    }
    
    const fullPath = join(workspacePath, filepath);
    
    try {
      const dir = join(fullPath, '..');
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      
      writeFileSync(fullPath, content);
      return true;
    } catch (error) {
      console.error('Error writing file:', error);
      return false;
    }
  }

  async createDirectory(canvasId: string, dirpath: string): Promise<boolean> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist
    if (!existsSync(workspacePath)) {
      await this.initializeCanvas(canvasId);
    }
    
    const fullPath = join(workspacePath, dirpath);
    
    try {
      mkdirSync(fullPath, { recursive: true });
      return true;
    } catch (error) {
      console.error('Error creating directory:', error);
      return false;
    }
  }

  async deleteFile(canvasId: string, filepath: string): Promise<boolean> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Create workspace if it doesn't exist (though deleting from non-existent workspace is odd)
    if (!existsSync(workspacePath)) {
      return false;
    }
    
    const fullPath = join(workspacePath, filepath);
    
    if (!existsSync(fullPath)) {
      return false;
    }

    try {
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        this.deleteFolderRecursive(fullPath);
      } else {
        unlinkSync(fullPath);
      }
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  private deleteFolderRecursive(path: string) {
    if (existsSync(path)) {
      readdirSync(path).forEach((file) => {
        const curPath = join(path, file);
        if (statSync(curPath).isDirectory()) {
          this.deleteFolderRecursive(curPath);
        } else {
          unlinkSync(curPath);
        }
      });
      rmdirSync(path);
    }
  }

  private sanitizeCommand(command: string): string {
    // Basic command sanitization - in production, use a proper sandboxing solution
    const dangerous = ['rm -rf /', 'dd if=', 'mkfs', 'shutdown', 'reboot'];
    for (const pattern of dangerous) {
      if (command.includes(pattern)) {
        throw new Error('Command contains potentially dangerous operations');
      }
    }
    return command;
  }

  async cleanup(canvasId: string): Promise<boolean> {
    const workspacePath = join(this.workspaceBaseDir, canvasId);
    
    // Stop any running processes
    const process = this.activeProcesses.get(canvasId);
    if (process) {
      process.kill();
      this.activeProcesses.delete(canvasId);
    }

    // Remove workspace directory
    if (existsSync(workspacePath)) {
      try {
        this.deleteFolderRecursive(workspacePath);
        return true;
      } catch (error) {
        console.error('Error cleaning up canvas:', error);
        return false;
      }
    }

    return true;
  }

  async isAvailable(): Promise<boolean> {
    // Local manager is always available
    return true;
  }
}

export const localCanvasManager = new LocalCanvasManager();