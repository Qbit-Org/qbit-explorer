#!/usr/bin/env node
// Leader of the dev server's process group for scripts/dev.js:
// `node scripts/dev-group.js <script> [args...]` runs `node <script> args` in
// this process's group and exits as it does.
//
// scripts/dev.js stops the dev server by signalling this whole group, which
// takes the helper processes the dev server starts with it. When scripts/dev.js
// goes away without doing that, for example killed with SIGKILL, the IPC
// channel to it closes: the group then stops itself, so no dev server is left
// holding the port in a session no terminal can reach.

const { spawn } = require('child_process');
const { setTimeout } = require('timers');

const KILL_TIMEOUT_MS = 5000;
const GROUP = process.platform !== 'win32';
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];

const child = spawn(process.execPath, process.argv.slice(2), { stdio: ['ignore', 'inherit', 'inherit'] });
let orphaned = false;

function signalGroup(signal) {
  try {
    if (GROUP) {
      process.kill(-process.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch (error) {
    if (error.code !== 'ESRCH') {
      console.error(`[dev] could not signal the dev server: ${error.message}`);
    }
  }
}

// a signal sent to the group reaches the dev server as well: wait for it to
// exit, and exit the same way
for (const signal of SIGNALS) {
  process.on(signal, () => {});
}

process.on('disconnect', () => {
  if (orphaned) {
    return;
  }
  orphaned = true;
  console.error('[dev] scripts/dev.js went away; stopping the dev server');
  signalGroup('SIGTERM');
  setTimeout(() => signalGroup('SIGKILL'), KILL_TIMEOUT_MS).unref();
});

child.on('error', (error) => {
  console.error(`[dev] could not start the dev server: ${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (orphaned) {
    // nobody waits for this status: make sure nothing in the group is left
    signalGroup('SIGKILL');
  }
  if (signal) {
    process.removeAllListeners(signal);
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code);
});
