# sentinel-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Sentinel `sentinel.hcl` policy-as-code HCL configuration files.

## Checks

- Allowlisted top-level keys & blocks with exact label arity and singleton enforcement:
  - `enforcement_level` (quoted enum scalar: `advisory`, `soft-mandatory`, or `hard-mandatory`, singleton)
  - `source` (non-empty quoted string scalar, singleton)
  - `policy`, `module` (1 non-empty quoted label)
  - `test`, `sentinel`, `params` (0 labels, singleton)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown keys/blocks, invalid `enforcement_level` values, duplicate singleton keys/blocks, wrong label arity, empty strings/labels, unclosed braces, and extra closing braces

## Artifacts

- `sentinel_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `sentinel_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x534E544C`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1397642316)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
