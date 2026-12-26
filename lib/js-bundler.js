'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/**
 * Deterministically bundle modular JavaScript files from `srcDir` in lexicographic order.
 * Validates each module individually and the combined bundle via `vm.Script` so syntax
 * errors or duplicate top-level declarations pinpoint the exact source immediately.
 *
 * @param {string} srcDir
 * @returns {{ bundledJs: string, files: string[] }}
 */
function bundleJsModules(srcDir) {
  const files = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));

  if (files.length === 0) {
    throw new Error(`No JS module files found in ${srcDir}`);
  }

  const header = [
    '// ============================================================================',
    '// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY',
    '// Source modules: js/src/*.js (run "node build.js" to regenerate)',
    '// ============================================================================',
  ].join('\n');

  const sections = [header];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(srcDir, file), 'utf8');
    const normalized = raw
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/^\n+/, '')
      .replace(/\n+$/, '');

    try {
      new vm.Script(normalized, { filename: file });
    } catch (err) {
      throw new Error(`JS syntax error in ${file}: ${err.message}`);
    }

    sections.push(`// === [module: ${file}] ===\n${normalized}`);
  }

  const bundledJs = `${sections.join('\n\n')}\n`;

  try {
    new vm.Script(bundledJs, { filename: 'js/main.js' });
  } catch (err) {
    throw new Error(`JS bundle validation error: ${err.message}`);
  }

  return { bundledJs, files };
}

module.exports = {
  bundleJsModules,
};
