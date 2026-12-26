# iproute2-nl-protos-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/iproute2/nl_protos` Netlink protocol tables.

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
  selfhost-pure-gs/integrations/iproute2-nl-protos-hdr-pure-gs/iproute2_nl_protos_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iproute2-nl-protos-hdr-pure-gs/iproute2_nl_protos_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- Binary size: `18618` bytes
- ELF SHA-256: `065fea737f648e34c98fe80cee3970201708d1e52de96f3af2c7cd596f267d74`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (20 positive, 24 negative), magic `1313624146` (`"NLPR"`)
