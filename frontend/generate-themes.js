const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath } = require('url');
const { setTimeout, clearTimeout, setInterval, clearInterval } = require('timers');

const THEMES = ['contrast', 'softsimon', 'qbit'];
const STAGING_DIR = path.join(__dirname, '.theme-build');
const DIST_DIR = path.join(__dirname, 'dist/mempool/browser');
const MANIFEST_FILE = path.join(__dirname, 'theme-manifest.json');

const command = process.argv[2];

if (command === 'copy') {
  const themeFiles = fs.readdirSync(STAGING_DIR).filter(f => f.endsWith('.css'));
  for (const dir of fs.readdirSync(DIST_DIR, { withFileTypes: true })) {
    if (dir.isDirectory()) {
      for (const file of themeFiles) {
        fs.copyFileSync(path.join(STAGING_DIR, file), path.join(DIST_DIR, dir.name, file));
      }
    }
  }
  console.log(`Copied ${themeFiles.length} theme files to all locale directories`);
} else if (command === 'dev' || command === 'watch') {
  devBuild(command === 'watch');
} else {
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGING_DIR, { recursive: true });

  const manifest = {};

  for (const theme of THEMES) {
    const inputFile = path.join(__dirname, `src/theme-${theme}.scss`);
    const tempOutput = path.join(STAGING_DIR, `${theme}.tmp.css`);

    try {
      execSync(`npx sass --style=compressed --no-source-map "${inputFile}" "${tempOutput}"`, {
        stdio: 'pipe'
      });
    } catch (e) {
      console.error(`Failed to compile theme-${theme}.scss:`, e.message);
      process.exit(1);
    }

    const css = fs.readFileSync(tempOutput);
    const hash = crypto.createHash('md5').update(css).digest('hex').slice(0, 16);

    const nonHashedFilename = `${theme}.css`;
    fs.copyFileSync(tempOutput, path.join(STAGING_DIR, nonHashedFilename));

    const hashedFilename = `${theme}.${hash}.css`;
    fs.renameSync(tempOutput, path.join(STAGING_DIR, hashedFilename));

    manifest[theme] = hashedFilename;
    console.log(`Built ${nonHashedFilename} and ${hashedFilename}`);
  }

  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2));
  console.log('Theme manifest written to theme-manifest.json');
}

// Development themes for `npm run dev`. `dev` builds each theme once as
// .theme-build/<theme>.css, with no content hash, and points the manifest at
// those names, so the page keeps loading the same URL while the files change.
// `watch` does the same and then recompiles a theme whenever its SCSS, or a
// file it loads, changes. The dev server rebuilds when a file in .theme-build/
// changes, and the script generate-config.js injects for `npm run dev` then
// reloads the page (MEMPOOL_DEV_THEME_RELOAD). `dev` stops at a theme that
// fails to compile, as there is no CSS yet to fall back to; in `watch`, a theme
// that fails to compile is reported and keeps its last good CSS. Each file is
// written to a temporary name and renamed into place, so the page never loads
// a partly written file.
function devBuild(watch) {
  // the same Sass package that `npx sass` runs for the production themes
  const sass = require('sass');
  const deps = new Map(); // theme -> Set of absolute paths it loaded
  const label = `generate-themes ${watch ? 'watch' : 'dev'}`;

  const compile = (theme) => {
    const inputFile = path.join(__dirname, `src/theme-${theme}.scss`);
    let result;
    try {
      result = sass.compile(inputFile, { style: 'compressed', sourceMap: false });
    } catch (e) {
      const outputFile = path.join(STAGING_DIR, `${theme}.css`);
      if (!watch) {
        console.error(`[${label}] Failed to compile theme-${theme}.scss:\n${e.message}\n`
          + `There is no earlier ${theme}.css to fall back to: fix the error and start again.`);
      } else if (fs.existsSync(outputFile)) {
        console.error(`[${label}] Failed to compile theme-${theme}.scss, keeping the last good ${theme}.css:\n${e.message}`);
      } else {
        console.error(`[${label}] Failed to compile theme-${theme}.scss, and there is no earlier ${theme}.css to keep:\n${e.message}`);
      }
      const known = deps.get(theme) || new Set();
      known.add(inputFile);
      if (e.span && e.span.url && e.span.url.protocol === 'file:') {
        known.add(fileURLToPath(e.span.url));
      }
      deps.set(theme, known);
      return false;
    }
    deps.set(theme, new Set([inputFile, ...result.loadedUrls
      .filter(url => url.protocol === 'file:')
      .map(url => fileURLToPath(url))]));
    try {
      if (writeIfChanged(path.join(STAGING_DIR, `${theme}.css`), result.css)) {
        console.log(`[${label}] Built ${theme}.css`);
      }
    } catch (e) {
      console.error(`[${label}] Failed to write ${theme}.css, keeping the last good one: ${e.message}`);
      return false;
    }
    return true;
  };

  if (!watch) {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(STAGING_DIR, { recursive: true });
  let failed = false;
  for (const theme of THEMES) {
    failed = !compile(theme) || failed;
  }
  if (failed && !watch) {
    process.exit(1);
  }
  const manifest = Object.fromEntries(THEMES.map(theme => [theme, `${theme}.css`]));
  if (writeIfChanged(MANIFEST_FILE, JSON.stringify(manifest, null, 2))) {
    console.log(`[${label}] Theme manifest written to theme-manifest.json with unhashed names`);
  }
  if (!watch) {
    return;
  }

  // Poll the files each theme loaded in its last compile: a change to one's
  // inode, size or mtime, or it appearing or disappearing, recompiles the
  // themes that load it. Unlike fs.watch this sees editors that save by
  // renaming, and files whose directory was removed and created again. A file
  // no compile has loaded yet is not polled: one that an `@use` names before
  // it exists is picked up at the theme's next change.
  let signatures = new Map(); // file -> last seen signature
  const pending = new Set();
  let timer = null;

  const signature = (file) => {
    try {
      const stat = fs.statSync(file);
      return `${stat.ino}:${stat.size}:${stat.mtimeMs}`;
    } catch {
      return 'missing';
    }
  };

  const poll = () => {
    // a file no theme loads any more is dropped
    const current = new Map();
    for (const [theme, themeFiles] of deps) {
      for (const file of themeFiles) {
        if (!current.has(file)) {
          current.set(file, signature(file));
        }
        if (signatures.has(file) && signatures.get(file) !== current.get(file)) {
          pending.add(theme);
        }
      }
    }
    signatures = current;
    if (pending.size > 0 && !timer) {
      // let an editor finish writing before reading the file
      timer = setTimeout(() => {
        timer = null;
        const themes = [...pending];
        pending.clear();
        for (const theme of themes) {
          compile(theme);
        }
        // a file a compile loaded for the first time is compared from now on
        for (const themeFiles of deps.values()) {
          for (const file of themeFiles) {
            if (!signatures.has(file)) {
              signatures.set(file, signature(file));
            }
          }
        }
      }, 100);
    }
  };

  poll();
  const poller = setInterval(poll, 250);
  console.log(`[${label}] Watching ${THEMES.map(theme => `src/theme-${theme}.scss`).join(', ')} and the files they load`);

  // started by scripts/dev.js: stop when it goes away, however it ends
  if (process.connected) {
    process.on('disconnect', () => {
      clearInterval(poller);
      clearTimeout(timer);
      process.exit(0);
    });
  }
}

function writeIfChanged(file, content) {
  try {
    if (fs.readFileSync(file, 'utf8') === content) {
      return false;
    }
  } catch (e) {
    if (e.code !== 'ENOENT') {
      throw e;
    }
  }
  const tempFile = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  try {
    fs.writeFileSync(tempFile, content);
    fs.renameSync(tempFile, file);
  } catch (e) {
    fs.rmSync(tempFile, { force: true });
    throw e;
  }
  return true;
}
