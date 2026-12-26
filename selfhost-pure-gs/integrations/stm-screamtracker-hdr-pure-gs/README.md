# Scream Tracker 2 (.stm) Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for Scream Tracker 2 (`.stm`) 48-byte headers, 31 × 32-byte instrument descriptors, and 128-byte order tables (`selfhost-pure-gs/integrations/stm-screamtracker-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts.
- **Header framing (`1168` B)**: `buf_len >= 1168` (`48 + 31*32 + 128`), 20-byte printable ASCII/NUL title, exact 8-byte tracker ID `"!Scream!"` at `20..27`, byte `28 == 0x1A`, byte `29 == 2` (module), `ver_major == 2`, `ver_minor <= 21`, `inittempo >= 1`, `numpat <= 64`, `global_vol <= 64`.
- **Instrument & Order guards**: validates all 31 instrument descriptors (`vol <= 64`, `loopbeg <= looplen` when `looplen > 0`, `c2spd == 0` or `c2spd >= 1000`) and all 128 order entries (`< numpat` or sentinel `99`/`255`).
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stm-screamtracker-hdr-pure-gs/stm_screamtracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stm-screamtracker-hdr-pure-gs/stm_screamtracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=559113074)` (`"!Scr"`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `stm_screamtracker_hdr_pure_gs_gate.elf`: `18666` B, SHA-256 `db27e5ac9b5f7a3aafde7f0e8a343321a1955789f973906c66313e4fb89e24ff`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `5264ca977abb26f58902ebde00b3e8343d2172c3d83477847b6c032325cd2bab`
