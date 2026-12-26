# waypoint-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Waypoint `waypoint.hcl` HCL2 configuration files.

## Checks

- Allowlisted top-level key & blocks with exact label arity and singleton enforcement:
  - `project` (non-empty quoted string scalar, singleton)
  - `app` (1 non-empty quoted label)
  - `build`, `deploy`, `release` (0 labels)
  - `runner`, `labels`, `url` (0 labels, singleton)
  - `variable` (1 non-empty quoted label)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown keys/blocks, duplicate singleton keys/blocks, wrong label arity, empty strings/labels, unclosed braces, and extra closing braces

## Artifacts

- `waypoint_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `waypoint_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x57504E54`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1464880724)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
