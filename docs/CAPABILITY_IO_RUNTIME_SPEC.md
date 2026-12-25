# Capability-Based Zero-Libc I/O Effect Layer Specification

Status: Draft v1 (Architecture Baseline)  
Target: Linux `x86_64` static zero-libc ELF64 executables emitted by GS Code (`S1..S5` pipeline)

## 1. Purpose

GS Code already enforces a fail-closed classic seccomp-BPF effect boundary in `src/selfhost/elf.gs` (`elf_effect_filter(read, memory)` + `elf_effect_setup()`), installed via `prctl(PR_SET_NO_NEW_PRIVS)` and `seccomp(SECCOMP_SET_MODE_FILTER)` **before** the first byte of untrusted input is read.

This specification generalizes that binary `read/memory` boundary into a **manifest-declared Capability-Based I/O Effect Layer** supporting:
- event-driven multiplexing (`epoll`),
- non-blocking TCP sockets (`AF_INET` / `AF_INET6`),
- local Unix domain sockets (`AF_UNIX`),
- crash-safe `mmap`-backed KV/page storage,
- native HTTP/1.1 & WebSocket servers without libc, Node.js, or Python.

Every capability translates directly into an explicit Linux `x86_64` syscall allowlist compiled into the executable's embedded classic BPF program. Any unlisted syscall or forbidden argument domain terminates the process immediately (`SECCOMP_RET_KILL_PROCESS`) or fails closed with `EPERM` (`SECCOMP_RET_ERRNO(1)`).

## 2. Current Baseline vs Target Effect Boundary

Today (`src/selfhost/elf.gs`):
- `elf_effect_filter(read, memory)` allows only:
  - `read(0, ...)` (when `read == true`)
  - `write(1, ...)` (always)
  - `mmap(NULL, ..., PROT_READ|PROT_WRITE, MAP_PRIVATE|MAP_ANONYMOUS, -1, 0)` (when `memory == true`)
  - `exit_group(status)` (always, syscall 60 / `exit`)
- Connected-socket/stdio framing templates already exist in `src/selfhost/elf-http.gs`, `src/selfhost/elf-stream.gs`, and `src/selfhost/elf-websocket.gs` (raw x86-64 sequences with typed linker holes `-1` imm32, `-2` rel32, `-3` u8).

Target model:
- Replace the 2-boolean `(read, memory)` flag pair with a **capability bitmask** derived from an explicit `caps:` declaration in the app/service manifest.
- Retain `cap:pure` as the zero-privilege default (exact parity with today's `elf_effect_filter`).
- Emit **minimal** classic BPF programs containing only the checks for requested capabilities; unused capability syscalls are never present in the binary.

## 3. Manifest Schema (`caps:`)

Each GS service manifest declares the exact set of capabilities it requires, plus optional numeric resource bounds:

```json
{
  "name": "example-http-service",
  "entry": "main.gs",
  "abi": { "regions": 1, "scalars": 0, "result": "region" },
  "caps": [
    "cap:event-loop",
    "cap:net-tcp",
    "cap:http1",
    "cap:mmap-kv"
  ],
  "limits": {
    "max_fds": 1024,
    "max_mmap_bytes": 67108864,
    "max_body_bytes": 65536,
    "socket_domains": ["AF_INET", "AF_INET6"]
  }
}
```

Rules:
1. Undeclared capabilities are denied by construction (no ambient authority).
2. Manifest capability bits are folded into the S5 linker cache key (`FLAGS`), guaranteeing deterministic, content-addressed rebuilds when capabilities change.
3. No capability may grant `execve` (59), `execveat` (322), `ptrace` (101), `bpf` (321), `mount` (165), `kexec_load` (246), or `io_uring_setup` (425).

## 4. Capability Profiles & Explicit Syscall Allowlists (Linux `x86_64`)

| Capability | Bit | Syscalls Allowed (x86_64 NR) | Argument Constraints | Fail Action |
|---|---|---|---|---|
| `cap:pure` | `0x00` | `read`(0), `write`(1), `mmap`(9), `exit`(60), `exit_group`(231) | `read` fd==0, `write` fd==1, `mmap` anon RW private only | `KILL_PROCESS` |
| `cap:event-loop` | `0x01` | `epoll_create1`(291), `epoll_ctl`(233), `epoll_wait`(232), `epoll_pwait`(281), `clock_gettime`(228), `close`(3) | `epoll_create1` flags==`EPOLL_CLOEXEC` | `KILL_PROCESS` |
| `cap:net-tcp` | `0x02` | `socket`(41), `bind`(49), `listen`(50), `accept4`(288), `connect`(42), `setsockopt`(54), `getsockname`(51), `getpeername`(52), `sendto`(44), `recvfrom`(45), `shutdown`(48), `close`(3) | `socket` domain ∈ {`AF_INET`(2), `AF_INET6`(10)}, type masked with `SOCK_STREAM`(1) | `EPERM` on bad domain |
| `cap:net-unix` | `0x04` | `socket`(41), `bind`(49), `listen`(50), `accept4`(288), `connect`(42), `sendto`(44), `recvfrom`(45), `shutdown`(48), `unlinkat`(263), `close`(3) | `socket` domain == `AF_UNIX`(1), type masked with `SOCK_STREAM`(1) | `EPERM` on bad domain |
| `cap:mmap-kv` | `0x08` | `openat`(257), `fstat`(5), `ftruncate`(77), `mmap`(9), `munmap`(11), `msync`(26), `fsync`(74), `fdatasync`(75), `pread64`(17), `pwrite64`(18), `renameat2`(316), `close`(3) | `mmap` forbids `PROT_EXEC`(4); `openat` scoped to pre-opened dirfd when available | `KILL_PROCESS` |
| `cap:http1` | `0x10` | *(composite)* `cap:event-loop` + (`cap:net-tcp` or `cap:net-unix`) | Enforces `max_body_bytes` before forwarding to GS handler | `KILL_PROCESS` |

**Note on `PROT_EXEC`:** `PROT_EXEC` (`0x4`) is **unconditionally forbidden** across all capability profiles (strict W^X invariant).

## 5. Inventory of Existing Building Blocks

The repository already contains pure-GS, zero-libc building blocks ready to plug into this capability layer:

### 5.1 Low-level ELF & Effect Runtime (`src/selfhost/`)
| Module | Role | Target Capability |
|---|---|---|
| `src/selfhost/elf.gs` | ELF64 header, `elf_effect_filter`, `elf_effect_setup` (seccomp-BPF) | `cap:pure` (base for all) |
| `src/selfhost/elf-http.gs` | Connected-socket/stdio HTTP frame, `setsockopt` timeout, `recv`/`sendto` | `cap:http1`, `cap:net-tcp` |
| `src/selfhost/elf-stream.gs` | Bounded raw stdin streaming for begin/feed state machines | `cap:pure`, `cap:event-loop` |
| `src/selfhost/elf-websocket.gs` | Persistent WebSocket frame dispatch over HTTP frame | `cap:http1` |
| `src/selfhost/elf-clock.gs` | Monotonic/clock timing helper templates | `cap:event-loop` |
| `src/selfhost/elf-command.gs` | Command dispatch/entry helpers | runtime core |
| `src/selfhost/elf-publication.gs` | Verified artifact publication helpers | `cap:mmap-kv` |
| `src/selfhost/elf-record.gs` / `elf-scalar-link.gs` | Record/scalar ABI linkers | linker (`S5`) |

### 5.2 Standard Library Facades (`std/` & `src/stdlib/`)
| Layer | Modules (`std/manifest.tsv`) | Backing Source |
|---|---|---|
| **HTTP/1.1 & Routing** | `std/http`, `std/http1`, `std/http-response`, `std/http-server`, `std/elf-http`, `std/service-kit` | `src/stdlib/http*.gs`, `src/selfhost/elf-http.gs`, `src/stdlib/service-kit.gs` |
| **Network & Transport** | `std/net-address`, `std/dns`, `std/websocket`, `std/elf-stream`, `std/elf-websocket`, `std/wire` | `src/stdlib/net-address.gs`, `dns.gs`, `websocket*.gs`, `wire.gs` |
| **JSON & Encoding** | `std/json`, `std/json-integer`, `std/json-query`, `std/utf8`, `std/unicode`, `std/unicode-nfc`, `std/base64-url`, `std/binary` | `src/selfhost/json*.gs`, `utf8.gs`, `unicode*.gs`, `binary.gs` |
| **Storage & KV Pages** | `std/storage`, `std/row-page`, `std/ordered-page`, `std/storage-ownership`, `std/storage-rotate`, `std/storage-tree`, `std/durable-queue` | `src/selfhost/storage*.gs`, `row-page.gs`, `ordered-page.gs`, `index-search.gs`, `primary-*.gs`, `state-directory.gs` |
| **Crypto & Auth** | `std/sha256`, `std/sha256-protocol`, `std/keccak`, `std/aes-gcm`, `std/x25519`, `std/pbkdf2`, `std/scram` | `src/selfhost/sha256.gs`, `keccak.gs`, `aes-gcm.gs`, `subsystems/x25519`, `src/stdlib/pbkdf2.gs`, `scram.gs` |
| **Database Wire & Time** | `std/postgres`, `std/datetime`, `std/timezone`, `std/compression` | `src/stdlib/postgres*.gs`, `datetime.gs`, `timezone*.gs`, `compression.gs` |

## 6. Two-Phase Initialization Invariant

For `cap:net-tcp`, `cap:net-unix`, and `cap:mmap-kv` servers that need privileged setup (e.g., binding a socket or opening a directory FD before serving requests):
1. **Bootstrap phase (unrestricted or setup BPF):** open/bind/listen socket FD(s) and `openat`/`mmap` KV segment(s).
2. **Lockdown phase:** install the strict runtime BPF filter derived from `caps:` (optionally dropping `bind`/`listen`/`openat`/`renameat2` once handles are live).
3. **Event loop:** enter `epoll_wait` → dispatch to pure GS handler → `sendto`/`pwrite64`.

## 7. Phased Rollout & Verification Gates

1. **P1 (This spec):** Freeze capability bitmask, syscall allowlists, and building-block inventory (`docs/CAPABILITY_IO_RUNTIME_SPEC.md`).
2. **P2 (BPF emitter extension):** Extend `src/selfhost/elf.gs` with `elf_cap_filter(cap_mask)` and prove parity for `cap_mask == 0` (`cap:pure`) against existing `elf_effect_filter`.
3. **P3 (Runtime templates):** Add `src/selfhost/elf-epoll.gs` and `src/selfhost/elf-mmap-kv.gs` using the same typed-hole ABI (`-1`, `-2`, `-3`) as `elf-http.gs`.
4. **P4 (End-to-end gate):** Zero-libc HTTP/1.1 + `mmap` KV echo/counter service compiled via `scripts/gs-incremental-build.sh`, verified under `strace` + seccomp rejection test (confirming unlisted syscall triggers `SIGSYS`/`EPERM`).

## 8. Self-Contained Seccomp-BPF Codegen & `apps/pure-gs/*` Gate

Pure-POSIX codegen `scripts/gs-cap-bpf-gen.sh` emits a deterministic freestanding C header (`struct gs_sock_filter[]` + `gs_cap_install_seccomp_bpf()`) directly from `manifest.json` (`PR_SET_NO_NEW_PRIVS` + `SECCOMP_SET_MODE_FILTER`, `INTERP=0 DYN=0 NEEDED=0`):

```sh
sh scripts/gs-cap-bpf-gen.sh examples/cap-io-service/manifest.json gs_cap_bpf_gen.h --profile pure-kv
sh scripts/gs-cap-bpf-gen.sh examples/cap-io-service/manifest.json gs_cap_bpf_gen.h --profile pure-kv --allow-stack-seccomp
sh scripts/gs-cap-bpf-gen.sh examples/cap-io-service/manifest.json gs_cap_bpf_gen.h --profile manifest
```

| Profile | BPF insns / bytes | Notes |
| --- | --- | --- |
| `--profile pure-kv` | 18 insns / 144 B | Standalone `5/5` kernel `-EPERM` (`execve`, `ptrace`, `socket`, `openat`, `mmap(PROT_EXEC)`) |
| `--profile pure-kv --allow-stack-seccomp` | 20 insns / 160 B | Allows nested tightening (`prctl`, `seccomp`) for self-sandboxing GS ELFs via `gs_cap_bpf_run.elf` (`9,680 B`) |
| `--profile manifest` (`cap_mask=27`) | 46 insns / 368 B | Full `examples/cap-io-service/manifest.json` allowlist; hard-denies `execve`, `ptrace`, `socket(AF_UNIX)`, `bpf`, `mmap(PROT_EXEC)` |

### `6/6` `apps/pure-gs/*` Parity Under `gs_cap_bpf_run.elf` (`scripts/test-cap-bpf-apps.sh`)

| App | Auto-ABI | ELF (B) | `zero` | `nz` | Raw 5× (ms) | BPF 5× (ms) | Parity |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `greenchat` | 16q | 399,171 | 90003 | 90044 | 17 | 16 | OK |
| `office-managers-os` | 8q | 396,675 | -1 | -1 | 4 | 6 | OK |
| `myvpn` | 15q | 53,315 | 60050 | 71605 | 5 | 4 | OK |
| `slteshka` | 15q | 199,891 | 3010101 | 99000 | 8 | 7 | OK |
| `ledger` | 15q | 327,699 | 19 | 12 | 4 | 4 | OK |
| `tender` | 6q | 691,811 | 90099 | 90001 | 11 | 5 | OK |

Totals: `GS_CAP_BPF_APPS=PASS apps=6/6 zero_parity=6/6 nz_parity=6/6 runner=9680B bpf=20insns/160B runs=5 total_raw_ms=49 total_bpf_ms=42 zero_libc=1`.

### Production CLI Entrypoint (`sh scripts/gs run-sandboxed`)

```sh
# Auto-builds .gs-cache/gs_cap_bpf_run.elf (9,680 B, zero-libc) if missing/stale,
# installs the pure-kv --allow-stack-seccomp BPF filter (20 insns / 160 B),
# and executes any static zero-libc ELF64 without Node.js or external wrappers:
sh scripts/gs run-sandboxed path/to/service.elf < input.bin > output.bin
```
