const { loadConfig } = require('./config/env');
const { connectDatabase, ensureIndexes } = require('./config/database');
const { createApp } = require('./app');

async function main() {
  const config = loadConfig();
  let connection;
  try {
    connection = await connectDatabase(config.uri, config.databaseName);
    await ensureIndexes(connection.db);
    const app = createApp({ ...connection, config });
    const server = app.listen(config.port, () => console.log(`OpsPilot API listening on port ${config.port}`));
    server.on('error', async error => {
      console.error('API listener failed:', error.code || error.name);
      process.exitCode = 1;
      await connection.client.close();
    });
    for (const signal of ['SIGTERM', 'SIGINT']) {
      process.once(signal, () => server.close(() => void connection.client.close().catch(() => {
        process.exitCode = 1;
      })));
    }
  } catch (error) {
    await connection?.client.close();
    console.error('API startup failed:', error.name, error.code || '');
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error('Configuration error:', error.message);
  process.exitCode = 1;
});
