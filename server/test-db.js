const path = require('node:path');
const dotenv = require('dotenv');
const { connectDatabase } = require('./config/database');

async function testDatabase() {
  dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
  const { MONGODB_URI, DB_NAME } = process.env;
  if (!MONGODB_URI || !DB_NAME) {
    console.error('Set MONGODB_URI and DB_NAME before checking MongoDB connectivity.');
    process.exitCode = 1;
    return;
  }
  try {
    const { client } = await connectDatabase(MONGODB_URI, DB_NAME);
    await client.close();
    console.log('MongoDB ping passed.');
  } catch (error) {
    console.error('MongoDB ping failed:', error.name, error.code || '');
    process.exitCode = 1;
  }
}

void testDatabase();
