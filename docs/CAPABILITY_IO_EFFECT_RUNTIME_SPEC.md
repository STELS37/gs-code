# Capability IO Effect Runtime Specification (Phase 1)

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME`
**Status:** Phase 1 Spec & Standalone Zero-LibC Policy Evaluator (`gs_cap_effect_gate.elf`)
**Goal:** Enforce least-privilege, capability-based Linux syscall and I/O effects for compiled pure-GS zero-libc static ELF64 microservices.

## 1. Capability Token Bitmask (`u64`)

| Bit | Mask | Token | Permitted Linux Syscall Surface |
|---:|---|---|---|
| `0` | `0x01` | `fs.read` | `openat(O_RDONLY)`, `read`, `lstat`, `fstat`, `getdents64`, `close` |
| `1` | `0x02` | `fs.write` | `openat(O_WRONLY\|O_CREAT\|O_EXCL)`, `write`, `fsync`, `rename`, `unlink`, `mkdir` |
| `2` | `0x04` | `net.connect` | `socket`, `connect`, `sendto`, `recvfrom`, `shutdown` |
| `3` | `0x08` | `net.listen` | `socket`, `bind`, `listen`, `accept4`, `setsockopt` |
| `4` | `0x10` | `proc.exec` | `fork`, `vfork`, `execve`, `wait4`, `pipe2` |
| `5` | `0x20` | `env.read` | Read process `envp` vector (default denied under `env -i`) |
| `6` | `0x40` | `clock.now` | `clock_gettime`, `nanosleep` |
| `7` | `0x80` | `crypto.rand` | `getrandom` |

`CAP_ALL_KNOWN = 0xff`. Any bit outside `[0..7]` or any unknown token name fails closed.

## 2. Manifest Schema (`version=1`)

Deterministic line-oriented `key=value` format parsed directly by zero-libc binaries (comments start with `#`):

```text
version=1
app=myvpn-status-httpd
allow=fs.read,net.listen,clock.now
deny=proc.exec,env.read
max_mask=0xff
```

- `version` (required): must be `1`.
- `app` (required): non-empty service identifier (`< 64` bytes).
- `allow` (required): comma-separated capability tokens or `none`.
- `deny` (optional): explicit deny list; **deny always overrides allow**.
- `max_mask` (optional): hex `u64` hard ceiling (`0x00..0xff`).

### Enforcement Formula (Fail-Closed)

```text
effective_mask = allow_mask & ~deny_mask & max_mask
escalated_mask = requested_mask & ~effective_mask
```

If `escalated_mask != 0`, evaluation exits **`10`** with `"status":"deny"` and the exact `escalated` array.

## 3. CLI & Exit Codes (`gs_cap_effect_gate.elf`)

```text
gs_cap_effect_gate.elf selftest
gs_cap_effect_gate.elf eval <manifest> <requested_caps_csv>
```

| Code | Meaning |
|---:|---|
| `0` | Allowed (`escalated_mask == 0`) or `selftest` PASS |
| `2` | Invalid CLI usage |
| `3` | Missing manifest or non-regular file |
| `4` | Symlink rejected (`lstat` + `O_NOFOLLOW`) |
| `5` | Unknown or malformed capability token |
| `6` | Manifest read / size cap error (`> 64 KiB`) |
| `7` | Malformed manifest (`version`, `app`, `allow`, unknown key, `max_mask`) |
| `10` | Fail-closed policy denial (undeclared or escalated effect) |

## 4. Static Binary Declaration & Seccomp-BPF Drop Plan

- **ELF Note Declaration (Phase 2):** Compiled `.gs` binaries embed a `.note.gs.caps` section (`magic="GSC1"`, `version=1`, `u64 required_mask`, `u8 manifest_sha256[32]`).
- **Pre-Entry Syscall Drop (Phase 3):** Before transferring control to `_start`, `gs_launcher` verifies `.note.gs.caps` against the deployed manifest via `gs_cap_effect_gate`, invokes `prctl(PR_SET_NO_NEW_PRIVS, 1)`, and installs a deterministic `seccomp-bpf` filter (`SECCOMP_SET_MODE_FILTER`) permitting only the syscalls mapped to `effective_mask` (plus `exit_group`, `brk`, `mmap`/`munmap` for arena growth). Disallowed syscalls trigger `SECCOMP_RET_ERRNO(EPERM)` in audit mode or `SECCOMP_RET_KILL_PROCESS` in strict prod mode.

## 5. Phased Rollout Roadmap

1. **P1 (Landed):** Architecture spec (`docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md`) + standalone zero-libc policy evaluator `gs_cap_effect_gate.elf`.
2. **P2:** S1/S2 effect annotation parser and `.note.gs.caps` ELF section emitter.
3. **P3:** Launcher seccomp-bpf wrapper enforcing `effective_mask` prior to app entry.
4. **P4:** Fleet adoption across `myvpn`, `greenchat`, `ledger` (plus `slteshka`, `tender`, `office-managers-os`).
