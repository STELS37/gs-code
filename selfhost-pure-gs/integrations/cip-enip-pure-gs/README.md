# cip-enip-pure-gs

Standalone deterministic Pure-GS zero-libc ODVA EtherNet/IP encapsulation, Common Packet Format (CPF) item TLV walker, and CIP `ro_mode=1` security verifier gate. Does not modify `std/`.

## Artifacts

- `cip_enip_pure_gs_gate.gs` — strict linear `s:ints` Pure-GS source (no recursion, no nested `iterate`, no multi-use linear bindings, zero signed bit-31 shifts).
- `cip_enip_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`15722` B, SHA-256 `e3dd0c1b248780ffa06b0420c841f443cc370f577ffaea659282885afad7821f`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for `cip_enip_pure_gs_gate.gs`, `cip_enip_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Coverage (42/42 Checks)

- Encapsulation header (24 bytes): command allowlist (`0x0001`, `0x0004`, `0x0063`, `0x0064`, `0x0065`, `0x0066`, `0x006F`, `0x0070`), `length <= 4096` anti-DoS cap, exact `24 + length == buf_len`, `options == 0`.
- `RegisterSession` (`0x0065`): rejects non-zero `session_handle`, enforces `length == 4`, `protocol_version == 1`, `flags == 0`.
- CPF item TLV walker (`SendRRData`/`SendUnitData`): `item_count <= 8`, item `type_id` allowlist (`0x0000` NullAddr, `0x00A1` ConnectedAddr, `0x00B1` ConnectedData, `0x00B2` UnconnectedData), exact sum of `4 + item_len`.
- `ro_mode=1` CIP service guard: rejects write/control services (`0x4D` WriteTag, `0x4E` ReadModifyWrite, `0x02` SetAttributeAll, `0x10` SetAttributeSingle, and mutating `0x52` MultipleService).

## Verification

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cip-enip-pure-gs/cip_enip_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cip-enip-pure-gs/cip_enip_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

env -i PATH="" ./cip_enip_pure_gs_gate.elf < in.bin > out.bin
```

- Result: `SUMMARY = (1, 42, 42, 0, 1, 1, 1, 1162758480)` (`magic = 0x454E4950 = "ENIP"`), `42/42 PASS`, `FAILS = []`.
- 2-run output SHA-256 parity under `env -i PATH=""`: `0af6c4e5d1436413955f4557fbdb808f8347dda500d124fef2b45d93ab753c90` (`PARITY=true`).
