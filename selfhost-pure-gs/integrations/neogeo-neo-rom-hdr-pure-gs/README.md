# neogeo-neo-rom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for SNK Neo Geo `.neo` ROM container header descriptors (`>= 128` B, `"NEO\x01"`).

## Coverage

- Header descriptor (`>= 128` B, little-endian): exact `"NEO\x01"` magic, LE32 `P_size`/`S_size`/`M_size`/`V1_size`/`V2_size`/`C_size` (bit-31 guarded, at least one non-zero), LE32 `year` in `[1990, 2026]`, LE32 `genre` in `[0, 15]`, LE32 `screenshot` (bit-31 guarded), LE32 `ngh > 0`, strict NUL-padded printable ASCII `name` (33 B, `44..76`) and `manufacturer` (17 B, `77..93`).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, no reserved keyword `record`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/neogeo-neo-rom-hdr-pure-gs/neogeo_neo_rom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/neogeo-neo-rom-hdr-pure-gs/neogeo_neo_rom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4E454F31)`.
