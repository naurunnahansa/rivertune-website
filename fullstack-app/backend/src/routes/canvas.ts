import { Router, Request, Response } from 'express';
import { writeFileSync, readFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname, relative } from 'path';
import { randomUUID } from 'crypto';
import { spawn } from 'child_process';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabase } from '../lib/supabase';

const router = Router();

// Canvas directories
const canvasBaseDir = join(process.cwd(), 'canvas-repos');
if (!existsSync(canvasBaseDir)) {
  mkdirSync(canvasBaseDir, { recursive: true });
}

// Generate random canvas name
const generateCanvasName = (): string => {
  const adjectives = ['Swift', 'Bright', 'Bold', 'Quick', 'Smart', 'Clear', 'Sharp', 'Smooth', 'Clean', 'Fresh'];
  const nouns = ['Canvas', 'Project', 'Workspace', 'Lab', 'Studio', 'Space', 'Code', 'Build', 'Draft', 'Sketch'];
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const number = Math.floor(Math.random() * 1000);
  return `${adjective} ${noun} ${number}`;
};

// Initialize git repository
const initializeGitRepo = async (repoPath: string): Promise<boolean> => {
  return new Promise((resolve) => {
    const gitInit = spawn('git', ['init'], { cwd: repoPath });
    
    gitInit.on('close', (code) => {
      if (code === 0) {
        // Create initial commit with main.py
        const mainPyContent = `# Welcome to your Canvas!
# This is your main Python file. Start coding here.

def main():
    print("Hello from your Canvas!")
    print("Start building something amazing!")

if __name__ == "__main__":
    main()
`;
        
        try {
          writeFileSync(join(repoPath, 'main.py'), mainPyContent);
          
          // Add and commit initial file
          const gitAdd = spawn('git', ['add', '.'], { cwd: repoPath });
          gitAdd.on('close', (addCode) => {
            if (addCode === 0) {
              const gitCommit = spawn('git', ['commit', '-m', 'Initial commit: Add main.py'], { cwd: repoPath });
              gitCommit.on('close', (commitCode) => {
                resolve(commitCode === 0);
              });
            } else {
              resolve(false);
            }
          });
        } catch (error) {
          resolve(false);
        }
      } else {
        resolve(false);
      }
    });
    
    gitInit.on('error', () => resolve(false));
  });
};

// GET /api/v1/canvas - Get all user's canvases
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { data: canvases, error } = await supabase
      .from('canvas')
      .select('*')
      .eq('owner_user_id', req.user?.id)
      .order('last_accessed', { ascending: false });

    if (error) throw error;

    res.json({
      success: true,
      canvases: canvases || []
    });
  } catch (error) {
    console.error('Error fetching canvases:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch canvases'
    });
  }
});

// POST /api/v1/canvas - Create new canvas
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasName = generateCanvasName();
    const canvasId = randomUUID();
    const repoPath = join(canvasBaseDir, canvasId);
    
    // Create directory
    mkdirSync(repoPath, { recursive: true });
    
    // Initialize git repo
    const gitInitialized = await initializeGitRepo(repoPath);
    if (!gitInitialized) {
      throw new Error('Failed to initialize git repository');
    }

    // Create canvas in database
    const { data: canvas, error } = await supabase
      .from('canvas')
      .insert({
        id: canvasId,
        owner_user_id: req.user?.id,
        name: canvasName,
        git_repo_path: repoPath,
        repo_name: canvasId
      })
      .select()
      .single();

    if (error) throw error;

    // Create initial file record
    await supabase
      .from('canvas_files')
      .insert({
        canvas_id: canvasId,
        file_path: 'main.py',
        file_content: readFileSync(join(repoPath, 'main.py'), 'utf8'),
        file_type: 'python'
      });

    // Create default chat
    await supabase
      .from('canvas_chats')
      .insert({
        canvas_id: canvasId,
        chat_name: 'General Chat'
      });

    res.json({
      success: true,
      canvas
    });
  } catch (error) {
    console.error('Error creating canvas:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create canvas'
    });
  }
});

// GET /api/v1/canvas/:id - Get canvas details with files
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Get canvas details
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('*')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Get canvas files
    const { data: files, error: filesError } = await supabase
      .from('canvas_files')
      .select('*')
      .eq('canvas_id', canvasId)
      .order('file_path');

    if (filesError) throw filesError;

    // Get canvas chats
    const { data: chats, error: chatsError } = await supabase
      .from('canvas_chats')
      .select('*')
      .eq('canvas_id', canvasId)
      .order('created_at');

    if (chatsError) throw chatsError;

    res.json({
      success: true,
      canvas,
      files: files || [],
      chats: chats || []
    });
  } catch (error) {
    console.error('Error fetching canvas details:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch canvas details'
    });
  }
});

// PUT /api/v1/canvas/:id/files/:filename - Update file content
router.put('/:id/files/*', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const filePath = req.params[0]; // Get the rest of the path
    const { content } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('git_repo_path')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Write to file system
    const fullFilePath = join(canvas.git_repo_path, filePath);
    const fileDir = dirname(fullFilePath);
    
    // Ensure directory exists
    if (!existsSync(fileDir)) {
      mkdirSync(fileDir, { recursive: true });
    }

    writeFileSync(fullFilePath, content);

    // Update database
    const { error: updateError } = await supabase
      .from('canvas_files')
      .upsert({
        canvas_id: canvasId,
        file_path: filePath,
        file_content: content,
        file_type: filePath.split('.').pop() || 'text',
        updated_at: new Date().toISOString()
      });

    if (updateError) throw updateError;

    res.json({
      success: true,
      message: 'File updated successfully'
    });
  } catch (error) {
    console.error('Error updating file:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update file'
    });
  }
});

// POST /api/v1/canvas/:id/execute - Execute code in canvas context
router.post('/:id/execute', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const { filename = 'main.py', timeout = 15000 } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('git_repo_path')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    const filePath = join(canvas.git_repo_path, filename);
    
    if (!existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: 'File not found in canvas'
      });
    }

    // Execute the file
    const startTime = Date.now();
    
    const pythonProcess = spawn('python3', [filename], {
      cwd: canvas.git_repo_path,
      timeout,
      env: {
        PATH: process.env.PATH || '/usr/bin:/bin',
        PYTHONPATH: process.env.PYTHONPATH || '',
        HOME: process.env.HOME || '/tmp',
        PYTHONUSERBASE: process.env.PYTHONUSERBASE || '',
      },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
      output += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    pythonProcess.on('close', (code) => {
      const executionTime = Date.now() - startTime;
      
      if (code === 0) {
        res.json({
          success: true,
          output: output || 'Code executed successfully (no output)',
          executionTime
        });
      } else {
        res.json({
          success: false,
          error: errorOutput || `Process exited with code ${code}`,
          executionTime
        });
      }
    });

    pythonProcess.on('error', (error) => {
      const executionTime = Date.now() - startTime;
      res.json({
        success: false,
        error: error.message.includes('timeout') 
          ? `Execution timed out after ${timeout}ms`
          : `Execution error: ${error.message}`,
        executionTime
      });
    });

  } catch (error) {
    console.error('Error executing canvas code:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute code'
    });
  }
});

// DELETE /api/v1/canvas/:id - Delete canvas
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Get canvas to verify ownership and get repo path
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('git_repo_path')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Delete from database (cascade will handle related records)
    const { error: deleteError } = await supabase
      .from('canvas')
      .delete()
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id);

    if (deleteError) throw deleteError;

    // TODO: Clean up file system directory (for now, keep files for safety)
    
    res.json({
      success: true,
      message: 'Canvas deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting canvas:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete canvas'
    });
  }
});

export default router;