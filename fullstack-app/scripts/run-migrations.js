const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Supabase configuration
const SUPABASE_URL = 'https://arrlandathapkuhbwfxq.supabase.co';
const SUPABASE_SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFycmxhbmRhdGhhcGt1aGJ3ZnhxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTcwNzM1MiwiZXhwIjoyMDcxMjgzMzUyfQ.ANn3-pWJ0__gu8Zfk1kv7Vm6uVitrBCc_G3XKFEmego';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function runMigration(filename, content) {
  console.log(`\n📄 Running migration: ${filename}`);
  console.log('━'.repeat(50));
  
  try {
    // Split content by semicolons to handle multiple statements
    // But keep statements that have semicolons within strings intact
    const statements = content
      .split(/;\s*$/gm)
      .filter(stmt => stmt.trim().length > 0)
      .map(stmt => stmt.trim() + ';');
    
    let successCount = 0;
    let totalStatements = statements.length;
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      
      // Skip comments-only statements
      if (statement.replace(/--.*$/gm, '').trim() === ';') {
        totalStatements--;
        continue;
      }
      
      // Use raw SQL execution through PostgREST
      const { data, error } = await supabase.rpc('exec_sql', {
        sql: statement
      });
      
      if (error) {
        // Try direct execution if RPC doesn't exist
        const { data: directData, error: directError } = await supabase
          .from('_exec')
          .select()
          .single()
          .eq('sql', statement);
        
        if (directError) {
          console.error(`❌ Statement ${i + 1}/${totalStatements} failed:`, directError.message);
          throw directError;
        }
      }
      
      successCount++;
      process.stdout.write(`✅ Statement ${successCount}/${totalStatements}\r`);
    }
    
    console.log(`\n✅ Successfully completed: ${filename}`);
    return true;
  } catch (error) {
    console.error(`\n❌ Migration failed: ${error.message}`);
    return false;
  }
}

async function executeSQLDirect(sql) {
  // Direct SQL execution using Supabase's REST API
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_SERVICE_KEY,
      'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ sql })
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error);
  }
  
  return await response.json();
}

async function main() {
  console.log('🚀 Melynoise Database Migration Runner');
  console.log('═'.repeat(50));
  console.log(`📍 Target: ${SUPABASE_URL}`);
  console.log(`🔐 Using Service Role Key`);
  console.log('═'.repeat(50));
  
  const migrationsDir = path.join(__dirname, '../supabase/migrations');
  const migrationFiles = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();
  
  console.log(`\n📦 Found ${migrationFiles.length} migration files:`);
  migrationFiles.forEach(f => console.log(`   - ${f}`));
  
  let successCount = 0;
  let failedMigrations = [];
  
  // First, let's test the connection
  console.log('\n🔗 Testing database connection...');
  try {
    const { data, error } = await supabase.from('courses').select('count');
    if (!error || error.code === '42P01') { // Table doesn't exist is OK
      console.log('✅ Connection successful!');
    }
  } catch (error) {
    console.log('⚠️  Connection test failed, but continuing...');
  }
  
  // Run each migration
  for (const file of migrationFiles) {
    const content = fs.readFileSync(
      path.join(migrationsDir, file),
      'utf8'
    );
    
    // Use raw PostgreSQL execution
    try {
      console.log(`\n📄 Running migration: ${file}`);
      console.log('━'.repeat(50));
      
      // Execute using DATABASE_URL with psql-like approach
      const statements = content
        .split(';')
        .filter(stmt => stmt.trim() && !stmt.trim().startsWith('--'))
        .map(stmt => stmt.trim());
      
      for (const statement of statements) {
        if (statement.length > 0) {
          // Execute via Supabase SQL Editor endpoint
          await executeMigrationViaAPI(statement + ';');
        }
      }
      
      console.log(`✅ Successfully completed: ${file}`);
      successCount++;
    } catch (error) {
      console.error(`❌ Failed: ${error.message}`);
      failedMigrations.push(file);
    }
  }
  
  // Summary
  console.log('\n' + '═'.repeat(50));
  console.log('📊 Migration Summary');
  console.log('═'.repeat(50));
  console.log(`✅ Successful: ${successCount}/${migrationFiles.length}`);
  
  if (failedMigrations.length > 0) {
    console.log(`❌ Failed: ${failedMigrations.length}`);
    failedMigrations.forEach(f => console.log(`   - ${f}`));
    console.log('\n💡 Tip: Failed migrations might already be applied.');
    console.log('   Check your database to verify the current state.');
  } else {
    console.log('\n🎉 All migrations completed successfully!');
  }
  
  // Verify by checking tables
  console.log('\n🔍 Verifying database state...');
  try {
    const { data: courses } = await supabase.from('courses').select('course_name');
    if (courses && courses.length > 0) {
      console.log(`✅ Found ${courses.length} courses:`);
      courses.forEach(c => console.log(`   - ${c.course_name}`));
    }
  } catch (error) {
    console.log('⚠️  Could not verify courses table');
  }
}

async function executeMigrationViaAPI(sql) {
  // Alternative: Direct PostgreSQL protocol execution
  const pg = require('pg');
  const client = new pg.Client({
    connectionString: 'postgresql://postgres.arrlandathapkuhbwfxq:@HansaNa12399@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres',
    ssl: { rejectUnauthorized: false }
  });
  
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

// Simplified version using node-postgres
async function runWithPG() {
  const { Client } = require('pg');
  const client = new Client({
    connectionString: 'postgresql://postgres.arrlandathapkuhbwfxq:@HansaNa12399@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres',
    ssl: { rejectUnauthorized: false }
  });
  
  console.log('🚀 Melynoise Database Migration Runner');
  console.log('═'.repeat(50));
  
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    const migrationsDir = path.join(__dirname, '../supabase/migrations');
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();
    
    for (const file of migrationFiles) {
      console.log(`\n📄 Running: ${file}`);
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      
      try {
        await client.query(content);
        console.log(`✅ Success: ${file}`);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`⚠️  Skipped (already exists): ${file}`);
        } else {
          console.error(`❌ Failed: ${error.message}`);
        }
      }
    }
    
    // Verify
    const result = await client.query('SELECT course_name FROM courses');
    console.log(`\n✅ Found ${result.rows.length} courses in database`);
    
  } catch (error) {
    console.error('Fatal error:', error);
  } finally {
    await client.end();
    console.log('\n🏁 Migration process complete');
  }
}

// Use pg approach
runWithPG().catch(console.error);