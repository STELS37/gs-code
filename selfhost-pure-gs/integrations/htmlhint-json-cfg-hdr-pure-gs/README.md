# htmlhint-json-cfg-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for HTMLHint `.htmlhintrc` JSON configuration files (pivoted from existing `cspell-json-cfg-hdr-pure-gs/`, `textlintrc-json-cfg-hdr-pure-gs/`, and `depcheck-json-cfg-hdr-pure-gs/`).

## Validated Schema
- Strict root JSON object with at least 1 key, trailing-comma rejection, malformed/unclosed JSON rejection, and control-byte (`< 0x20`) rejection.
- Allowlisted top-level keys with 12-bit duplicate-key mask:
  - `tagname-lowercase`, `attr-lowercase`, `attr-value-double-quotes`, `attr-value-not-empty`, `attr-no-duplication`, `doctype-first`, `tag-pair`, `spec-char-escape`, `id-unique`, `src-not-empty`, `title-require`: boolean
  - `id-class-value`: enum string (`underline` | `dash` | `hump`)

## Artifacts
- `.gs`: Pure-GS S1 source
- `.elf`: deterministic static zero-libc ELF64 binary (`gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `.gs`, and `.elf`

## Self-Test
48 deterministic vectors (20 valid, 28 invalid) executed directly inside `main()`, returning the state buffer via `--region-result`.
