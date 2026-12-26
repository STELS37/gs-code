# iec61850-goose-pure-gs

Autonomous deterministic Pure-GS zero-libc IEC 61850-8-1 GOOSE header, BER `goosePdu` (`0x61`), and substation security verifier gate.

## Scope & Guarantees

- **Strict linear `s:ints`**: single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero recursion, single flat `iterate(harness_tick, 1400, s1)` state machine (zero nested `iterate`), zero signed i32 bit-31 shifts, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **8-byte GOOSE Header Framing**:
  - `APPID` in GOOSE range (`0x0000..0x3FFF`).
  - `Length` in `8..1500` with exact match against buffer size (rejects truncation and trailing bytes).
  - Strict mode: `Reserved1 == 0 && Reserved2 == 0`.
- **BER `goosePdu` (`0x61`) & Security Guards**:
  - Outer tag `0x61` with canonical DER/BER length (`< 128`, `0x81 >= 128`, `0x82 >= 256`; rejects indefinite `0x80` and unsupported `>= 0x83`).
  - Exact outer PDU boundary match.
  - Strict ascending tag order and duplicate rejection across `0x80..0x8A` and optional `0xAB` (`allData`).
  - Required critical tags: `gocbRef` (`0x80`), `timeAllowedToLive` (`0x81`, `> 0`), `datSet` (`0x82`), `stNum` (`0x85`), `sqNum` (`0x86`), `simulation` (`0x87`, strict reject `1`), `confRev` (`0x88`), `ndsCom` (`0x89`, valid bool `0/1`), `numDatSetEntries` (`0x8A`, `<= 32` anti-DoS cap).
  - `stNum`/`sqNum` monotonicity and anti-replay guard (`st < prev_st`, `st == prev_st && sq <= prev_sq`, and `st > prev_st && sq != 0` rejected).
- **Zero-libc deterministic ELF64**: compiled via `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iec61850-goose-pure-gs/iec61850_goose_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iec61850-goose-pure-gs/iec61850_goose_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
cd selfhost-pure-gs/integrations/iec61850-goose-pure-gs && sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1196379973)` (`"GOSE"`).
- `s[7944..7985]`: per-check pass flags (`42/42`).
