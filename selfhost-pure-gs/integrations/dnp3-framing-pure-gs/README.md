# dnp3-framing-pure-gs

Standalone deterministic Pure-GS zero-libc IEEE 1815 DNP3 data-link, CRC-16/DNP, transport header, and application-layer read-only security verifier gate.

## Artifacts

- `dnp3_framing_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `dnp3_framing_pure_gs_gate.elf` — deterministic static ELF64 gate (`49994` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **Data-link layer**: exact `0x05 0x64` start bytes, `5 <= LEN <= 255`, primary/secondary `CTRL` function code allowlist, real reflected CRC-16/DNP (`poly=0xA6BC`, xorout `0xFFFF`, LE) on the 8-byte header and every `<= 16`-byte user data chunk, exact total frame length check (truncation and trailing garbage rejected), strict-mode broadcast/reserved address guard (`0xFFFC..0xFFFF`).
- **Transport & application guards**: `FIN`/`FIR`/`SEQ` (`0..63`) extraction, application FC allowlist (`0x01..0x06`, `0x0D`, `0x0E`, `0x81`, `0x82`), and `ro_mode=1` policy blocking write/control FCs (`0x02..0x06`, `0x0D`, `0x0E`).

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dnp3-framing-pure-gs/dnp3_framing_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dnp3-framing-pure-gs/dnp3_framing_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `49994` bytes
- ELF64 SHA-256: `3385dd97bee71587a26211e36ca16b5e7685128e78aa6c39a341befb9467d8ed`
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `b306f6dc6b85a53d2f3cab8be5e18de462dd9c1c083cc53b2a17fc90f724cc8e`
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1145983027)` (magic `0x444e5033` = `DNP3`)
