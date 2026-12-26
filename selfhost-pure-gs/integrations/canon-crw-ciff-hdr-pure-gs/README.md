# `canon-crw-ciff-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for Canon CIFF (`.CRW`) Camera Image File Format `"HEAPCCDR"` headers and root heap directory table bounds.

## Validated Rules
- Buffer length in `32..512`.
- Byte-order marker at `0x00..0x01`: `"II"` (little-endian) or `"MM"` (big-endian).
- 4-byte `header_length` at `0x02..0x05`: no bit-31 overflow, `26 <= header_length < buf_len`.
- 8-byte signature at `0x06..0x0D`: exact `"HEAPCCDR"`.
- 4-byte `version` at `0x0E..0x11`: `0x00010002` or `0x00010003`.
- 8-byte reserved/unused area at `0x12..0x19`.
- Root directory pointer at tail `buf_len - 4`: no bit-31 overflow, `header_length <= dir_offset < buf_len - 4`.
- 2-byte `entry_count` at `dir_offset`: `dir_offset + 2 + entry_count * 10 <= buf_len`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/canon-crw-ciff-hdr-pure-gs/canon_crw_ciff_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/canon-crw-ciff-hdr-pure-gs/canon_crw_ciff_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Summary
- `44/44 PASS` (`g=(16,14,14)`, `first_fail=-1`, `magic=0x43494646` `"CIFF"`).
- Static zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- ELF64 SHA-256: ``
- 2-run runtime parity stdout SHA-256 (`env -i PATH=""`): ``
