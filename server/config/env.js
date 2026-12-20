const path = require('node:path');
const dotenv = require('dotenv');

function loadConfig() {
  dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });
  const {
    MONGODB_URI: uri, DB_NAME: databaseName, JWT_SECRET: jwtSecret,
    PORT = '5000', CLIENT_URL = 'http://localhost:5173', NODE_ENV,
  } = process.env;
  const missing = [['MONGODB_URI', uri], ['DB_NAME', databaseName], ['JWT_SECRET', jwtSecret]]
    .filter(([, value]) => !value?.trim()).map(([key]) => key);
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(', ')}`);
  const port = Number(PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535');
  const secureCookies = NODE_ENV === 'production';
  if (secureCookies && jwtSecret.length < 32) throw new Error('Use a JWT_SECRET of at least 32 characters in production');
  const clientOrigin = new URL(CLIENT_URL).origin;
  if (!/^https?:\/\//.test(clientOrigin)) throw new Error('CLIENT_URL must be an HTTP(S) URL');
  return { uri, databaseName, jwtSecret, port, clientOrigin, secureCookies };
}

module.exports = { loadConfig };
