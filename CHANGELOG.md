# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-22

### Added

- Initial public release of the `shopdom` parsers for zkh, 1688 (alibaba)
  and JD, with platform detection, detail/search parsing and unified field
  mapping.
- esbuild-based dual-format build: `dist/shopdom.node.cjs` for Node.js
  (jsdom as an external peer dependency) and `dist/shopdom.iife.js` for
  browsers, with build-time export and syntax self-checks.
- Python package `shopdom` on PyPI: a persistent Node.js bridge exposing
  `detect_platform`, `parse_detail`, `parse_search`, `parse_detail_safe`
  and `is_available`, with restart-on-crash and a 30 second call timeout.
- Tag-triggered `Release` GitHub Actions workflow that runs the Node test
  suite, builds both formats, smoke-tests the Python bridge and publishes
  to npm and PyPI.