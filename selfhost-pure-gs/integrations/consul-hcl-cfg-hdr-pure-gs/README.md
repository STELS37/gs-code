# consul-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Consul `consul.hcl` configuration files.

## Checks

- Allowlisted top-level string keys: `datacenter`, `data_dir`, `bind_addr`, `client_addr`, `log_level`
- Allowlisted top-level boolean keys: `server`, `bootstrap`
- Allowlisted top-level block keys: `ports`, `ui_config`, `connect`, `telemetry`, `tls`
- Duplicate top-level key rejection via bitmask (bits `0..11`)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown/duplicate keys, missing `=` or `{`, empty strings, unclosed strings/braces, extra closing braces, standalone `/`, and trailing garbage

## Artifacts

- `consul_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `consul_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x434E534C`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1129206604)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
