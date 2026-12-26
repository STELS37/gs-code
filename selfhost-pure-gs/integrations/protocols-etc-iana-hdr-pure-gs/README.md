# protocols-etc-iana-hdr-pure-gs

Pure-GS zero-libc static ELF64 POSIX `/etc/protocols` IANA protocol table validator.

## Format & Rules
- Entry syntax: `<name> <number> [aliases...] [# comment]`
- Blank lines and `#`-prefixed comment lines (with optional leading whitespace) allowed; optional CRLF (`\r\n`).
- Protocol number: decimal integer in `0..255`.
- Duplicate protocol number rejection (O(1) seen bitmap at `s[2048..2303]`).
- Duplicate protocol name rejection (3-hash + length table at `s[2304..2559]`, up to 64 entries).
- Output magic: `0x50524F54` (`"PROT"` = `1347571540`).

## Deterministic Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/protocols-etc-iana-hdr-pure-gs/protocols_etc_iana_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/protocols-etc-iana-hdr-pure-gs/protocols_etc_iana_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- `ELF_SIZE`: `20682` bytes
- `ELF_SHA256`: `d844ee3c447045b25bd507c3096ec6415b17a8da49909fdc7b4d0f195d27e01c`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test vectors: `44/44 PASS` (20 valid, 24 invalid)
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `7f9932253a9efec16b3c0e192cefb743ea21132335ff811695f27b8673345f2d`

## Region ABI (`8192` i32 words = `32768` B LE)
- `s[0..511]`: input ASCII bytes (max `512` bytes)
- `s[1024..1055]`: parser state
- `s[2048..2303]`: protocol number seen bitmap (`0..255`)
- `s[2304..2559]`: name 3-hash + length tables (max `64` entries)
- `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=1347571540)`
- `s[7944..7987]`: 44 per-check PASS(`1`)/FAIL(`0`) flags
