# CANopen CiA 301 SDO Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security verifier for CANopen CiA 301 SDO frames (`RxSDO` `0x601..0x67F`, `TxSDO` `0x581..0x5FF`).

## Scope
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts).
- Framing & COB-ID: exact 8-byte SDO payload, valid `node_id` (`1..127`), `RxSDO` (`0x600 + node`) vs `TxSDO` (`0x580 + node`), rejects reserved/out-of-range COB-IDs and wrong frame lengths.
- Specifiers & Security guards: `CCS` allowlist (`0..4`), `SCS` allowlist (`0..4`), reserved bit validation, `e`/`s`/`n` consistency in initiate transfers, `c==0 && n!=0` rejection in segmented transfers, toggle bit alternation check across segmented transfers, `index != 0x0000` and non-zero abort code in strict mode, `ro_mode=1` blocking download/write `CCS` (`0`, `1`).
- Self-test gate: `44/44` deterministic checks (`summary` magic `1128353359` / `0x43414E4F` `"CANO"` at `s[7936..7943]`, per-check flags at `s[7944..7987]`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/canopen-sdo-pure-gs/canopen_sdo_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/canopen-sdo-pure-gs/canopen_sdo_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

sha256sum -c SHA256SUMS
```

## Verification Summary
- ELF64 size: `21626` B
- ELF64 SHA-256: `d0dfdc3d32e28a9f57e320415007306d9ac2c197237f9bbfb5580956e72652e6`
- Deterministic 2-run compile parity: `True`
- `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""`: `44/44 PASS`, `FAILS: []`
- 2-run output SHA-256 parity: `b4e7546ca6b70ea1fc18d825fec4c15a40db8fd955b3a746c5d54839736414ad`
- Summary tuple: `(1, 44, 44, 0, 1, 1, 1, 1128353359)`
