# levant-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Levant Nomad template HCL configuration files.

## Checks

- Allowlisted top-level keys & blocks with exact label arity and singleton enforcement:
  - `count` (non-negative integer scalar, singleton)
  - `job` (1 non-empty quoted label, singleton)
  - `group`, `task` (1 non-empty quoted label)
  - `template`, `constraint`, `affinities` (0 labels)
  - `resources`, `meta`, `update` (0 labels, singleton)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown keys/blocks, invalid `count` values, duplicate singleton keys/blocks, wrong label arity, empty labels, unclosed braces, and extra closing braces

## Artifacts

- `levant_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `levant_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x4C564E54`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1280724564)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
