# GSD Owner-Window Cutover Runbook

Concise operator packet for promoting the zero-libc `gsd` Unix-socket + WAL daemon on `de3` (and mirroring to `de2`).

## 1. Pre-Flight (Read-Only)

- Confirm mandatory catalogs are green on `origin/main`: `gsd-chaos-accept-cli` and `gsd-cutover-canary-cli` are wired in both `ci/mandatory-checks.json` and `evolution/ci-mandatory-catalog.json` (216 entries each, `BROKEN=0`).
- Confirm toolchain parity before building:
  - `de3`: live seed `/usr/local/libexec/gs/bootstrap/gs-seed.x86_64.elf` (133,592 B) and repo seed `/srv/projects/gs-code/bootstrap/gs-seed.x86_64.elf` (130,808 B); run compiler from `cwd=/srv/projects/gs-code` with `--det-compile <src.gs> <out.elf> --cli --no-isolate --regions 0 --scalars 0`.
  - `de2`: pinned `/usr/local/libexec/gs/toolchain/gs-seed.x86_64.elf` (72,560 B, older `schema21d` driver, no full `bootstrap/stages/` checkout). Until `de2` toolchain is refreshed, ship deterministically built `x86_64` binaries from `de3` rather than compiling on `de2`.
- Verify systemd template syntax (`systemd 257`):
  - `systemd-analyze verify tools/gs-swarm-daemon/systemd/gsd.socket tools/gs-swarm-daemon/systemd/gsd.service`
  - Only expected pre-install message: `/usr/local/bin/gsd is not executable: No such file or directory`.
- Verify directories and permissions:
  - `/var/lib/gsd` (WAL state directory) and `/run/gsd` (`RuntimeDirectory=gsd`, socket mode `0660`).

## 2. Atomic Install

1. Compile `gsd_main.gs`, `gsd_chaos_accept_cli.gs`, and `gsd_cutover_canary_cli.gs` deterministically twice (`DET=2/2`) into staging under `/usr/local/lib/gsd/releases/<tag>/`.
2. Verify existing active release target (if any) is recorded for instant rollback.
3. Flip symlink atomically: `ln -sfn /usr/local/lib/gsd/releases/<tag>/gsd /usr/local/bin/gsd.new && mv -Tf /usr/local/bin/gsd.new /usr/local/bin/gsd`.
4. Install unit templates and hardening drop-in:
   - `tools/gs-swarm-daemon/systemd/gsd.socket` -> `/etc/systemd/system/gsd.socket`
   - `tools/gs-swarm-daemon/systemd/gsd.service` -> `/etc/systemd/system/gsd.service`
   - `tools/gs-swarm-daemon/systemd/hardening.conf` -> `/etc/systemd/system/gsd.service.d/hardening.conf`
5. `systemctl daemon-reload && systemctl enable --now gsd.socket && systemctl start gsd.service`.

## 3. 2,000-Session Canary Gate

Run the unified smoke against the active socket with a short `20 ms` epoll settle before sampling `fd_delta`:

- Required pass thresholds:
  - `gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> 2000` exits `0` (`dups=0`, `lost=0`, `wal_bounded=1`, `rss_bounded=1`, `fd_delta=0`, `p95_us < 2000000`).
  - `gsd_cutover_canary_cli <sock_act_ok> <health_ok> <rollback_us> <fd_delta> <det_ok>` exits `0` (`rollback_us < 100000`).
- Reference baseline from isolated rehearsal on `de3`:
  - `2,000/2,000` OK, `replayed=2000`, `dups=0`, `lost=0`, `FD_DELTA=0`, `p95=102 us`, `WAL=24,000 B`.
  - Simulated health failure (`health_ok=0`) returns exit code `2`, rollback completes in `53 us`.

## 4. Rollback (< 1 ms Atomic Flip)

If either canary exits non-zero or `systemctl is-active gsd.service` fails:

1. `ln -sfn <previous_release_bin> /usr/local/bin/gsd.new && mv -Tf /usr/local/bin/gsd.new /usr/local/bin/gsd` (sub-millisecond atomic rename; verified `33–53 us` in dry-run).
2. `systemctl restart gsd.service` (or `systemctl stop gsd.service gsd.socket` if rolling back initial cutover).
3. Verify `gsd.wal` replay integrity and confirm `fd_delta=0` before resuming traffic.

## 5. WAL Compaction & Crash-Recovery Contract (`gsd_main.gs`)

- **Startup tail truncation**: `gp_replay_wal` streams WAL in `O(N)` time / `O(1)` memory, tracks the byte offset of the last complete `\n`, and runs `ftruncate` + `fsync` on any incomplete trailing fragment before opening `O_APPEND`.
- **Orphan temp cleanup**: On startup, `gsd_main.gs` unlinks `<wal>.tmp` if present so a mid-compaction `SIGTERM` crash never pollutes active state.
- **Atomic compaction (`COMPACT` / 200,000-slot auto-watermark)**: Writing `COMPACT\n` to the socket (or crossing 200,000 unique bitmap slots) streams active `TX:<seq>:C\n` entries to `<wal>.tmp`, calls `fsync` + `close` + atomic `rename` over the live WAL, reopens `O_APPEND`, and replies `OK:COMPACT:<unique_cnt>\n`.
- **Verified E2E CLI flags**:
  - `gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> <min_sessions>` (compile with `--cli --no-isolate --regions 0 --scalars 0`).
  - `gsd_cutover_canary_cli <sock_act_ok> <health_ok> <rollback_us> <fd_delta> <det_ok>` (`health_ok=0` returns `2`).
  - Isolated rehearsal (2,000 sessions + `COMPACT` + orphan `.tmp` + `SIGTERM` restart): `ack_ok=2000`, `replayed=2000`, `dups=0`, `lost=0`, `wal_bytes=18893`, `compact_ms=24.9`, `replay_ms=15.6`, `rss_kb=108`, `fd_delta=0`, `rollback_us=55`, `chaos_rc=0`, `canary_rc=0`, `canary_fail_rc=2`.

## 5. Cross-Node `de3` -> `de2` Binary Delivery & Verified Baseline

Because `de2` runs the same `Linux 6.12.121+deb13-amd64 x86_64` ABI and `systemd 257 (257.13-1~deb13u1)` while carrying an older `schema21d` seed (`72,560 B`, no `bootstrap/stages/` checkout), deliver deterministically built `de3` binaries rather than compiling on `de2`:

1. Build `gsd_main` (`39,309 B`), `gsd_chaos_accept_cli` (`4,669 B`), and `gsd_cutover_canary_cli` (`3,661 B`) deterministically twice (`DET=2/2`) on `de3` from `cwd=/srv/projects/gs-code`.
2. Transfer byte-exact artifacts to `de2:/usr/local/lib/gsd/releases/<tag>/`, verify sizes and SHA-256 digests match `de3`, and set mode `0755`.
3. Run the atomic symlink flip (`ln -sfn ... gsd.new && mv -Tf gsd.new gsd`), install `systemd/{gsd.socket,gsd.service,hardening.conf}`, and run `systemctl daemon-reload && systemctl enable --now gsd.socket && systemctl start gsd.service`.
4. Run the 2,000-session canary gate directly on `de2` before opening traffic.

Verified isolated `de2` kernel canary baseline (`de3`-built binaries delivered to `de2:/tmp`, zero touches to `/usr/local/bin/`):

- `ACK_OK=2000`, `REPLAYED=2000`, `DUPS=0`, `LOST=0`, `FD_DELTA=0`
- `P50_US=67`, `P95_US=102`, `WAL_BYTES=24000`
- Simulated health failure (`health_ok=0`) returned exit code `2`; atomic symlink rollback completed in `34 us` (`<1 ms`), `chaos_rc=0`, `ok_canary_rc=0`.

## 6. Socket Activation (`LISTEN_FDS=1`) & `gs status` Contract

- **`gsd_main.gs`**: Reads `/proc/self/environ` at startup; when `LISTEN_FDS=1` is present, inherits listening socket fd 3 directly without unlinking or binding `--socket`, and preserves the socket inode on clean `QUIT`. Without `LISTEN_FDS=1`, falls back to binding `--socket`.
- **`gs_unified_cli.gs` subcommand `6=status(gsd)`**: `gs_u_dispatch(6, sock_live, wal_ok, compactions_ok, fd_delta, diag_json)` returns `0` when healthy, `31` (`sock_live!=1`), `32` (`wal_ok!=1`), `33` (`fd_delta!=0`), `34` (`compactions_ok!=1`).
- **Verified isolated E2E**: 5,000/5,000 TX over inherited fd 3 + `COMPACT` (53.6 ms) + forced `SIGTERM` + restart on identical fd 3 inode (`DUP` 3/3, `WAL=48893` B, `p50=79.636` ms, `p95=158.172` ms, `RSS=140` KiB, `FD_DELTA=0`, `QUIT_RC=0`).
