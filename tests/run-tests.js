'use strict';

const fs = require('node:fs');
const path = require('node:path');

const testFiles = fs
  .readdirSync(__dirname, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.test.js'))
  .map((entry) => entry.name)
  .sort((a, b) => a.localeCompare(b, 'en'));

if (testFiles.length === 0) {
  throw new Error(`No *.test.js files found in ${__dirname}`);
}

for (const file of testFiles) {
  require(path.join(__dirname, file));
}
