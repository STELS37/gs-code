# gitmodules-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Git `.gitmodules` INI configuration files.

## Checks Enforced
- ASCII `.gitmodules` with `LF`/`CRLF` line endings (bare `CR` rejected), blank lines, and `#`/`;` comments.
- Requires at least one `[submodule "<name>"]` section with non-empty name free of `..` traversal and control bytes.
- Every section requires safe relative `path` (no leading `/`, no `..`) and `url` matching `https://`, `ssh://`, `git://`, or `git@host:org/repo` (rejecting `file://`, `ext::`, and insecure `http://`).
- Optional keys: `branch` (non-empty), `ignore` in `{none, untracked, dirty, all}`, `shallow` in `{true, false}`.
- Rejects duplicate submodule names (up to 12 tracked via triple `i32`-safe polynomial hash + exact length), duplicate `path`/`url` in a section, missing `path`/`url`, directives before first section, unknown sections/keys, and control bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- ABI: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Magic: `0x474D4F44` (`"GMOD"` = `1196248900`)
- Binary: `gitmodules_ini_hdr_pure_gs_gate.elf` (`201402` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Self-tests: `44/44 PASS` (18 positive, 26 negative)
- 2-run output parity SHA-256 (`env -i PATH=""`): `78624abb7f17a728362749f2eede6b39b66151204426c818b69b98b36c57a4fe`
