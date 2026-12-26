# CRC & Checksum Suite (CRC-32 IEEE/CRC-32C, CRC-16 XMODEM/Modbus, Adler-32, Fletcher-32) Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc subsystem implementing:

1. **CRC-32 IEEE** (`0xEDB88320`, `"123456789"` = `0xCBF43926`)
2. **CRC-32C Castagnoli** (`0x82F63B78`, `"123456789"` = `0xE3069283`)
3. **CRC-16/XMODEM (CCITT)** (`0x1021`, `"123456789"` = `0x31C3`)
4. **CRC-16/IBM-Modbus** (`0xA001`, `"123456789"` = `0x4B37`)
5. **Adler-32** (`mod 65521`, `"123456789"` = `0x091E01DE`)
6. **Fletcher-32** (`mod 65535`, 16-bit LE words, zero-padded odd last byte)

Includes streaming/chunked equivalence (`chunk1 + chunk2 == full`), single-bit flip and length-extension tamper checks, unified guarded dispatcher (`algo_id 1..6`, rejecting `mlen < 0`, `mlen > 256`, invalid `algo_id`), and constant-time comparison (`ct_eq_words`).

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/crc-checksum-pure-gs/crc_checksum_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/crc-checksum-pure-gs/crc_checksum_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runtime ABI:
- `stdin`: `struct.pack("<Q", 8192) + bytes(32768)`
- `stdout`: `32768` bytes (`s[0..8191]` as little-endian `i32`)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, crc32_ok, crc16_ok, sum32_ok, magic=0x43524353)`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`

## Verification

- `42/42 PASS` under `env -i PATH=""`
- `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Zero `.sh`/`.py`/`.mjs`/`.c` added or modified.
