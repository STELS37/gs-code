# nmea0183-gps-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for **NMEA-0183** GPS sentence framing, talker/formatter identifiers, printable ASCII payload syntax, and `*HH` XOR checksum verification.

## Scope

Validates ASCII NMEA-0183 sentences (`11..82` bytes including trailing `CR/LF`):

- Leading `'$'` (`0x24`)
- 2-byte uppercase talker ID in `{"GP", "GN", "GL", "GA", "BD"}`
- 3-byte uppercase ASCII sentence formatter (`'A'..'Z'`)
- Printable ASCII payload (`0x20..0x7E`), rejecting nested `'$'` or `'*'`
- Mandatory `'*'` followed by 2 uppercase hex digits (`'0'..'9'`, `'A'..'F'`) matching the bytewise XOR of all bytes strictly between `'$'` and `'*'`
- Trailing `CR/LF` (`0x0D 0x0A`)

## Memory Map (`--geo 16384,0,0 --region-result`)

- `0..127`: raw ASCII sentence buffer
- `1024`: parser error code (`0=OK`, `1..10=reject`)
- `1025`: talker ID code (`1=GP`, `2=GN`, `3=GL`, `4=GA`, `5=BD`, `0=invalid`)
- `1026`: computed XOR checksum
- `1027`: parsed hex checksum
- `1028`: bad payload byte flag
- `4096..4139`: per-test pass flags (`tid 0..43`)
- `4200..4243`: per-test actual values
- `16000..16006`: summary tuple `(all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x4E4D45)`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/nmea0183-gps-hdr-pure-gs/nmea0183_gps_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nmea0183-gps-hdr-pure-gs/nmea0183_gps_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with stdin `struct.pack("<Q", 16384) + bytes(16384 * 4)`. Expected result: `44/44 PASS` (`s[16000]==1`, `s[16001]==44`, `s[16002]==44`, `s[16003]==0`, `s[16004]==22`, `s[16005]==1`, `s[16006]==0x4E4D45`).
