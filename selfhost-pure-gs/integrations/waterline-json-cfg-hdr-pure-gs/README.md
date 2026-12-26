# waterline-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Waterline / Sails.js ORM JSON configuration files.

## Schema & Checks
- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`).
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection, strict string escapes and number validation.
- 12-bit duplicate top-level key mask via staged pending slot covering:
  `$schema`, `adapters`, `datastores`, `defaultModelSettings`, `models`, `migrate`, `schema`, `cascadeOnDestroy`, `fetchRecordsOnUpdate`, `fetchRecordsOnCreate`, `archiveModelIdentity`, `log`.
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid).

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/waterline-json-cfg-hdr-pure-gs/waterline_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/waterline-json-cfg-hdr-pure-gs/waterline_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Deterministic build: `DET=1`, `` B, sha256 ``
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Runtime parity (`env -i PATH=""`, 64 KB zeroed region stdin): `RC1=0 RC2=0`, stdout sha256 ``
