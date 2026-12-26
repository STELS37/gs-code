# Pure-GS Stanford PLY 3D Mesh Header Security Verifier (`ply-3d-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for Stanford PLY 3D Mesh ASCII headers (`ply_3d_hdr_pure_gs_gate.{gs,elf}`).

## Invariants
- Strictly linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c`.
- Exact line 1 `"ply"`, line 2 `"format <ascii|binary_little_endian|binary_big_endian> 1.0"`.
- Strict LF (`\n`) or CRLF (`\r\n`) line endings; rejects bare CR, NUL, control bytes (`< 32`), and non-ASCII (`>= 127`).
- Mandatory `"end_header"` before EOF; line count cap `<= 64`.
- Rejects duplicate `"format"`, unknown directives, extra tokens on `"ply"` / `"end_header"`.
- `"element <name> <count>"`: at least 1 element before `"end_header"`, strict non-negative decimal count `0 <= count <= 1000000` (anti-bomb cap).
- `"property <type> <name>"` & `"property list <count_type> <item_type> <name>"`: strict scalar allowlist (`char`, `uchar`, `short`, `ushort`, `int`, `uint`, `float`, `double`, `int8`, `uint8`, `int16`, `uint16`, `int32`, `uint32`, `float32`, `float64`), integer-only list `count_type`, rejects orphan properties before any `"element"`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ply-3d-hdr-pure-gs/ply_3d_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ply-3d-hdr-pure-gs/ply_3d_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Summary
- `ply_3d_hdr_pure_gs_gate.elf`: 36,810 B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- `42/42 PASS` (14 valid headers + 14 framing/control/format rejections + 14 element/property/anti-bomb rejections) under `env -i PATH=""`.
- 2-run SHA-256 parity: `93220917f0f9c065ac280f4338bbcb86320f09dc89277efaa67aa801fd1b40fb`.
