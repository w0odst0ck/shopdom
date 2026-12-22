"""Persistent Node.js bridge for the shopdom parsers.

The JavaScript implementation in ``dist/shopdom.node.cjs`` is the single
source of truth.  This module keeps one Node child process alive and talks
to it with newline-delimited JSON:

    request:  {"op": "detect" | "parse_detail" | "parse_search" | "parse_detail_safe",
               "html": "...", "platform": "zkh" | "alibaba" | "jingdong"}
    response: {"ok": true, "data": ...}
           or {"ok": false, "error": "...", "detail": "..."}

The child process loads jsdom from the host Node environment and injects
``globalThis.DOMParser`` before loading the bundle.  There is no Python
runtime dependency; Node >= 18 and jsdom are required at call time.
"""

from __future__ import annotations

import atexit
import json
import os
import shutil
import subprocess
import threading
from collections import deque
from pathlib import Path
from typing import Any

# Keep in sync with package.json, src/index.mjs and python/pyproject.toml.
VERSION = "0.1.0"

MAX_HTML_BYTES = 50 * 1024 * 1024
DEFAULT_TIMEOUT_SEC = 30.0

_DIST_FILE = Path(__file__).resolve().parent / "_dist" / "shopdom.node.cjs"

# Loaded with `node -e`; the child reads requests from stdin.  Keeping the
# script inline avoids shipping a second JavaScript file that could drift
# from the Python side.
_NODE_SCRIPT = r"""
'use strict';

const readline = require('node:readline');

let Shopdom = null;
let initError = null;

function describe(error) {
  if (!error) return 'unknown error';
  return error && error.message ? error.message : String(error);
}

// jsdom is resolved from the host Node environment (NODE_PATH / cwd /
// node_modules next to this repository).  It is a peer dependency of the
// npm package, never bundled here.
try {
  const { JSDOM } = require('jsdom');
  globalThis.DOMParser = new JSDOM('').window.DOMParser;
} catch (error) {
  initError = { error: 'node deps missing', detail: describe(error) };
}

if (!initError) {
  try {
    Shopdom = require(process.env.SHOPDOM_DIST);
  } catch (error) {
    initError = { error: 'failed to load shopdom dist', detail: describe(error) };
  }
}

function send(payload) {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

process.stdin.setEncoding('utf8');
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  if (!line.trim()) return;

  if (initError) {
    send({ ok: false, error: initError.error, detail: initError.detail });
    return;
  }

  let request;
  try {
    request = JSON.parse(line);
  } catch (error) {
    send({ ok: false, error: 'invalid json request', detail: describe(error) });
    return;
  }

  try {
    const op = request.op;
    const html = typeof request.html === 'string' ? request.html : '';
    const platform =
      typeof request.platform === 'string' && request.platform ? request.platform : null;

    if (op === 'detect') {
      send({ ok: true, data: Shopdom.detectPlatform(html) });
      return;
    }

    const resolved = platform || Shopdom.detectPlatform(html);
    if (!resolved) {
      if (op === 'parse_detail') {
        send({ ok: true, data: null });
      } else if (op === 'parse_search') {
        send({ ok: true, data: [] });
      } else if (op === 'parse_detail_safe') {
        send({ ok: true, data: { detail: null, reason: 'cannot detect platform' } });
      } else {
        send({ ok: false, error: 'unknown op: ' + String(op) });
      }
      return;
    }

    if (op === 'parse_detail') {
      send({ ok: true, data: Shopdom.parseDetail(resolved, html) });
    } else if (op === 'parse_search') {
      send({ ok: true, data: Shopdom.parseSearch(resolved, html) });
    } else if (op === 'parse_detail_safe') {
      send({ ok: true, data: Shopdom.parseDetailSafe(resolved, html) });
    } else {
      send({ ok: false, error: 'unknown op: ' + String(op) });
    }
  } catch (error) {
    send({ ok: false, error: 'node parse failed', detail: describe(error) });
  }
});
"""


class ShopdomError(RuntimeError):
    """Raised when the Node bridge is unavailable or a call fails."""


def _node_binary() -> str:
    override = os.environ.get("SHOPDOM_NODE", "").strip()
    if override:
        found = shutil.which(override)
        if found:
            return found
        if Path(override).is_file():
            return override
        raise ShopdomError(f"SHOPDOM_NODE does not point to an executable: {override}")

    found = shutil.which("node")
    if not found:
        raise ShopdomError("node not found in PATH; install Node.js >= 18 or set SHOPDOM_NODE")
    return found


def _timeout_seconds() -> float:
    raw = os.environ.get("SHOPDOM_TIMEOUT", "").strip()
    if not raw:
        return DEFAULT_TIMEOUT_SEC
    try:
        value = float(raw)
    except ValueError:
        return DEFAULT_TIMEOUT_SEC
    return value if value > 0 else DEFAULT_TIMEOUT_SEC


def _discover_node_modules() -> list[str]:
    """Collect directories that should be searched for jsdom.

    ``SHOPDOM_NODE_PATH`` wins, then the inherited NODE_PATH, then any
    node_modules directory found by walking up from this file (a source
    checkout or an editable install), then the current working directory.
    """
    entries: list[str] = []

    raw_override = os.environ.get("SHOPDOM_NODE_PATH", "")
    entries.extend(part for part in raw_override.split(os.pathsep) if part)

    raw_node_path = os.environ.get("NODE_PATH", "")
    entries.extend(part for part in raw_node_path.split(os.pathsep) if part)

    for parent in Path(__file__).resolve().parents:
        candidate = parent / "node_modules"
        if candidate.is_dir():
            entries.append(str(candidate))

    cwd_candidate = Path.cwd() / "node_modules"
    if cwd_candidate.is_dir():
        entries.append(str(cwd_candidate))

    # Deduplicate while preserving priority order.
    seen: set[str] = set()
    unique: list[str] = []
    for entry in entries:
        resolved = str(Path(entry).expanduser().resolve())
        if resolved not in seen:
            seen.add(resolved)
            unique.append(resolved)
    return unique


def _working_directory() -> str:
    for parent in Path(__file__).resolve().parents:
        if (parent / "node_modules").is_dir():
            return str(parent)
    return str(Path.cwd())


def _check_html(html: str) -> None:
    if not isinstance(html, str):
        raise ShopdomError(f"html must be str, got {type(html).__name__}")
    if len(html.encode("utf-8")) > MAX_HTML_BYTES:
        raise ShopdomError(
            f"html exceeds the {MAX_HTML_BYTES // (1024 * 1024)}MB limit"
        )


def _platform_field(platform: str | None) -> dict[str, str]:
    if platform is None:
        return {}
    if not isinstance(platform, str):
        raise ShopdomError(f"platform must be str or None, got {type(platform).__name__}")
    value = platform.strip()
    return {"platform": value} if value else {}


class _NodeServer:
    """One long-lived Node process, restarted lazily after a crash."""

    def __init__(self) -> None:
        self._proc: subprocess.Popen[str] | None = None
        self._stderr_tail: deque[str] = deque(maxlen=20)
        self._lock = threading.RLock()

    def _ensure_started_locked(self) -> subprocess.Popen[str]:
        if self._proc is not None:
            if self._proc.poll() is None:
                return self._proc
            self._reset_locked()

        if not _DIST_FILE.is_file():
            raise ShopdomError(
                f"shopdom dist missing: {_DIST_FILE}; run `npm run build` and copy "
                "dist/* into python/src/shopdom/_dist/ (or pip install a wheel)"
            )

        node = _node_binary()
        env = os.environ.copy()
        env["SHOPDOM_DIST"] = str(_DIST_FILE)
        node_path = _discover_node_modules()
        if node_path:
            env["NODE_PATH"] = os.pathsep.join(node_path)

        try:
            proc = subprocess.Popen(  # noqa: S603 - fixed argv, no shell
                [node, "-e", _NODE_SCRIPT],
                cwd=_working_directory(),
                env=env,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                # stderr must be drained continuously; otherwise a full pipe
                # can block Node and make stdout stop responding.
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                bufsize=1,
            )
        except OSError as exc:
            raise ShopdomError(f"failed to start node: {exc}") from exc

        self._stderr_tail.clear()
        if proc.stderr is not None:
            thread = threading.Thread(
                target=self._drain_stderr, args=(proc,), daemon=True
            )
            thread.start()

        self._proc = proc
        return proc

    def _drain_stderr(self, proc: subprocess.Popen[str]) -> None:
        assert proc.stderr is not None
        for line in proc.stderr:
            text = line.rstrip()
            if text:
                self._stderr_tail.append(text)

    def _stderr_summary(self) -> str:
        return " | ".join(list(self._stderr_tail)[-3:])

    def _read_line_locked(self, proc: subprocess.Popen[str]) -> str | None:
        assert proc.stdout is not None
        result: list[str | None] = []

        def reader() -> None:
            try:
                result.append(proc.stdout.readline())  # type: ignore[union-attr]
            except Exception:  # noqa: BLE001 - a failed read means no response
                result.append(None)

        timeout = _timeout_seconds()
        worker = threading.Thread(target=reader, daemon=True)
        worker.start()
        worker.join(timeout)

        if worker.is_alive():
            # The daemon reader stays blocked on readline() of the dead
            # pipe; it dies with the process once reset() closes the fds,
            # and any late append is simply ignored (result is discarded).
            self._reset_locked()
            raise ShopdomError(f"node timed out after {timeout:.0f}s")

        return result[0] if result else None

    def request(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            proc = self._ensure_started_locked()
            assert proc.stdin is not None
            assert proc.stdout is not None

            line = json.dumps(payload, ensure_ascii=False)
            try:
                proc.stdin.write(line + "\n")
                proc.stdin.flush()
            except (BrokenPipeError, OSError) as exc:
                tail = self._stderr_summary()
                self._reset_locked()
                suffix = f": {tail}" if tail else ""
                raise ShopdomError(f"node pipe closed: {exc}{suffix}") from exc

            raw = self._read_line_locked(proc)
            if raw is None:
                tail = self._stderr_summary()
                self._reset_locked()
                suffix = f": {tail}" if tail else ""
                raise ShopdomError(f"node returned no response{suffix}")

            try:
                response = json.loads(raw)
            except json.JSONDecodeError as exc:
                self._reset_locked()
                raise ShopdomError(f"invalid json from node: {raw[:200]}") from exc

            if not isinstance(response, dict):
                self._reset_locked()
                raise ShopdomError(f"invalid response from node: {raw[:200]}")
            return response

    def _reset_locked(self) -> None:
        proc = self._proc
        self._proc = None
        if proc is None:
            return
        # Close the underlying fd first: Python-level close() on a
        # BufferedReader can hang if another thread holds its lock inside
        # readline(); os.close() bypasses that and unblocks the reader.
        # The wrappers then see a closed fd; their close() is skipped.
        for stream in (proc.stdin, proc.stdout):
            if stream is None:
                continue
            try:
                os.close(stream.fileno())
            except OSError:
                pass
            try:
                stream.close()
            except OSError:
                pass
        try:
            proc.kill()
            proc.wait(timeout=5)
        except Exception:  # noqa: BLE001 - cleanup must not mask the real error
            pass

    def shutdown(self) -> None:
        with self._lock:
            self._reset_locked()


_server = _NodeServer()
atexit.register(_server.shutdown)


def _call(payload: dict[str, Any]) -> Any:
    response = _server.request(payload)
    if not response.get("ok"):
        error = str(response.get("error") or "node call failed")
        detail = response.get("detail")
        if detail:
            error = f"{error}: {detail}"
        raise ShopdomError(error)
    return response.get("data")


def is_available() -> bool:
    """Return True when Node is on PATH and the bundled dist file exists.

    This does not verify that jsdom is installed; a missing jsdom is
    reported by :class:`ShopdomError` on the first call.
    """
    try:
        _node_binary()
    except ShopdomError:
        return False
    return _DIST_FILE.is_file()


def detect_platform(html: str) -> str | None:
    """Detect ``zkh`` / ``alibaba`` / ``jingdong`` from HTML, else None."""
    _check_html(html)
    data = _call({"op": "detect", "html": html})
    return data if isinstance(data, str) else None


def parse_detail(html: str, platform: str | None = None) -> dict | None:
    """Parse a detail page; auto-detect the platform when omitted."""
    _check_html(html)
    payload: dict[str, Any] = {"op": "parse_detail", "html": html}
    payload.update(_platform_field(platform))
    data = _call(payload)
    return data if isinstance(data, dict) else None


def parse_search(html: str, platform: str | None = None) -> list:
    """Parse a search page; auto-detect the platform when omitted."""
    _check_html(html)
    payload: dict[str, Any] = {"op": "parse_search", "html": html}
    payload.update(_platform_field(platform))
    data = _call(payload)
    return data if isinstance(data, list) else []


def parse_detail_safe(html: str, platform: str | None = None) -> dict:
    """Return the JS ``parseDetailSafe`` envelope ``{"detail", "reason"}``.

    Parse failures do not raise: ``detail`` is None and ``reason`` explains
    why.  Bridge-level failures (missing Node, missing jsdom, timeout) still
    raise :class:`ShopdomError`.
    """
    _check_html(html)
    payload: dict[str, Any] = {"op": "parse_detail_safe", "html": html}
    payload.update(_platform_field(platform))
    data = _call(payload)
    if not isinstance(data, dict):
        raise ShopdomError("node returned an invalid parse_detail_safe payload")
    return data