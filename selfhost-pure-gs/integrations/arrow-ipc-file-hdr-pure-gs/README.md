# arrow-ipc-file-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for the Apache Arrow IPC File / Feather v2 format (`"ARROW1\x00\x00"` leading & `"ARROW1"` trailing magic, LE32 `footer_len` bounds, and `0xFFFFFFFF` encapsulated message framing to EOS).

Complementary to `arrow-ipc-pure-gs/` (which validates the Arrow IPC streaming encapsulated message format without file magic/footer).

## Validated Rules
- Minimum length `buf_len >= 26`.
- Exact 8-byte leading header `"ARROW1\x00\x00"` (6-byte magic + 2-byte zero pad).
- Exact 6-byte trailing magic `"ARROW1"` at `buf_len - 6`.
- LE32 `footer_len` at `buf_len - 10` (bit-31 safe, `footer_len > 0 && footer_len <= buf_len - 18`).
- Flat message stream walk from offset `8` to `eos_off = buf_len - 10 - footer_len`:
  - `0xFFFFFFFF` continuation marker.
  - LE32 `meta_len` (bit-31 safe, 8-byte aligned for non-EOS messages, in-bounds within `eos_off`).
  - Exact `0xFFFFFFFF 0x00000000` EOS marker ending at `eos_off`.

## Files
- `arrow_ipc_file_hdr_pure_gs_gate.gs` — Pure-GS S1 validator & 44-vector self-test gate.
- `arrow_ipc_file_hdr_pure_gs_gate.elf` — Deterministically compiled static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/arrow-ipc-file-hdr-pure-gs/arrow_ipc_file_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/arrow-ipc-file-hdr-pure-gs/arrow_ipc_file_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Runtime ABI: stdin is `u64le(8192)` + `32768` zero bytes; stdout is `32768` bytes (`8192 x int32le`).
- `slot[0]` = `0x41524632` (`"ARF2"`)
- `slot[1]` = `PASS` (44)
- `slot[2]` = `FAIL` (0)
- `slot[3]` = `TOTAL` (44)
- `slot[4]` = `ALL_OK` (1)
- `slot[300..343]` = per-vector pass flags (sum = 44)
