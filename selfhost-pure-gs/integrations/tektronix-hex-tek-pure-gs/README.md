# tektronix-hex-tek-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Tektronix Extended Hex (`.tek`) ASCII `%` record streams, nibble checksums, and record-type framing.

## Validated Rules
- Start marker `'%'` (`0x25`) on every line (supports `\n` and `\r\n`).
- Uppercase hex digits only (`0-9`, `A-F`) for count, checksum, `addr_len`, address, and payload.
- 2-digit hex `char_count` counting characters after `'%'` (`>= 6` and exact match to line length).
- Record `type` in `{'6' (data), '8' (termination)}`.
- `addr_len` in `0..8` (`0` encodes 16 hex address digits).
- Even-length hex payload bytes with `char_count >= 6 + eff_addr_len`.
- 2-digit hex `checksum` equals sum of all hex-digit nibble values after `'%'` excluding the 2 checksum digits mod 256.
- Requires terminating `'8'` record and rejects trailing records after termination.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  tektronix_hex_tek_pure_gs_gate.gs tektronix_hex_tek_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```
- `44/44 PASS` (`22` Group A + `22` Group B)
- Summary ABI at `s[16000..16006]`: `(1, 44, 44, 0, 22, 1, 0x54454B)`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
