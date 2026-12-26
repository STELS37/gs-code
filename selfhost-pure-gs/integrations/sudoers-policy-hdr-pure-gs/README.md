# sudoers-policy-hdr-pure-gs

Pure-GS zero-libc static ELF64 syntax validator gate for Linux/POSIX **`/etc/sudoers`** policy files (strictly synthetic test vectors).

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#` comments; requires `>= 1` directive (`Defaults`, alias, or rule).
- Rejects empty input, disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `>= 0x7f`), and comments-only files.
- Validates `#include` / `#includedir` directives: rejects missing paths and `..` path traversal.
- Supports `Defaults` flags (`flag`, `!flag`, `key=value`, comma-separated), rejecting empty `Defaults`, bare `!`, empty values, or `..` traversal.
- Supports `User_Alias`, `Runas_Alias`, `Host_Alias`, and `Cmnd_Alias` with uppercase names `[A-Z][A-Z0-9_]* = <items>`; rejects lowercase/mixed-case alias names, missing `=`, and empty items.
- Supports rule specs `<user_spec> <host_spec>=(<runas_spec>) [NOPASSWD:|PASSWD:] <cmnd_spec>` with comma-separated commands starting with `/`, `ALL`, or uppercase alias; rejects missing `=`, unclosed/empty `()`, empty command list/trailing comma, unknown tags, and `..` traversal in command paths.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `sudoers_policy_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x5355444f`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
