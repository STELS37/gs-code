# nomad-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Nomad `nomad.hcl` configuration files.

## Checks

- Allowlisted top-level scalar keys (non-empty quoted strings): `datacenter`, `data_dir`, `bind_addr`, `name`, `region`, `log_level`
- Allowlisted top-level block keys: `server`, `client`, `consul`, `vault`, `telemetry`, `ports`
- Duplicate top-level key rejection via bitmask (bits `0..11`)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown/duplicate keys, missing `=` or `{`, empty strings, unclosed strings/braces, extra closing braces, standalone `/`, and trailing garbage

## Artifacts

- `nomad_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `nomad_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x4E4D4144`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1313685828)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
