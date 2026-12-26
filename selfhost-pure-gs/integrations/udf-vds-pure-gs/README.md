# ECMA-167 / UDF VRS & AVDP Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security verifier for ECMA-167 / UDF Volume Recognition Sequence (`"BEA01"`, `"NSR02"`/`"NSR03"`, `"TEA01"`) and Anchor Volume Descriptor Pointer (AVDP, tag `2`).

## Artifacts
- `udf_vds_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts, zero external imports).
- `udf_vds_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`16,458 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **VRS framing**: ordered `"BEA01"` (`type=0, version=1`), `"NSR02"` or `"NSR03"` (`type=0, version=1`), `"TEA01"` (`type=0, version=1`) sequence at exact 2048-byte sector spacing (`off0 % 2048 == 0`, `off1 - off0 == 2048`, `off2 - off1 == 2048`).
2. **AVDP & security guards**: `tag_identifier == 2`, `descriptor_version` in `{2, 3}`, exact 8-bit `tag_checksum` (`sum(bytes[0..3] + bytes[5..15]) % 256`), `reserved == 0`, `descriptor_crc_length` in `16..496`, `tag_location >= 256`, non-overlapping `main_vds_extent` and `reserve_vds_extent` (`32768..16777216` bytes, 2048-byte aligned, non-zero sector location, anti-overflow bounds check).

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/udf-vds-pure-gs/udf_vds_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/udf-vds-pure-gs/udf_vds_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1430537777)` (`"UDF1"`).
2-run SHA-256 parity: `12ab100ef948afdf968faae08afcc6c4352b3d956d87f4f1fc4b328bfe90a6ce`.
