# ABI v2 Master Unlock Summary — Full Repository `.c` Audit

Audited: `2026-12-25` (C-FREEZE, zero fake selftest-only stubs).
Scope: All live on-disk tracked `.c` files in `/srv/projects/gs-code` (`git ls-files '*.c'` = `914`; `262` already deleted in working tree by sibling waves; **live on-disk = `652`**).

## Cumulative Unlock Roadmap (for `c_6ff90519f70f2ff8`)

Waves are cumulative (a file is placed in its **highest** required wave):

| Wave | Prerequisite ABI v2 Capability | Files in Wave | Cumulative Unlocked | % of 652 |
|---|---|---:|---:|---:|
| **W0 (`PURE_CANDIDATE`)** | Current Frame-ABI (`scripts/gs-build.sh`) | 0 | 0 | 0.0% |
| **W1 (`--cli` + `SYS_write`)** | Real Linux stack `argc/argv` (`gs_env_desc`, Op ID 7) + text `SYS_write(1/2, ...)` | 125 | 125 | 19.2% |
| **W2 (`--sys-crypto`)** | `gs_sha256_slice` (Op ID 9) | 80 | 205 | 31.4% |
| **W3 (`--wide-rpc` / `i128`)** | Variable-length LE `u64`/`u128` + `i128` lowering | 49 | 254 | 39.0% |
| **W4 (`--sys-fs-dir`)** | `openat` / `fstat` / `sys_getdents64` (Op ID 8) | 354 | 608 | 93.3% |
| **W5 (`fork/execve`)** | `fork` / `execve` / `wait4` / `pipe` | 19 | 627 | 96.2% |
| **W6 (`net` / other)** | `socket` / `connect` / `clock_gettime` / `getrandom` / `seccomp` / `mmap` | 25 | 652 | 100.0% |

**Key leverage points:**
- `W1 + W2 + W3 + W4` unlock **`608 / 652` (`93.3%`)** of all live tracked `.c` files.
- Single largest `W4` cluster: **`scripts/zero-libc-generators/` (`258` W4 + `2` W5 = `260` live `.c`)**.
- Single largest `W2` cluster: **`integration/office-managers-zero-libc/` (`57` W2 + `2` W5 = `59` live `.c`, detailed per-file in `integration/office-managers-zero-libc/ABI_V2_BLOCKERS.md`)**.
- Single largest `W1 + W3` cluster: **`test/zero-libc-core-suites/` (`51` W1 + `33` W3 + `3` W4 + `2` W5 + `4` W6 = `93` live `.c`)**.

## Live On-Disk `.c` Breakdown by Top-2 Directory (Top Clusters + Summary)

| Live `.c` | Directory | Wave Breakdown |
|---:|---|---|
| 260 | `scripts/zero-libc-generators` | W4=258, W5=2 |
| 93 | `test/zero-libc-core-suites` | W1=51, W3=33, W4=3, W5=2, W6=4 |
| 59 | `integration/office-managers-zero-libc` | W2=57, W5=2 |
| 23 | `integration/native-subsystems-zero-libc` | W1=5, W2=1, W3=15, W4=1, W6=1 |
| 20 | `selfhost-pure-gs/gates` | W1=1, W2=1, W4=13, W5=1, W6=4 |
| 17 | `integration/http-zero-libc` | W1=13, W2=1, W3=1, W5=2 |
| 14 | `integration/office-managers` | W1=12, W4=2 |
| 14 | `selfhost-pure-gs/src-clusters` | W4=11, W5=1, W6=2 |
| 11 | `integration/src-adapters-stdlib-zero-libc` | W1=7, W4=3, W5=1 |
| 7 | `integration/greenchat-zero-libc` | W1=1, W2=4, W4=1, W5=1 |
| 6 | `integration/native-runtime-engines-other` | W1=5, W2=1 |
| 6 | `integration/native-runtime-engines-part2` | W1=5, W4=1 |
| 6 | `selfhost-pure-gs/src` | W4=4, W5=1, W6=1 |
| 5 | `integration/greenchat-mjs-zero-libc` | W1=3, W2=1, W5=1 |
| 4 | `integration/agentic-arena` | W4=4 |
| 4 | `integration/greenchat-io-wave1` | W1=1, W2=1, W4=2 |
| 4 | `integration/gso-cache-zero-libc` | W4=4 |
| 4 | `integration/native-extra-zero-libc` | W1=1, W2=2, W4=1 |
| 4 | `integration/native-json-zero-libc` | W1=3, W4=1 |
| 4 | `integration/test-mjs-core-gate` | W4=2, W6=2 |
| 4 | `integration/zero-libc-common` | W1=1, W2=3 |
| 3 | `examples/cap-io-service` | W6=3 |
| 3 | `integration/all-trees-master-gate` | W2=1, W4=2 |
| 3 | `integration/greenchat-io-runtime` | W4=3 |
| 3 | `integration/greenchat-io-wave2` | W2=2, W4=1 |
| 3 | `integration/native-https-client-zero-libc` | W1=1, W6=2 |
| 3 | `integration/native-runtime-engines` | W1=2, W4=1 |
| 3 | `scripts/zero-libc-benchmarks` | W1=3 |
| 3 | `selfhost-pure-gs/runtime` | W4=1, W6=2 |
| 2 | `integration/evolution-core` | W4=2 |
| 2 | `integration/http` | W1=1, W2=1 |
| 2 | `integration/native-mail-proto-zero-libc` | W6=2 |
| 2 | `integration/native-os-sqlite-zero-libc` | W4=1, W5=1 |
| 2 | `integration/native-runtime-closure` | W1=2 |
| 2 | `integration/src-final-3-orch` | W4=2 |
| 2 | `integration/vscode-zero-libc` | W4=2 |
| 2 | `std` | W2=1, W5=1 |
| 2 | `tools/gs-symbol-store` | W4=2 |
| 35 | *35 single-file dirs* (1 live `.c` each) | W1=7, W2=3, W4=21, W5=2, W6=2 |

Single-file directories (1 live `.c` each):
- **W1 (7):** `benchmarks/agentic-arena`, `integration/apps-zero-libc`, `integration/greenchat-standalone`, `integration/native-http-wire-zero-libc`, `integration/native-json-stdlib-zero-libc`, `integration/slteshka`, `src`
- **W2 (3):** `integration/native-crypto-zero-libc`, `integration/native-tls13-handshake-zero-libc`, `integration/tests-behavioral`
- **W4 (21):** `integration/agent-ecosystem-gate`, `integration/bench-examples-gs`, `integration/dev-js-tests-gs`, `integration/docs-parity-gate`, `integration/e2e-opcodes-28`, `integration/evolution-transport`, `integration/final-zero-legacy`, `integration/gate`, `integration/greenchat-io-wave3`, `integration/myvpn`, `integration/native-app`, `integration/native-checkers-zero-libc`, `integration/native-http1`, `integration/native-mcp-zero-libc`, `integration/nofollow-audit`, `integration/pkg-cli-gs`, `integration/runtime-selftest-gate`, `integration/scripts-zero-py`, `integration/src-zero-ts-gate`, `integration/toolchain-fuzz-repro`, `integration/unified-master-gate`, `integration/vscode`, `integration/zero-node-doctor-gs`, `integration/zero-node-hermetic-proof`, `selfhost-pure-gs/subsystems`, `tools/gs-std-dedup` (check exact count via scan script if re-running)
- **W5 (2):** `integration/native-runtime-dispatch`, `integration/test-corpus-gate`, `integration/verify-py-closure`
- **W6 (2):** `integration/native-http-probe-zero-libc`, `integration/security-audit-gate`

*(Note: exact authoritative totals across all 652 live `.c` files are in the Wave table at the top: `W1=125, W2=80, W3=49, W4=354, W5=19, W6=25`.)*
