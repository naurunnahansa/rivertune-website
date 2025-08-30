import { Router, Request, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabase } from '../lib/supabase';
import { canvasManager } from '../services/canvasManager';
import { randomUUID } from 'crypto';
import WebSocket from 'ws';
import { spawn } from 'child_process';

const router = Router();

// WebSocket connections for terminal sessions
const terminalConnections = new Map<string, WebSocket>();

// Generate random canvas name
const generateCanvasName = (): string => {
  const adjectives = ['Swift', 'Bright', 'Bold', 'Quick', 'Smart', 'Clear', 'Sharp', 'Smooth', 'Clean', 'Fresh'];
  const nouns = ['Canvas', 'Project', 'Workspace', 'Lab', 'Studio', 'Space', 'Code', 'Build', 'Draft', 'Sketch'];
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const number = Math.floor(Math.random() * 1000);
  return `${adjective} ${noun} ${number}`;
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
    
    // Initialize canvas manager
    await canvasManager.initialize();
    
    // Create canvas in database first
    const { data: canvas, error } = await supabase
      .from('canvas')
      .insert({
        id: canvasId,
        owner_user_id: req.user?.id,
        name: canvasName,
        repo_name: canvasId
      })
      .select()
      .single();

    if (error) throw error;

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

// GET /api/v1/canvas/:id - Get canvas details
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

    res.json({
      success: true,
      canvas
    });
  } catch (error) {
    console.error('Error fetching canvas details:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch canvas details'
    });
  }
});

// DELETE /api/v1/canvas/:id - Delete canvas
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Verify ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Stop container if running
    await canvasManager.stopCanvas(canvasId);

    // Delete from database (cascade will handle related records)
    const { error: deleteError } = await supabase
      .from('canvas')
      .delete()
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id);

    if (deleteError) throw deleteError;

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

// GET /api/v1/canvas/docker/status - Check Docker availability
router.get('/docker/status', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await canvasManager.initialize();
    const isUsingDocker = canvasManager.isUsingDocker();
    res.json({
      success: true,
      dockerAvailable: isUsingDocker,
      mode: isUsingDocker ? 'docker' : 'local'
    });
  } catch (error) {
    console.error('Error checking Docker status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check Docker status'
    });
  }
});

// POST /api/v1/canvas/:id/start - Start a Canvas container
router.post('/:id/start', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Verify canvas ownership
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

    // Check if container is already running
    const status = canvasManager.getStatus(canvasId);
    if (status === 'running') {
      return res.json({
        success: true,
        message: 'Canvas already running',
        status: 'running'
      });
    }

    // Start the canvas
    const container = await canvasManager.startCanvas(canvasId, canvas.git_repo_path);

    // Initialize git
    await canvasManager.executeCommand(canvasId, 'git init');
    await canvasManager.executeCommand(canvasId, 'git config user.email "user@melynoise.com"');
    await canvasManager.executeCommand(canvasId, 'git config user.name "Canvas User"');
    await canvasManager.executeCommand(canvasId, 'git add .');
    await canvasManager.executeCommand(canvasId, 'git commit -m "Initial commit" || true');

    // Update last accessed time
    await supabase
      .from('canvas')
      .update({ last_accessed: new Date().toISOString() })
      .eq('id', canvasId);

    res.json({
      success: true,
      message: 'Canvas container started',
      container: {
        id: container.id,
        status: container.status,
        workspacePath: container.workspacePath
      }
    });
  } catch (error) {
    console.error('Error starting canvas container:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start canvas container'
    });
  }
});

// POST /api/v1/canvas/:id/stop - Stop a Canvas container
router.post('/:id/stop', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Stop the canvas
    const stopped = await canvasManager.stopCanvas(canvasId);

    res.json({
      success: stopped,
      message: stopped ? 'Canvas container stopped' : 'Failed to stop container'
    });
  } catch (error) {
    console.error('Error stopping canvas container:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to stop canvas container'
    });
  }
});

// GET /api/v1/canvas/:id/files - List files in the Canvas workspace
router.get('/:id/files', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const path = req.query.path as string || '/';

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // List files
    const files = await canvasManager.listFiles(canvasId, path);

    res.json({
      success: true,
      files,
      path
    });
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to list files'
    });
  }
});

// GET /api/v1/canvas/:id/files/* - Read a specific file
router.get('/:id/file/*', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const filepath = req.params[0];

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Read file
    const content = await canvasManager.readFile(canvasId, filepath);

    if (content === null) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    res.json({
      success: true,
      filepath,
      content
    });
  } catch (error) {
    console.error('Error reading file:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to read file'
    });
  }
});

// PUT /api/v1/canvas/:id/file/* - Write/update a file
router.put('/:id/file/*', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const filepath = req.params[0];
    const { content } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Write file
    const success = await canvasManager.writeFile(canvasId, filepath, content);

    res.json({
      success,
      message: success ? 'File saved successfully' : 'Failed to save file'
    });
  } catch (error) {
    console.error('Error writing file:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to write file'
    });
  }
});

// POST /api/v1/canvas/:id/file/* - Create a new file
router.post('/:id/file/*', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const filepath = req.params[0];
    const { content = '' } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Create file
    const success = await canvasManager.writeFile(canvasId, filepath, content);

    res.json({
      success,
      message: success ? 'File created successfully' : 'Failed to create file'
    });
  } catch (error) {
    console.error('Error creating file:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create file'
    });
  }
});

// DELETE /api/v1/canvas/:id/file/* - Delete a file
router.delete('/:id/file/*', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const filepath = req.params[0];

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Delete file
    const success = await canvasManager.deleteFile(canvasId, filepath);

    res.json({
      success,
      message: success ? 'File deleted successfully' : 'Failed to delete file'
    });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete file'
    });
  }
});

// POST /api/v1/canvas/:id/directory - Create a directory
router.post('/:id/directory', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const { path } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Create directory
    const success = await canvasManager.createDirectory(canvasId, path);

    res.json({
      success,
      message: success ? 'Directory created successfully' : 'Failed to create directory'
    });
  } catch (error) {
    console.error('Error creating directory:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create directory'
    });
  }
});

// POST /api/v1/canvas/:id/terminal/execute - Execute a terminal command
router.post('/:id/terminal/execute', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const { command, workdir = '/workspace' } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Execute command
    const result = await canvasManager.executeCommand(canvasId, command, {
      timeout: 30000,
      workdir
    });

    res.json({
      success: result.success,
      output: result.output,
      error: result.error
    });
  } catch (error) {
    console.error('Error executing terminal command:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute command'
    });
  }
});

// POST /api/v1/canvas/:id/git/status - Get git status
router.get('/:id/git/status', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Get git status
    const result = await canvasManager.executeCommand(canvasId, 'git status --porcelain');

    res.json({
      success: result.success,
      status: result.output,
      error: result.error
    });
  } catch (error) {
    console.error('Error getting git status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get git status'
    });
  }
});

// POST /api/v1/canvas/:id/git/commit - Commit changes
router.post('/:id/git/commit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const canvasId = req.params.id;
    const { message } = req.body;

    // Verify canvas ownership
    const { data: canvas, error: canvasError } = await supabase
      .from('canvas')
      .select('id')
      .eq('id', canvasId)
      .eq('owner_user_id', req.user?.id)
      .single();

    if (canvasError || !canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Check container status
    const status = canvasManager.getStatus(canvasId);
    if (status !== 'running') {
      return res.status(400).json({
        success: false,
        error: 'Canvas container is not running'
      });
    }

    // Add and commit changes
    await canvasManager.executeCommand(canvasId, 'git add .');
    const result = await canvasManager.executeCommand(canvasId, `git commit -m "${message}"`);

    res.json({
      success: result.success,
      output: result.output,
      error: result.error
    });
  } catch (error) {
    console.error('Error committing changes:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to commit changes'
    });
  }
});

export default router;