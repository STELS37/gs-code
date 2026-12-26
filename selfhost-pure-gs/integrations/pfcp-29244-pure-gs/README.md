# pfcp-29244-pure-gs

Autonomous deterministic Pure-GS zero-libc 3GPP TS 29.244 PFCP (5G Core N4) header, IE TLV framing, and anti-DoS security verifier gate.

## Scope & Guarantees

- **Strict linear `s:ints`**: single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero recursion, single flat `iterate(harness_tick, 800, s1)` state machine (zero nested `iterate`), zero signed i32 bit-31 shifts, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **Header Framing (`8/16` B)**:
  - `Version == 1`, spare bits (`bits 4..3`) `== 0`, trailing spare byte `== 0` when `MP == 0`.
  - `MessageType` allowlist: Node (`1/2` Heartbeat, `5/6` AssocSetup, `9/10` AssocRelease; require `S == 0 && MP == 0 && FO == 0`) and Session (`50/51` SessionEst, `52/53` SessionMod, `54/55` SessionDel; require `S == 1`).
  - Exact `4 + MessageLength == buf_len`, `MessageLength >= 4` (`>= 12` when `S == 1`), `8 <= buf_len <= 1500` (rejects truncation, trailing garbage, and oversized frames).
- **IE TLV & Security Guards**:
  - `BE16` `ie_type` and `ie_len`, exact sum matching body length.
  - Enterprise bit (`E == 1`, `ie_type >= 32768`) requires `ie_len >= 2` for the 2-byte `EnterpriseID`.
  - IE count anti-DoS cap `<= 16`.
  - Rejects duplicate critical IEs: `Cause` (`19`), `F-SEID` (`57`), `NodeID` (`60`).
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pfcp-29244-pure-gs/pfcp_29244_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pfcp-29244-pure-gs/pfcp_29244_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
cd selfhost-pure-gs/integrations/pfcp-29244-pure-gs && sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1346782032)` (`"PFCP"`).
- `s[7944..7985]`: per-check pass flags (`42/42`).
