# snmpv3-usm-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 3412 SNMPv3 message header and RFC 3414 User-based Security Model (`USM`) parser and security verifier: strict canonical BER/DER TLV framing, `msgVersion=3` anti-downgrade guard, `msgFlags` auth/priv policy enforcement, and `EngineID`/`EngineBoots`/`EngineTime` timeliness window anti-replay verification.

No `std/` files, `src/selfhost/`, or existing `.sh`/`.py`/`.mjs`/`.c` files are modified. Built with strict single-use linear `s:ints` and pure `iterate(...)` loops (no recursion, no linear binding reuse).

## Files

- `snmpv3_usm_pure_gs_gate.gs` — Pure-GS BER/DER parser, RFC 3412/3414 verifier, and 42-check deterministic gate.
- `snmpv3_usm_pure_gs_gate.elf` — Compiled deterministic zero-libc ELF64 binary.
- `SHA256SUMS` — SHA-256 checksums for `README.md`, `snmpv3_usm_pure_gs_gate.elf`, and `snmpv3_usm_pure_gs_gate.gs`.

## Build

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/snmpv3-usm-pure-gs/snmpv3_usm_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/snmpv3-usm-pure-gs/snmpv3_usm_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- **ELF64 size:** `25626` bytes
- **ELF64 SHA-256:** `033b1edd5fca0242a40f836900d8b39dd45f348bf9a84bb588e287037cded5c3`
- **Determinism:** `DET=true` (`75 ms` / `81 ms`, identical SHA-256 across 2 independent compilations)
- **Zero-libc:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- **Runtime environment:** `env -i PATH=""`
- **Checks:** `42/42 PASS` (`FAILS: []`)
- **2-run output parity:** `OUT_SIZE=32768`, `OUT1=OUT2=ab46e0ab3f5c8cf0758981197c4be8309bfde65a3a8ff55c1c6fce3c51f6988a`
- **Summary word tuple:** `(1, 42, 42, 0, 1, 1, 1, 1397640531)` (`magic = 0x534E4D53 = "SNMS"`)

## Coverage

- **Positive checks (1–10):** `authNoPriv`, `authPriv`, `authPriv|reportable`, `msgMaxSize` bounds (`484`, `65507`), `EngineID` bounds (`5`, `32`), `EngineTime` timeliness boundaries (`+150s`, `-150s`), forward `EngineBoots` advance.
- **BER/DER framing & truncation guards (11–18):** outer tag validation, indefinite length (`0x80`) reject, non-canonical long-form length reject, truncation reject, trailing bytes reject (outer and inner `UsmSecurityParameters`), missing `msgData` reject, invalid `msgGlobalData` tag reject.
- **RFC 3412 policy guards (19–28):** SNMPv1/v2c/unknown version downgrade reject (`version != 3`), `msgMaxSize` bounds (`483`, `65508`), `noAuthNoPriv` reject (`0x00`, `0x04`), `privWithoutAuth` reject (`0x02`), reserved flag bits reject (`0x0B`), non-USM `msgSecurityModel` reject.
- **RFC 3414 USM anti-replay & parameter guards (29–42):** `EngineID` length bounds (`4`, `33`), `EngineBoots` rollback and latch (`2147483647`) reject, `EngineTime` stale (`-151s`), future (`+151s`), and latch reject, `msgUserName` empty/oversized/control/NUL reject, short `authParams` (`< 12`) reject, invalid `privParams` (`!= 8`) reject.

## Region ABI (`8192` `i32` words / `32768` bytes LE)

- `s[0..511]`: packet bytes (1 byte per word, masked `& 255`).
- `s[1024..1051]`: parser/validator state and error code (`s[1024]`: `0`=OK, `1`=BER tag, `2`=BER len/trunc, `3`=trailing, `4`=version, `5`=max_size, `6`=msgFlags, `7`=secModel, `8`=EngineID, `9`=EngineBoots, `10`=EngineTime, `11`=userName, `12`=authParams, `13`=privParams, `14`=int range, `15`=msgData).
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397640531)`.
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`.
