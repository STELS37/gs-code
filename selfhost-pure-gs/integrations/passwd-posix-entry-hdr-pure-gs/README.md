# passwd-posix-entry-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for POSIX **`/etc/passwd`** 7-field colon-delimited account entries (strictly synthetic test vectors).

## Validated Rules
- ASCII `LF`/`CRLF` framing with optional `#` comments and blank lines; requires `>= 1` account entry; rejects disallowed control bytes (`< 0x20` except `LF`/`CR`, and `DEL`).
- Exactly 6 colons (7 fields): `name:passwd:uid:gid:gecos:home:shell`.
- Username matching `[a-z_][a-z0-9_-]*` (`1..32` chars), with duplicate username rejection.
- `passwd` placeholder strictly in `{x, *, !}`.
- Numeric `uid` and `gid` in `0..65535` (bit-31 safe).
- Printable `gecos` without `:`.
- Non-empty absolute `home` starting with `/` (no `..` traversal).
- Optional (empty) or absolute `shell` starting with `/` (no `..` traversal).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `passwd_posix_entry_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x50574437`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
