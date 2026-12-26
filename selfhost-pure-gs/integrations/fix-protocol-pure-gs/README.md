# fix-protocol-pure-gs

Standalone deterministic Pure-GS zero-libc FIX 4.2 / 4.4 protocol parser and security verifier gate.

## Artifacts

- `fix_protocol_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `fix_protocol_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **FIX framing**: mandatory exact order of first 3 tags (`8=FIX.4.2\x01` or `8=FIX.4.4\x01`, `9=<digits>\x01` without leading zeros matching exact byte distance up to `10=`, `35=<MsgType>\x01`), exact trailing `10=<3 digits>\x01` matching `sum(bytes) % 256`, truncation and trailing-garbage rejection.
- **Security guards**: `MsgType` allowlist (`0`, `1`, `2`, `4`, `5`, `A`, `D`, `8`), strict duplicate tag rejection (`strict_dup=1`), empty value rejection, control byte (`<0x20` except SOH delimiter, plus `0x7F`) smuggling rejection, tag count cap (`<= 32`), `BodyLength <= 4096`.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fix-protocol-pure-gs/fix_protocol_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fix-protocol-pure-gs/fix_protocol_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1179211828)` (magic `0x46495834` = `FIX4`)
