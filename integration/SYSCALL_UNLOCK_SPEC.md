# Syscall Unlock Spec — Retiring the 6 Remaining `integration/` `.c` Files

**Task:** `GS-CODE-INTEGRATION-SYSCALL-GAP-SPEC-AND-GATE-BATCH8`  
**Status:** Ready to execute once live `selfhost-pure-gs/runtime/gs_driver_p3.elf` is unlocked for rebuild (do **not** modify live `gs_driver_p3.elf` while sibling agents are using it).  
**Base commit:** `eeaeab55f8f5a5f10515930d67ee8f093abdaacb` (repo `STELS37/gs-code`, `de3:/srv/projects/gs-code/`).

## 1. Exact Runtime Assembly Gap Audit

Inspected `selfhost-pure-gs/runtime/gs_rt_*.s` and `gs_driver_p3.c`.

### Already implemented in ASM (NOT wired in `gs_driver_p3.c`)

1. **`gs_sys_getsockopt`** — `selfhost-pure-gs/runtime/gs_rt_net.s:107-112`
   ```asm
   # int64_t gs_sys_getsockopt(int64_t fd, int64_t level, int64_t optname, void *optval, uint32_t *optlen)
   gs_sys_getsockopt:
       mov r10, rcx            # optval -> r10
       mov eax, 55             # SYS_getsockopt
       syscall
       ret
   ```
   Exported at `selfhost-pure-gs/runtime/gs_rt_net.s` (`SYS_getsockopt = 55`). Missing from `gs_driver_p3.c` dispatch/codegen.

2. **`gs_sys_getsockname`** — `selfhost-pure-gs/runtime/gs_rt_net.s:114-118`
   ```asm
   # int64_t gs_sys_getsockname(int64_t fd, void *addr, uint32_t *addrlen)
   gs_sys_getsockname:
       mov eax, 51             # SYS_getsockname
       syscall
       ret
   ```
   Exported at `selfhost-pure-gs/runtime/gs_rt_net.s:16` (`SYS_getsockname = 51`). Missing from `gs_driver_p3.c` dispatch/codegen.

### Absent from both ASM and `gs_driver_p3.c`

3. **`gs_sys_rt_sigaction`** — **ABSENT** from all `selfhost-pure-gs/runtime/gs_rt_*.s` and `gs_driver_p3.c`.
   Minimal 6-line x86-64 stub to add in `selfhost-pure-gs/runtime/gs_rt_proc.s` (with `.global gs_sys_rt_sigaction`):
   ```asm
   # int64_t gs_sys_rt_sigaction(int64_t signum, const void *act, void *oldact, uint64_t sigsetsize)
   gs_sys_rt_sigaction:
       mov r10, rcx            # sigsetsize -> r10
       mov eax, 13             # SYS_rt_sigaction
       syscall
       ret
   ```
   Linux x86-64 ABI note: fourth argument is passed in `r10` (`sigsetsize = 8`).

## 2. Minimal `gs_driver_p3.c` Wiring Spec

When `gs_driver_p3.elf` is unlocked for a coordinated runtime release:

1. **Expose builtins in `gs_driver_p3.c`:**
   - `sys_getsockname(fd, addr, addrlen)` -> emits call to `gs_sys_getsockname` (`eax = 51`, 3 args: `rdi, rsi, rdx`).
   - `sys_getsockopt(fd, level, optname, optval, optlen)` -> emits call to `gs_sys_getsockopt` (`eax = 55`, 5 args: `rdi, rsi, rdx, rcx->r10, r8`).
   - `sys_rt_sigaction(signum, act, oldact, sigsetsize)` -> emits call to `gs_sys_rt_sigaction` (`eax = 13`, 4 args: `rdi, rsi, rdx, rcx->r10`).
2. **Effect tags:** reuse existing `net` effect for `sys_getsockname`/`sys_getsockopt`, and `proc` effect for `sys_rt_sigaction`.
3. **Bootstrap verification:** rebuild `gs_driver_p3.elf` deterministically (two clean builds with identical SHA-256), verify `INTERP=0 DYN_SEC=0 NEEDED=0`, and run existing compiler/runtime selftests before swapping the live binary.

## 3. Target `.c` Files & Live Pure-GS Core Pairing (`7,101` total C lines)

All 6 remaining `.c` files already have live, deterministic, zero-libc pure-GS core `.elf` binaries passing `--selftest` under `env -i PATH=""`:

| # | Legacy `.c` file | Lines | Live pure-GS core `.elf` | Size (B) | SHA-256 | `--selftest` output | Blocking syscalls |
|---|---|---:|---|---:|---|---|---|
| 1 | `integration/native-http-probe-zero-libc/gs_http_probe.c` | 1,077 | `integration/native-http-probe-zero-libc/gs_http_probe_core.elf` | 51,485 | `eb6299478f4e0e0f4b3effcb455034cd2a0f47aaddb1ea55b33aa2571a849543` | `RC=0 OUT=[6]` | `sys_getsockname` (51), `sys_getsockopt` (55) |
| 2 | `integration/native-https-client-zero-libc/gs_dns_x509.c` | 591 | `integration/native-https-client-zero-libc/gs_dns_x509_core.elf` | 73,005 | `2182fa9197f13d1dfe267b52404525dd5ec38c37905df14179a7887db0dcd86a` | `RC=0 OUT=[DNS_X509_CORE_SELFTEST=PASS]` | `sys_getsockname` (51) |
| 3 | `integration/native-https-client-zero-libc/gs_https_client.c` | 875 | `integration/native-https-client-zero-libc/gs_https_client_core.elf` | 62,109 | `b6ad7280acc75b70616c6f16fd8d7dfd0db34e6bfc864e70000f48f056398b9c` | `RC=0 OUT=[HTTPS_CLIENT_CORE_SELFTEST=PASS]` | `sys_getsockname` (51) |
| 4 | `integration/native-https-client-zero-libc/gs_https_fetch.c` | 3,695 | `integration/native-https-client-zero-libc/gs_https_fetch_core.elf` | 47,805 | `08873ee140605d17f0e634c644109fa48b4f3480a7da384af352aab75d3bdf3c` | `RC=0 OUT=[HTTPS_FETCH_CORE_SELFTEST=PASS]` | `sys_getsockname` (51), `sys_rt_sigaction` (13) |
| 5 | `integration/native-mail-proto-zero-libc/gs_imap_proto.c` | 425 | `integration/native-mail-proto-zero-libc/gs_imap_proto_core.elf` | 90,061 | `b20a2e9b433fd21778ea27e0439fcac961e5acb7440153263b629107b252dd47` | `RC=0 OUT=[GS_IMAP_PROTO_CORE_SELFTEST=PASS pass=15 fail=0]` | `sys_getsockname` (51) |
| 6 | `integration/native-mail-proto-zero-libc/gs_smtp_proto.c` | 438 | `integration/native-mail-proto-zero-libc/gs_smtp_proto_core.elf` | 87,021 | `89706b32fad243105de9e0973715d7756c1474f9c5ac90216fd81dde1ec12b59` | `RC=0 OUT=[GS_SMTP_PROTO_CORE_SELFTEST=PASS pass=17 fail=0]` | `sys_getsockname` (51) |

## 4. Cutover & Retirement Test Matrix (Post-Unlock)

For each of the 6 modules after wiring the 3 syscalls into `gs_driver_p3.elf`:

| Module | Required live parity checks | Fail-closed checks | Retirement gate |
|---|---|---|---|
| `gs_http_probe` | Loopback TCP connect, `getsockname` local port/addr match, `getsockopt(SO_ERROR)` == 0, HTTP/1.1 probe status/headers parity | Closed port -> non-zero; invalid URL/host -> `ERR` | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |
| `gs_dns_x509` | DNS wire query/response encode/decode + X.509 DER/SAN/date checks + local UDP socket bind via `getsockname` | Truncated packet / expired cert / mismatch SAN -> reject | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |
| `gs_https_client` | TLS 1.3 `ClientHello`/`ServerHello` byte-exact + loopback TLS/HTTP GET + `getsockname` parity | Bad record header / truncated ServerHello -> reject | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |
| `gs_https_fetch` | `SIGPIPE` ignored via `rt_sigaction(13, SIG_IGN, NULL, 8)` + custom headers + base64 + ifname validation + loopback fetch | Invalid header CRLF / bad ifname / closed socket -> `ERR` | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |
| `gs_imap_proto` | Loopback IMAP greeting/LOGIN/SELECT/FETCH state machine + `getsockname` parity | Unexpected tag / malformed literal -> fail-closed | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |
| `gs_smtp_proto` | Loopback SMTP EHLO/MAIL/RCPT/DATA/QUIT state machine + `getsockname` parity | 4xx/5xx error / CRLF injection -> fail-closed | `env -i PATH=""` + `SHA256SUMS` + UMG `suites_fail=0` |

## 5. Next Largest Unowned Pure-GS Migration Targets (`test/` & `scripts/` Audit)

- **`test/`** (excluding sibling-owned `test/zero-libc-core-suites/`): only `3` `.mjs` files (`test/fixtures/native-http-date.mjs`, `test/helpers/mcp-elf-client.mjs`, `test/helpers/raster-png-decode-elf.mjs`).
- **`scripts/`**: `74` `.sh` + `3` `.c` (`9,348` total lines). Top unowned targets:
  1. `scripts/gs-doctor.sh` (`1,990` L)
  2. `scripts/zero-libc-generators/build_and_test.sh` (`1,903` L)
  3. `scripts/gs-self-test.sh` (`1,762` L)
  4. `scripts/verify-pure-gs-revolution.sh` (`615` L)
  5. `scripts/gs-selfhost-compile.sh` (`369` L)
  6. `scripts/gs-contracts.sh` (`309` L)
  7. Remaining `.c` benchmarks: `scripts/zero-libc-benchmarks/gs_bench_parity_gate.c` (`305` L), `gs_bench_merkle_policy.c` (`110` L), `gs_bench_decl_impact.c` (`108` L)
  - Note: `scripts/gs-land.sh` (`513` L) is fenced and must not be modified.
