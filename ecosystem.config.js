const path = require('path');

module.exports = {
  apps: [
    {
      name: 'sunshine-cars-a2',
      script: 'server.js',
      cwd: path.join(__dirname, 'backend'),
      env: {
        NODE_ENV: 'production',
        PORT: 5002,
      },
    },
  ],
};
