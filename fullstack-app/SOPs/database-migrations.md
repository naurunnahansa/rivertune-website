# Database Migration Standard Operating Procedures

## Overview

This document outlines the standard process for creating, testing, and deploying database migrations for the Melynoise platform using Supabase.

## Table of Contents

1. [Migration File Naming Convention](#migration-file-naming-convention)
2. [Creating New Migrations](#creating-new-migrations)
3. [Testing Migrations](#testing-migrations)
4. [Applying Migrations](#applying-migrations)
5. [Rollback Procedures](#rollback-procedures)
6. [Best Practices](#best-practices)

---

## Migration File Naming Convention

All migration files must follow this naming pattern:

```
XXX_description.sql
```

- `XXX` - Three-digit sequential number (001, 002, 003, etc.)
- `description` - Snake_case description of the migration

Examples:
- `001_initial_schema.sql`
- `002_melynoise_schema.sql`
- `003_seed_courses.sql`
- `004_add_user_preferences.sql`

## Creating New Migrations

### Step 1: Determine Migration Number

```bash
# List existing migrations to find the next number
ls supabase/migrations/
```

### Step 2: Create Migration File

```bash
# Create new migration file
touch supabase/migrations/004_your_migration_name.sql
```

### Step 3: Write Migration Content

Include these sections in every migration:

```sql
-- Migration: 004_your_migration_name
-- Created: YYYY-MM-DD
-- Author: Your Name
-- Description: Brief description of what this migration does

-- ============================================
-- UP Migration (Changes to apply)
-- ============================================

-- Your SQL statements here

-- ============================================
-- Verification Queries (Optional)
-- ============================================

-- Add queries to verify migration success
-- These are comments, not executed
-- Example: SELECT COUNT(*) FROM new_table;
```

### Step 4: Add Rollback Instructions

Create a corresponding rollback file:

```bash
touch supabase/migrations/rollback/004_your_migration_name_rollback.sql
```

## Testing Migrations

### Local Testing with Supabase CLI

#### Prerequisites

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login
```

#### Start Local Supabase

```bash
# In the project root
cd fullstack-app

# Start local Supabase instance
supabase start

# This will show:
# - API URL: http://localhost:54321
# - DB URL: postgresql://postgres:postgres@localhost:54322/postgres
# - Studio URL: http://localhost:54323
```

#### Apply Migration Locally

```bash
# Apply specific migration
supabase db push --file supabase/migrations/004_your_migration_name.sql

# Or apply all pending migrations
supabase db push
```

#### Verify Migration

```bash
# Connect to local database
supabase db exec "SELECT * FROM your_new_table;"

# Or use Supabase Studio
open http://localhost:54323
```

## Applying Migrations

### Method 1: Using Supabase Dashboard (Recommended for Production)

1. **Login to Supabase Dashboard**
   ```
   https://app.supabase.io/
   ```

2. **Navigate to SQL Editor**
   - Select your project
   - Click "SQL Editor" in the left sidebar

3. **Create New Query**
   - Click "New Query"
   - Name it: "Migration XXX - Description"

4. **Copy Migration Content**
   ```bash
   # Copy migration content to clipboard
   cat supabase/migrations/XXX_migration_name.sql | pbcopy
   ```

5. **Execute Migration**
   - Paste the migration content
   - Review the SQL carefully
   - Click "Run" button
   - Verify success message

6. **Document Migration**
   - Save the query for records
   - Note the execution time and date

### Method 2: Using Supabase CLI (For Staging/Development)

```bash
# Link to your Supabase project
supabase link --project-ref your-project-ref

# Apply migrations
supabase db push

# Verify migration status
supabase db migrations list
```

### Method 3: Programmatic Migration Script

```bash
# Run the migration script
cd fullstack-app
npm run migrate:up
```

Create this script in `package.json`:

```json
{
  "scripts": {
    "migrate:up": "node scripts/migrate.js up",
    "migrate:down": "node scripts/migrate.js down",
    "migrate:status": "node scripts/migrate.js status"
  }
}
```

## Rollback Procedures

### Emergency Rollback

If a migration causes issues:

1. **Immediate Action**
   ```sql
   -- Stop any running processes
   -- Execute rollback SQL from rollback folder
   ```

2. **Execute Rollback**
   ```bash
   # In Supabase SQL Editor, run:
   cat supabase/migrations/rollback/XXX_migration_name_rollback.sql
   ```

3. **Verify System Status**
   - Check application functionality
   - Verify data integrity
   - Monitor error logs

## Best Practices

### DO's

1. **Always Test Locally First**
   ```bash
   supabase start
   supabase db push --file your_migration.sql
   ```

2. **Include IF NOT EXISTS Clauses**
   ```sql
   CREATE TABLE IF NOT EXISTS ...
   CREATE INDEX IF NOT EXISTS ...
   ```

3. **Use Transactions for Multiple Changes**
   ```sql
   BEGIN;
   -- Your changes here
   COMMIT;
   ```

4. **Add Comments**
   ```sql
   -- Explain why this change is needed
   ALTER TABLE users ADD COLUMN last_active TIMESTAMP;
   ```

5. **Version Control Everything**
   ```bash
   git add supabase/migrations/
   git commit -m "Add migration: description"
   ```

### DON'Ts

1. **Never Modify Existing Migrations**
   - Create new migrations for changes

2. **Avoid Destructive Operations Without Backup**
   ```sql
   -- WRONG
   DROP TABLE important_data;
   
   -- RIGHT
   ALTER TABLE important_data RENAME TO important_data_backup;
   ```

3. **Don't Mix Schema and Data Changes**
   - Separate structure changes from data migrations

4. **Avoid Large Data Migrations During Peak Hours**
   - Schedule intensive migrations during maintenance windows

## Migration Checklist

Before applying any migration to production:

- [ ] Migration tested locally
- [ ] Rollback script created and tested
- [ ] Migration reviewed by team member
- [ ] Backup taken (if destructive changes)
- [ ] Application code compatible with changes
- [ ] Monitoring alerts configured
- [ ] Communication sent to team
- [ ] Maintenance window scheduled (if needed)

## Current Migration Status

Track migrations in this table:

| Migration | Description | Date Applied | Applied By | Status |
|-----------|-------------|--------------|------------|---------|
| 001 | Initial schema with profiles | TBD | TBD | ✅ Ready |
| 002 | Melynoise platform schema | TBD | TBD | ✅ Ready |
| 003 | Seed course data | TBD | TBD | ✅ Ready |

## Troubleshooting

### Common Issues

1. **Migration Fails Due to Existing Objects**
   ```sql
   -- Add IF NOT EXISTS
   CREATE TABLE IF NOT EXISTS ...
   ```

2. **Foreign Key Constraints Fail**
   ```sql
   -- Temporarily disable constraints
   SET CONSTRAINTS ALL DEFERRED;
   ```

3. **Permission Errors**
   ```sql
   -- Ensure proper permissions
   GRANT ALL ON TABLE table_name TO authenticated;
   ```

### Getting Help

1. Check Supabase documentation: https://supabase.com/docs
2. Review SQL logs in Supabase Dashboard
3. Contact team lead for assistance

## Migration Script Example

Here's a complete example for applying migrations:

```javascript
// scripts/migrate.js
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function runMigration(filename) {
  const sql = fs.readFileSync(
    path.join(__dirname, '../supabase/migrations', filename),
    'utf8'
  );
  
  console.log(`Running migration: ${filename}`);
  
  const { data, error } = await supabase.rpc('exec_sql', { 
    sql_query: sql 
  });
  
  if (error) {
    console.error(`Migration failed: ${error.message}`);
    process.exit(1);
  }
  
  console.log(`Migration successful: ${filename}`);
}

// Run all migrations in order
async function migrateUp() {
  const files = fs.readdirSync(
    path.join(__dirname, '../supabase/migrations')
  ).sort();
  
  for (const file of files) {
    if (file.endsWith('.sql')) {
      await runMigration(file);
    }
  }
}

migrateUp();
```

---

## Quick Reference Commands

```bash
# View pending migrations
ls -la supabase/migrations/

# Test migration locally
supabase start
supabase db push --file migration.sql

# Connect to local DB
psql postgresql://postgres:postgres@localhost:54322/postgres

# Apply to production (be careful!)
supabase db push --project-ref your-project-ref

# Check migration logs
supabase db migrations list
```

Remember: **Always backup before migrating production!**