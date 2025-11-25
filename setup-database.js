require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Initialize Supabase client with service role key for admin privileges
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function setupDatabase() {
  try {
    console.log('Starting database setup...');
    
    // Read the SQL schema file
    const schemaPath = path.join(__dirname, 'src', 'config', 'database_schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    console.log('Executing SQL schema...');
    
    // Execute the entire SQL schema at once
    const { error } = await supabase.rpc('exec_sql', { 
      sql: schemaSql 
    });
    
    if (error) {
      console.error('Error executing SQL schema:', error);
      console.log('Note: You may need to run this SQL manually in the Supabase SQL Editor.');
      console.log('Please go to https://app.supabase.com/project/_/sql and paste the contents of src/config/database_schema.sql');
    } else {
      console.log('Database setup completed successfully!');
    }
  } catch (error) {
    console.error('Error setting up database:', error);
    console.log('Please go to https://app.supabase.com/project/_/sql and paste the contents of src/config/database_schema.sql');
  }
}

setupDatabase();