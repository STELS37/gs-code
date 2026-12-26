# vault-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Vault `vault.hcl` configuration files.

## Checks

- Allowlisted top-level scalar keys: `ui` (bool), `disable_mlock` (bool), `api_addr` (quoted string), `cluster_addr` (quoted string), `log_level` (quoted string)
- Allowlisted top-level block keys: `storage` (label required), `listener` (label required), `telemetry` (label optional), `seal` (label required)
- Duplicate top-level key rejection via bitmask
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown/duplicate keys, missing `=` or `{`, empty strings/labels, unclosed strings/braces, extra closing braces, standalone `/`, and trailing garbage

## Artifacts

- `vault_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `vault_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x564C5448`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1447842888)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
