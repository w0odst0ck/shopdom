#!/usr/bin/env node
/**
 * Build both distribution formats from the single ESM source.
 *
 * - dist/shopdom.node.cjs: CommonJS for Node >= 18. jsdom is a peer
 *   dependency and stays external; the host injects DOMParser.
 * - dist/shopdom.iife.js: browser IIFE exposing `globalThis.Shopdom`.
 *   Browsers provide DOMParser natively, so jsdom is not bundled.
 *
 * Both formats are intentionally unminified so published artifacts stay
 * auditable. A failed build exits non-zero.
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import process from 'node:process';

import { build } from 'esbuild';

const require = createRequire(import.meta.url);

const ENTRY = 'src/index.mjs';
const CJS_OUT = 'dist/shopdom.node.cjs';
const IIFE_OUT = 'dist/shopdom.iife.js';
const EXPECTED_VERSION = '0.1.0';

function fail(message) {
  console.error(`[build] ${message}`);
  process.exit(1);
}

async function buildCjs() {
  await build({
    entryPoints: [ENTRY],
    outfile: CJS_OUT,
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node18',
    // jsdom is a peer dependency: the host installs it and injects
    // DOMParser before calling the parsers.
    external: ['jsdom'],
    minify: false,
    logLevel: 'warning',
  });

  const paths = buildResultPaths(CJS_OUT);
  checkCjs(paths.full);
  return { name: 'CJS', path: CJS_OUT, bytes: paths.bytes };
}

function buildResultPaths(relativePath) {
  const full = resolve(process.cwd(), relativePath);
  return { full, bytes: readFileSync(full).byteLength };
}

function checkCjs(fullPath) {
  // Bust the require cache so repeated builds in the same process are
  // still checked against the newly written file.
  delete require.cache[fullPath];
  const api = require(fullPath);

  if (typeof api.detectPlatform !== 'function') {
    fail(`self-check: detectPlatform is ${typeof api.detectPlatform}, expected function`);
  }
  if (api.VERSION !== EXPECTED_VERSION) {
    fail(`self-check: VERSION is ${JSON.stringify(api.VERSION)}, expected ${EXPECTED_VERSION}`);
  }
  for (const name of ['parseDetail', 'parseSearch', 'parseDetailSafe', 'default']) {
    if (api[name] === undefined) {
      fail(`self-check: missing export "${name}"`);
    }
  }
}

async function buildIife() {
  await build({
    entryPoints: [ENTRY],
    outfile: IIFE_OUT,
    bundle: true,
    format: 'iife',
    globalName: 'Shopdom',
    platform: 'browser',
    target: 'es2020',
    minify: false,
    logLevel: 'warning',
  });

  const paths = buildResultPaths(IIFE_OUT);
  checkIife(paths.full);
  return { name: 'IIFE', path: IIFE_OUT, bytes: paths.bytes };
}

function checkIife(fullPath) {
  const source = readFileSync(fullPath, 'utf8');
  try {
    // Equivalent to a syntax-only check: compiling the file as a function
    // body catches parse errors without executing browser code.
    new Function(source);
  } catch (error) {
    fail(`self-check: IIFE syntax error: ${error.message}`);
  }
}

function report(results) {
  for (const { name, path, bytes } of results) {
    console.log(`[build] ${name} ${path} ${bytes} bytes`);
  }
}

try {
  const results = [];
  results.push(await buildCjs());
  results.push(await buildIife());
  report(results);
} catch (error) {
  fail(error && error.stack ? error.stack : String(error));
}