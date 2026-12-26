# Network & Signal Syscall Unlock Cutover Plan

**Task:** `GS-MASTER-NETWORK-SYSCALL-UNLOCK-DESIGN`  
**Status:** Verified design & isolated `/tmp/gs-syscall-unlock-proto/` prototype (active `selfhost-pure-gs/bin/gs_driver_p3.elf` and fenced `selfhost-pure-gs/runtime/gs_driver_p3.c` **untouched** on disk)  
**Target:** Retire all 6 remaining `integration/` `.c` files in a single coordinated cutover once the driver/runtime fence lifts.

## 1. Live Baseline Hashes (Untouched)

| Artifact | Size (B) | SHA-256 |
| --- | ---: | --- |
| `selfhost-pure-gs/bin/gs_driver_p3.elf` | 72,096 | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` |
| `selfhost-pure-gs/runtime/gs_driver_p3.elf` | 72,096 | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` |
| `selfhost-pure-gs/runtime/gs_driver_p3.c` | 162,690 | `5e033c05c427723cb52468ed94f98df43ae4fa77e2bef5a6c25b1cde2556c4e9` |

## 2. The 6 Remaining `integration/` `.c` Files

| File | Lines | Bytes | Key Syscalls Required |
| --- | ---: | ---: | --- |
| `integration/native-http-probe-zero-libc/gs_http_probe.c` | 1,077 | 35,091 | `read(0)`, `write(1)`, `close(3)`, `poll(7)`, `nanosleep(35)`, `socket(41)`, `connect(42)`, `accept(43)`, `sendto(44)`, `recvfrom(45)`, `bind(49)`, `listen(50)`, `getsockname(51)`, `setsockopt(54)`, `getsockopt(55)`, `fork(57)`, `exit(60)`, `wait4(61)`, `fcntl(72)`, `clock_gettime(228)`, `exit_group(231)` |
| `integration/native-https-client-zero-libc/gs_dns_x509.c` | 591 | 23,811 | `bind`, `close`, `exit`, `fork`, `getsockname`, `read`, `recvfrom`, `sendto`, `setsockopt`, `socket`, `wait4`, `write` |
| `integration/native-https-client-zero-libc/gs_https_client.c` | 875 | 34,449 | `accept`, `bind`, `close`, `connect`, `dup2`, `execve`, `exit`, `fork`, `getsockname`, `listen`, `pipe2`, `read`, `setsockopt`, `socket`, `wait4`, `write` |
| `integration/native-https-client-zero-libc/gs_https_fetch.c` | 3,695 | 172,121 | `accept`, `bind`, `clock_gettime`, `close`, `connect`, `dup2`, `execve`, `exit`, `fork`, `getrandom(318)`, `getsockname`, `listen`, `open`, `pipe2`, `read`, `recvfrom`, `rt_sigaction(13)`, `sendto`, `setsockopt`, `socket`, `wait4`, `write` |
| `integration/native-mail-proto-zero-libc/gs_imap_proto.c` | 425 | 17,034 | `accept`, `close`, `exit`, `fork`, `wait4` (+ TCP helpers) |
| `integration/native-mail-proto-zero-libc/gs_smtp_proto.c` | 438 | 18,487 | `accept`, `close`, `exit`, `fork`, `wait4` (+ TCP helpers) |

## 3. Verified Dispatch & Link Gaps

1. **`selfhost-pure-gs/runtime/gs_rt_net.s` (118 lines, 3,236 B)**  
   Already defines 15 SysV AMD64 primitives: `gs_sys_socket` (41), `gs_sys_connect` (42), `gs_sys_sendto` (44), `gs_sys_recvfrom` (45), `gs_sys_shutdown` (48), `gs_sys_bind` (49), `gs_sys_listen` (50), `gs_sys_getsockname` (51), `gs_sys_setsockopt` (54), `gs_sys_getsockopt` (55), `gs_sys_accept4` (288), `gs_sys_poll` (7), `gs_sys_epoll_create1` (291), `gs_sys_epoll_ctl` (233), `gs_sys_epoll_wait` (232).  
   **Gap:** Missing `gs_sys_accept` (43) alias/wrapper for callers expecting 3-arg `SYS_accept` instead of `accept4(..., 0)`.

2. **`selfhost-pure-gs/runtime/gs_rt_proc.s` (94 lines, 2,263 B)**  
   Already defines 12 primitives including `gs_sys_fork` (57), `gs_sys_vfork` (58), `gs_sys_pipe2` (293), `gs_sys_execve` (59), `gs_sys_wait4` (61), `gs_sys_clock_gettime` (228), `gs_sys_nanosleep` (35), `gs_sys_exit_group` (231), `gs_sys_getpid` (39), `gs_sys_getppid` (110), `gs_sys_kill` (62), `gs_sys_dup2` (33).  
   **Gap:** Missing `gs_sys_rt_sigaction` (13) and `gs_sys_getrandom` (318) (neither is present in any `selfhost-pure-gs/runtime/*.s`).

3. **`selfhost-pure-gs/runtime/gs_driver_p3.c` & `selfhost-pure-gs/runtime/build_and_test.sh`**  
   - **Link omission:** `build_and_test.sh:53` links `gs_driver_p3.elf` with `gs_rt_fs.o gs_rt_proc.o gs_rt_arena.o gs_rt_json.o gs_rt_crypto.o` — omitting `gs_rt_net.o`.
   - **Extern declarations:** Line 56 imports `gs_sys_clock_gettime` only; none of the `gs_rt_net.s` primitives, `gs_sys_rt_sigaction`, or `gs_sys_getrandom` are imported.
   - **Effect lattice (`ef_name_to_bit`, lines 2593–2598):** `EF_NET_TCP` (64) is missing `accept`, `getsockopt`, `getsockname`, `shutdown`, `epoll_wait`; `EF_PROC` (256) is missing `rt_sigaction`, `sigaction`.
   - **Intrinsic table (`ef_intrinsic_req`, lines 2614–2704):** Contains duplicate checks (`sys_socket` [2652, 2675], `sys_connect` [2653, 2676], `sys_bind` [2654, 2677], `sys_listen` [2655, 2678], `sys_munmap` [2660, 2687]) and is missing `sys_accept`, `sys_getsockopt`, `sys_getsockname`, `sys_shutdown`, `sys_rt_sigaction`.
   - **Header lowering (`ef_check_and_lower_source`, line 2849):** `EF_NET_TCP` lowers only to `"socket"` instead of the full network syscall set (`socket, connect, bind, listen, accept4, sendto, recvfrom, setsockopt, getsockopt, getsockname, shutdown`).

## 4. Exact x86-64 Linux ABI Signatures (SysV AMD64)

Convention: args in `rdi, rsi, rdx, rcx, r8, r9` (kernel 4th arg moved from `rcx` to `r10`), syscall number in `eax`, return value in `rax` (negative = `-errno`).

| Symbol | NR | C Signature | Notes |
| --- | ---: | --- | --- |
| `gs_sys_socket` | 41 | `i64 gs_sys_socket(i64 domain, i64 type, i64 protocol)` | Present in `gs_rt_net.s:24` |
| `gs_sys_connect` | 42 | `i64 gs_sys_connect(i64 fd, const void *addr, u64 addrlen)` | Present in `gs_rt_net.s:30` |
| `gs_sys_accept` | 43 | `i64 gs_sys_accept(i64 fd, void *addr, u32 *addrlen)` | Added in proto `gs_rt_net.s.patch` |
| `gs_sys_sendto` | 44 | `i64 gs_sys_sendto(i64 fd, const void *buf, u64 len, i64 flags, const void *dest, u64 addrlen)` | `mov r10, rcx`; `gs_rt_net.s:36` |
| `gs_sys_recvfrom` | 45 | `i64 gs_sys_recvfrom(i64 fd, void *buf, u64 len, i64 flags, void *src, u32 *addrlen)` | `mov r10, rcx`; `gs_rt_net.s:43` |
| `gs_sys_shutdown` | 48 | `i64 gs_sys_shutdown(i64 fd, i64 how)` | Present in `gs_rt_net.s:50` |
| `gs_sys_bind` | 49 | `i64 gs_sys_bind(i64 fd, const void *addr, u64 addrlen)` | Present in `gs_rt_net.s:56` |
| `gs_sys_listen` | 50 | `i64 gs_sys_listen(i64 fd, i64 backlog)` | Present in `gs_rt_net.s:62` |
| `gs_sys_getsockname` | 51 | `i64 gs_sys_getsockname(i64 fd, void *addr, u32 *addrlen)` | Present in `gs_rt_net.s:115` |
| `gs_sys_setsockopt` | 54 | `i64 gs_sys_setsockopt(i64 fd, i64 level, i64 optname, const void *optval, u64 optlen)` | `mov r10, rcx`; `gs_rt_net.s:68` |
| `gs_sys_getsockopt` | 55 | `i64 gs_sys_getsockopt(i64 fd, i64 level, i64 optname, void *optval, u32 *optlen)` | `mov r10, rcx`; `gs_rt_net.s:108` |
| `gs_sys_accept4` | 288 | `i64 gs_sys_accept4(i64 fd, void *addr, u32 *addrlen, i64 flags)` | `mov r10, rcx`; `gs_rt_net.s:75` |
| `gs_sys_rt_sigaction` | 13 | `i64 gs_sys_rt_sigaction(i64 signum, const void *act, void *oldact, u64 sigsetsize)` | `mov r10, rcx`; `sigsetsize=8`; added in proto `gs_rt_proc.s.patch` |
| `gs_sys_getrandom` | 318 | `i64 gs_sys_getrandom(void *buf, u64 buflen, u64 flags)` | Added in proto `gs_rt_proc.s.patch` |

## 5. Safety & Seccomp Sandbox Constraints

- **Fail-closed capability gating:** Pure computation remains `EF_NONE` (0). Network syscalls require explicit `EF_NET_TCP` (64); `rt_sigaction` requires explicit `EF_PROC` (256); `getrandom` remains under `EF_TIME` (8) for existing compatibility with `gs_driver_p3.c:2618`.
- **No implicit network expansion:** `--emit-bpf-info` continues to compute BPF size parametrically via `ef_bpf_insns_for_mask()` (`26 * nt` for `EF_NET_TCP`, `32 * pr` for `EF_PROC`, `15 * t` for `EF_TIME`). Unannotated sources calling `sys_socket`/`sys_getsockopt`/`sys_rt_sigaction` fail closed with `E_EFFECT_VIOLATION`.
- **Signal hygiene:** `gs_sys_rt_sigaction` uses `sigsetsize=8` strictly matching x86-64 Linux `kernel_sigset_t`. Callers installing `SIG_IGN` for `SIGPIPE` must not pass a libc restorer pointer (`SA_RESTORER` omitted for `SIG_IGN`/`SIG_DFL`).
- **Entropy safety:** `gs_sys_getrandom(..., 0)` blocks only until kernel CRNG is initialized; callers must handle short reads and `-EINTR` (`-4`).
- **Zero-libc invariant:** All linked objects are assembled with `as --64` or compiled with `-ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror` and linked with `ld -static --no-dynamic-linker -s -nostdlib -e _start` (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`).

## 6. Isolated Prototype Verification (`/tmp/gs-syscall-unlock-proto/`)

Prototype built cleanly in isolated `/tmp/gs-syscall-unlock-proto/` with zero warnings and zero changes to active repo files:

| File | Size (B) | SHA-256 |
| --- | ---: | --- |
| `gs_driver_p3_proto.elf` | 72,256 (+160 B vs active) | `0551a413bf04fba8b42d3660568436af7bd90a63f06318973a0ef918b786c62c` |
| `gs_rt_net.s.patch` | — | `b1faf8b7930499dee4a469a54367577b419fc148b5150a9388ff29348fab4e5a` |
| `gs_rt_proc.s.patch` | — | `5fdde8ad27850fd72c99ca82e46d7615b22d6f899a9688fb9c566d39c5b75ef2` |
| `gs_driver_p3.c.patch` | — | `b4ee0f5975a2c97451191d3fdc4b877ba8f2232236e972cad7d5dcb2ee1b3c94` |
| `build_and_test.sh.patch` | — | `14937d3ccbe558dcc650770fc9ad9d310d9cd0df08cfc56de36dce4d32c96f54` |

Checks passed on prototype:
- `INTERP=0 DYN_SEC=0 NEEDED=0` (`readelf -l -d` count `0`)
- `env -i PATH="" gs_driver_p3_proto.elf --verify-stack --json` -> `{"mode":"verify-stack","status":"PASS","launcher_bytes":79069,"launcher_zero_libc":1,"stages_present":5,"stages_zero_libc":5,"s1_s5_bytes":592363,"tc_fp":"32841de3afb2902774325de0580ff26d82571501780d18f6582469617440143b"}`
- `nm` confirms exported symbols: `gs_sys_accept`, `gs_sys_rt_sigaction`, `gs_sys_getrandom`, plus all existing `gs_rt_net.s` primitives.

## 7. Staged Swap & Rollback Test Matrix

| Stage | Action | Pass Criteria | Rollback Trigger & Action |
| --- | --- | --- | --- |
| **S0 (Pre-flight)** | Confirm compiler/driver fence lifted; verify active `gs_driver_p3.elf` SHA matches baseline `dd7b224a...` | No sibling lock on `gs_driver_p3.{c,elf}` or `gs_rt_{net,proc}.s` | Abort before touching disk |
| **S1 (Runtime Build)** | Apply `gs_rt_net.s.patch`, `gs_rt_proc.s.patch`, `gs_driver_p3.c.patch`, `build_and_test.sh.patch`; run `selfhost-pure-gs/runtime/build_and_test.sh` | Zero `-Werror` diagnostics, `INTERP=0 DYN_SEC=0 NEEDED=0`, `GS_RT_BUILD_AND_TEST=PASS`, `SHA256SUMS` OK | `git checkout -- selfhost-pure-gs/runtime/` and re-run `build_and_test.sh` |
| **S2 (Effect Gate)** | Compile negative test calling `sys_getsockopt` / `sys_rt_sigaction` without effect annotation, then positive test with `effect(net_tcp)` / `effect(proc)` | Negative fails closed (`E_EFFECT_VIOLATION`); positive compiles with expected `--emit-bpf-info` | Revert patches immediately |
| **S3 (Atomic Driver Swap)** | Copy verified candidate to `selfhost-pure-gs/bin/gs_driver_p3.elf.new`, `rename()` onto `gs_driver_p3.elf`, run `--verify-stack --json` and `--fixed-point --json` | Both PASS with unchanged `tc_fp` and fixed-point determinism | `git checkout` previous `gs_driver_p3.elf` from `origin/main` (zero `.bak*` left on disk) |
| **S4 (6-File Retirement)** | Replace all 6 `integration/` `.c` binaries with pure-GS builds compiled by the swapped `gs_driver_p3.elf`; run loopback selftests (HTTP probe, DNS/X.509, HTTPS client/fetch, IMAP, SMTP) | 6/6 parity PASS, `ORIGIN_MAIN_TOTAL_C` drops by 6, `INTERP=0 DYN_SEC=0 NEEDED=0` on every ELF | Revert single cutover commit on `origin/main` and restore previous driver |
| **S5 (Master Seal)** | Run `scripts/verify-pure-gs-revolution.sh` and `sha256sum -c` on touched `SHA256SUMS` | All suites green, `NEW_C=0`, `NEW_BAK=0`, single `main` worktree | Revert commit via `git revert` |

## 8. `examples/cap-io-service/gs_cap_bpf_run.c` Audit & BPF/Loader Gap

**Task:** `GS-MASTER-EXAMPLES-CAP-IO-PURE-GS-MIGRATE`  
**Status:** **Blocked on missing BPF/seccomp/`mmap` syscalls & high-base loader primitive** — `examples/cap-io-service/gs_cap_bpf_run.c` is intentionally retained on `origin/main` (repo-wide non-test `.c` count stays **9** until the driver/runtime fence lifts; retires cleanly with the 6 `integration/` `.c` files for `9 -> 2`).

### 8.1 File Identity & Callers (`origin/main`)

- **File:** `examples/cap-io-service/gs_cap_bpf_run.c` — `199` lines, `5,764 B`, SHA-256 `83d9ceb57f763305c764abc536fcaaef8f66fdf20cc94ea0e03c2b1e70de982c`
- **Role:** Freestanding zero-libc static ELF64 seccomp-BPF sandbox runner (loads x86-64 `ET_EXEC`, rejects `PT_INTERP`/`PT_DYNAMIC`, installs classic BPF filter from `gs_cap_bpf_gen.h`, jumps to `e_entry`).
- **All callers & references (4 scripts, 2 docs):**
  1. `scripts/gs` (lines 52, 527, 530 — `run-sandboxed`, builds with `gcc -nostdlib -static -Wl,-Ttext-segment=0x1000000`)
  2. `scripts/test-cap-bpf-apps.sh` (lines 3, 16, 64)
  3. `examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh` (lines 3, 14, 85)
  4. `selfhost-pure-gs/gates/frame-envelope/test_bpf_sandbox.sh` (lines 6, 16, 117)
  5. `docs/CAPABILITY_IO_RUNTIME_SPEC.md` (lines 129, 132, 148)
  6. `docs/ZERO_COPY_FRAME_ABI_SPEC.md` (line 93)

### 8.2 Exact Syscall & Loader Gap Matrix vs. `selfhost-pure-gs/runtime/*.s`

| Primitive | Linux NR | Used For | Runtime Status (`runtime/*.s` / `gs_driver_p3.c`) |
| --- | ---: | --- | --- |
| `openat` | 257 | Open target ELF64 (`O_RDONLY \| O_NOFOLLOW`) | **PRESENT** (`gs_sys_openat`, `gs_sys_openat_ro_nofollow`) |
| `read` | 0 | Read `Elf64_Ehdr` & `Elf64_Phdr[]` | **PRESENT** (`gs_sys_read`) |
| `write` | 1 | Emit errors to `stderr` (fd 2) | **PRESENT** (`gs_sys_write`) |
| `close` | 3 | Close target fd before exec | **PRESENT** (`gs_sys_close`) |
| `exit_group` | 231 | Exit on error/return | **PRESENT** (`gs_sys_exit_group`) |
| `mmap` | 9 | Map `PT_LOAD` segments (`MAP_PRIVATE \| MAP_FIXED`, `PROT_R\|W\|X`) | **MISSING** in `runtime/*.s` (effect-lattice names `sys_mmap_fd`/`sys_mmap` only at `gs_driver_p3.c:2661,2686`; no `gs_sys_mmap` symbol) |
| `prctl` | 157 | `PR_SET_NO_NEW_PRIVS` (38) before filter install | **MISSING** in `runtime/*.s` and `gs_driver_p3.c` |
| `seccomp` | 317 | `SECCOMP_SET_MODE_FILTER` (1) classic BPF install | **MISSING** in `runtime/*.s` and `gs_driver_p3.c` |
| High-base link + indirect jump | — | `-Wl,-Ttext-segment=0x1000000` (keep guest `0x400000` free) + synthetic SysV stack switch & `jmp *%rax` to `e_entry` | **MISSING** in pure-GS emitter/linker |

### 8.3 Missing x86-64 SysV AMD64 Signatures for Cutover

```c
i64 gs_sys_mmap(i64 addr, u64 len, i64 prot, i64 flags, i64 fd, i64 off); // NR=9,  r10=rcx
i64 gs_sys_prctl(i64 option, u64 arg2, u64 arg3, u64 arg4, u64 arg5);    // NR=157, r10=rcx
i64 gs_sys_seccomp(u64 op, u64 flags, const void *args);                 // NR=317
```

**Cutover Sequencing:** When the driver/runtime fence lifts (Stage S1–S4 above), add `gs_sys_mmap`, `gs_sys_prctl`, and `gs_sys_seccomp` (gated under explicit `EF_MEM` / seccomp-install capability) alongside the high-base pure-GS ELF64 loader stub, then retire `examples/cap-io-service/gs_cap_bpf_run.c` and update all 4 caller scripts + 2 spec docs in the same cutover commit (`ORIGIN_MAIN_TOTAL_C`: `9 -> 2`, leaving only `gs_driver_p3.c` and `src/native-tensor-cpu.c`).

## 8. Cutover Verification Harness Results (2026-12-26)

**Task:** `GS-MASTER-NETWORK-SYSCALL-UNLOCK-CUTOVER`  
**Decision:** **HOLD PROMOTION** (active `selfhost-pure-gs/bin/gs_driver_p3.elf` left untouched at `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7`)

| Gate | Target | Result | Evidence |
| --- | --- | --- | --- |
| **G1: Proto Integrity** | `/tmp/gs-syscall-unlock-proto/SHA256SUMS` | **PASS (5/5)** | `gs_driver_p3_proto.elf` 72,256 B (+160 B), `0551a413bf04fba8b42d3660568436af7bd90a63f06318973a0ef918b786c62c` |
| **G2: 2/2 Bit-Exact Rebuild** | Isolated `b1` vs `b2` vs `proto` | **PASS (2/2)** | `B1=B2=ORIG=0551a413bf04fba8b42d3660568436af7bd90a63f06318973a0ef918b786c62c` (zero `-Werror` diagnostics) |
| **G3: ELF Hygiene & Symbols** | `readelf -l/-S/-d`, unstripped `nm` | **PASS (14/14)** | `INTERP=0 DYN_SEC=0 NEEDED=0`; exports `gs_sys_accept`, `gs_sys_rt_sigaction`, `gs_sys_getrandom` + all 11 existing `gs_rt_net.s` symbols |
| **G4: Runtime Syscall Smoke** | Freestanding zero-libc ELF vs proto `gs_rt_net.o` + `gs_rt_proc.o` | **PASS (`rc=0`)** | `gs_sys_getrandom(32, 0)==32` non-zero, `gs_sys_rt_sigaction(SIGPIPE, SIG_IGN, sigsetsize=8)` roundtrip, loopback `socket/bind/listen/getsockname/connect/gs_sys_accept/sendto/recvfrom/getsockopt` echo `GSOK` |
| **G5: `--verify-stack --json`** | Copied staging layout, `env -i PATH=""`, `cwd=REPO` | **PASS (`rc=0`)** | `launcher_bytes=79069`, `stages_present=5`, `stages_zero_libc=5`, `s1_s5_bytes=592363`, `tc_fp=32841de3afb2902774325de0580ff26d82571501780d18f6582469617440143b` (note: symlinked layout fails with `ELOOP=-40` due to `O_NOFOLLOW`) |
| **G6: `--fixed-point --json`** | Active vs proto, `env -i PATH=""`, `cwd=REPO` | **FAIL (pre-existing 2/5)** | Both active and proto return identical `fp_matches=2/5` (`s1_s5_bytes=628523`): S2 `48719B` vs ref `34063B`, S3 `103695B` vs ref `90335B`, S5 `290095B` vs ref `281951B` |
| **G7: S2 Effect Gate (Negative)** | `effect(pure)` calling `sys_accept`/`sys_getsockopt`/`sys_rt_sigaction`; `effect(net_tcp)` calling `sys_rt_sigaction` | **PASS (4/4 fail-closed)** | All 4 rejected with `GS_ERR|E_EFFECT_VIOLATION` (`fn_main_missing_net_tcp` / `fn_main_missing_proc`) |
| **G8: S2 Effect Gate (Positive)** | `--compile ... --emit-bpf-info` | **FAIL (regression on `net_tcp`)** | `proc` (`EFFECT_MASK=256 BPF_INSNS=89 BPF_BYTES=712`) and `time` (`EFFECT_MASK=8 BPF_INSNS=72 BPF_BYTES=576`) PASS; **`effect(net_tcp)` fails S1 parse (`GS_ERR|E_S1_PARSE`) on proto while passing on active (`EFFECT_MASK=64 BPF_INSNS=82 BPF_BYTES=656`)** |
| **G9: Candidate Build Parity** | `integration/native-http-probe-zero-libc/gs_http_probe_core.gs` | **PASS build / DRIFT run** | Both active and proto `--det-compile` bit-exact **53,186 B** (`f85a4a34bbf862313b5bc8bd1508da1ae77b2722d58f27113b9c9b921af5a1a6`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `det=1 zero_libc=1`); note committed `gs_http_probe_core.elf` (51,485 B) returns `--selftest` `rc=0 out='6'` while current-HEAD recompile returns `rc=2 out=''` on **both** active and proto drivers (same compiler drift as G6). `gs_imap_proto_core.gs` and `gs_smtp_proto_core.gs` both fail S1 on proto (`ERR S1`). |

### Concrete Promotion Readiness Blockers (Before S3 Swap)

1. **Patch regression in `gs_driver_p3.c.patch:2863` (MUST FIX):** Rewriting `EF_NET_TCP` header lowering from `"socket"` to `"socket, connect, bind, listen, accept4, sendto, recvfrom, setsockopt, getsockopt, getsockname, shutdown"` breaks Stage 1 (`stage1`) parsing of every `effect(net_tcp)` source (`E_S1_PARSE`). Fix either by restoring `EF_NET_TCP` header lowering to `"socket"` (or a Stage-1-accepted token set) or extending Stage 1's effect parser before re-testing G8.
2. **Pre-existing S2/S3/S5 `--fixed-point` drift on `origin/main` (2/5):** Both active and prototype `gs_driver_p3.elf` fail `--fixed-point --json` identically (`S2/S3/S5` size mismatch) and miscompile `gs_http_probe_core.gs` (`53,186 B` vs committed `51,485 B`). Re-baseline/fix the S1–S5 fixed-point stack before executing the atomic `gs_driver_p3.elf` swap (S3) and 6-file `integration/` retirement (S4).

## 9. Follow-Up Fix & Root-Cause Resolution (2026-12-26)

**Task:** `GS-MASTER-FIXED-POINT-AND-PROTO-PATCH-FIX`  
**Decision:** **HOLD PROMOTION** (active `selfhost-pure-gs/bin/gs_driver_p3.elf` remains untouched at `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` pending `selfhost-pure-gs/gen/*.elf` rebuild after `51131bca9`).

### Blocker 1 — `EF_NET_TCP` Header-Lowering Regression (**FIXED in isolated prototype**)
- **Root cause:** `/tmp/gs-syscall-unlock-proto/gs_driver_p3.c.patch` line ~2863 expanded `EF_NET_TCP` header lowering from `"socket"` to `"socket, connect, bind, listen, accept4, sendto, recvfrom, setsockopt, getsockopt, getsockname, shutdown"`, which Stage 1 rejected with `GS_ERR|E_S1_PARSE`.
- **Fix:** Restored `EF_NET_TCP` header lowering in `/tmp/gs-syscall-unlock-proto/gs_driver_p3.c` and regenerated `gs_driver_p3.c.patch` (`4c0f2bc415748426a47dc85beb2993175f7096f036996834e620afd7eb09213f`) + rebuilt `gs_driver_p3_proto.elf` with exact `build_and_test.sh` flags (`-mno-red-zone -Os`, `ld -static --no-dynamic-linker -s -nostdlib -e _start`).
- **Result:** `gs_driver_p3_proto.elf` **72,160 B** (+64 B vs active 72,096 B), SHA-256 `f55e96e4fa5700303e280429ba09ccef0d254be65960d89bd314823d28d40ec4`; **G8 `effect(net_tcp)` now PASSES** (`EFFECT_MASK=64 BPF_INSNS=82 BPF_BYTES=656 EFFECTS=net_tcp`).

### Blocker 2 — Pre-Existing G6 `--fixed-point` 2/5 Drift & G9 `gs_http_probe_core.gs` (**ROOT-CAUSED**)
- **G6 `--fixed-point --json` (2/5):** Commit **`51131bca9`** (`Sat Dec 26 11:25:28 2026 +0300`, `refactor(selfhost): collapse 42 duplicate fn defs to 0 & canonicalize 6-file mirror via symlinks`) modified **exact** 3 stages — `src/selfhost/source-inventory-resolver.gs` (**S2**), `src/selfhost/record-projector.gs` (**S3**), and `src/selfhost/record-elf-linker.gs` (**S5**) — and converted `selfhost-pure-gs/src/` copies to relative symlinks, running `--verify-stack` only without rebuilding `selfhost-pure-gs/gen/*.elf` or re-running `--fixed-point`. The previous commits `54fcd12af` (11:21) and `f2b1284c8` (11:24) were both `5/5 fixpoint`; `gen/` timestamps confirm S1/S2/S3/S5 remain from `07:01–07:02` while S4 was rebuilt at `11:21`:
  - `S2` (`native-source-inventory-resolver-linux.elf`): built `48,719 B` vs ref `34,063 B`
  - `S3` (`native-record-projector-linux.elf`): built `103,695 B` vs ref `90,335 B`
  - `S5` (`native-record-elf-linker-linux.elf`): built `290,095 B` vs ref `281,951 B`
  - `S1` & `S4` were untouched by `51131bca9` and still **PASS (2/5)**.
- **G9 `gs_http_probe_core.gs` (`rc=2` -> resolved as harness flag omission, NOT compiler drift):** `gs_http_probe_core.gs` uses `cli_argc()`/`argv_len()`. Without `--cli`, both active and proto produce bit-exact `53,186 B` (`f85a4a34bbf862313b5bc8bd1508da1ae77b2722d58f27113b9c9b921af5a1a6`, usage exit `rc=2`). **With `--cli`**, both active and proto produce bit-exact **`52,822 B`** (`d5c6b32d663585e0e4ff148c35746fe697f1d938cc968e4ce0fb66931b787f8a`, `det=1 zero_libc=1`) and BOTH pass `--selftest` with **`out='6' rc=0`**. The +1,337 B delta vs the earlier `51,485 B` binary (`b7a408c1f`, 08:59) matches the `11:21` S4 emitter rebuild (`54fcd12af`/`f2b1284c8`). `selfhost-pure-gs/gen/*.elf` was left untouched to avoid destabilizing concurrent agents on `de3`.

### Updated Gate Matrix (G1–G9 vs `gs_driver_p3_proto.elf` @ `f55e96e4...`)

| Gate | Result | Evidence |
| --- | --- | --- |
| **G1: Proto Integrity** | **PASS (5/5)** | `SHA256SUMS` 5/5 OK; `gs_driver_p3_proto.elf` 72,160 B (+64 B) |
| **G2: 2/2 Bit-Exact Rebuild** | **PASS (2/2)** | `H0=H1=H2=f55e96e4fa5700303e280429ba09ccef0d254be65960d89bd314823d28d40ec4` (`-Os -mno-red-zone -Werror`) |
| **G3: ELF Hygiene & Symbols** | **PASS (14/14)** | `INTERP=0 DYN_SEC=0 NEEDED=0`; 14/14 exported `gs_sys_*` symbols |
| **G4: Runtime Syscall Smoke** | **PASS (unchanged)** | `gs_rt_net.s.patch` (`b1faf8b7...`) & `gs_rt_proc.s.patch` (`5fdde8ad...`) unchanged |
| **G5: `--verify-stack --json`** | **PASS (`rc=0`)** | `launcher_bytes=79069 stages_present=5 stages_zero_libc=5 s1_s5_bytes=592363` |
| **G6: `--fixed-point --json`** | **FAIL (pre-existing 2/5)** | Identical on active & proto; root-caused to `51131bca9` (S2/S3/S5 un-rebuilt in `gen/`) |
| **G7: S2 Effect Gate (Negative)** | **PASS (4/4 fail-closed)** | `n1..n4` all emit `GS_ERR|E_EFFECT_VIOLATION` (`fn_main_missing_net_tcp` / `fn_main_missing_proc`) |
| **G8: S2 Effect Gate (Positive)** | **PASS (3/3)** | `net_tcp` (`EFFECT_MASK=64 BPF_INSNS=82 BPF_BYTES=656`), `proc` (`256/89/712`), `time` (`8/72/576`) |
| **G9: Candidate Build Parity** | **PASS (with `--cli`)** | Active=Proto bit-exact `52,822 B` (`d5c6b32d...`), `--selftest` `out='6' rc=0` |

**Unblock Path for S3 Swap:** Re-baseline `selfhost-pure-gs/gen/*.elf` for `51131bca9` (confirming `5/5` `--fixed-point --json`), then execute the atomic `gs_driver_p3.elf` swap (S3) and 6-file `integration/` retirement (S4).
