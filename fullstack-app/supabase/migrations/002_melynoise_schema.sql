-- Melynoise Platform Schema Migration
-- Learning math through programming

-- Create Canvas table
CREATE TABLE IF NOT EXISTS public.canvas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  repo_name TEXT,
  canvas_code TEXT DEFAULT '',
  canvas_logs TEXT DEFAULT '',
  canvas_errors TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Create Courses table
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  course_name TEXT NOT NULL,
  description TEXT,
  difficulty_level TEXT CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced')),
  estimated_hours INTEGER,
  thumbnail_url TEXT,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Create Chapters table
CREATE TABLE IF NOT EXISTS public.chapters (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  chapter_name TEXT NOT NULL,
  chapter_number INTEGER NOT NULL,
  chapter_content_markdown TEXT NOT NULL,
  learning_objectives JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  UNIQUE(course_id, chapter_number)
);

-- Create UserCourses table (enrollment)
CREATE TABLE IF NOT EXISTS public.user_courses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  canvas_id UUID REFERENCES public.canvas(id) ON DELETE SET NULL,
  enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  UNIQUE(user_id, course_id)
);

-- Create UserCoursesProgress table
CREATE TABLE IF NOT EXISTS public.user_courses_progress (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_course_id UUID REFERENCES public.user_courses(id) ON DELETE CASCADE NOT NULL,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE CASCADE NOT NULL,
  progress_status TEXT CHECK (progress_status IN ('not_started', 'in_progress', 'completed')) DEFAULT 'not_started',
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  time_spent_minutes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  UNIQUE(user_course_id, chapter_id)
);

-- Create ChatSessions table
CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  canvas_id UUID REFERENCES public.canvas(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Create ChatMessages table
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  chat_session_id UUID REFERENCES public.chat_sessions(id) ON DELETE CASCADE NOT NULL,
  role TEXT CHECK (role IN ('user', 'assistant', 'system')) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_canvas_owner_user_id ON public.canvas(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_chapters_course_id ON public.chapters(course_id);
CREATE INDEX IF NOT EXISTS idx_user_courses_user_id ON public.user_courses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_courses_course_id ON public.user_courses(course_id);
CREATE INDEX IF NOT EXISTS idx_user_courses_progress_user_course_id ON public.user_courses_progress(user_course_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_canvas_id ON public.chat_sessions(canvas_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON public.chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_chat_session_id ON public.chat_messages(chat_session_id);

-- Enable Row Level Security (RLS) for all tables
ALTER TABLE public.canvas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_courses_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Canvas
CREATE POLICY "Users can view their own canvases" 
  ON public.canvas FOR SELECT 
  USING (auth.uid() = owner_user_id);

CREATE POLICY "Users can create their own canvases" 
  ON public.canvas FOR INSERT 
  WITH CHECK (auth.uid() = owner_user_id);

CREATE POLICY "Users can update their own canvases" 
  ON public.canvas FOR UPDATE 
  USING (auth.uid() = owner_user_id);

CREATE POLICY "Users can delete their own canvases" 
  ON public.canvas FOR DELETE 
  USING (auth.uid() = owner_user_id);

-- RLS Policies for Courses (public read, admin write)
CREATE POLICY "Anyone can view published courses" 
  ON public.courses FOR SELECT 
  USING (is_published = true);

-- RLS Policies for Chapters (read if enrolled in course)
CREATE POLICY "Users can view chapters of enrolled courses" 
  ON public.chapters FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM public.user_courses uc
      WHERE uc.course_id = chapters.course_id
      AND uc.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id = chapters.course_id
      AND c.is_published = true
    )
  );

-- RLS Policies for UserCourses
CREATE POLICY "Users can view their own enrollments" 
  ON public.user_courses FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can enroll themselves" 
  ON public.user_courses FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own enrollments" 
  ON public.user_courses FOR UPDATE 
  USING (auth.uid() = user_id);

-- RLS Policies for UserCoursesProgress
CREATE POLICY "Users can view their own progress" 
  ON public.user_courses_progress FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM public.user_courses uc
      WHERE uc.id = user_courses_progress.user_course_id
      AND uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own progress" 
  ON public.user_courses_progress FOR INSERT 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_courses uc
      WHERE uc.id = user_course_id
      AND uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own progress records" 
  ON public.user_courses_progress FOR UPDATE 
  USING (
    EXISTS (
      SELECT 1 FROM public.user_courses uc
      WHERE uc.id = user_course_id
      AND uc.user_id = auth.uid()
    )
  );

-- RLS Policies for ChatSessions
CREATE POLICY "Users can view their own chat sessions" 
  ON public.chat_sessions FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own chat sessions" 
  ON public.chat_sessions FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own chat sessions" 
  ON public.chat_sessions FOR UPDATE 
  USING (auth.uid() = user_id);

-- RLS Policies for ChatMessages
CREATE POLICY "Users can view messages from their sessions" 
  ON public.chat_messages FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions cs
      WHERE cs.id = chat_messages.chat_session_id
      AND cs.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create messages in their sessions" 
  ON public.chat_messages FOR INSERT 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_sessions cs
      WHERE cs.id = chat_session_id
      AND cs.user_id = auth.uid()
    )
  );

-- Functions to update updated_at timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc', NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_canvas_updated_at BEFORE UPDATE ON public.canvas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chapters_updated_at BEFORE UPDATE ON public.chapters
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_courses_updated_at BEFORE UPDATE ON public.user_courses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_courses_progress_updated_at BEFORE UPDATE ON public.user_courses_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chat_sessions_updated_at BEFORE UPDATE ON public.chat_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chat_messages_updated_at BEFORE UPDATE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();