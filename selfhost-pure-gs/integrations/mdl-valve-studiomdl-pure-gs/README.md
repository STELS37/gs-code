# Valve Source StudioMDL (`.mdl`) Header Guard (`mdl-valve-studiomdl-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Valve Source StudioMDL `.mdl` headers (`GS-CODE-PURE-GS-MDL-VALVE-STUDIOMDL-HDR-GUARD-CLOSURE`).

## Invariants
- Exact minimum framing (`buf_len >= 244`), 4-byte ASCII magic `"IDST"` (`0x49445354`), LE32 `version` in `[44, 49]`.
- 64-byte `name` field validated as printable ASCII (`32..126`) or NUL (`0`), rejecting control bytes.
- Exact `dataLength == buf_len` (rejects negative/bit-31 LE32 lengths).
- Bounds guards: `bone_count <= 256`, `bone_index` in `[244, buf_len]`, `hitbox_count <= 128`, `hitbox_index <= buf_len`, `localanim_count <= 512`, `localseq_count <= 512`, `texture_count <= 256`, `bodypart_count <= 128`, with bit-31 offset rejection.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero libc dependencies.

## Gate
Compile with:
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mdl-valve-studiomdl-pure-gs/mdl_valve_studiomdl_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mdl-valve-studiomdl-pure-gs/mdl_valve_studiomdl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result region: `s[0] = 0x49445354` (`"IDST"`), `s[1] = 42`, `s[2] = 42`, `s[3] = 1`.
