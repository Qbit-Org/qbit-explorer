#!/usr/bin/env node
// `npm run dev`: the frontend against the public qbit explorers, reloading as
// you edit. It builds the themes and the runtime config from the checked-in
// dev profile (mempool-frontend-config.dev.json; your own
// mempool-frontend-config.json is neither read nor changed), then runs the
// dev server (`ng serve -c parameterized`, proxy.conf.parameterized.js) and
// the theme watcher (`generate-themes.js watch`) side by side.
//
// HOST and PORT choose where the dev server listens: 127.0.0.1 and 4200 when
// unset or empty. MEMPOOL_HOSTNAME and MEMPOOL_TESTNET4_HOSTNAME reach the
// proxy as in `npm run serve:parameterized`.
//
// Ctrl-C (SIGINT), SIGTERM or SIGHUP stops both children; so does either of
// them exiting, and so does this process's parent going away (`npm run dev`
// exits on SIGTERM without passing it on). Each child runs in its own process
// group, which is stopped as a whole, so the helper processes the dev server
// starts go with it. Both children also stop by themselves when this process
// ends without stopping them, for example killed with SIGKILL: the theme
// watcher, and scripts/dev-group.js, which leads the dev server's group, watch
// their IPC channel to it.

const { spawn } = require('child_process');
const net = require('net');
const { setTimeout, clearTimeout, setInterval, clearInterval } = require('timers');
const path = require('path');

const FRONTEND_DIR = path.join(__dirname, '..');
const DEV_CONFIG_FILE = path.join(FRONTEND_DIR, 'mempool-frontend-config.dev.json');
const NG = path.join(FRONTEND_DIR, 'node_modules/@angular/cli/bin/ng.js');
const DEV_GROUP = path.join(__dirname, 'dev-group.js');
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 4200;
const KILL_TIMEOUT_MS = 5000;
const PARENT_CHECK_MS = 1000;
const GROUPS = process.platform !== 'win32';
const SIGNAL_NUMBERS = { SIGHUP: 1, SIGINT: 2, SIGTERM: 15 };

function fail(message) {
  console.error(`[dev] ${message}`);
  process.exit(2);
}

function parseHost(raw) {
  const host = (raw || '').trim();
  if (host === '') {
    return DEFAULT_HOST;
  }
  // an IPv4 address, an IPv6 address (optionally with a zone) or an RFC 1123
  // hostname; a dotted string of numbers must be a valid IPv4 address
  if (net.isIP(host) === 0 && !isHostname(host)) {
    fail(`HOST must be a hostname or an IP address, got ${JSON.stringify(raw)}`);
  }
  return host;
}

function isHostname(host) {
  const labels = host.split('.');
  return host.length <= 253
    && !host.startsWith('-')
    && !labels.every((label) => /^\d+$/.test(label))
    && labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

function parsePort(raw) {
  const port = (raw || '').trim();
  if (port === '') {
    return DEFAULT_PORT;
  }
  const value = /^\d+$/.test(port) ? Number(port) : NaN;
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    fail(`PORT must be a whole number from 1 to 65535, got ${JSON.stringify(raw)}`);
  }
  return value;
}

const host = parseHost(process.env.HOST);
const port = parsePort(process.env.PORT);
const childEnv = {
  ...process.env,
  MEMPOOL_FRONTEND_CONFIG_FILE: DEV_CONFIG_FILE,
  // generate-config.js: reload the page when the theme watcher rebuilds a theme
  MEMPOOL_DEV_THEME_RELOAD: '1',
};

const children = new Set();
let stopping = false;
let exitCode = 0;
let exitSignal = null;
let killTimer = null;

function start(name, args, options = {}) {
  const child = spawn(process.execPath, args, {
    cwd: FRONTEND_DIR,
    env: childEnv,
    // the dev server must not read the terminal: it is not in the
    // terminal's foreground process group
    stdio: options.ipc ? ['ignore', 'inherit', 'inherit', 'ipc'] : ['ignore', 'inherit', 'inherit'],
    detached: GROUPS,
  });
  const entry = { name, child, done: null };
  entry.done = new Promise((resolve) => {
    child.on('error', (error) => {
      console.error(`[dev] could not start ${name}: ${error.message}`);
      resolve({ code: 1, signal: null });
    });
    child.on('exit', (code, signal) => resolve({ code, signal }));
  });
  children.add(entry);
  entry.done.then((result) => {
    children.delete(entry);
    // a helper in its group may outlive the leader
    signalGroup(entry, 'SIGKILL');
    onExit(entry, result);
  });
  return entry;
}

function signalGroup(entry, signal) {
  const pid = entry.child.pid;
  if (!pid) {
    return;
  }
  try {
    if (GROUPS) {
      process.kill(-pid, signal);
    } else {
      entry.child.kill(signal);
    }
  } catch (error) {
    if (error.code !== 'ESRCH') {
      console.error(`[dev] could not signal ${entry.name}: ${error.message}`);
    }
  }
}

function describe({ code, signal }) {
  return signal ? `signal ${signal}` : `code ${code}`;
}

let onExit = () => {};

function stop(reason) {
  if (stopping) {
    return;
  }
  stopping = true;
  if (reason) {
    console.error(`[dev] ${reason}; stopping`);
  }
  for (const entry of children) {
    signalGroup(entry, 'SIGTERM');
  }
  killTimer = setTimeout(() => {
    for (const entry of children) {
      console.error(`[dev] ${entry.name} did not stop within ${KILL_TIMEOUT_MS / 1000} s; killing it`);
      signalGroup(entry, 'SIGKILL');
    }
  }, KILL_TIMEOUT_MS);
  finish();
}

async function finish() {
  while (children.size > 0) {
    await Promise.all([...children].map((entry) => entry.done));
  }
  clearTimeout(killTimer);
  clearInterval(parentCheck);
  if (exitSignal) {
    // die by the same signal, so the shell and npm see what happened
    process.removeAllListeners(exitSignal);
    process.kill(process.pid, exitSignal);
    setTimeout(() => process.exit(128 + SIGNAL_NUMBERS[exitSignal]), 1000);
    return;
  }
  process.exit(exitCode);
}

for (const signal of Object.keys(SIGNAL_NUMBERS)) {
  process.on(signal, () => {
    if (!stopping) {
      exitSignal = signal;
    }
    stop(`received ${signal}`);
  });
}

// `npm run dev` exits on SIGTERM without passing it on, which leaves this
// process to the init process: stop when the parent changes
const initialParent = process.ppid;
const parentCheck = setInterval(() => {
  if (process.ppid !== initialParent && !stopping) {
    exitCode = 1;
    stop(`parent process ${initialParent} went away`);
  }
}, PARENT_CHECK_MS);

// last resort if this process ends some other way
process.on('exit', () => {
  for (const entry of children) {
    signalGroup(entry, 'SIGKILL');
  }
});

async function runStep(name, args) {
  const entry = start(name, args);
  const result = await entry.done;
  if (stopping) {
    return false;
  }
  if (result.code !== 0) {
    exitCode = result.code || 1;
    console.error(`[dev] ${name} failed with ${describe(result)}`);
    stop();
    return false;
  }
  return true;
}

async function main() {
  console.log(`[dev] config profile ${path.relative(FRONTEND_DIR, DEV_CONFIG_FILE)}, serving on http://${host.includes(':') ? `[${host}]` : host}:${port}/`);

  if (!await runStep('generate-themes dev', ['generate-themes.js', 'dev'])) {
    return;
  }
  if (!await runStep('generate-config', ['generate-config.js'])) {
    return;
  }

  onExit = (entry, result) => {
    if (!stopping) {
      exitCode = result.code || 1;
      stop(`${entry.name} exited with ${describe(result)}`);
    }
  };
  start('theme watcher', ['generate-themes.js', 'watch'], { ipc: true });
  // `--option=value`, so that no value can be read as another option
  start('dev server', [DEV_GROUP, NG, 'serve', '-c', 'parameterized', `--host=${host}`, `--port=${port}`], { ipc: true });
}

main();
