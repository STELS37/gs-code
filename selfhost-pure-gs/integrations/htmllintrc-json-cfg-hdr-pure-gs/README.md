# htmllintrc-json-cfg-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for `.htmllintrc` JSON configuration files.

## Validated Schema
- Strict root JSON object with `>= 1` key, balanced `{}`/`[]`, trailing-comma rejection, and control-byte (`< 0x20`) rejection.
- Allowlisted top-level keys with 12-bit duplicate-key mask:
  - `indent-style`: `"spaces"` | `"tabs"` | `"nonmixed"`
  - `indent-width`: integer `1..16` or `false`
  - `attr-quote-style`: `"double"` | `"single"` | `"quoted"` or `false`
  - `attr-bans`, `tag-bans`: array of non-empty strings
  - `id-class-style`: `"lowercase"` | `"underscore"` | `"dash"` | `"bem"` or `false`
  - `line-end-style`: `"lf"` | `"crlf"` | `"cr"` or `false`
  - `maxerr`: integer `1..1000` or `false`
  - `spec-char-escape`, `title-no-dup`, `doctype-first`: boolean
  - `img-req-alt`: boolean or `"allownull"`

## Artifacts
- `htmllintrc_json_cfg_hdr_pure_gs_gate.gs`: Pure-GS S1 source
- `htmllintrc_json_cfg_hdr_pure_gs_gate.elf`: deterministic static zero-libc ELF64 binary (`76282` B, sha256 `7e1881a7896a0eee791bccb8bde70a9ff0c680eebfb05b2a6308499f77f8c375`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `htmllintrc_json_cfg_hdr_pure_gs_gate.gs`, and `htmllintrc_json_cfg_hdr_pure_gs_gate.elf`

## Self-Test
48 deterministic vectors (20 valid, 28 invalid) compiled via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
