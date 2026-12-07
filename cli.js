#!/usr/bin/env node
/**
 * CLI-driven Node.js interface for AI Video Production & Editing Studio.
 * Dispatches commands directly to the low-memory Python engine in .venv.
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const rootDir = __dirname;
const isWin = process.platform === 'win32';
const pythonBin = isWin
  ? path.join(rootDir, '.venv', 'Scripts', 'python.exe')
  : path.join(rootDir, '.venv', 'bin', 'python');

const editScript = path.join(rootDir, 'edit_pipeline.py');
const studioScript = path.join(rootDir, 'studio_pipeline.py');
const webStudioScript = path.join(rootDir, 'studio.py');

/**
 * Validates Python virtual environment existence.
 */
function checkEnvironment() {
  if (!fs.existsSync(pythonBin)) {
    console.error(`\x1b[31m[Error] Python environment not found at: ${pythonBin}\x1b[0m`);
    console.error('Please run the installation setup first.');
    process.exit(1);
  }
}

/**
 * Starts full studio environment: FastAPI backend + Next.js frontend.
 */
function startFullStudio(modeLabel = 'Full Pipeline Dev Mode') {
  console.log(`\x1b[32m[Node CLI] ========================================================\x1b[0m`);
  console.log(`\x1b[32m[Node CLI] Starting ${modeLabel} (UI + FastAPI Engine)\x1b[0m`);
  console.log(`\x1b[32m[Node CLI] App Studio:       \x1b[36mhttp://localhost:3000\x1b[0m`);
  console.log(`\x1b[32m[Node CLI] Pipeline Backend: \x1b[36mhttp://127.0.0.1:8000\x1b[0m`);
  console.log(`\x1b[33m[Node CLI] CLI arguments are optional. Operate all pipelines via App UI!\x1b[0m`);
  console.log(`\x1b[32m[Node CLI] ========================================================\x1b[0m`);

  const backend = spawn(pythonBin, [webStudioScript], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
  });

  const webDir = path.join(rootDir, 'web');
  const frontend = isWin
    ? spawn('cmd.exe', ['/c', 'npm', 'run', 'dev'], { cwd: webDir, stdio: 'inherit' })
    : spawn('npm', ['run', 'dev'], { cwd: webDir, stdio: 'inherit' });

  const cleanup = () => {
    try { backend.kill(); } catch (e) {}
    try { frontend.kill(); } catch (e) {}
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

/**
 * Main CLI dispatcher function.
 */
function run() {
  checkEnvironment();

  const userArgs = process.argv.slice(2);
  const command = userArgs[0] ? userArgs[0].toLowerCase() : '';

  // Shortcut 1: Launch Web Studio (npm run dev / npm start / node cli.js studio)
  if (command === 'studio' || command === 'dev' || command === 'start') {
    startFullStudio('Web Studio Dev Mode');
    return;
  }

  // Shortcut 2: Run Full Production Pipeline (npm run full:dev)
  if (command === 'full' || command === 'full:dev') {
    const subArgs = userArgs.slice(1);
    const hasInput = subArgs.some((arg) => arg === '--input' || arg === '-i');

    if (!hasInput) {
      // Arguments are optional! Launch full pipeline studio via UI
      startFullStudio('Full Production Pipeline');
      return;
    }

    console.log(`\x1b[32m[Node CLI] Launching Headless Full Production Pipeline with CLI args:\x1b[0m`, subArgs.join(' '));
    const child = spawn(pythonBin, [studioScript, ...subArgs], {
      cwd: rootDir,
      stdio: 'inherit',
      env: { ...process.env, PYTHONUNBUFFERED: '1' }
    });
    return;
  }

  // Shortcut 3: Run Full Test Suite (npm test)
  if (command === 'test') {
    console.log(`\x1b[32m[Node CLI] Running complete pytest suite...\x1b[0m`);
    const child = spawn(pythonBin, ['-m', 'pytest', 'tests/', '-v'], {
      cwd: rootDir,
      stdio: 'inherit',
      env: { ...process.env, PYTHONUNBUFFERED: '1' }
    });
    return;
  }

  // Help output
  if (userArgs.length === 0 || userArgs.includes('--help') || userArgs.includes('-h')) {
    console.log(`
\x1b[36mViral Video Studio (Node.js CLI)\x1b[0m

\x1b[33mSimple Commands:\x1b[0m
  npm run dev                     Launch Full Studio (http://localhost:3000 + Backend :8000)
  npm run full:dev                Start full AI production pipeline (Operate via UI or CLI)
  npm test                        Run all automated pytest suites

\x1b[33mOptions for full:dev or cli.js (All Optional):\x1b[0m
  --input, -i       Video URL (YouTube/Twitch/Drive) or local file path (\x1b[32mOptional\x1b[0m)
  --style, -s       Preset: \x1b[35mhormozi\x1b[0m, \x1b[35mmrbeast\x1b[0m, \x1b[35mneon\x1b[0m, \x1b[35mtiktok\x1b[0m, \x1b[35mminimal\x1b[0m, \x1b[35mpodcast\x1b[0m
  --extract-shorts  Extract top K viral 9:16 shorts pack (45-60s)
  --top-k           Number of shorts to extract (default: 4)
  --reframe-mode    Reframe strategy: \x1b[35mface_track\x1b[0m, \x1b[35msplit_two\x1b[0m, \x1b[35mblur_pad\x1b[0m
  --broll           B-roll strategy: \x1b[35mhybrid\x1b[0m, \x1b[35mstock\x1b[0m, \x1b[35mai\x1b[0m, \x1b[35moff\x1b[0m
`);
    process.exit(0);
  }

  const isStudio = userArgs.some((a) =>
    [
      '--studio',
      '--grade',
      '-g',
      '--bg-mode',
      '--hook-mode',
      '--thumbnail',
      '--broll',
      '--broll-interval',
      '--aspect',
      '--reframe',
      '--reframe-mode',
      '--extract-shorts',
      '--top-k',
      '--clip-duration'
    ].includes(a)
  );
  const targetScript = isStudio ? studioScript : editScript;
  const filteredArgs = userArgs.filter((a) => a !== '--studio');

  console.log(
    `\x1b[32m[Node CLI] Spawning ${isStudio ? 'Viral Studio' : 'Edit Pipeline'} with args:\x1b[0m`,
    filteredArgs.join(' ')
  );

  const child = spawn(pythonBin, [targetScript, ...filteredArgs], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, PYTHONUNBUFFERED: '1' }
  });

  child.on('close', (code) => {
    if (code === 0) {
      console.log(`\x1b[32m[Node CLI] Pipeline completed successfully!\x1b[0m`);
    } else {
      console.error(`\x1b[31m[Node CLI] Pipeline exited with error code ${code}\x1b[0m`);
      process.exit(code);
    }
  });

  child.on('error', (err) => {
    console.error(`\x1b[31m[Node CLI] Failed to start pipeline:\x1b[0m`, err);
    process.exit(1);
  });
}

run();
