module.exports = {
  apps: [
    {
      name: 'turgutozal-api',
      cwd: '/home/ubuntu/turgutozal-api',
      script: 'index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '350M',
      env: {
        NODE_ENV: 'production',
        PORT: '3002',
      },
      merge_logs: true,
      time: true,
    },
  ],
};
