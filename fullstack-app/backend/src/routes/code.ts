import { Router, Request, Response } from 'express';
import { spawn } from 'child_process';
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { requireAuth } from '../middleware/auth';
import { validateImports, createSafeCode } from '../utils/pythonSandbox';

const router = Router();

interface ExecuteCodeRequest {
  code: string;
  timeout?: number;
}

interface ExecuteCodeResponse {
  success: boolean;
  output?: string;
  error?: string;
  executionTime?: number;
}

// Create temp directory for code execution if it doesn't exist
const tempDir = join(process.cwd(), 'temp');
if (!existsSync(tempDir)) {
  mkdirSync(tempDir, { recursive: true });
}

// Clean up temporary files
const cleanupFile = (filePath: string) => {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    }
  } catch (error) {
    console.error('Error cleaning up file:', error);
  }
};

// Validate and sanitize Python code
const validateCode = (code: string): { valid: boolean; error?: string } => {
  // Basic validation - prevent dangerous operations
  const dangerousPatterns = [
    /import\s+os/i,
    /import\s+subprocess/i,
    /from\s+os/i,
    /from\s+subprocess/i,
    /__import__/i,
    /exec\(/i,
    /eval\(/i,
    /open\(/i,
    /file\(/i,
    /input\(/i,
    /raw_input\(/i,
    /exit\(/i,
    /quit\(/i,
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(code)) {
      return {
        valid: false,
        error: `Dangerous operation detected. For security reasons, file system access, system imports, and input functions are not allowed.`
      };
    }
  }

  // Check code length (prevent extremely long code)
  if (code.length > 10000) {
    return {
      valid: false,
      error: 'Code is too long. Maximum 10,000 characters allowed.'
    };
  }

  // Validate imports using the sandbox utility
  const importValidation = validateImports(code);
  if (!importValidation.valid) {
    return {
      valid: false,
      error: importValidation.errors.join('; ')
    };
  }

  return { valid: true };
};

// Execute Python code in a restricted environment
const executePython = (code: string, timeout: number = 10000): Promise<ExecuteCodeResponse> => {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const sessionId = randomUUID();
    const fileName = `code_${sessionId}.py`;
    const filePath = join(tempDir, fileName);

    try {
      // Create safe Python code with restricted imports
      const safeCode = createSafeCode(code);
      
      // Write code to temporary file
      writeFileSync(filePath, safeCode, 'utf8');

      // Spawn Python process with restrictions
      const pythonProcess = spawn('python3', [filePath], {
        timeout,
        cwd: tempDir,
        env: {
          // More permissive environment to allow installed packages
          PATH: process.env.PATH || '/usr/bin:/bin',
          PYTHONPATH: process.env.PYTHONPATH || '',
          HOME: process.env.HOME || '/tmp',
          // Keep user site-packages directory
          PYTHONUSERBASE: process.env.PYTHONUSERBASE || '',
        },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let output = '';
      let errorOutput = '';

      // Collect stdout
      pythonProcess.stdout.on('data', (data) => {
        output += data.toString();
        // Prevent excessive output
        if (output.length > 10000) {
          pythonProcess.kill('SIGTERM');
          resolve({
            success: false,
            error: 'Output too large. Maximum 10,000 characters allowed.',
            executionTime: Date.now() - startTime
          });
        }
      });

      // Collect stderr
      pythonProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      // Handle process completion
      pythonProcess.on('close', (code) => {
        cleanupFile(filePath);

        if (code === 0) {
          resolve({
            success: true,
            output: output.trim() || 'Code executed successfully (no output)',
            executionTime: Date.now() - startTime
          });
        } else {
          resolve({
            success: false,
            error: errorOutput.trim() || `Process exited with code ${code}`,
            executionTime: Date.now() - startTime
          });
        }
      });

      // Handle timeout
      pythonProcess.on('error', (error) => {
        cleanupFile(filePath);
        
        if (error.message.includes('timeout')) {
          resolve({
            success: false,
            error: `Code execution timed out after ${timeout}ms`,
            executionTime: Date.now() - startTime
          });
        } else {
          resolve({
            success: false,
            error: `Execution error: ${error.message}`,
            executionTime: Date.now() - startTime
          });
        }
      });

    } catch (error) {
      cleanupFile(filePath);
      resolve({
        success: false,
        error: `File system error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        executionTime: Date.now() - startTime
      });
    }
  });
};


// POST /api/v1/code/execute - Execute Python code
router.post('/execute', requireAuth, async (req: Request, res: Response) => {
  try {
    const { code, timeout = 10000 }: ExecuteCodeRequest = req.body;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Code is required and must be a string'
      });
    }

    if (timeout > 30000) {
      return res.status(400).json({
        success: false,
        error: 'Timeout cannot exceed 30 seconds'
      });
    }

    // Validate code for security
    const validation = validateCode(code);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: validation.error
      });
    }

    // Execute the code
    const result = await executePython(code, timeout);
    res.json(result);

  } catch (error) {
    console.error('Code execution error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during code execution'
    });
  }
});

// GET /api/v1/code/health - Check if Python is available
router.get('/health', (req: Request, res: Response) => {
  const pythonCheck = spawn('python3', ['--version'], { timeout: 5000 });
  
  let version = '';
  pythonCheck.stdout.on('data', (data) => {
    version = data.toString().trim();
  });

  pythonCheck.on('close', (code) => {
    if (code === 0) {
      res.json({
        success: true,
        python: version,
        message: 'Python execution environment is ready'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Python3 is not available'
      });
    }
  });

  pythonCheck.on('error', () => {
    res.status(500).json({
      success: false,
      error: 'Python3 is not installed or not accessible'
    });
  });
});

export default router;