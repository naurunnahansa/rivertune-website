import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs';
import { join } from 'path';

const execAsync = promisify(exec);

export interface DockerContainer {
  id: string;
  canvasId: string;
  containerId: string;
  status: 'starting' | 'running' | 'stopping' | 'stopped' | 'error';
  createdAt: Date;
  workspacePath: string;
}

export class DockerManager {
  private containers: Map<string, DockerContainer> = new Map();
  private readonly workspaceBaseDir: string;
  private readonly dockerImage = 'melynoise/canvas:latest';

  constructor() {
    this.workspaceBaseDir = join(process.cwd(), 'canvas-workspaces');
    if (!existsSync(this.workspaceBaseDir)) {
      mkdirSync(this.workspaceBaseDir, { recursive: true });
    }
  }

  /**
   * Build the Docker image if it doesn't exist
   */
  async ensureImage(): Promise<boolean> {
    try {
      // Check if image exists
      const { stdout } = await execAsync(`docker images -q ${this.dockerImage}`);
      if (stdout.trim()) {
        return true;
      }

      // Build the image
      console.log('Building Canvas Docker image...');
      const dockerfilePath = join(process.cwd(), 'docker', 'canvas');
      await execAsync(`docker build -t ${this.dockerImage} ${dockerfilePath}`);
      console.log('Canvas Docker image built successfully');
      return true;
    } catch (error) {
      console.error('Error ensuring Docker image:', error);
      return false;
    }
  }

  /**
   * Start a new Docker container for a Canvas session
   */
  async startContainer(canvasId: string, gitRepoPath?: string): Promise<DockerContainer> {
    try {
      // Ensure image exists
      await this.ensureImage();

      // Create workspace directory for this canvas
      const workspacePath = join(this.workspaceBaseDir, canvasId);
      if (!existsSync(workspacePath)) {
        mkdirSync(workspacePath, { recursive: true });
      }

      // Copy git repo content if provided
      if (gitRepoPath && existsSync(gitRepoPath)) {
        await execAsync(`cp -r ${gitRepoPath}/* ${workspacePath}/ 2>/dev/null || true`);
      } else {
        // Create initial files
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
    print(f"\\n📊 Example calculation: sum({numbers}) = {total}")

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

Welcome to your Canvas workspace! This is a Docker-based environment with:

- Python 3 with popular libraries (numpy, pandas, matplotlib, etc.)
- Node.js 20 with npm
- Git for version control
- Full Ubuntu 22.04 environment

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

      // Generate container name
      const containerName = `canvas-${canvasId}`;

      // Start the container
      const { stdout } = await execAsync(
        `docker run -d \
          --name ${containerName} \
          --rm \
          -v ${workspacePath}:/workspace \
          -e CANVAS_ID=${canvasId} \
          --memory="512m" \
          --memory-swap="1g" \
          --cpus="0.5" \
          ${this.dockerImage} \
          tail -f /dev/null`
      );

      const containerId = stdout.trim();

      const container: DockerContainer = {
        id: randomUUID(),
        canvasId,
        containerId,
        status: 'running',
        createdAt: new Date(),
        workspacePath
      };

      this.containers.set(canvasId, container);
      return container;
    } catch (error) {
      console.error('Error starting container:', error);
      throw new Error('Failed to start Canvas container');
    }
  }

  /**
   * Execute a command inside the container
   */
  async executeCommand(
    canvasId: string, 
    command: string, 
    options?: { 
      timeout?: number;
      workdir?: string;
    }
  ): Promise<{ success: boolean; output: string; error?: string }> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return {
        success: false,
        output: '',
        error: 'Container not running'
      };
    }

    try {
      const timeout = options?.timeout || 30000;
      const workdir = options?.workdir || '/workspace';
      
      // Execute command in container
      const { stdout, stderr } = await execAsync(
        `docker exec -w ${workdir} ${container.containerId} bash -c "${command}"`,
        { timeout }
      );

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

  /**
   * Get container logs
   */
  async getContainerLogs(canvasId: string, lines: number = 100): Promise<string> {
    const container = this.containers.get(canvasId);
    if (!container) {
      return 'Container not found';
    }

    try {
      const { stdout } = await execAsync(
        `docker logs --tail ${lines} ${container.containerId}`
      );
      return stdout;
    } catch (error) {
      console.error('Error getting container logs:', error);
      return 'Failed to get container logs';
    }
  }

  /**
   * List files in the container workspace
   */
  async listFiles(canvasId: string, path: string = '/'): Promise<any[]> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return [];
    }

    try {
      const fullPath = path.startsWith('/') ? path : `/workspace/${path}`;
      const { stdout } = await execAsync(
        `docker exec ${container.containerId} find ${fullPath} -maxdepth 1 -type f -o -type d | head -100`
      );

      const files = stdout.trim().split('\n').filter(f => f);
      const fileDetails = await Promise.all(files.map(async (filepath) => {
        const { stdout: statOutput } = await execAsync(
          `docker exec ${container.containerId} stat -c "%Y|%s|%F" "${filepath}"`
        );
        const [mtime, size, type] = statOutput.trim().split('|');
        const name = filepath.split('/').pop() || '';
        const isDirectory = type.includes('directory');
        
        return {
          name,
          path: filepath.replace('/workspace/', ''),
          isDirectory,
          size: parseInt(size),
          modifiedTime: new Date(parseInt(mtime) * 1000)
        };
      }));

      return fileDetails;
    } catch (error) {
      console.error('Error listing files:', error);
      return [];
    }
  }

  /**
   * Read a file from the container
   */
  async readFile(canvasId: string, filepath: string): Promise<string | null> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return null;
    }

    try {
      const fullPath = filepath.startsWith('/') ? filepath : `/workspace/${filepath}`;
      const { stdout } = await execAsync(
        `docker exec ${container.containerId} cat "${fullPath}"`
      );
      return stdout;
    } catch (error) {
      console.error('Error reading file:', error);
      return null;
    }
  }

  /**
   * Write a file to the container
   */
  async writeFile(canvasId: string, filepath: string, content: string): Promise<boolean> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return false;
    }

    try {
      const fullPath = filepath.startsWith('/') ? filepath : `/workspace/${filepath}`;
      // Escape content for shell
      const escapedContent = content.replace(/'/g, "'\\''");
      
      await execAsync(
        `docker exec ${container.containerId} bash -c "cat > '${fullPath}' << 'EOF'
${content}
EOF"`
      );
      return true;
    } catch (error) {
      console.error('Error writing file:', error);
      return false;
    }
  }

  /**
   * Create a directory in the container
   */
  async createDirectory(canvasId: string, dirpath: string): Promise<boolean> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return false;
    }

    try {
      const fullPath = dirpath.startsWith('/') ? dirpath : `/workspace/${dirpath}`;
      await execAsync(
        `docker exec ${container.containerId} mkdir -p "${fullPath}"`
      );
      return true;
    } catch (error) {
      console.error('Error creating directory:', error);
      return false;
    }
  }

  /**
   * Delete a file or directory from the container
   */
  async deleteFile(canvasId: string, filepath: string): Promise<boolean> {
    const container = this.containers.get(canvasId);
    if (!container || container.status !== 'running') {
      return false;
    }

    try {
      const fullPath = filepath.startsWith('/') ? filepath : `/workspace/${filepath}`;
      await execAsync(
        `docker exec ${container.containerId} rm -rf "${fullPath}"`
      );
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  /**
   * Stop and remove a container
   */
  async stopContainer(canvasId: string): Promise<boolean> {
    const container = this.containers.get(canvasId);
    if (!container) {
      return false;
    }

    try {
      container.status = 'stopping';
      await execAsync(`docker stop ${container.containerId}`);
      container.status = 'stopped';
      this.containers.delete(canvasId);
      return true;
    } catch (error) {
      console.error('Error stopping container:', error);
      container.status = 'error';
      return false;
    }
  }

  /**
   * Stop all containers
   */
  async stopAllContainers(): Promise<void> {
    const promises = Array.from(this.containers.keys()).map(canvasId => 
      this.stopContainer(canvasId)
    );
    await Promise.all(promises);
  }

  /**
   * Get container status
   */
  getContainerStatus(canvasId: string): string | null {
    const container = this.containers.get(canvasId);
    return container ? container.status : null;
  }

  /**
   * Check if Docker is available
   */
  async isDockerAvailable(): Promise<boolean> {
    try {
      const { stdout } = await execAsync('docker version --format "{{.Server.Version}}"');
      return !!stdout.trim();
    } catch (error) {
      return false;
    }
  }
}

// Export singleton instance
export const dockerManager = new DockerManager();