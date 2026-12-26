# c37118-pmu-pure-gs

Standalone deterministic Pure-GS zero-libc IEEE C37.118.2 Synchrophasor/PMU frame parser and security verifier gate.

## Artifacts

- `c37118_pmu_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `c37118_pmu_pure_gs_gate.elf` — deterministic static ELF64 gate (`43546` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **Framing & CRC**: exact `SYNC[0] == 0xAA`, reserved bit 7 check, frame types `0..5` (Data, Header, Cfg1, Cfg2, Cmd, Cfg3), versions `1`/`2`, `16 <= FRAMESIZE <= 65535` matching buffer length exactly, real non-reflected CRC-16-CCITT (`poly=0x1021`, init `0xFFFF`) over `framesize - 2` bytes matching trailing BE16 `CHK`.
- **Security guards**: `IDCODE != 0`, `FRACSEC` time-quality reserved/leap/TQ code (`12..14` rejected), CMD allowlist (`1` TurnOff, `2` TurnOn, `3` SendHdr, `4` SendCfg1, `5` SendCfg2, `6` SendCfg3), `ro_mode=1` blocking state-mutating commands (`1`, `2`), truncation/trailing-garbage/bad-CRC rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/c37118-pmu-pure-gs/c37118_pmu_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/c37118-pmu-pure-gs/c37118_pmu_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `43546` bytes
- ELF64 SHA-256: `bd3f28a5668560078f9d5fb5161957b93af72f14e83171e08d5febe73e365e3e`
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `b2397fdbcf789518bb3b6a07bffce1309f8500bd34d917b2fd2a850503a7ae3f`
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1347245362)` (magic `0x504d5532` = `PMU2`)
