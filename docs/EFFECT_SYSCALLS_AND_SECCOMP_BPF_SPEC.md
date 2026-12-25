# GS Typed `effect(...)` Linux Syscall ABI & Automatic `seccomp-BPF` Synthesis Specification

Status: Canonical normative specification for Pillar 1B (`de3:/srv/projects/gs-code`, C-FREEZE compliant).

## 1. Design Principles

1. **Closed Effect Lattice**: Every pure-GS function declares its runtime side-effect ceiling using `effect(<e1>, <e2>, ...)`. Unannotated functions default strictly to `effect(pure)`.
2. **Transitive Call-Graph Soundness**: If function `f` calls `g`, then `effects(g) ⊆ effects(f)`. Direct or transitive privilege escalation fails closed at check time (`scripts/gs-effect-bpf.sh --check`).
3. **Minimal Fail-Closed `seccomp-BPF`**: Every compiled zero-libc ELF64 binary receives a deterministic classic BPF program (`struct sock_filter`, 8 bytes/instruction) containing only the Linux x86_64 syscalls implied by its entry point's declared effect bitmask. Any undeclared syscall terminates immediately with `SECCOMP_RET_KILL_PROCESS` (`0x80000000`).
4. **Zero-Heap, Bounded Contract**: Effect verification and BPF synthesis run in fixed memory with zero dynamic heap allocation, zero external runtimes (no Node, no Python, no libc), and bit-exact determinism (`DET=true`).

## 2. Effect Bitmask & Linux x86_64 Syscall Mapping

| Effect Token | Bit | Mask | Allowed Linux x86_64 Syscalls (`nr`) | Required Constraints |
|---|---:|---:|---|---|
| `pure` | — | `0` | `exit(60)`, `exit_group(231)` | Always permitted so process can terminate cleanly |
| `stdin` | 0 | `1` | `read(0)` | Fd-scoped to stdin / pre-opened handles |
| `stdout` | 1 | `2` | `write(1)` | Fd-scoped to stdout / pre-opened handles |
| `fs_read` | 2 | `4` | `read(0)`, `close(3)`, `fstat(5)`, `lseek(8)`, `openat(257)` | `openat(257)` MUST include `O_NOFOLLOW` (`0x20000` / `0400000`) |
| `fs_write` | 3 | `8` | `write(1)`, `close(3)`, `fstat(5)`, `fsync(74)`, `openat(257)` | `openat(257)` MUST include `O_NOFOLLOW` (`0x20000` / `0400000`) |
| `clock` | 4 | `16` | `clock_gettime(228)` | Read-only monotonic/realtime clock |
| `mem` | 5 | `32` | `mmap(9)`, `munmap(11)`, `brk(12)` | No `PROT_WRITE \| PROT_EXEC` (W^X enforced by `gs_zero_libc_sec_gate.elf`) |
| `net_unix` | 6 | `64` | `close(3)`, `socket(41)`, `connect(42)`, `sendto(44)`, `recvfrom(45)` | AF_UNIX scoped unless manifest explicitly allows |
| `epoll` | 7 | `128` | `epoll_wait(232)` | Extension bit planned for event-driven runtimes |

Any bit outside `0..255` (`effect_mask & ~255 != 0`) is rejected fail-closed (`ERR_UNKNOWN_EFFECT = -103`).

## 3. Mandatory `O_NOFOLLOW` Enforcement on `openat(257)`

Whenever `fs_read` (bit 2) or `fs_write` (bit 3) is declared and `openat(257)` is invoked:

- The caller MUST pass `O_NOFOLLOW` (`0x20000`, octal `0400000`, decimal `131072`) in `flags` (`args[2]`).
- Missing `O_NOFOLLOW` is rejected both statically by `integration/security-audit-gate/gs_zero_libc_sec_gate.elf` (`openat_fail=0`) and dynamically in the effect planner (`ERR_MISSING_O_NOFOLLOW = -102`).
- In the synthesized BPF program, `openat(257)` is checked against `seccomp_data.args[2]` before returning `SECCOMP_RET_ALLOW`.

## 4. Classic `seccomp-BPF` Program Layout

Each emitted `.bpf` artifact is a flat array of little-endian `struct sock_filter` records (`u16 code, u8 jt, u8 jf, u32 k`):

1. **Architecture Guard (3 insns)**:
   - `LD | W | ABS` `offsetof(seccomp_data, arch)` (`k = 4`)
   - `JMP | JEQ | K` `AUDIT_ARCH_X86_64` (`k = 0xC000003E`, `jt = 1`, `jf = 0`)
   - `RET | K` `SECCOMP_RET_KILL_PROCESS` (`k = 0x80000000`)
2. **Syscall Number Load (1 insn)**:
   - `LD | W | ABS` `offsetof(seccomp_data, nr)` (`k = 0`)
3. **Allowlist Jumps (`N` insns)**:
   - One `JMP | JEQ | K` per unique syscall in sorted ascending `nr` order, jumping forward to the trailing `SECCOMP_RET_ALLOW`.
4. **Fail-Closed Default Kill (1 insn)**:
   - `RET | K` `SECCOMP_RET_KILL_PROCESS` (`k = 0x80000000`)
5. **Allow Return (1 insn)**:
   - `RET | K` `SECCOMP_RET_ALLOW` (`k = 0x7FFF0000`)

Total instruction count for a syscall set of size `N` (without conditional `args[2]` inspection):

$\text{bpf\_insns}(N) = 3 + 1 + N + 1 + 1 = 6 + N$

For `effect(stdin, stdout)` (`syscalls = {0, 1, 60, 231}`, `N = 4`), `bpf_insns = 10` and artifact size is exactly **`80` bytes** (`10 × 8`), matching `selfhost-pure-gs/gates/effect-seccomp/effect_kernel.bpf`.

## 5. Error Codes & Fail-Closed Contract

| Code | Name | Meaning |
|---:|---|---|
| `-101` | `ERR_UNDECLARED_SYSCALL` | Requested syscall `nr` is not covered by the declared `effect_mask` |
| `-102` | `ERR_MISSING_O_NOFOLLOW` | `openat(257)` requested without `O_NOFOLLOW` (`0x20000` / `0400000`) |
| `-103` | `ERR_UNKNOWN_EFFECT` | Declared `effect_mask` contains undefined bits outside `0..255` |

## 6. Verification & Existing Tooling

- Static checker & BPF synthesizer: `scripts/gs-effect-bpf.sh` (`--check`, `--strip`, `--emit-bpf-hex`, `--emit-bpf-bin`).
- Pillar 1B combined kernel gate: `selfhost-pure-gs/gates/effect-seccomp/build_and_test.sh` (verifies `effect_kernel.gs` -> 80-byte `effect_kernel.bpf`, `DET=true`, 5/5 fail-closed static violations).
- Pure-GS effect planner gate: `selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs` + `verify_plan.sh` (verifies positive syscall planning, exact `bpf_insns`, and adversarial negative rejections under `env -i PATH=""` via `gs_env_exec.elf`).
- Zero-libc security audit gate: `integration/security-audit-gate/gs_zero_libc_sec_gate.elf .` (`violations=0`, `sock_fail=0`, `wx_fail=0`, `openat_fail=0`, `o_nofollow=0400000`).
