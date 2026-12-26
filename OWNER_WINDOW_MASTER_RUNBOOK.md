# Owner-Window Master Runbook (GS Core v2)

Status: Ready for owner maintenance window (isolated verification complete; zero live VPN restarts performed).

## Live Xray / Hysteria2 vs Pure-VPN 4.4 Read-Only Snapshot (2026-12-26)

Read-only snapshot (zero restarts of live VPN services):

| Node | Live Xray Procs | Live Xray RSS (MB) | Live Xray CPU | Live Hysteria2 Procs |
|---|---:|---:|---:|---:|
| `de2` | 18 | 381.6 | 16.8% | 0 |
| `de3` | 5 | 32.9 | 11.1% | 0 |
| **Combined `de2+de3`** | **23** | **414.5** | **27.9%** | **0** |

Pure-VPN 4.4 (`vpn_transport_proto.gs` + `vpn_chacha_quic_x509.gs`, zero-libc, static, `env={}`) verified metrics on `de2` kernel (`Linux 6.12.121+deb13-amd64`):

- Loopback TCP burst (`16` reconnects x `32` frames x `4,096 B` = `2.00 MiB`, `TCP_NODELAY`): **40.8 MB/s** (`0.049 s`), p50 **0.067 ms**, p95 **0.151 ms**, p99 **0.433 ms**.
- Loopback UDP QUIC-like burst (`500/500` x `1,200 B`): **14,679 pps** (`0.034 s`), p50 **0.067 ms**, p95 **0.096 ms**, p99 **0.127 ms**.
- Footprint & leaks: child max RSS **12,560 KB** (`~12.3 MB` vs `414.5 MB` live Xray across `de2+de3`), **FD_DELTA=0**.
- Full-PASS crypto pairs (`vpn_transport_proto.gs selftest` + `vpn_chacha_quic_x509.gs`): `2/2` PASS (`0` fails, `10.649 s` under `nice -n 10`).
- Prior `de3 <-> de2` (`wg-de3`) 128 MiB transport soak reference: **129.7 MB/s** (`~1.04 Gbit/s`), `14.40 ms` avg handshake, `20.0 MB` peak RSS, ALPN h2 decoy `HTTP/1.1 200 OK`, `FD_DELTA=0`.
- Fleet reclamation target (incl. `ru1`/`ru2` prior snapshot): **643.9 MB / 95.2%** projected RAM reduction.

## `gsd` Socket Activation & `gssr_lru_dispatch` Readiness

- `std/gsd_sock.gs`, `tools/gs-swarm-daemon/gsd_sock_status.gs`, and `tools/gs-swarm-daemon/gsd_cutover_canary_cli.gs` track `LISTEN_FDS=1` socket activation readiness in `origin/main`.
- `tools/gs-cli/gs_unified_cli.gs` exposes permanent `main()` CLI entrypoint for subcommand `6=status(gsd)` (`gs_unified_cli 6 <sock_live> <wal_ok> <compactions_ok> <fd_delta> <diag_json>`, exit codes `0/31/32/33/34`, `255` bad argc, `254` invalid arg).
- **Live socket-conflict remediation (owner window, per node `de3` then `de2`)**: (1) back up existing `/etc/systemd/system/gsd.service` to `/var/backups/systemd-dropins-$TS/`; (2) stop existing direct `/run/gsd/gsd.sock` listeners before enabling `gsd.socket` (`de3`: 2 PIDs observed at preflight, `gsd_resident.el` pid `757952` fd `4` and `gsd.elf` pid `186691` fd `5`; `de2`: 1 PID observed, `gsd.elf` pid `2034428` fd `5`); (3) install `DET=2/2` `gsd_main` + atomic symlink `/usr/local/bin/gsd`, `gsd.socket`, updated `gsd.service`, and `gsd.service.d/hardening.conf`, then `systemctl daemon-reload && systemctl enable --now gsd.socket && systemctl start gsd.service`; (4) confirm exactly 1 listener on `/run/gsd/gsd.sock` via `ss -xlp | grep /run/gsd/gsd.sock`, `gs_unified_cli 6 1 1 1 0 0` exits `0`, and `FD_DELTA=0`.
- Verified isolated `de2` (`6.12.121+deb13-amd64`, `LISTEN_FDS=1` inherited fd 3, zero-libc) 10-client soak: `15,000/15,000` unique TX, 3 compactions (`OK:COMPACT:5000` `33.8 ms`, `10000` `62.9 ms`, `15000` `112.9 ms`), forced `SIGTERM(-15)` with socket inode preserved, restart on same fd 3 with `DUP` `4/4` (`1, 5000, 10000, 15000`), `p50=0.605 ms`, `p95=1.335 ms`, `p99=2.314 ms`, peak RSS `148/152 KiB` (`<256 KiB`), WAL `153,894 B`, settled `FD_DELTA=0` (`6->6`), post-restart `6=status(gsd)=0`, `QUIT=0`.
- `std/gssr_worker_dispatch.gs`, `tools/gs-compute-worker/gssr_lru_dispatch.gs`, and `tools/gs-compute-worker/systemd/gssr-worker.service` track the 4-worker LRU fanout dispatcher in `origin/main`.

- **Verified `gsd-ipc` 1,000-session chaos parity (`de3` vs `de2`, 16 concurrent workers, `LISTEN_FDS=1` fd 3, 10 malformed frames, `COMPACT`, `SIGTERM(-15)` inode preserved, restart + `gs_unified_cli 6=0`, `QUIT=0`)**: `de3` (`6.12.117+deb13-amd64`): `1000/1000 OK`, `WAL_EXACT=True`, `DUP=4/4`, `p50=15.708 ms`, `p95=24.709 ms`, `p99=29.645 ms`, RSS `104/96 KiB`, `FD_DELTA=0/0`; `de2` (`6.12.121+deb13-amd64`): `1000/1000 OK`, `WAL_EXACT=True`, `DUP=4/4`, `p50=1.318 ms`, `p95=8.031 ms`, `p99=19.170 ms`, RSS `104/100 KiB`, `FD_DELTA=0/0`.

- **Verified `gs mcp v2` / `gsd_main` AF_UNIX frame parity (`500/500 OK`, `DUP 3/3`, 4 malformed + `5000 B` oversize rejected with `ERR:BAD_FRAME`, `OK:COMPACT:500`, `gs_unified_cli 6=0`, `QUIT=0`)**: `de3` `p50=0.831 ms`, `p95=1.513 ms`, `p99=3.306 ms`, RSS `100 KiB`, `FD_DELTA=0`; `de2` `p50=0.052 ms`, `p95=0.068 ms`, `p99=0.153 ms`, RSS `100 KiB`, `FD_DELTA=0`.

- **Security hardening & crash-recovery closeout (`de3`, isolated `/tmp`, `DET=2/2`, zero-libc)**: baseline `systemd-analyze security gsd.service` (without drop-in) scored `9.0 UNSAFE`; apply `hardening.conf` and add `UMask=0077` during the owner window to tighten default file creation. Verified `SIGKILL(-9)` + torn WAL tail (no trailing newline) + orphan `.tmp` recovery on inherited `fd 3`: socket inode preserved, `.tmp` deleted, torn tail truncated, `TX:501` clean, `DUP 3/3`, `FD_DELTA=0`, `gs_unified_cli 6=0` (`32` simulated bad WAL), `QUIT=0`.

## Unified Dependency-Ordered Owner-Window Execution Checklist (`de3`, `de2`, `ru-spaceweb`)

Repo baseline at checklist lock: `TOTAL_TRACKED=791` (`<800`), `STD_COUNT=93` (`<100`), `*-parts/=0/0`, mandatory CI catalogs `222/222` (`BROKEN=0`), `bootstrap/stages/SHA256SUMS` `6/6` OK, single `SHA256SUMS`, `REPO_ELF_COUNT=7`.
Global precondition: confirm zero active writers holding `/srv/projects/gs-code/.git/gs-land.lock` and capture timestamp `TS=$(date -u +%Y%m%dT%H%M%SZ)`.

| Step | Node(s) | Component | Prerequisite / Gate | Verify | `<1 min` Rollback |
|---:|---|---|---|---|---|
| 1 | `de3` | `gs-code` CLI & sync | Dry-run verified (`FF_OK=True`, `CONFLICTS=0`, `14` dirty entries, `1` local-only file `integration/contour4-tls13-unified/SHA256SUMS`) | `status --porcelain=v1` empty, `bootstrap/stages/SHA256SUMS` `6/6`, CI `222/222` | Restore saved `head.patch` / `index.patch` / `preserved/` from `/var/backups/gs-code-reconcile-$TS` onto safety ref |
| 2 | `de3` | `gsd` (`LISTEN_FDS=1`) | Step 1 green; `gsd_sock_status` + `gsd_cutover_canary_cli` ready | Socket activation `LISTEN_FDS=1`, `FD_DELTA=0`, warm WAL replay green | `systemctl stop gsd.service && systemctl disable gsd.socket` and revert unit drop-in from backup |
| 3 | `de3` | `gssr_lru_dispatch` | Step 2 green; `gssr-worker.service` deployed | 4-worker LRU fanout health OK, AF_UNIX latency within SLA | `systemctl stop gssr-worker.service` and restore previous worker unit file |
| 4 | `de3` | `mcp-secret-replica` | Step 2 green; vault schema synced | Replica health/stat OK, zero plaintext leaks | `systemctl stop mcp-secret-replica.service` and re-enable prior secret reader path |
| 5 | `de3` / `de2` | Browser `7x 90-mem-limits.conf` | Backup existing drop-ins to `/var/backups/systemd-dropins-$TS` | `systemctl daemon-reload`, active browser services within cgroup caps | Remove `90-mem-limits.conf` drop-ins + `systemctl daemon-reload && systemctl restart <unit>` |
| 6 | `de3` / `de2` | `10-gs-fastpath.conf` & `20-gs-tunnel-watchdog.conf` | Step 5 green | Watchdog active, fast-path socket checks OK, zero restart storm | Remove `10-gs-fastpath.conf` / `20-gs-tunnel-watchdog.conf` + `systemctl daemon-reload` |
| 7 | `de2` / `ru-spaceweb` | `Pure-VPN 4.4` | Steps 2 & 6 green; staged canary (`vpn_transport_proto.gs` + `vpn_chacha_quic_x509.gs`, `2/2` PASS) | Handshake/throughput OK, `FD_DELTA=0`, decoy ALPN h2 `HTTP/1.1 200 OK` | `systemctl stop <pure-vpn-unit>` and restore prior Xray/WG routing (`<1 min`) |
| 8 | `de2` / `ru-spaceweb` | `de2` mail (`gsmail_seccomp.h` + SpaceWeb 35 ящиков + `reference.v1.json`) | Backup SpaceWeb mailbox list + prior `reference.v1.json` | 35/35 SpaceWeb mailboxes verified, `gsmail_seccomp.h` filter green, `reference.v1.json` schema match | Restore previous `reference.v1.json` & mail service unit, reload mail daemon |
| 9 | `de2` / `de3` | `transport-accounting-gs` v2 | Step 7 green; `ta_shadow_cmp` gate verified (`5k`/`10k`, `p50=50 us`, `p95=350 us`, `0` mismatch, `FD_DELTA=0`, RSS `12 284 KiB < 16 MiB`) | Atomic install (`install` + `mv -T`), `ta_shadow_cmp` `rc=0`, canary `5/25/100%`, JVM cap `4.5->3.0->2.0 GiB` | `<5 s`: `systemctl disable --now transport-accounting-gs.service` and restore JVM route |
| 10 | `de3` | `mail-mx2` (`mx2_canary_29`) | Step 8 green | `mx2_canary_29` canary checks PASS, zero queue stalls | Revert MX2 canary toggle and restore previous MX2 route config |
| 11 | `de3` / Play Console | `green_chat` (`248 chattr +i` + `116+8` + 3 drifted units + 2 `.bak` + Play Console) | Steps 1..10 green; create tag `pre-owner-cutover-20261226` FIRST; owner approval | `248` tracked paths inventoried, 3 drifted units synced repo<-live (pure-GS `.elf`), 2 `.bak`/`.mcpbackup` archived, `alpha-ensure` browser session proven, `116+8` verified | `git checkout pre-owner-cutover-20261226 && xargs -a /tmp/gc_imm.list chattr +i`; pause Play Console rollout |

### Step 1 Detailed Commands (`de3:/srv/projects/gs-code`, NO blind `git reset --hard`)

```bash
TS=$(date -u +%Y%m%dT%H%M%SZ)
BKP="/var/backups/gs-code-reconcile-$TS"
mkdir -p "$BKP"
git -C /srv/projects/gs-code status --porcelain=v1 -uall > "$BKP/status.txt"
git -C /srv/projects/gs-code diff --binary HEAD > "$BKP/head.patch"
git -C /srv/projects/gs-code diff --binary --cached > "$BKP/index.patch"
git -C /srv/projects/gs-code ls-files --others --exclude-standard -z | tar --null -T - -C /srv/projects/gs-code -czf "$BKP/untracked.tar.gz"
# Verify 0 active writers on .git/gs-land.lock, save safety branch if approved, then:
git -C /srv/projects/gs-code fetch origin main
git -C /srv/projects/gs-code merge --ff-only origin/main
(cd /srv/projects/gs-code/bootstrap/stages && sha256sum -c SHA256SUMS)
```

### Planned Seed Swap Dry-Run Receipt & Promotion Checklist (`gs-code`, `S123_DONE`, verified 2026-12-26)

- **Status**: `GS-S123-CAP` closed as `S123_DONE` on `origin/main` (`+0 B RSS`, `ints_len(s) == 1048576`):
  - **S1** (`src/selfhost/source-inventory-builder.gs`): `oc<=375000`, `tr<=33600`, `oc+pl<=380000`, fail-closed codes `-101..-105` (`E_S1_CAP_EXCEEDED`).
  - **S2** (`src/selfhost/source-inventory-resolver.gs`): `n<=33600`, fail-closed codes `-201..-203` (`E_S2_CAP_EXCEEDED`).
  - **S3** (`src/selfhost/record-projector.gs`): `f<=2048`, `id<=53000`, `i<180000`, `z<8192` (aligned).
  - **S4** (`tools/gs-rodata-dedup/gs_rodata_dedup.gs`): `1 MiB` / `16` chunks.
- **Candidate (`stage2 == stage3`, `ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`)**: `s1_s5_bytes=456 779 B` (S1 `161 647 B`, S2 `41 439 B`, S3 `110 383 B`, S4 `89 071 B`, S5 `54 239 B`; `native-record-instruction-atlas.s32` `8 304 B` and `gs_launcher_p2.elf` `87 814 B` unchanged). Current frozen `bootstrap/stages/` reference is `449 691 B` (`5/5` zero-libc).
- **Dry-run timing (isolated `/tmp` on `origin/main`, live checkout & frozen seed untouched)**: `bootstrap 5/5` `10 703 ms`, mock atomic promote (`mv -T` + `SHA256SUMS 6/6 OK`) `10.72 ms`, `--verify-stack --json PASS`, `--fixed-point --json` `5/5` zero-libc (`4 255 ms`, reports expected `S1–S4` delta vs frozen `449 691 B` ref until swap), atomic rollback (`mv -T`, byte-exact `diff -rq OK`) `34.05 ms` (`<1 мин`).
- **E2E note**: Direct `./scripts/gs compile apps/pure-gs/tender/main.gs` passes via native `import std/policy-eval` (`DET=2/2`, `zero-libc`, `FD_DELTA=0`). Full `tender.bundle.gs` (`112 201 B`, `119` fns) requires the owner-window swap below so `bootstrap/gs-seed.x86_64.elf` runs the `S123_DONE` stages.
- **Owner-window promotion checklist (exact commands)**:
  1. Build driver and backup frozen `bootstrap/stages/` (all 6 files + `SHA256SUMS`):
     `TS=$(date -u +%Y%m%dT%H%M%SZ); BKP="/var/backups/gs-stages-$TS"; mkdir -p "$BKP" && cp -a bootstrap/stages/* "$BKP/"`
     `./scripts/gs compile selfhost-pure-gs/src-clusters/driver-bundler/gs_stage1_combined_driver.gs /tmp/gs-drv.elf --ordinal -1 --regions 0 --scalars 0`
  2. Build candidate `S1–S5` into staging dir and atomically promote `S1–S4` (`mv -T`) + regenerate `bootstrap/stages/SHA256SUMS`:
     `/tmp/gs-drv.elf --bootstrap /tmp/gs-cand-stages`
     `for f in native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf; do install -m 0755 "/tmp/gs-cand-stages/$f" "bootstrap/stages/$f.new" && mv -T "bootstrap/stages/$f.new" "bootstrap/stages/$f"; done`
     `(cd bootstrap/stages && sha256sum native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf native-record-instruction-atlas.s32 > SHA256SUMS.new && mv -T SHA256SUMS.new SHA256SUMS)`
  3. Post-promotion gates: `(cd bootstrap/stages && sha256sum -c SHA256SUMS)` (`6/6 OK`), `./bootstrap/gs-seed.x86_64.elf --verify-stack --json` (`PASS`), `./bootstrap/gs-seed.x86_64.elf --fixed-point --json` (`5/5 PASS`), and `./scripts/gs compile tender.bundle.gs` (`DET=2/2`, `zero-libc`, `FD_DELTA=0`).
  4. **Rollback (`<1 мин`, dry-run `34.05 ms`)**:
     `for f in native-source-inventory-builder-linux.elf native-source-inventory-resolver-linux.elf native-record-projector-linux.elf native-record-emitter-linux.elf native-record-elf-linker-linux.elf native-record-instruction-atlas.s32 SHA256SUMS; do cp -a "$BKP/$f" "bootstrap/stages/$f.rb" && mv -T "bootstrap/stages/$f.rb" "bootstrap/stages/$f"; done`
     Re-verify `(cd bootstrap/stages && sha256sum -c SHA256SUMS)` (`6/6 OK`) and `./bootstrap/gs-seed.x86_64.elf --verify-stack --json` (`PASS`).

### Universal `<1 min` Rollback Rule

1. Stop only the newly flipped unit(s) (never bulk-stop unrelated production services).
2. Restore the saved backup drop-in / config / binary from `/var/backups/*-$TS`.
3. Run `systemctl daemon-reload` when systemd unit/drop-in files change, then restart the previous healthy unit and re-run its smoke check.
4. For `gs-code`, leave `/var/backups/gs-code-reconcile-$TS` intact until 24h post-window stability is confirmed.

## ru-spaceweb Pure-GS Zero-Libc Cutover & Rollback (P20+P21+P22)
- Coverage: 27/27 live foreign procs (P20=8, P21=9, P22=10), DET=27/27, uniq=27/27, zlibc=27/27, empty rc=2 27/27, parity=5400/5400, FD_DELTA=0.
- Gates: ru_27_cutover_gate (pass=27/27 fail=27/27 rc=11 p50=0.338ms p95=0.496ms rss=12.59MB), ru_edge_drift_gate (matrix=7/7 timers=63 cron=3 logrotate=21 f2b=active sshd=active relays=29 rss=12.68MB), ru_cutover_drift_chain_gate (matrix=7/7 p50=0.397ms p95=0.695ms rss=12.61MB sbad=0).
- Soak (4w, 1200/1200, MemoryMax=32M/CPUQuota=25%): p50=1.783ms p95=7.927ms p99=17.974ms rss=15.84MB headroom=16.16MB(>50%) FD_DELTA=0.
- Cutover: pre-flight chain gate -> drop-ins P22->P21->P20 (no Xray/Planet restart) -> post-flight gates. Rollback (<1 min): rm drop-in, systemctl daemon-reload, restore ExecStart.

### Step 11 Detailed Checklist (`de3:/srv/projects/green_chat`, verified 2026-12-26)

1. **Create rollback tag FIRST** (currently absent on live repo): `git -C /srv/projects/green_chat tag pre-owner-cutover-20261226` and record `lsattr -R` immutable manifest (`248` tracked paths: `scripts=131`, `infra=57`, `docs=35`, `config=17`, `clients=5`, `server=2`, `README.md=1`).
2. **Sync 3 drifted systemd units repo <- live (DO NOT overwrite live with `.sh`)**:
   - `infra/gc-eph-audit.service`: live already points to `/srv/projects/_ops/de3-ops-timers-gs/gc-eph-audit/gc_eph_audit.elf` (repo still references `/usr/local/sbin/gc-eph-audit.sh`).
   - `infra/gc-github-mirror.service`: live already points to `/usr/local/libexec/gs/de3_sbin_mc.elf gc-github-mirror` (repo still references `/usr/local/sbin/gc-github-mirror.sh`).
   - `infra/gc-ssl-check.service`: live already points to `/srv/projects/_ops/sbin-gs-standalone/gc_ssl_check.elf` (repo still references `/usr/local/sbin/gc-ssl-check.sh`).
3. **Archive 2 stale backup files** in `/etc/systemd/system/` (both `immutable=false`, `external_refs=0`):
   - `green-chat-alerts.service.bak-20260807T150500Z` (1,810 B)
   - `green-chat-play-console.service.mcpbackup.12a64d8fb33d44498b9ced9d860356b4` (1,193 B)
4. **Restore Play Console owner browser session** for `green-chat-play-owner-alpha-ensure.service` (`PLAY_ALPHA_TESTERS: owner_browser_not_proven` in `scripts/play-owner-testers.mjs:40-45`).
5. **Owner-window cutover & `<1 min` rollback**: selectively `chattr -i` only the `248` manifest paths, deploy verified prototypes (`116` non-test + `8` test scripts), re-lock `chattr +i`, verify `green_chat` drift gate returns `0`. Rollback: `git checkout pre-owner-cutover-20261226 && xargs -a /tmp/gc_imm.list chattr +i`.

### Step 8 Detailed Checklist (`de2` Mail Owner-Window Verification Kit & Runbook, verified 2026-12-26)

- **Verified pure-GS zero-libc suite (`DET=2/2`, `FD_DELTA=0`, `env={}` fail-closed matrices PASS; zero live DB/container/credential edits)**:
  - `de2_mail_unified_acceptance_gate` (`6,286 B`, SHA `a6654fcc77f78c5a`): combines `imap_combined_preflight_gate`, `imap_retry_backoff_gate`, and 24h replay; green target -> `0`, live `de2` (`58 35 33 288 1 8065 41 8 1 2 10`) -> `255` (all 8 bits), receipt-only -> `8`, spam-alias-only -> `32`, storm-only -> `2`, `sslivin` dup+recon -> `192`, bad argc -> `127`.
  - `mail_auth_backoff_scheduler` (`5,838 B`, SHA `571e3df8f808c709`): 24h storm replay (`36` failing mailboxes * `8/h` * `24h` = `6,912` baseline) -> **`26` probes** (`-99.62%` redundant logins, `288/h -> ~1.08/h`, `3` discovery + `23` hourly canary); matrix `ALLOW_PROBE=0`, `SKIP_BACKOFF_15M=1`, `SKIP_QUARANTINE_60M=2`, `SKIP_CIRCUIT_OPEN=3`, `BAD_MODE=127`.
  - `seccomp_clone3_verify` (`6,301 B`, SHA `da131ecae5f56145`): `selftest_rc=159`, `denied=28`, `clone3_enosys=1`, `db_fail=0`, `fd_delta=0` -> `0`; fail-closed bitmask `1/2/4/8/16`, all-bad `31`, argc/NaN `1`.
  - `routing_quota_patch_verify` (`6,525 B`, SHA `75343747c5f3e7bc`): `mailbox_match=1`, `semantics_match=1`, `quota_only=1`, `delivery_changed=0`, `production_authorized=0`, `blockers=4` -> `0`; fail-closed bitmask `1/2/4/8/16/32`, all-bad `63`, argc `1`.
  - `db_hygiene_dryrun_sim` (`6,525 B`, SHA `40de1649c228b50f`): `sslivin75@gmail.com` active rows `2 -> 1`, `12` `Spam -> Junk` aliases (`uid_validity_match=12/12`), `archived_touched=0`, `legacy_not_listed=34` -> `0`; fail-closed bitmask `1/2/4/8/16/32`, all-bad `63`, argc `1`.
  - Zero-libc verification (`gs-seed.x86_64.elf --check-elf64` + `readelf`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`): **3/3 `ELF64_ZERO_LIBC=PASS`** (`seccomp_clone3_verify` `6,301 B` `da131ecae5f56145`, `routing_quota_patch_verify` `6,525 B` `75343747c5f3e7bc`, `db_hygiene_dryrun_sim` `6,525 B` `40de1649c228b50f`). Earlier false `RC=1` in the loop was caused by the MCP shell wrapper expanding the braced loop variable (`for N in sc rw db`) to an empty string (`_1.elf`).
  - Dry-run patch (`MailProviderVerificationScheduler.java`): `PATCH_SHA=f0f834a775d1c892`, `179` lines, `git apply --check` **`PASS`** against `de2:/srv/projects/slteshka-microservices` (uses `mailbox.getEmailAddress()`, `AuthBackoff` `15m/60m`, `DomainCircuit` `>=3` failing mailboxes + `1` canary/h, `isAuthFailure` cause-chain check; `288/h -> ~1.08/h`, `-99.62%`).
  - `de2_mail_sw35_sql_preflight_gate` (`7,053 B`, SHA `83c55c86c6483bc6`, `DET=2/2`, `ELF64_ZERO_LIBC=PASS`, `FD_DELTA=0`, `MATRIX_PASS=11/11`): fresh read-only `de2` snapshot `SW_TOTAL=58`, `SW_ERR=35`, `ALL_ACTIVE=69`, `SW_CANARY=1` (`admin@globalsystem.cc`), `sslivin75@gmail.com` `2->1` (soft-deactivate `57ebe2f3-a4e9-4fbc-b848-434f37772e2a` `GMAIL/ADAPTER`, keep `66f6ac16-6e3d-4d8d-87c3-78a2d0ad0286` `IMAP/PULL`), `SPAM_WITH_JUNK=33` (`uid_validity` match), `SPAM_JUNK_CAND=32` (`<2026-12-25T14:00:00Z`), `ARCHIVED=0`, `NOT_LISTED=34`, `RECON=9`; rollback `<1 min`.
  - **PostgreSQL seq-scan index & vacuum dry-run plan (`DE2-MAIL-POSTGRES-SEQSCAN-INDEX-DRYRUN-PATCH`, read-only verified; zero DB writes/restarts)**:
    - `mail_attachment_semantics` (`154.4M` seq_scan, `17.69T` seq_tup_read, `67 MB`, `PENDING=103,019`, `IGNORED=45,383`, `ANALYZED=7`, `doc_null=0`): `MailAttachmentSemanticClassifierService.processBatch` filters `analysis_status='PENDING'` and sorts `ORDER BY ..., semantic.updated_at, semantic.attachment_id LIMIT 25`; existing `idx_mail_attachment_semantics_status (analysis_status)` does not cover the sort key. Dry-run DDL: `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_mail_attachment_semantics_pending_queue ON public.mail_attachment_semantics (updated_at, attachment_id, source_message_id) WHERE analysis_status = 'PENDING';` (rollback: `DROP INDEX CONCURRENTLY IF EXISTS public.idx_mail_attachment_semantics_pending_queue;`).
    - `mail_delivery_events` (`130.8M` seq_scan, `1,098` live, `792 kB`): `MailDeliveryEventRepository.existsBySourceMessageId` already has leading `(source_message_id, recipient_address)` unique index (`uq_mail_delivery_events_source_recipient`); Seq Scan is planner-preferred on a tiny table (~100 pages) — **no new index** (avoids write overhead).
    - `mail_message_ledger` (`1.62M` seq_scan, `72 MB`, `148,209` live, **`28,520` dead / `~19%` bloat**): `VACUUM (ANALYZE) public.mail_message_ledger;` (no new index; `NOT_REQUIRED` already covered by `idx_mail_message_ledger_response`).
    - `mail_messages` (`7.33M` seq_scan, `1,761 MB`, `270,065` live, `2,059` dead, `last_av=12-02 06:39`, `12` existing indexes): `VACUUM (ANALYZE) public.mail_messages;` only (no blind DDL before `pg_stat_statements` captures exact slow predicate).
- **Owner-window sequence (`de2`)**:
  1. Apply 2-line `gsmail_seccomp.h` patch (`clone3 -> ENOSYS`, `0x00050026U`), validate with `seccomp_clone3_verify` (`rc=0`).
  2. Re-sync SpaceWeb passwords for `35` `ERROR` `@globalsystem.cc` mailboxes (canary `admin@globalsystem.cc`).
  3. Re-run `provider-receipt-verify` (`1xhRn2-0001vn-BY`, row `52`).
  4. Apply dry-run SQL: soft-deactivate stale `sslivin75@gmail.com` `GMAIL/ADAPTER` row + transition `12` frozen `Spam` rows (`Junk` alias); verify with `db_hygiene_dryrun_sim` (`rc=0`). **SQL rollback `<1 s`** via saved transaction/restore statement.
  5. Update `reference.v1.json` `routing_sha256` (`QUOTA_ONLY`, keep `production_authorized=false`, `4` pre-existing safety blockers untouched); verify with `routing_quota_patch_verify` (`rc=0`).
  6. Land `MailProviderVerificationScheduler` AuthBackoff + DomainCircuit spec (`288/h -> ~1.08/h`, `-99.62%`); re-run `de2_mail_unified_acceptance_gate` expecting `rc=0`.

### Step 9 Detailed Checklist (`de2` / `de3`, `transport-accounting-gs` v2, `ta_shadow_cmp` & `ta_canary_gate`, verified 2026-12-26)

- **Shadow-mirror comparator (`ta_shadow_cmp`, pure-GS zero-libc)**: `29 334 B` ELF, `DET=2/2`, `ZERO_LIBC=1`, fixed `128 KiB` arena (`64 KiB` stream buffer + `201`-bucket latency histogram, SLA `p95_us <= 2000`), bit-exact on `de2`.
- **Verified results on `de2` (`nice -n 15`, empty env, zero live restarts)**:
  - `5 000` records: `rc=0`, `status=PASS`, `total=5000`, `ok=5000`, `mismatch=0`, `invalid=0`, `p50=50 us`, `p95=350 us`, `p99=350 us`, `max=7301 us`, `wall=542.7 ms`.
  - `10 000` records: `rc=0`, `status=PASS`, `total=10000`, `ok=10000`, `mismatch=0`, `invalid=0`, `p50=50 us`, `p95=350 us`, `p99=350 us`, `max=7301 us`, `wall=1021.3 ms`.
  - Fail-closed negative checks: mismatch injection (`rc=2`, `MISMATCH`), latency spike `p95=2500 us > 2000 us` (`rc=3`, `SLA_BREACH`), empty & malformed input (`rc=11`, `INVALID`).
  - Resource & hygiene: `FD_BEFORE=4 FD_AFTER=4 FD_DELTA=0`, peak RSS `12 284 KiB` (`<16 MiB` limit; comparator arena `128 KiB`).
- **Canary & JVM-limit gate (`ta_canary_gate.{gs,elf}`, pure-GS zero-libc)**:
  - Artifacts: `ta_canary_gate.gs` (`10 386 B`, `SHA256=925d863de055b243af775c19b38b000aa0a9e4960db66bc3b55ffa80284a960a`); `ta_canary_gate.elf` (`26 374 B`, `DET=2/2`, `ZERO_LIBC=1`, `INTERP=0/DYNAMIC=0/NEEDED=0`, `SHA256=c674e08cc11460348df8a54966c25cef021755f237426a3e9c835d241f1121a3`).
  - `de3` (`env={}`): `12/12 PASS`, `max_ms=25.527`, `child_maxrss_kb=12228` (`~12.2 MiB`), `FD_DELTA=0` (`4 -> 4`).
  - `de2` (`env={}`, `nice -n 15`): `12/12 PASS`, `max_ms=12.426`, `max_rss_kb=8912` (`~8.9 MiB`), `FD_DELTA=0` (`4 -> 4`), rollback decision `5.110-7.681 ms` (`<< 5000 ms` budget).
  - Fail-closed contract (monotonic `5 -> 25 -> 100%`, `4608 -> 3072 -> 2048 MiB`): `0=PROMOTE|COMPLETE`, `2=ROLLBACK` (`CMP_FAIL`/`MISMATCH`/`HEALTH_DOWN`), `3=ROLLBACK` (`SLA_P95 > 2000 us`), `4=ROLLBACK` (`RSS_CAP > 16384 KiB`/`FD_LEAK`), `11=REJECT` (`EMPTY_OR_PARSE`/`BAD_STAGE` non-monotonic transitions).
- **Owner-window cutover sequence (`de2`)**:
  1. Atomic install (`install -m 0755` + `mv -T`) of `ta_msheet_sidecar_v2.elf`, `ta_shadow_cmp.elf`, `ta_canary_gate.elf`, and `transport-accounting-gs.service`; run `systemctl daemon-reload && systemctl enable --now transport-accounting-gs.service`.
  2. Run shadow-mirror gate (`env -i /opt/slteshka-ta-gs/bin/ta_shadow_cmp.elf < /run/slteshka-ta/shadow.log`) requiring `rc=0`, `status=PASS`, `mismatch=0`, `p95_us<=2000`.
  3. Ramp canary traffic `5% -> 25% -> 100%` and reduce JVM memory cap stepwise `4.5 -> 3.0 -> 2.0 GiB` (`4608 -> 3072 -> 2048 MiB`), validating each step via `env -i /opt/slteshka-ta-gs/bin/ta_canary_gate.elf` (`rc=0`, `PROMOTE`/`COMPLETE`; any `rc=2/3/4/11` triggers immediate rollback).
  4. **Rollback (`<5 s`)**: `systemctl disable --now transport-accounting-gs.service` and restore upstream routing to the warm JVM container.

## slteshka-microservices Pure-GS Zero-Libc Owner-Window Closeout (`de2` / `de3`)

- Pre-flight owner-window gate: `slteshka_owner_acceptance_gate` (`15,309 B`, `DET=2/2`, `ZERO_LIBC=1`, `FD_DELTA=0`).
- Coverage: `scripts` `45/45`, `qa` `7/7`, `ops_deploy_adapters` `6/6` (`ops_deploy_unified_adapter_gate`, `25,949 B`, `DET=2/2`, `ZERO_LIBC=1`, `MATRIX=16/16`, `FD_DELTA=0`), `docs` `3/3`.
- Fail-closed matrix: `10/10` (`rc=0` only on exact 5-line packet; `rc=2` on any tampered/missing/extra/empty input).
- Cutover & `<1 min` rollback: pre-flight gate (`rc=0`) -> atomic symlink swap; dry-run rollback drill to `pre-unified-gs-cutover-20261226` verified in `1.90 ms` (`fail_rc=2` -> restore -> re-verify `rc=0`).
- Constraints verified: live services/containers untouched, `NEW_PY=0`, `NEW_SH=0`, `NEW_MJS=0`, `NEW_C=0`, `NEW_BAK=0`.

## Fleet Final Owner-Window Manifest (de3+de2+ru-spaceweb)
- Manifest gates: 12/12 OK (DET=2/2, zero-libc, FD_DELTA=0, matrix=6/6).
- Rollback drill: steps=11/11, rb=11/11, rb_p50=0.315ms, rb_p95=0.427ms, rollback_sla_sec=60.
- Known owner-window blocker: de2_gs_bin=0 (`/usr/local/bin/gs` not deployed yet); `gs-native-linux.elf` de3 smoke rc=64 sz=990513B sha12=b4f01b907940.

6. **Verified dry patch readiness & untracked baseline**: 3 dry unified patches (`repo <- live`, no rollback to `.sh`) verified via `git apply --check` individually and combined: `infra/gc-eph-audit.service` (471 B), `infra/gc-github-mirror.service` (388 B), `infra/gc-ssl-check.service` (318 B). Note 5 pre-existing untracked external files under `evolution/` (`atlas-boot.txt`, `atlas-debt.tsv`, `atlas-roadmap.tsv`, `atlas-summary.tsv`, `atlas-symbols.tsv`) before running owner-window cutover.

### `/usr/local/bin/gs_multicall.elf` Promote Command & Inline `sh -c` CI Matrix (`216774a6e`, 2026-12-26)
- Ready-to-run owner-window promote (`origin/main @ 216774a6e`, `std/gs_multicall.gs`, `412,973 B`, `sha256=5de35eb6c75aed3fadc90a69f2f7877cf532e7416f1ccec5d26a20e3cef9353f`, `ZERO_LIBC=PASS`):
  ```sh
  D=$(mktemp -d /tmp/gs_mc_promote.XXXXXX) && trap "rm -rf $D" EXIT
  for f in gmc_core.gs gmc_oracle.gs gmc_mcp.gs gs_multicall.gs; do git -C /srv/projects/gs-code show origin/main:std/$f > "$D/$f"; done
  cat "$D/gmc_core.gs" "$D/gmc_oracle.gs" "$D/gmc_mcp.gs" "$D/gs_multicall.gs" > "$D/composed.gs"
  /usr/local/bin/gs-seed --det-compile "$D/composed.gs" "$D/gs_multicall.elf" --cli --no-isolate --regions 0 --scalars 0
  install -m 0755 "$D/gs_multicall.elf" /usr/local/libexec/gs/gs_multicall.elf.new && mv -Tf /usr/local/libexec/gs/gs_multicall.elf.new /usr/local/libexec/gs/gs_multicall.elf
  ```
- Instant `<1 ms` rollback: `ln -sfn ../lib/node_modules/gs-code/src/cli.mjs /usr/local/bin/gs-code`.
- `native-linux` matrix directly via `gs_multicall.elf` (`env -i PATH=""`): `NL_OK=12/12`, `DET=12/12`, `ZBAD=0/12`, `JSON=12/12`, `FD_DELTA=0`. Note: `acc48ac84` already migrated those 12 catalog cmds off `gs-code native-linux` onto `gs-seed`/`scripts/gs` (`NL=0` in `historical ci/mandatory-checks.json (retired -> ci/checks.tsv)`, `229` checks).
- Remaining 4 inline `sh -c` `./scripts/gs` CI checks via `gs_multicall.elf`: `#214` (`build` `gs_unified_cli.gs`) `PASS` (`RC=0`), `#223` (`mcp` `initialize`+`ping`) `PASS` (`RC=0`), `#211` (`build` `smtp_spaceweb_probe.gs`) `FAIL` (`ERR S1`, `RC=1`), `#215` (`compile` `vpn_chacha_quic_x509.gs`) `BLOCKED` (`compile` alias missing in `gmc_parse_cmd`, `RC=211`). Direct zero-Node CI rewrite ready for `#214` and `#223`; add `compile` alias (`slot=2`) and investigate `#211` S1 before rewriting `#211`/`#215`.

### `/usr/local/bin/gs-code` Zero-Libc CLI Cutover Receipt (Wave 3 Ready, 2026-12-26)
- Current live symlink (untouched until owner window): `/usr/local/bin/gs-code -> ../lib/node_modules/gs-code/src/cli.mjs`.
- Verified zero-Node `native-linux` backend chain (`native-source-compiler-linux.elf` `8ec0dff71d8ab99f` -> `native-elf-scalar-link-linux.elf` `d6368e7fefa5bc85`) with `requires -> gs_linux_admission` and `gs-code/native-linux-executable-v1` JSON stdout emitter; `bootstrap/gs-seed.x86_64.elf` (`dd6881ad21b5ee4c`).
- Dry-run matrix across all `12` `gs-code` checks in historical `ci/mandatory-checks.json` (retired -> `ci/checks.tsv`) (`222` total, `env -i PATH=""`): `ok=12/12`, `det=12/12`, `zbad=0/12`, `json=12/12`, `adm=11/11`, `CI208_RC=2==2`, `FD_DELTA=0`.
- Atomic symlink swap benchmark: `SWAP_MS=0.0483`, `ROLLBACK_MS=0.0336` (`<1 ms`, `RB_OK=True`); isolated cutover manifest `SHA256SUMS` verified `3/3 OK`, `ZBAD=0/3` (no new `SHA256SUMS` committed).

7. **Verified `evolution/` baseline & 248 `chattr +i` integrity gate**: all 5 untracked files under `evolution/` (`atlas-boot.txt`, `atlas-debt.tsv`, `atlas-roadmap.tsv`, `atlas-summary.tsv`, `atlas-symbols.tsv`) are an auto-synced **GS Living Atlas** snapshot (`root:root`, `2026-12-26T15:44:16Z`, `evo_refs=0`) — do NOT delete or commit during cutover. Pure-GS zero-libc 248 `chattr +i` integrity gate verified (`relock_mismatch=0`, `DET=2/2`, `ZERO_LIBC=1`, `MATRIX=10/10`, `FD_DELTA=0`, live mask `12`: 2 stale `.bak`/`.mcpbackup` + 5 `evolution/` files).
#### `native-linux` Zero-Node vs Live CLI Size Matrix (12/12 CI Fixtures)

| CI | Entry | Live ELF | Raw Zero-Node ELF | Delta | Live COMP | Raw COMP | Adm |
|---:|---|---:|---:|---:|---:|---:|---:|
| #186 | `entry` | 587 B | 957 B | +370 B | 99 B | 276 B | 292 B |
| #187 | `entry` | 539 B | 813 B | +274 B | 51 B | 132 B | 292 B |
| #188 | `entry` | 552 B | 966 B | +414 B | 64 B | 285 B | 292 B |
| #190 | `mm_matrix_entry` | 1457 B | 3258 B | +1801 B | 948 B | 2573 B | 296 B |
| #191 | `fw_eof_guard_entry` | 454 B | 621 B | +167 B | 35 B | 102 B | 160 B |
| #193 | `rbl_emit_entry` | 2719 B | 7125 B | +4406 B | 2266 B | 6588 B | 168 B |
| #194 | `ma_struct_entry` | 885 B | 1713 B | +828 B | 376 B | 1018 B | 306 B |
| #200 | `rra_emit_entry` | 3395 B | 8707 B | +5312 B | 2998 B | 8252 B | 106 B |
| #201 | `ma_rec_abi_entry` | 574 B | 969 B | +395 B | 65 B | 284 B | 296 B |
| #202 | `rsm_emit_entry` | 3288 B | 8109 B | +4821 B | 2891 B | 7654 B | 106 B |
| #203 | `ma_mem_stack_entry` | 595 B | 1157 B | +562 B | 86 B | 440 B | 328 B |
| #208 | `solve` | 454 B | 652 B | +198 B | 108 B | 306 B | 0 B |

- Total: Live `15,543 B` vs Raw Zero-Node `35,047 B` (`+19,504 B` across 12 fixtures due to missing branch-fusion, `imm8/imm32` folding, and zero-frame SysV regalloc in `native-source-compiler-linux.elf`). On `#208` (`solve`), 3-pass prototype achieves `COMP=77 B` / `ELF=423 B` (`-6.8%` vs live `454 B`, `500/500` parity, `DET=True`, `ZBAD=0`, `CI208_RC=2`, `FD_DELTA=0`).

8. **Verified `green-chat-play-owner-alpha-ensure.service` read-only root cause & preflight gate**: `ExecStart=0` (exited `16:58:17 MSK`), `ExecStartPost=1/FAILURE` (`16:58:36 MSK`, `PLAY_ALPHA_TESTERS: owner_browser_not_proven`). `office-tender-chrome.service` is `active` and `/etc/green-chat/secrets` exists; read-only `play-owner-oauth.mjs health` returned `null` for all 5 owner-browser proof fields (`cdp_reachable`, `browser_ui_auth`, `browser_ui_identity`, `owner_identity_configured`, `console_tab_count`). Pure-GS zero-libc preflight gate verified (`DET=2/2`, `ZERO_LIBC=1`, `MATRIX=10/10`, `FD_DELTA=0`, live mask `62`).

## `globalsystem-ai-cloud` Pure-GS Zero-Libc Unified Preflight & Ops-74 Closeout (2026-12-26)

- **Coverage**: `50/50 .c + 3/3 .h` (`gs-standalone/src/` via `aic_c_retire_master_gate.gs`, `4,967 B`, `sha256=8a71185cce55...`), `6/6` TS-bridge/release-guard points (`aic_ts_bridge_cutover_gate.gs`, `3,879 B`, `sha256=9168a414ce3b...`, `gs_env_exec.elf` present), and `74/74 (100%)` `ops/`+`scripts/` (`4 .sh` + `18 b1` + `20 b2` + `32 b3`).
- **Unified Preflight Gate**: `aic_unified_preflight_gate.gs` (`723 B`, `3,207 B` ELF64, `sha256=61f9e06e198daf3cc2a1eaf1d679e9356ade65a8a43ca94aef425519f392404e`), `DET=2/2`, `ELF64_ZERO_LIBC=PASS`, `MATRIX_PASS=11/11`, `FD_DELTA=0`, fail-closed codes (`41` C/H, `42` TS-bridge, `43` ops-74).
- **Owner-Window Rollout**: Rebuild via `/usr/local/bin/gs-seed --det-compile`, verify pinned SHA-256, atomically swap via `install -m 0755` + `mv -T` into `gs-standalone/bin/`, enable opt-in shadow check in `apps/api/src/native-policy-bridge.ts` (`env: {}`, u64 LE), promote only with `mismatches=0` and `rollback_ready=1`.
- **Rollback (`<5 s`)**: Disable opt-in shadow/cutover flag and atomic `mv -T` back to legacy `.elf`/`.sh`/`.py`/`.mjs` paths; no live service restarts required and `globalsystem-ai-cloud-release-train-runner.service` remains untouched.

9. **`play-owner-oauth.mjs health` EnvironmentFile requirement**: in a bare shell without the unit's `EnvironmentFile` / `PLAY_OWNER_EMAIL`, the probe returns `{"ok":false,"error_category":"owner_email_unconfigured"}` (`top_present=0/5`, `nested_present=0/5`, `missing=5/5`; verifier mask `28`). Always run owner-window diagnostics strictly with the systemd unit's `EnvironmentFile` loaded.

## GS-V3-WAVE2 Sync Snapshot (`origin/main`)
- Live invariants: `TRACKED=789 (<790)`, `GS_FILES=657`, `STD_GS=92 (<100)`, `STD_DOCS=2665/2665`, `PARTS=0`, `FOREIGN=0`, `ELFS=7`, `CI_BROKEN=0`.
- Active subsystems: `.o32` CAS default linker, `ATLAS_PATCH` O(1) RAM index in `gsd_resident.elf`, `cas-run` fast-path.
- Owner-window promote order: (1) verify/promote `bootstrap/stages/SHA256SUMS` + `bootstrap/gs-seed.x86_64.elf`, (2) atomically swap `gs_multicall.elf` after `DET=2/2` + zero-libc + `env -i PATH=""` smoke gate.
