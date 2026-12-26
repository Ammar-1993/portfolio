'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { bumpSwVersion } = require('./lib/portfolio-builder');
const { buildLocalizedPages } = require('./lib/html-builder');
const { bundleCssModules, minifyCss } = require('./lib/css-minifier');
const { bundleJsModules } = require('./lib/js-bundler');

const PUBLIC_ASSET_PATTERNS = [
  /^index\.html$/,
  /^index-en\.html$/,
  /^offline\.html$/,
  /^manifest\.json$/,
  /^favicon\.ico$/,
  /^data\/portfolio\.json$/,
  /^data\/certificates\.json$/,
  /^css\/style\.min\.css$/,
  /^js\/(?!admin\.js$|theme-init\.js$|admin\/|src\/).+/,
  /^assets\/.+/,
  /^images\/.+/,
  /^docs\/(?!screenshots\/).+/,
];

function isPublicSiteAsset(filePath) {
  const normalized = filePath.replace(/\\/g, '/').trim();
  return PUBLIC_ASSET_PATTERNS.some((re) => re.test(normalized));
}

function getModifiedGitFiles() {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '-uall'], {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const raw = line.slice(3).trim();
        const arrowIdx = raw.indexOf(' -> ');
        return arrowIdx !== -1 ? raw.slice(arrowIdx + 4).trim() : raw;
      });
  } catch (_) {
    return [];
  }
}

function isSwAlreadyBumpedRelativeToHead() {
  try {
    const headSw = execFileSync('git', ['show', 'HEAD:sw.js'], {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const currentSw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
    const headVer = (headSw.match(/const VERSION = "(v\d+\.\d+\.\d+)";/) || [])[1];
    const currVer = (currentSw.match(/const VERSION = "(v\d+\.\d+\.\d+)";/) || [])[1];
    return Boolean(headVer && currVer && headVer !== currVer);
  } catch (_) {
    return false;
  }
}

// 1. Bundle css/src/*.css -> css/style.css and minify -> css/style.min.css deterministically
function syncModularCss(srcDirRel, bundledRelPath, minRelPath) {
  const srcDirPath = path.join(__dirname, srcDirRel);
  const bundledPath = path.join(__dirname, bundledRelPath);
  const minPath = path.join(__dirname, minRelPath);

  const { bundledCss, files } = bundleCssModules(srcDirPath);
  const existingBundled = fs.existsSync(bundledPath) ? fs.readFileSync(bundledPath, 'utf8') : null;
  if (bundledCss !== existingBundled) {
    fs.writeFileSync(bundledPath, bundledCss, 'utf8');
    console.log(
      `Updated ${bundledRelPath} (${files.length} modules, ${Buffer.byteLength(bundledCss, 'utf8')} bytes)`
    );
  } else {
    console.log(`Synced ${bundledRelPath} (no CSS changes)`);
  }

  const minifiedCss = minifyCss(bundledCss);
  const existingMin = fs.existsSync(minPath) ? fs.readFileSync(minPath, 'utf8') : null;
  if (minifiedCss !== existingMin) {
    fs.writeFileSync(minPath, minifiedCss, 'utf8');
    console.log(`Updated ${minRelPath} (${Buffer.byteLength(minifiedCss, 'utf8')} bytes)`);
  } else {
    console.log(`Synced ${minRelPath} (no CSS changes)`);
  }
}

syncModularCss('css/src', 'css/style.css', 'css/style.min.css');

// 1b. Bundle js/src/*.js -> js/main.js deterministically
function syncModularJs(srcDirRel, bundledRelPath) {
  const srcDirPath = path.join(__dirname, srcDirRel);
  const bundledPath = path.join(__dirname, bundledRelPath);

  const { bundledJs, files } = bundleJsModules(srcDirPath);
  const existingBundled = fs.existsSync(bundledPath) ? fs.readFileSync(bundledPath, 'utf8') : null;
  if (bundledJs !== existingBundled) {
    fs.writeFileSync(bundledPath, bundledJs, 'utf8');
    console.log(
      `Updated ${bundledRelPath} (${files.length} modules, ${Buffer.byteLength(bundledJs, 'utf8')} bytes)`
    );
  } else {
    console.log(`Synced ${bundledRelPath} (no JS changes)`);
  }
}

syncModularJs('js/src', 'js/main.js');

// 2. Render index.html & index-en.html from templates/ + data/i18n/*.json + data/*.json
const portfolioDataStr = fs.readFileSync(path.join(__dirname, 'data/portfolio.json'), 'utf8');
const portfolioData = JSON.parse(portfolioDataStr);

const certificatesPath = path.join(__dirname, 'data/certificates.json');
const certificatesData = fs.existsSync(certificatesPath)
  ? JSON.parse(fs.readFileSync(certificatesPath, 'utf8'))
  : null;

const { arHtml, enHtml } = buildLocalizedPages({
  rootDir: __dirname,
  projects: portfolioData.projects,
  certificates:
    certificatesData && Array.isArray(certificatesData.certificates)
      ? certificatesData.certificates
      : null,
});

function syncGeneratedHtml(filePath, renderedHtml) {
  const fullPath = path.join(__dirname, filePath);
  const existingHtml = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : null;
  if (renderedHtml !== existingHtml) {
    fs.writeFileSync(fullPath, renderedHtml, 'utf8');
    console.log(`Updated ${filePath} (${Buffer.byteLength(renderedHtml, 'utf8')} bytes)`);
  } else {
    console.log(`Synced ${filePath} (no HTML changes)`);
  }
}

syncGeneratedHtml('index.html', arHtml);
syncGeneratedHtml('index-en.html', enHtml);

// 3. Smart Service Worker VERSION bump (local builds only; skipped in CI or non-public edits)
if (!process.env.CI) {
  const changedFiles = getModifiedGitFiles().filter((f) => f !== 'sw.js');
  const hasPublicChanges = changedFiles.some(isPublicSiteAsset);

  if (hasPublicChanges) {
    if (isSwAlreadyBumpedRelativeToHead()) {
      const currentSw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
      const currVer = (currentSw.match(/const VERSION = "(v\d+\.\d+\.\d+)";/) || [])[1];
      console.log(`sw.js VERSION already bumped (${currVer}) for current working changes`);
    } else {
      const swPath = path.join(__dirname, 'sw.js');
      const swContent = fs.readFileSync(swPath, 'utf8');
      const updatedSw = bumpSwVersion(swContent);
      fs.writeFileSync(swPath, updatedSw, 'utf8');
      const newVer = (updatedSw.match(/const VERSION = "(v\d+\.\d+\.\d+)";/) || [])[1];
      console.log(`Auto-bumped sw.js VERSION -> ${newVer}`);
    }
  }
}
