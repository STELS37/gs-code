# group-posix-entry-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for POSIX **`/etc/group`** 4-field colon-delimited group table entries (strictly synthetic test vectors).

## Validated Rules
- ASCII `LF`/`CRLF` framing with optional `#` comments and blank lines; requires `>= 1` group entry; rejects disallowed control bytes (`< 0x20` except `LF`/`CR`, and `DEL`).
- Exactly 3 colons (4 fields): `name:passwd:gid:user_list`.
- Group `name` matching `[a-z_][a-z0-9_-]*` (`1..32` chars), with duplicate group name rejection.
- `passwd` placeholder strictly in `{x, *, !}`.
- Numeric `gid` in `0..65535`.
- Empty or comma-separated `user_list` of valid POSIX usernames (`[a-z_][a-z0-9_-]*`, `1..32` chars each), rejecting empty segments (`a,,b`, `,a`, `a,`, `,`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `group_posix_entry_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x47525034`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
