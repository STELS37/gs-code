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
