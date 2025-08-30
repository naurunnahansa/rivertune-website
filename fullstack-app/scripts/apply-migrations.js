#!/usr/bin/env node

/**
 * Migration Application Script for Melynoise
 * 
 * Usage:
 *   npm run migrate:apply -- --migration 001
 *   npm run migrate:apply -- --all
 *   npm run migrate:apply -- --dry-run
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');
const readline = require('readline');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../backend/.env') });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise(resolve => rl.question(query, resolve));

// Supabase client setup
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Migration tracking table
const MIGRATION_TABLE = `
CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  applied_by TEXT DEFAULT current_user
);
`;

async function initializeMigrationTable() {
  console.log('📋 Checking migration tracking table...');
  
  const { error } = await supabase.rpc('exec_sql', {
    sql: MIGRATION_TABLE
  }).single();
  
  if (error && !error.message.includes('already exists')) {
    console.error('❌ Failed to create migration table:', error.message);
    return false;
  }
  
  console.log('✅ Migration table ready');
  return true;
}

async function getMigrationFiles() {
  const migrationsDir = path.join(__dirname, '../supabase/migrations');
  const files = await fs.readdir(migrationsDir);
  
  return files
    .filter(file => file.endsWith('.sql'))
    .sort();
}

async function getAppliedMigrations() {
  const { data, error } = await supabase
    .from('schema_migrations')
    .select('version')
    .order('version');
  
  if (error && !error.message.includes('does not exist')) {
    console.error('❌ Failed to fetch applied migrations:', error.message);
    return [];
  }
  
  return (data || []).map(row => row.version);
}

async function readMigrationFile(filename) {
  const filepath = path.join(__dirname, '../supabase/migrations', filename);
  return await fs.readFile(filepath, 'utf8');
}

async function applyMigration(filename, content, dryRun = false) {
  const version = filename.replace('.sql', '');
  
  console.log(`\n🔄 ${dryRun ? '[DRY RUN] ' : ''}Applying migration: ${filename}`);
  
  if (dryRun) {
    console.log('📝 Migration content preview:');
    console.log('----------------------------------------');
    console.log(content.substring(0, 500) + (content.length > 500 ? '...' : ''));
    console.log('----------------------------------------');
    return true;
  }
  
  try {
    // Execute the migration
    const { error: migrationError } = await supabase.rpc('exec_sql', {
      sql: content
    }).single();
    
    if (migrationError) {
      throw migrationError;
    }
    
    // Record the migration
    const { error: recordError } = await supabase
      .from('schema_migrations')
      .insert({ version });
    
    if (recordError) {
      console.warn('⚠️  Migration applied but failed to record in tracking table');
    }
    
    console.log(`✅ Successfully applied: ${filename}`);
    return true;
  } catch (error) {
    console.error(`❌ Failed to apply ${filename}:`, error.message);
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const applyAll = args.includes('--all');
  const migrationFlag = args.indexOf('--migration');
  const specificMigration = migrationFlag !== -1 ? args[migrationFlag + 1] : null;
  
  console.log('🚀 Melynoise Database Migration Tool');
  console.log('====================================');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Supabase URL: ${supabaseUrl}`);
  console.log(`Dry Run: ${dryRun}`);
  console.log('');
  
  // Initialize migration tracking
  if (!await initializeMigrationTable()) {
    process.exit(1);
  }
  
  // Get migration files and status
  const migrationFiles = await getMigrationFiles();
  const appliedMigrations = await getAppliedMigrations();
  
  console.log('\n📊 Migration Status:');
  console.log('-------------------');
  
  const pendingMigrations = [];
  
  for (const file of migrationFiles) {
    const version = file.replace('.sql', '');
    const isApplied = appliedMigrations.includes(version);
    
    console.log(`${isApplied ? '✅' : '⏳'} ${file}`);
    
    if (!isApplied) {
      pendingMigrations.push(file);
    }
  }
  
  if (pendingMigrations.length === 0) {
    console.log('\n✨ All migrations are up to date!');
    rl.close();
    return;
  }
  
  console.log(`\n📝 ${pendingMigrations.length} pending migration(s)`);
  
  // Determine which migrations to apply
  let migrationsToApply = [];
  
  if (specificMigration) {
    const migrationFile = `${specificMigration}_*.sql`;
    const found = pendingMigrations.find(f => f.startsWith(specificMigration));
    
    if (!found) {
      console.error(`❌ Migration ${specificMigration} not found or already applied`);
      rl.close();
      process.exit(1);
    }
    
    migrationsToApply = [found];
  } else if (applyAll) {
    migrationsToApply = pendingMigrations;
  } else {
    console.log('\nWhich migrations would you like to apply?');
    console.log('1) All pending migrations');
    console.log('2) Next migration only');
    console.log('3) Specific migration');
    console.log('4) Exit');
    
    const choice = await question('\nEnter your choice (1-4): ');
    
    switch (choice) {
      case '1':
        migrationsToApply = pendingMigrations;
        break;
      case '2':
        migrationsToApply = [pendingMigrations[0]];
        break;
      case '3':
        const specific = await question('Enter migration number (e.g., 001): ');
        const found = pendingMigrations.find(f => f.startsWith(specific));
        if (!found) {
          console.error(`❌ Migration ${specific} not found`);
          rl.close();
          process.exit(1);
        }
        migrationsToApply = [found];
        break;
      default:
        console.log('👋 Exiting...');
        rl.close();
        return;
    }
  }
  
  // Confirm before applying
  if (!dryRun && !applyAll) {
    console.log('\n⚠️  You are about to apply the following migrations:');
    migrationsToApply.forEach(m => console.log(`   - ${m}`));
    
    const confirm = await question('\nProceed? (yes/no): ');
    
    if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
      console.log('❌ Migration cancelled');
      rl.close();
      return;
    }
  }
  
  // Apply migrations
  console.log('\n🚀 Starting migration process...');
  
  let successCount = 0;
  let failureCount = 0;
  
  for (const migration of migrationsToApply) {
    const content = await readMigrationFile(migration);
    const success = await applyMigration(migration, content, dryRun);
    
    if (success) {
      successCount++;
    } else {
      failureCount++;
      if (!dryRun) {
        console.error(`\n❌ Migration failed. Stopping process.`);
        break;
      }
    }
  }
  
  // Summary
  console.log('\n📊 Migration Summary:');
  console.log('--------------------');
  console.log(`✅ Successful: ${successCount}`);
  console.log(`❌ Failed: ${failureCount}`);
  
  if (dryRun) {
    console.log('\n💡 This was a dry run. No changes were made.');
    console.log('   Remove --dry-run flag to apply migrations.');
  }
  
  rl.close();
}

// Handle errors
process.on('unhandledRejection', (error) => {
  console.error('❌ Unexpected error:', error);
  rl.close();
  process.exit(1);
});

// Run the migration tool
main().catch(error => {
  console.error('❌ Fatal error:', error);
  rl.close();
  process.exit(1);
});