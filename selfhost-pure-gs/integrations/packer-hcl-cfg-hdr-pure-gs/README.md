# packer-hcl-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for HashiCorp Packer `.pkr.hcl` HCL2 configuration files.

## Checks

- Allowlisted top-level blocks with exact label arity:
  - `packer` (0 labels, singleton — duplicates rejected)
  - `variable` (1 non-empty quoted label)
  - `locals` (0 labels)
  - `source` (2 non-empty quoted labels)
  - `build` (0 labels)
  - `data` (2 non-empty quoted labels)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown blocks, duplicate `packer` blocks, wrong label arity, empty labels, assignments instead of blocks, unclosed braces, and extra closing braces

## Artifacts

- `packer_hcl_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `packer_hcl_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x504B5248`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1347113544)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
