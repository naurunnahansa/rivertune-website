# Database Migrations

This directory contains all database migrations for the application.

## Running Migrations

### Using Supabase CLI

1. Install Supabase CLI:
```bash
npm install -g supabase
```

2. Link your project:
```bash
supabase link --project-ref your-project-ref
```

3. Run migrations:
```bash
supabase db push
```

### Using Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Copy and paste the migration files in order
4. Execute each migration

## Creating New Migrations

1. Create a new SQL file in this directory with a numbered prefix:
```
002_add_new_table.sql
```

2. Write your migration SQL
3. Test locally if possible
4. Apply to production

## Migration Files

- `001_initial_schema.sql` - Creates initial database schema with profiles table and RLS policies

## Best Practices

1. Always prefix migration files with numbers for ordering
2. Never modify existing migrations that have been applied
3. Test migrations in a development environment first
4. Include both UP and DOWN logic when possible
5. Use transactions for multi-statement migrations