'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Verify that braces {}, parentheses (), and brackets [] are balanced
 * in a CSS string whose comments and string literals have already been stripped.
 * @param {string} strippedCss
 */
function verifyBalancedCss(strippedCss) {
  let braces = 0;
  let parens = 0;
  let brackets = 0;

  for (let i = 0; i < strippedCss.length; i++) {
    const ch = strippedCss[i];
    if (ch === '{') {
      braces++;
    } else if (ch === '}') {
      braces--;
      if (braces < 0) {
        throw new Error('Unbalanced CSS closing brace "}"');
      }
    } else if (ch === '(') {
      parens++;
    } else if (ch === ')') {
      parens--;
      if (parens < 0) {
        throw new Error('Unbalanced CSS closing parenthesis ")"');
      }
    } else if (ch === '[') {
      brackets++;
    } else if (ch === ']') {
      brackets--;
      if (brackets < 0) {
        throw new Error('Unbalanced CSS closing bracket "]"');
      }
    }
  }

  if (braces !== 0) {
    throw new Error(`Unbalanced CSS braces (delta ${braces})`);
  }
  if (parens !== 0) {
    throw new Error(`Unbalanced CSS parentheses (delta ${parens})`);
  }
  if (brackets !== 0) {
    throw new Error(`Unbalanced CSS brackets (delta ${brackets})`);
  }
}

/**
 * Deterministic, zero-dependency CSS minifier tailored for modern CSS
 * (@font-face, CSS custom properties, calc(), clamp(), color-mix(), @media, @supports, :has()).
 *
 * Guarantees:
 * - Preserves single- and double-quoted string literals verbatim (including escapes & '$' chars).
 * - Strips block comments safely and rejects unclosed comments/strings or unbalanced blocks.
 * - Preserves required whitespace inside calc(), @media (...) and (...), and descendant pseudo-selectors (.card :focus-visible).
 *
 * @param {string} css
 * @returns {string}
 */
function minifyCss(css) {
  if (typeof css !== 'string') {
    throw new TypeError('CSS input must be a string');
  }

  // Strip UTF-8 BOM if present
  const source = css.charCodeAt(0) === 0xfeff ? css.slice(1) : css;

  const strings = [];
  let stripped = '';
  let i = 0;

  while (i < source.length) {
    if (source[i] === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      if (end === -1) {
        throw new Error('Unclosed CSS comment');
      }
      stripped += ' ';
      i = end + 2;
      continue;
    }

    if (source[i] === '"' || source[i] === "'") {
      const quote = source[i];
      let j = i + 1;
      let closed = false;
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === quote) {
          j++;
          closed = true;
          break;
        }
        j++;
      }
      if (!closed) {
        throw new Error('Unclosed CSS string literal');
      }
      const token = `\x00STR_${strings.length}\x00`;
      strings.push(source.slice(i, j));
      stripped += token;
      i = j;
      continue;
    }

    stripped += source[i];
    i++;
  }

  verifyBalancedCss(stripped);

  const compact = stripped
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>~])\s*/g, '$1');

  // Context-aware colon whitespace handling:
  // Preserves descendant combinators before pseudo-selectors (e.g. ".card :focus-visible")
  // while stripping spaces around property declaration colons and @media/@supports feature colons.
  let out = '';
  let parenDepth = 0;
  for (let idx = 0; idx < compact.length; idx++) {
    const ch = compact[idx];
    if (ch === '(') {
      parenDepth++;
    } else if (ch === ')') {
      parenDepth--;
    }

    if (ch === ':') {
      let nextDelim = '';
      if (parenDepth === 0) {
        for (let k = idx + 1; k < compact.length; k++) {
          const c = compact[k];
          if (c === '{' || c === ';' || c === '}') {
            nextDelim = c;
            break;
          }
        }
      }
      const isDeclarationOrParens = parenDepth > 0 || nextDelim !== '{';
      if (isDeclarationOrParens && out.endsWith(' ')) {
        out = out.slice(0, -1);
      }
      out += ':';
      if (compact[idx + 1] === ' ') {
        idx++;
      }
      continue;
    }

    out += ch;
  }

  out = out
    .replace(/;\}/g, '}')
    .replace(/@(media|supports|container)\s+\(/gi, '@$1(')
    .trim();

  return out.replace(/\x00STR_(\d+)\x00/g, (_, idx) => strings[Number(idx)]);
}

/**
 * Deterministically bundle modular CSS files from `srcDir` in lexicographic order.
 * Validates each module independently via `minifyCss` so syntax errors pinpoint the exact file.
 *
 * @param {string} srcDir
 * @returns {{ bundledCss: string, files: string[] }}
 */
function bundleCssModules(srcDir) {
  const files = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.css'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));

  if (files.length === 0) {
    throw new Error(`No CSS module files found in ${srcDir}`);
  }

  const header = [
    '/* ============================================================================',
    ' * AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY',
    ' * Source modules: css/src/*.css (run "node build.js" to regenerate)',
    ' * ============================================================================ */',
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
      minifyCss(normalized);
    } catch (err) {
      throw new Error(`CSS syntax error in ${file}: ${err.message}`);
    }

    sections.push(`/* === [module: ${file}] === */\n${normalized}`);
  }

  return {
    bundledCss: `${sections.join('\n\n')}\n`,
    files,
  };
}

module.exports = {
  bundleCssModules,
  minifyCss,
  verifyBalancedCss,
};
