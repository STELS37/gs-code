#!/usr/bin/env python3
"""Reusable host dispatcher & pool for persistent std/session_loop.gs workers.

Provides:
  - Clean execution environment (env={})
  - Per-request timeout with select()-bounded reads
  - Fail-closed Frame-ABI v1 outer framing validation (<II{slots}i> -> <{resp_bytes}>)
  - Fail-closed SHA-256 binary integrity check before spawn & on every restart
  - Automatic worker restart / watchdog on crash (SIGKILL/EOF/BrokenPipe)
  - Kill-switch fallback to cold fork+exec (disable_pool=True or env var)
  - Thread-safe pooling for concurrent requests
"""

from __future__ import annotations

import hashlib
import os
import queue
import select
import signal
import struct
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path


class FrameSessionError(RuntimeError):
    """Base error for Frame-ABI session pool operations."""


class FrameProtocolError(FrameSessionError):
    """Raised when a request or response violates Frame-ABI v1 framing."""


class BinaryIntegrityError(FrameSessionError):
    """Raised when a worker or cold ELF fails SHA-256 verification."""


class FrameTimeoutError(FrameSessionError, TimeoutError):
    """Raised when a worker call exceeds its deadline."""


class WorkerRestartExhaustedError(FrameSessionError):
    """Raised when a request fails after exhausting automatic restart retries."""


DEFAULT_KILL_SWITCH_ENV = "GS_FRAME_SESSION_POOL_DISABLE"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while True:
            chunk = fh.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def verify_binary_sha256(path: Path, expected_sha256: str) -> str:
    if not path.is_file():
        raise BinaryIntegrityError(f"binary missing: {path}")
    actual = sha256_file(path)
    if actual != expected_sha256.lower():
        raise BinaryIntegrityError(
            f"SHA-256 mismatch for {path}: expected={expected_sha256[:12]} actual={actual[:12]}"
        )
    return actual


def validate_frame(frame: bytes, expected_slots: int, expected_flags: int = 0) -> None:
    expected_len = 8 + expected_slots * 4
    if not isinstance(frame, (bytes, bytearray, memoryview)):
        raise FrameProtocolError("frame must be bytes-like")
    if len(frame) != expected_len:
        raise FrameProtocolError(
            f"frame length mismatch: got={len(frame)} expected={expected_len}"
        )
    slot_count, flags = struct.unpack_from("<II", frame, 0)
    if slot_count != expected_slots:
        raise FrameProtocolError(
            f"frame slot_count mismatch: got={slot_count} expected={expected_slots}"
        )
    if flags != expected_flags:
        raise FrameProtocolError(
            f"frame flags mismatch: got={flags} expected={expected_flags}"
        )


def _write_all(fd: int, data: bytes, deadline: float) -> None:
    view = memoryview(data)
    sent = 0
    total = len(data)
    while sent < total:
        rem = deadline - time.monotonic()
        if rem <= 0:
            raise FrameTimeoutError(f"write timeout after {sent}/{total} bytes")
        _, wr, _ = select.select([], [fd], [], rem)
        if not wr:
            raise FrameTimeoutError(f"write select timeout after {sent}/{total} bytes")
        n = os.write(fd, view[sent:])
        if n <= 0:
            raise BrokenPipeError(f"short write at {sent}/{total}")
        sent += n


def _read_exact(fd: int, n: int, deadline: float) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        rem = deadline - time.monotonic()
        if rem <= 0:
            raise FrameTimeoutError(f"read timeout at {len(buf)}/{n} bytes")
        rdy, _, _ = select.select([fd], [], [], rem)
        if not rdy:
            raise FrameTimeoutError(f"read select timeout at {len(buf)}/{n} bytes")
        chunk = os.read(fd, n - len(buf))
        if not chunk:
            raise EOFError(f"worker EOF at {len(buf)}/{n} bytes")
        buf.extend(chunk)
    return bytes(buf)


@dataclass
class _PoolStats:
    requests_total: int = 0
    cold_requests: int = 0
    pool_requests: int = 0
    spawns: int = 0
    restarts: int = 0
    timeouts: int = 0
    frame_errors: int = 0
    integrity_errors: int = 0


class _SessionWorker:
    def __init__(self, worker_elf: Path, expected_sha256: str, resp_bytes: int) -> None:
        self.worker_elf = worker_elf
        self.expected_sha256 = expected_sha256.lower()
        self.resp_bytes = resp_bytes
        self.proc: subprocess.Popen[bytes] | None = None
        self.requests_served = 0
        self._start()

    def _start(self) -> None:
        verify_binary_sha256(self.worker_elf, self.expected_sha256)
        self.proc = subprocess.Popen(
            [str(self.worker_elf)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env={},
            bufsize=0,
        )

    @property
    def pid(self) -> int | None:
        return None if self.proc is None else self.proc.pid

    def is_alive(self) -> bool:
        return self.proc is not None and self.proc.poll() is None

    def call(self, frame: bytes, timeout_s: float) -> bytes:
        if self.proc is None or self.proc.stdin is None or self.proc.stdout is None:
            raise EOFError("worker not started")
        if self.proc.poll() is not None:
            raise EOFError(f"worker exited with rc={self.proc.returncode}")
        deadline = time.monotonic() + timeout_s
        _write_all(self.proc.stdin.fileno(), frame, deadline)
        resp = _read_exact(self.proc.stdout.fileno(), self.resp_bytes, deadline)
        if len(resp) != self.resp_bytes:
            raise FrameProtocolError(
                f"response length mismatch: got={len(resp)} expected={self.resp_bytes}"
            )
        self.requests_served += 1
        return resp

    def close(self, kill: bool = False) -> None:
        proc = self.proc
        if proc is None:
            return
        self.proc = None
        try:
            if proc.stdin is not None:
                proc.stdin.close()
        except OSError:
            pass
        if kill and proc.poll() is None:
            try:
                os.kill(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        try:
            proc.wait(timeout=1.0)
        except subprocess.TimeoutExpired:
            try:
                os.kill(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait(timeout=1.0)
        try:
            if proc.stdout is not None:
                proc.stdout.close()
        except OSError:
            pass


class FrameSessionPool:
    """Thread-safe pool of persistent zero-libc std/session_loop.gs workers."""

    def __init__(
        self,
        worker_elf: str | Path,
        expected_sha256: str,
        slots: int,
        *,
        resp_bytes: int = 8,
        pool_size: int = 2,
        timeout_s: float = 2.0,
        max_restarts: int = 3,
        expected_flags: int = 0,
        cold_elf: str | Path | None = None,
        cold_expected_sha256: str | None = None,
        disable_pool: bool | None = None,
        kill_switch_env: str = DEFAULT_KILL_SWITCH_ENV,
    ) -> None:
        if pool_size < 1:
            raise ValueError("pool_size must be >= 1")
        if max_restarts < 0:
            raise ValueError("max_restarts must be >= 0")
        if timeout_s <= 0:
            raise ValueError("timeout_s must be > 0")
        self.worker_elf = Path(worker_elf)
        self.expected_sha256 = expected_sha256.lower()
        self.slots = slots
        self.resp_bytes = resp_bytes
        self.pool_size = pool_size
        self.timeout_s = timeout_s
        self.max_restarts = max_restarts
        self.expected_flags = expected_flags
        self.cold_elf = Path(cold_elf) if cold_elf is not None else self.worker_elf
        self.cold_expected_sha256 = (
            cold_expected_sha256.lower()
            if cold_expected_sha256 is not None
            else self.expected_sha256
        )
        self.kill_switch_env = kill_switch_env
        if disable_pool is None:
            env_val = os.environ.get(kill_switch_env, "").strip().lower()
            self.disable_pool = env_val in ("1", "true", "yes", "on")
        else:
            self.disable_pool = disable_pool

        self._lock = threading.Lock()
        self._stats = _PoolStats()
        self._pool: queue.LifoQueue[_SessionWorker] = queue.LifoQueue()
        self._all_workers: set[_SessionWorker] = set()
        self._closed = False

        # Verify target binary upfront (fail-closed)
        try:
            if self.disable_pool:
                verify_binary_sha256(self.cold_elf, self.cold_expected_sha256)
            else:
                verify_binary_sha256(self.worker_elf, self.expected_sha256)
        except BinaryIntegrityError:
            with self._lock:
                self._stats.integrity_errors += 1
            raise

        if not self.disable_pool:
            for _ in range(self.pool_size):
                w = self._spawn_worker(is_restart=False)
                self._pool.put(w)

    def _spawn_worker(self, is_restart: bool) -> _SessionWorker:
        try:
            w = _SessionWorker(self.worker_elf, self.expected_sha256, self.resp_bytes)
        except BinaryIntegrityError:
            with self._lock:
                self._stats.integrity_errors += 1
            raise
        with self._lock:
            self._stats.spawns += 1
            if is_restart:
                self._stats.restarts += 1
            self._all_workers.add(w)
        return w

    def _retire_worker(self, w: _SessionWorker, kill: bool = True) -> None:
        w.close(kill=kill)
        with self._lock:
            self._all_workers.discard(w)

    def _cold_call(self, frame: bytes, timeout_s: float) -> bytes:
        try:
            verify_binary_sha256(self.cold_elf, self.cold_expected_sha256)
        except BinaryIntegrityError:
            with self._lock:
                self._stats.integrity_errors += 1
            raise
        try:
            res = subprocess.run(
                [str(self.cold_elf)],
                input=frame,
                capture_output=True,
                env={},
                timeout=timeout_s,
            )
        except subprocess.TimeoutExpired as exc:
            with self._lock:
                self._stats.timeouts += 1
            raise FrameTimeoutError(f"cold fork+exec timeout after {timeout_s}s") from exc
        if res.returncode != 0:
            raise FrameSessionError(f"cold worker failed rc={res.returncode}")
        if len(res.stdout) != self.resp_bytes:
            with self._lock:
                self._stats.frame_errors += 1
            raise FrameProtocolError(
                f"cold response length mismatch: got={len(res.stdout)} expected={self.resp_bytes}"
            )
        with self._lock:
            self._stats.requests_total += 1
            self._stats.cold_requests += 1
        return res.stdout

    def active_pids(self) -> list[int]:
        with self._lock:
            return [w.pid for w in self._all_workers if w.is_alive() and w.pid is not None]

    def call(self, frame: bytes, timeout_s: float | None = None) -> bytes:
        if self._closed:
            raise FrameSessionError("pool is closed")
        try:
            validate_frame(frame, self.slots, self.expected_flags)
        except FrameProtocolError:
            with self._lock:
                self._stats.frame_errors += 1
            raise

        eff_timeout = self.timeout_s if timeout_s is None else timeout_s
        if eff_timeout <= 0:
            raise ValueError("timeout_s must be > 0")

        if self.disable_pool:
            return self._cold_call(frame, eff_timeout)

        worker = self._pool.get(timeout=max(eff_timeout, 5.0))
        attempts = 0
        try:
            while True:
                if not worker.is_alive():
                    self._retire_worker(worker, kill=True)
                    if attempts >= self.max_restarts:
                        raise WorkerRestartExhaustedError(
                            f"worker dead and max_restarts={self.max_restarts} exhausted"
                        )
                    worker = self._spawn_worker(is_restart=True)
                try:
                    resp = worker.call(frame, eff_timeout)
                    with self._lock:
                        self._stats.requests_total += 1
                        self._stats.pool_requests += 1
                    return resp
                except FrameTimeoutError:
                    with self._lock:
                        self._stats.timeouts += 1
                    self._retire_worker(worker, kill=True)
                    if not self._closed:
                        worker = self._spawn_worker(is_restart=True)
                    raise
                except (EOFError, BrokenPipeError, OSError) as exc:
                    self._retire_worker(worker, kill=True)
                    if attempts >= self.max_restarts:
                        raise WorkerRestartExhaustedError(
                            f"worker crashed ({exc}) after {attempts} restarts"
                        ) from exc
                    attempts += 1
                    worker = self._spawn_worker(is_restart=True)
        finally:
            if not self._closed and worker.is_alive():
                self._pool.put(worker)
            elif not self._closed:
                # Guarantee pool slot is always replenished if closed unexpectedly
                try:
                    self._pool.put(self._spawn_worker(is_restart=True))
                except FrameSessionError:
                    pass

    def stats(self) -> dict[str, object]:
        with self._lock:
            alive = sum(1 for w in self._all_workers if w.is_alive())
            return {
                "mode": "cold_fallback" if self.disable_pool else "persistent_pool",
                "pool_size": 0 if self.disable_pool else self.pool_size,
                "alive_workers": alive,
                "requests_total": self._stats.requests_total,
                "pool_requests": self._stats.pool_requests,
                "cold_requests": self._stats.cold_requests,
                "spawns": self._stats.spawns,
                "restarts": self._stats.restarts,
                "timeouts": self._stats.timeouts,
                "frame_errors": self._stats.frame_errors,
                "integrity_errors": self._stats.integrity_errors,
                "sha256_prefix": self.expected_sha256[:12],
            }

    def close(self) -> None:
        self._closed = True
        with self._lock:
            workers = list(self._all_workers)
            self._all_workers.clear()
        for w in workers:
            w.close(kill=False)

    def __enter__(self) -> "FrameSessionPool":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()
