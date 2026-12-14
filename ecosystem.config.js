// pm2 config for Assignment 2 only.
// Assignment 1 (sunshine-cars, port 5001) is started by hand and is not listed here.
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'sunshine-cars-a2',
      script: 'server.js',
      // cwd is backend/, so dotenv reads backend/.env. Deploy must not delete that file.
      cwd: path.join(__dirname, 'backend'),
      env: {
        NODE_ENV: 'production',
        PORT: 5002,
      },
    },
  ],
};
