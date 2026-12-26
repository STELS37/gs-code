# iproute2-rt-dsfield-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/iproute2/rt_dsfield` DiffServ DSCP tables.

## Scope

- Validates `<hex_or_dec_id> <name>` entries with `#` comments (full-line and inline), blank lines, and `LF`/`CRLF` line endings.
- `<id>`: hexadecimal `0x00..0xFF` / `0X00..0XFF` (1–2 hex digits) or unsigned decimal `0..255` (no leading zeros on multi-digit values).
- `<name>`: length `1..32`, allowed characters `[A-Za-z0-9_.-]`, must not start with `-` or `.`.
- Rejects duplicate DSfield IDs (including hex/decimal equivalents such as `0x10` and `16`) and duplicate names (up to 16 entries per document).
- Rejects empty/oversized input (`1..512` B), control bytes (`<32`, `DEL`, bare `CR`), bad token counts, and comment-only documents.

## Error Codes

- `0`: valid
- `1`: empty or oversized (`len == 0` or `len > 512`)
- `2`: control byte, `DEL`, or bare `CR`
- `3`: bad token count (expected 2 tokens)
- `4`: invalid DSfield ID (malformed hex, leading zero decimal, or out of range)
- `5`: invalid name
- `6`: duplicate DSfield ID
- `7`: duplicate name
- `8`: no valid entries

## Build & Verify

Compiled deterministically with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iproute2-rt-dsfield-hdr-pure-gs/iproute2_rt_dsfield_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iproute2-rt-dsfield-hdr-pure-gs/iproute2_rt_dsfield_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- Binary size: `20314` bytes
- ELF SHA-256: `fe99facef6d9dcffa47b9c52700174ef792832cd145848a55fa546dd7a18127a`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (20 positive, 24 negative), magic `1381254227` (`"RTDS"`)
