# gost-yaml-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for GOST proxy/tunnel YAML configuration top-level keys.

## Allowlisted Top-Level Keys
- `services`
- `chains`
- `hops`
- `authers`
- `admissions`
- `bypasses`
- `resolvers`
- `hosts`
- `ingresses`
- `routers`
- `sd`
- `log`

## Validation Rules
- `#` line and inline comments supported
- `LF` and `CRLF` line endings supported (bare `CR` rejected)
- Indented child YAML lines allowed (spaces only; tabs rejected)
- Tab (`0x09`), NUL (`0x00`), DEL (`0x7f`), and other control bytes (`< 0x20` except `LF`/`CR`) rejected
- Duplicate top-level key rejection via staged pending bit (`slot 7`) flushed into seen mask (`slot 6`)
- Unknown top-level key, case-mismatch, and missing `:` separator rejection
- Empty/comment-only configs rejected (`hk == 0`)

## Verification
- Magic: `0x474f5354` (`"GOST"`)
- Deterministic cases: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), 2-run SHA-256 parity under `env -i PATH=""`
