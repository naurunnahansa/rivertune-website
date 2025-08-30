-- Fix canvas RLS policies for insert operations
-- Drop existing policies and recreate with correct permissions

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own canvas" ON canvas;
DROP POLICY IF EXISTS "Users can insert their own canvas" ON canvas;
DROP POLICY IF EXISTS "Users can update their own canvas" ON canvas;
DROP POLICY IF EXISTS "Users can delete their own canvas" ON canvas;

-- Create new comprehensive RLS policies for canvas table
CREATE POLICY "Users can view their own canvas"
    ON canvas FOR SELECT
    USING (owner_user_id = auth.uid());

CREATE POLICY "Users can insert their own canvas"
    ON canvas FOR INSERT
    WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Users can update their own canvas"
    ON canvas FOR UPDATE
    USING (owner_user_id = auth.uid())
    WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Users can delete their own canvas"
    ON canvas FOR DELETE
    USING (owner_user_id = auth.uid());

-- Ensure RLS is enabled on canvas table
ALTER TABLE canvas ENABLE ROW LEVEL SECURITY;