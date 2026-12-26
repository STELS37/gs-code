# GSBF Sandbox Adapter (`tools/gs-auto-seccomp/gs_gsbf_sandbox_adapter.gs`)

Pure-GS, zero-libc launcher and validator consuming framed `GSBF` v1 single-profile bundles emitted by `tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs mode=6 4`.

## Wire Contract (`GSBF` v1, single profile)
- Bytes `0..3`: magic `GSBF` (`71, 83, 66, 70`)
- Bytes `4..7`: `version | (flags << 16)` (`u16 version == 1`)
- Bytes `8..11`: `arch` (`0` = `x86_64`, `1` = `aarch64`)
- Bytes `12..15`: `payload_bytes` (must be `>= 16`, multiple of `8`)
- Bytes `16..19`: `n_insns` (must satisfy `n_insns * 8 == payload_bytes`)
- Bytes `20..63`: reserved (zero-padded)
- Bytes `64..64+payload_bytes-1`: raw cBPF filter instructions; exact EOF required (`total == 64 + payload_bytes`).

## CLI Modes
- `mode=0` (default): self-test header, fail-closed parser, and NIST SHA-256 empty-string vector -> prints `GSBF_ADAPTER_OK` (`rc=0`).
- `mode=1`: validate `GSBF` from `stdin`, emit static zero-libc ELF64 sandbox (`x86_64` for `arch=0`, `AArch64` for `arch=1`) that installs `prctl(PR_SET_NO_NEW_PRIVS, 1)` + `seccomp(SECCOMP_SET_MODE_FILTER, 0, &fprog)` and runs allowed `write(1, "GSBF_SANDBOX_ALLOW_OK\n", 22)` + `exit_group(0)`.
- `mode=2 <nr>`: validate `GSBF` from `stdin`, emit static zero-libc ELF64 sandbox (`x86_64` for `arch=0`, `AArch64` for `arch=1`) that installs the filter and executes `syscall(nr)` (exits `99` only if not killed by `SIGSYS`).
- `mode=3`: preflight validation only (no ELF emission) -> prints `GSBF_VALID_OK` (`rc=0`).
- `mode=4 <target_path>`: validate `GSBF` from `stdin` + fail-closed path/symlink checks (`1..255` B, no control bytes, no `..`, no trailing `/`, opened with `O_RDONLY | O_NOFOLLOW | O_CLOEXEC`, verifies ELF64 LE magic + `e_type in {ET_EXEC, ET_DYN}` + `e_machine` matching `GSBF` `arch`), emit static zero-libc wrapper ELF64 (`x86_64` or `AArch64`) that installs `prctl(PR_SET_NO_NEW_PRIVS, 1)` + `seccomp(SECCOMP_SET_MODE_FILTER, 0, &fprog)` and then executes `execve(target_path, NULL, NULL)` so the payload inherits the filter with zero bypass.
- `mode=5 <target_path> <expected_sha256_hex>`: same strict `GSBF` + path/symlink/ELF64 checks as `mode=4`, plus **immutable constant-memory streaming pure-GS SHA-256 verification** (`64 KiB` chunk buffer, up to **`64 MiB`** max payload) against `expected_sha256_hex` (exactly 64 lowercase hex characters). Embeds the verified 32-byte digest at offset `0x210` inside the emitted static zero-libc wrapper (cBPF starts at `0x230`).

## CLI Integration (`scripts/gs run-sandboxed`)
`scripts/gs run-sandboxed --sha256 <64_lower_hex_sha256> [--mask <effect_mask>] [--strict-dir] <target_path>`
- Rejects symlinks (`-L`), `..` traversal, missing/non-regular files (`rc=52`).
- With `--strict-dir`, verifies the parent directory is neither group-writable (`g+w`) nor world-writable (`o+w`) before emission (`rc=52`).
- Synthesizes a `GSBF` v1 bundle (`mode=6 4 <arch> 0 <mask>`, default `mask=3087`), invokes `gs_gsbf_sandbox_adapter.gs mode=5`, writes the wrapper to a private temp dir cleaned up via `trap`, and executes it under `gs_env_exec.elf` when available.

## TOCTOU & `execveat` Note (`mode=5`)
- The `GSBF` seccomp profiles intentionally **block `execveat`** (`322` on `x86_64`, `281` on `aarch64`) to prevent anonymous/fd-exec escapes (`memfd_create` + `execveat`).
- Because `execveat(..., AT_EMPTY_PATH)` is blocked by design without weakening the seccomp policy, `mode=5` performs emission-time binding: it opens `target_path` once with `O_RDONLY | O_NOFOLLOW | O_CLOEXEC`, validates ELF64 headers and computes SHA-256 over the full file stream from that single file descriptor, rejects any mismatch or size overflow (`> 1 MiB`) with `rc=52`, and embeds the verified 32-byte digest at `0x210`.
- For strict runtime TOCTOU elimination against a concurrent root/same-UID writer between wrapper emission and `execve(target_path)`, deploy the target payload on a read-only/immutable directory or mount (`ro` / `fs-verity` / `0555` owned by a separate UID).

## Exit Codes
- `0`: success
- `52`: fail-closed rejection (empty input, truncated header, bad magic, bad version/`arch`, arch mismatch on `mode=1`/`mode=2`/`mode=4`/`mode=5`, `payload_bytes != n_insns * 8`, truncated payload, trailing extra bytes, invalid/traversal/symlink/non-ELF `target_path`, missing/invalid/non-lowercase/wrong-length `expected_sha256_hex`, SHA-256 mismatch, payload `> 1 MiB`, or unknown mode)
- `53`: kernel refused `prctl(PR_SET_NO_NEW_PRIVS)` or `seccomp(SECCOMP_SET_MODE_FILTER)` inside generated sandbox
- `54`: `execve(target_path, NULL, NULL)` failed inside generated `mode=4`/`mode=5` wrapper
- `SIGSYS` (`31`): denied syscall trapped by kernel seccomp filter

## Integration Pattern for `gsd` and CLI Utilities
1. Generate profile bundle (`arch=0` for `x86_64`, `arch=1` for `aarch64`; `deny=0` for `SIGSYS`/`KILL_PROCESS`, `deny=1` for `EPERM`):
   `pipe.elf 6 4 0 0 <effect_mask> > profile.gsbf`
2. Preflight verify (optional):
   `adapter.elf 3 < profile.gsbf`
3. Emit SHA-256-verified sandboxed launcher:
   `adapter.elf 5 /path/to/payload <64_lower_hex_sha256> < profile.gsbf > wrap.elf && chmod +x wrap.elf`
