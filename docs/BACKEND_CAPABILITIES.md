# GS Backend Capability Descriptors (`docs/BACKEND_CAPABILITIES.md`)

Explicit, fail-closed capability matrix across the three tested GS compiler targets. Unsupported effects or ABI features **must** fail at compile time rather than silently degrading.

| Capability | `x86_64-linux` (Primary) | `aarch64-linux` (Secondary / Smoke) | `wasm32` (WASI Preview 1 MVP) |
|---|---|---|---|
| **Binary format** | Static zero-libc ELF64 (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`) | Static zero-libc LE ELF64 (`EM_AARCH64=183`, `ET_EXEC=2`, `PT_LOAD`/`PF_RX=5`, base `0x400000`) | WebAssembly 1.0 MVP (`\0asm\x01\0\0\0`, LEB128 sections) |
| **Source module** | `src/selfhost/record-emitter.gs` + `record-elf-linker.gs` | `src/selfhost/aarch64-elf.gs` | `src/selfhost/wasm32-mvp.gs` |
| **ABI / Calling conv.** | System V AMD64 / raw Linux syscalls | AAPCS64 (`x0..x7` args/ret, `x8` syscall, 16B-aligned `SP`, `x18` reserved) | Structured Wasm locals/calls + `wasi_snapshot_preview1` |
| **Memory model** | Static arena/region layout (`--regions`, `--geo`), zero libc | 16B-aligned local stack slots + linear static regions | Linear memory load/store (`sec_memory=5`, `sec_data=11`) |
| **Time (`EF_TIME=8`)** | Supported (`clock_gettime`) | Unsupported (fail-closed) | Partial (`clock_time_get` WASI import) |
| **Filesystem (`EF_FS_RO=16`, `EF_FS_RW=32`)** | Supported (`openat` `0x20643` RO/RW, `O_NOFOLLOW` guards) | Basic `read`/`write`/`exit_group` only; full FS unsupported | `fd_write` only; arbitrary FS mutation unsupported |
| **Network (`EF_NET_TCP=64`)** | Supported (`socket` `SOCK_STREAM`, `accept`/`poll`/`getsockname`/`getsockopt`, widened `fcntl`/`clock_gettime`) | Unsupported (fail-closed) | Unsupported (fail-closed) |
| **Network UDP (`EF_NET_UDP=512`)** | Supported (`socket` `AF_INET\|AF_INET6` `SOCK_DGRAM` only, `sendto`/`recvfrom`/`bind`/`getsockname`/`setsockopt`; live `SIGSYS=-31` on `SOCK_STREAM` and DNS loopback `5/5 PASS`, `gs_dns_x509.c` `0` external CLI callers remaining) | Unsupported (fail-closed) | Unsupported (fail-closed) |
| **Process (`EF_PROC=256`)** | Supported (`pipe2` `0x80800`, `vfork`/`execve`/`wait4`) | Unsupported (fail-closed) | Unsupported (fail-closed) |
| **Memory syscall (`EF_MEM=128`)** | Supported (combined effect mask max `1016` with `EF_NET_UDP=512`) | Unsupported (fail-closed) | Unsupported (fail-closed) |
| **Sandboxing** | seccomp-BPF (`AUDIT_ARCH_X86_64`) + Landlock ABI=6 (`--landlock-ro`) | Optional seccomp-BPF prologue (`AUDIT_ARCH_AARCH64=0xC00000B7`); no Landlock driver | Host WASI capability boundary only (no Linux kernel BPF/Landlock) |
| **Determinism** | Verified (`--det-compile`, `det=1`, `zero_libc=1`, `gen1==gen2`) | Verified in QEMU smoke (`exit0`, `hello`, `arith`, `std_fnv1a`) | Deterministic LEB128 module emission |
| **Self-host `S1..S5`** | Supported (canonical `bootstrap/` 7-ELF bundle, `733,320 B / 1,048,576 B`, headroom `315,256 B`) | Unsupported (fail-closed) | Unsupported (fail-closed) |
| **Committed artifacts** | Strictly 7 minimal `bootstrap/` `.elf` files (`<1 MiB`) | **0** derived `.elf` committed | **0** derived `.wasm` committed |
| **Verification harness** | `scripts/test-gs-run-ergonomics.py` (`18/18`), `--fixed-point`, `--doctor` | `src/selfhost/aarch64_elf_smoke.py` | `src/selfhost/wasm32_mvp_smoke.py`, `src/selfhost/wasm32_gse4_parity_smoke.py` |

## Fail-Closed Policy
1. Requests for an unsupported effect bit on `aarch64-linux` or `wasm32` must reject with a structured error rather than emitting stubbed no-ops or silently broadening host privileges.
2. Derived `.elf` and `.wasm` outputs are built on demand into `.gs-cache/cas/<sha256>` (or temporary dirs) and are never committed to Git.
