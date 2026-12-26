# modbus-tcp-pure-gs

Standalone deterministic Pure-GS zero-libc Modbus/TCP MBAP + PDU parser and security verifier gate.

## Artifacts

- `modbus_tcp_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `modbus_tcp_pure_gs_gate.elf` — deterministic static ELF64 gate (`48634` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **MBAP framing**: `protocol_id == 0x0000`, `2 <= length <= 254`, exact buffer match `6 + length` (rejects truncation and trailing garbage), minimum 8-byte ADU check.
- **PDU & security guards**: FC allowlist (`0x01..0x06`, `0x0F`, `0x10`) and exception responses (`0x80|fc` with exception code `0x01..0x0B`), coil quantity `1..2000`, register read quantity `1..125`, write-multiple-registers quantity `1..123`, single-coil value `0x0000`/`0xFF00`, exact `byte_count` match, and read-only policy mode rejecting write FCs (`0x05/0x06/0x0F/0x10`).

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/modbus-tcp-pure-gs/modbus_tcp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/modbus-tcp-pure-gs/modbus_tcp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `48634` bytes
- ELF64 SHA-256: `c48c10a72adcf4b3b2f16f1f1af8062bea8c53735777cb803e483df9e8b63f18`
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `e26a90ada7d1e96ea462715a07fee40916a2a524cfec2bdd4d3e4cb33fdc6b48`
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1296124994)` (magic `0x4d425442` = `MBTB`)
