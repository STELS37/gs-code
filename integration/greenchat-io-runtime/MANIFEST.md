# green_chat/server Full I/O Remediation & Pure-GS Runtime

## Scope
Unified zero-libc pure-GS ELF64 runtime (`greenchat_io_runtime.elf`) consolidating all 23 Wave 1+2+3 hot-path commands plus 9 additional deterministic I/O & gate commands (**32 subcommands total** + `--selftest`, `--list`, and in-process `O_NOFOLLOW` SHA-256 `--verify <SHA256SUMS>`), accompanied by source-level rollback-safe patches for the two largest live I/O storms on `de3` PID `2109703` (`green_chat/server/dist/bootstrap.js`).

Live PID `2109703` was **not** restarted or disrupted during this run.

## Live I/O Root Causes Identified
1. **`FREEZE` `statx ENOENT` polling storm (`freeze_marker.ts`)**: `15/75` `statx(..., "/proc/self/fd/31/FREEZE", ...) = -1 ENOENT` calls per `0.6s`. Patch: `patches/01-freeze-statx-ttl-cache.patch` adds a TTL cache for negative `ENOENT` probes.
2. **SQLite WAL `fdatasync` storm (`db.ts`)**: `green_chat.db` (`240M`) / `green_chat.db-wal` (`4.2M`) currently runs with default `synchronous=FULL`. Patch: `patches/02-sqlite-wal-pragmas.patch` applies `synchronous=NORMAL`, `journal_size_limit=67108864`, `wal_autocheckpoint=2000`, `cache_size=-65536`, `temp_store=MEMORY`.

## Sandboxed SQLite WAL Benchmark (`/tmp`, 500 committed transactions)
- **Before** (`synchronous=FULL`): `wall_ms = 2117.32`, `fdatasync = 512`, `fsync = 0`, `write = 1`
- **After** (`synchronous=NORMAL`, `journal_size_limit=67108864`, `wal_autocheckpoint=2000`, `cache_size=-65536`, `temp_store=MEMORY`): **`wall_ms = 565.76` (`3.74x` faster)**, **`fdatasync = 8` (`64.0x` fewer `fdatasync` syscalls)**, `fsync = 0`, `write = 1`

## Build & Verify
```bash
chmod +x ./build.sh ./verify_runtime.py
./build.sh
python3 ./verify_runtime.py
```

## Rollback Plan (Source Patches)
Both patches are dry-run/revertible with `git apply -R`:
```bash
git apply -R integration/greenchat-io-runtime/patches/01-freeze-statx-ttl-cache.patch
git apply -R integration/greenchat-io-runtime/patches/02-sqlite-wal-pragmas.patch
```
