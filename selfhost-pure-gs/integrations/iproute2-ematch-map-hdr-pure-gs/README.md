# iproute2-ematch-map-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/iproute2/ematch_map` tc extended match tables.

## Scope

- Validates `<id> <name>` entries with `#` comments (full-line and inline), blank lines, and `LF`/`CRLF` line endings.
- `<id>`: unsigned decimal `0..255` (no sign, no leading zeros on multi-digit values).
- `<name>`: length `1..32`, allowed characters `[A-Za-z0-9_.-]`, must not start with `-` or `.`.
- Rejects duplicate IDs and duplicate names (up to 16 entries per document).
- Rejects empty/oversized input (`1..512` B), control bytes (`<32`, `DEL`, bare `CR`), bad token counts, and comment-only documents.

## Error Codes

- `0`: valid
- `1`: empty or oversized (`len == 0` or `len > 512`)
- `2`: control byte, `DEL`, or bare `CR`
- `3`: bad token count (expected 2 tokens)
- `4`: invalid ID
- `5`: invalid name
- `6`: duplicate ID
- `7`: duplicate name
- `8`: no valid entries

## Build & Verify

Compiled deterministically with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iproute2-ematch-map-hdr-pure-gs/iproute2_ematch_map_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iproute2-ematch-map-hdr-pure-gs/iproute2_ematch_map_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- Binary size: `18666` bytes
- ELF SHA-256: `c12d9e513c666c5cf0022569a84f78128c8aa4a5221034d88906f94955bca8eb`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (20 positive, 24 negative), magic `1162691400` (`"EMCH"`)
