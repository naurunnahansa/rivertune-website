-- Enhance canvas table and add file management
-- Update existing canvas table with new fields
ALTER TABLE canvas ADD COLUMN IF NOT EXISTS name VARCHAR(255) DEFAULT 'Untitled Canvas';
ALTER TABLE canvas ADD COLUMN IF NOT EXISTS git_repo_path VARCHAR(500);
ALTER TABLE canvas ADD COLUMN IF NOT EXISTS last_accessed TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE canvas ADD COLUMN IF NOT EXISTS is_course_linked BOOLEAN DEFAULT false;

-- Create canvas_files table for file management
CREATE TABLE IF NOT EXISTS canvas_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canvas_id UUID REFERENCES canvas(id) ON DELETE CASCADE,
    file_path VARCHAR(500) NOT NULL,
    file_content TEXT DEFAULT '',
    file_type VARCHAR(50) DEFAULT 'text',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(canvas_id, file_path)
);

-- Create canvas_chats table for multiple chat threads
CREATE TABLE IF NOT EXISTS canvas_chats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canvas_id UUID REFERENCES canvas(id) ON DELETE CASCADE,
    chat_name VARCHAR(255) DEFAULT 'General Chat',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create canvas_chat_messages table
CREATE TABLE IF NOT EXISTS canvas_chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canvas_chat_id UUID REFERENCES canvas_chats(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add RLS policies for canvas_files
ALTER TABLE canvas_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own canvas files"
    ON canvas_files FOR SELECT
    USING (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their own canvas files"
    ON canvas_files FOR INSERT
    WITH CHECK (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update their own canvas files"
    ON canvas_files FOR UPDATE
    USING (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete their own canvas files"
    ON canvas_files FOR DELETE
    USING (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

-- Add RLS policies for canvas_chats
ALTER TABLE canvas_chats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own canvas chats"
    ON canvas_chats FOR SELECT
    USING (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their own canvas chats"
    ON canvas_chats FOR INSERT
    WITH CHECK (
        canvas_id IN (
            SELECT id FROM canvas WHERE owner_user_id = auth.uid()
        )
    );

-- Add RLS policies for canvas_chat_messages
ALTER TABLE canvas_chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own canvas chat messages"
    ON canvas_chat_messages FOR SELECT
    USING (
        canvas_chat_id IN (
            SELECT cc.id FROM canvas_chats cc
            JOIN canvas c ON c.id = cc.canvas_id
            WHERE c.owner_user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their own canvas chat messages"
    ON canvas_chat_messages FOR INSERT
    WITH CHECK (
        canvas_chat_id IN (
            SELECT cc.id FROM canvas_chats cc
            JOIN canvas c ON c.id = cc.canvas_id
            WHERE c.owner_user_id = auth.uid()
        )
    );

-- Add trigger to update canvas last_accessed
CREATE OR REPLACE FUNCTION update_canvas_last_accessed()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE canvas 
    SET last_accessed = NOW(), updated_at = NOW()
    WHERE id = NEW.canvas_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_canvas_last_accessed
    AFTER INSERT OR UPDATE ON canvas_files
    FOR EACH ROW
    EXECUTE FUNCTION update_canvas_last_accessed();

-- Update user_courses to link to canvas
ALTER TABLE user_courses ADD COLUMN IF NOT EXISTS linked_canvas_id UUID REFERENCES canvas(id) ON DELETE SET NULL;