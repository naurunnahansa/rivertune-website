#!/usr/bin/env node

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Database connection
const DATABASE_URL = 'postgresql://postgres.arrlandathapkuhbwfxq:@HansaNa12399@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres';

async function runMigrations() {
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  console.log('🚀 Melynoise Database Migration Runner');
  console.log('═'.repeat(50));

  try {
    await client.connect();
    console.log('✅ Connected to Supabase database\n');

    const migrationsDir = path.join(__dirname, '../supabase/migrations');
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    console.log(`📦 Found ${migrationFiles.length} migration files:`);
    migrationFiles.forEach(f => console.log(`   - ${f}`));
    console.log('');

    for (const file of migrationFiles) {
      console.log(`\n📄 Applying: ${file}`);
      console.log('━'.repeat(40));
      
      const content = fs.readFileSync(
        path.join(migrationsDir, file),
        'utf8'
      );

      try {
        await client.query(content);
        console.log(`✅ Successfully applied: ${file}`);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`⚠️  Skipped (already exists): ${file}`);
        } else {
          console.error(`❌ Error: ${error.message.split('\n')[0]}`);
          // Continue with next migration instead of stopping
        }
      }
    }

    // Verify the migrations worked
    console.log('\n🔍 Verifying database state...');
    console.log('━'.repeat(40));

    // Check tables
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log(`\n✅ Created ${tablesResult.rows.length} tables:`);
    tablesResult.rows.forEach(row => 
      console.log(`   - ${row.table_name}`)
    );

    // Check courses
    try {
      const coursesResult = await client.query(`
        SELECT course_name, difficulty_level, estimated_hours 
        FROM courses 
        ORDER BY course_name
      `);
      
      console.log(`\n✅ Seeded ${coursesResult.rows.length} courses:`);
      coursesResult.rows.forEach(row => 
        console.log(`   - ${row.course_name} (${row.difficulty_level}, ${row.estimated_hours}h)`)
      );
    } catch (error) {
      console.log('\n⚠️  Courses table exists but no data yet');
    }

    // Check chapters
    try {
      const chaptersResult = await client.query(`
        SELECT c.course_name, COUNT(ch.id) as chapter_count
        FROM courses c
        LEFT JOIN chapters ch ON c.id = ch.course_id
        GROUP BY c.id, c.course_name
        ORDER BY c.course_name
      `);
      
      console.log('\n📚 Chapter distribution:');
      chaptersResult.rows.forEach(row => 
        console.log(`   - ${row.course_name}: ${row.chapter_count} chapters`)
      );
    } catch (error) {
      console.log('⚠️  Could not check chapters');
    }

  } catch (error) {
    console.error('\n❌ Fatal error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n' + '═'.repeat(50));
    console.log('🎉 Migration process complete!');
    console.log('═'.repeat(50));
    console.log('\n💡 Next steps:');
    console.log('   1. Visit http://localhost:5173/courses to see the courses');
    console.log('   2. Create an account to enroll in courses');
    console.log('   3. Start building the Canvas component!');
  }
}

// Run the migrations
runMigrations().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});