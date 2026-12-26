# tf-override-hcl-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Terraform `override.tf` / `*_override.tf` HCL2 configuration files.

## Checks

- Allowlisted top-level blocks with exact label arity and singleton enforcement:
  - `terraform` (0 labels, singleton — duplicates rejected)
  - `provider`, `module`, `variable`, `output` (1 non-empty quoted label)
  - `resource`, `data` (2 non-empty quoted labels)
  - `locals` (0 labels)
- Balanced `{ }` brace tracking across nested blocks, strings with `\"` / `\\` escapes, and comments
- `#` and `//` comments (top-level and inside blocks), `LF` and `CRLF` line endings (bare `\r` rejected)
- Rejects empty/comment-only/oversized (`>1024` B) inputs, control bytes (`<0x20` except `\t`, `\n`, `\r`, and `>=0x7f`), unknown blocks, duplicate `terraform` blocks, wrong label arity, empty labels, unclosed braces, and extra closing braces

## Artifacts

- `tf_override_hcl_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `tf_override_hcl_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x54464F56`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1413893974)`)
- Reproducible 2x build parity (`DET=true`): ``
- 2-run stdout parity under `env -i PATH=""` (`struct.pack("<Q", 8192) + b"\x00" * 32768`): ``
