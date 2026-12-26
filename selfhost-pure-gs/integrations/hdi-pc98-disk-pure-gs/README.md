# `hdi-pc98-disk-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for **NEC PC-98 Anex86 (`.hdi`)** hard disk image headers.

## Validated Contract
32-byte Little-Endian Anex86 `.hdi` header prefix:
- `0..3`: LE32 `dummy == 0` (bit-31 == 0).
- `4..7`: LE32 `hdd_type` in `{0x00..0x06, 0x10..0x12}`.
- `8..11`: LE32 `header_size` (`>= 4096`, multiple of `512`, bit-31 == 0).
- `12..15`: LE32 `data_size` (`>= 512`, multiple of `bytes_per_sector`, bit-31 == 0).
- `16..19`: LE32 `bytes_per_sector` in `{256, 512, 1024}`.
- `20..23`: LE32 `sectors_per_track` in `[1, 255]`.
- `24..27`: LE32 `heads` in `[1, 255]`.
- `28..31`: LE32 `cylinders` in `[1, 65535]`.
- Overflow-free exact geometry verification via sequential division: `data_size / bps / spt / heads == cylinders`.
- 44/44 self-test vectors (`22` Group A + `22` Group B), strict linear single-use `s:ints`, flat single-level `iterate(...)`, zero recursion, no bit-31 signed `i32` shifts, no `std/` changes.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hdi-pc98-disk-pure-gs/hdi_pc98_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hdi-pc98-disk-pure-gs/hdi_pc98_disk_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Region summary at `s[16000..16006]`: `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x484449` (`"HDI"`).
