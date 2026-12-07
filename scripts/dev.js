const { spawn } = require('child_process');
const path = require('path');

function run(script, cwd) {
  const child = spawn('npm', ['run', script], { cwd, stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    if (code) process.exit(code);
  });
}

const root = path.resolve(__dirname, '..');
run('dev', path.join(root, 'backend'));
run('dev', path.join(root, 'frontend'));
