# Quick Guide: Apply Migrations to Supabase

## Current Migrations to Apply

You have 3 migration files ready to apply:

1. `001_initial_schema.sql` - Basic user profiles setup
2. `002_melynoise_schema.sql` - Complete Melynoise platform tables
3. `003_seed_courses.sql` - Sample math courses data

## Step-by-Step Instructions

### 1. Login to Supabase Dashboard

Go to: https://app.supabase.io/project/arrlandathapkuhbwfxq

### 2. Open SQL Editor

Click "SQL Editor" in the left sidebar

### 3. Apply Migration 001 (Initial Schema)

```bash
# Copy this command in your terminal to copy the migration:
cat fullstack-app/supabase/migrations/001_initial_schema.sql | pbcopy
```

Then in Supabase:
- Click "New Query"
- Name it: "Migration 001 - Initial Schema"  
- Paste the content (Cmd+V)
- Click "RUN" button
- Verify: Should see "Success. No rows returned"

### 4. Apply Migration 002 (Melynoise Schema)

```bash
# Copy this command in your terminal:
cat fullstack-app/supabase/migrations/002_melynoise_schema.sql | pbcopy
```

Then in Supabase:
- Click "New Query"
- Name it: "Migration 002 - Melynoise Schema"
- Paste the content (Cmd+V)
- Click "RUN" button
- Verify: Should see "Success. No rows returned"

### 5. Apply Migration 003 (Seed Courses)

```bash
# Copy this command in your terminal:
cat fullstack-app/supabase/migrations/003_seed_courses.sql | pbcopy
```

Then in Supabase:
- Click "New Query"
- Name it: "Migration 003 - Seed Courses"
- Paste the content (Cmd+V)
- Click "RUN" button
- Verify: Should see "Success. No rows returned"

### 6. Verify Everything Worked

Run this verification query in SQL Editor:

```sql
-- Check all tables were created
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;

-- You should see these tables:
-- canvas
-- chapters  
-- chat_messages
-- chat_sessions
-- courses
-- profiles
-- schema_migrations (if using migration tracking)
-- user_courses
-- user_courses_progress

-- Check courses were seeded
SELECT course_name, difficulty_level, estimated_hours
FROM courses;

-- Should return 3 courses:
-- Linear Algebra, Calculus, Statistics

-- Check chapters were created
SELECT c.course_name, ch.chapter_name, ch.chapter_number
FROM courses c
JOIN chapters ch ON c.id = ch.course_id
ORDER BY c.course_name, ch.chapter_number;

-- Should return 7 chapters total
```

## Quick Terminal Commands

If you want to copy all migrations at once to apply them sequentially:

```bash
# View migration content
cat fullstack-app/supabase/migrations/001_initial_schema.sql
cat fullstack-app/supabase/migrations/002_melynoise_schema.sql
cat fullstack-app/supabase/migrations/003_seed_courses.sql

# Copy specific migration to clipboard (macOS)
cat fullstack-app/supabase/migrations/001_initial_schema.sql | pbcopy
cat fullstack-app/supabase/migrations/002_melynoise_schema.sql | pbcopy
cat fullstack-app/supabase/migrations/003_seed_courses.sql | pbcopy
```

## After Migrations Are Applied

1. **Test the Application**
   - Visit http://localhost:5173
   - Click "Browse Courses" or go to /courses
   - You should see 3 math courses

2. **Enable Google OAuth (if not done)**
   - In Supabase Dashboard, go to Authentication > Providers
   - Enable Google
   - Add your Google OAuth credentials

3. **Update Environment Variables**
   Make sure your `.env` files have the correct Supabase keys

## Troubleshooting

### If Migration Fails

1. **"Table already exists" error**
   - The migration may have been partially applied
   - Check which tables exist and skip that part

2. **"Permission denied" error**
   - Make sure you're using the service role key
   - Check RLS policies aren't blocking

3. **"Syntax error"**
   - Make sure you copied the entire file content
   - Check for any copy-paste issues

### To Reset Everything (Nuclear Option)

If you need to start fresh:

```sql
-- WARNING: This deletes everything!
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;

-- Then reapply all migrations from step 3
```

## Success Checklist

After applying all migrations, verify:

- [ ] All tables created (9 tables total)
- [ ] 3 courses visible in courses table
- [ ] 7 chapters created across courses
- [ ] RLS policies are active
- [ ] Application can fetch courses at /courses

## Next Steps

Once migrations are applied:

1. Test user registration and login
2. Try enrolling in a course
3. Verify course data displays correctly
4. Start building the Canvas component!

---

**Remember**: Always backup your database before running migrations in production!