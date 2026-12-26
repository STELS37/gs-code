# rush-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Microsoft Rush `rush.json`.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `rushVersion`, `pnpmVersion`, `npmVersion`, `yarnVersion`,
  `nodeSupportedVersionRange`, `projectFolderMinDepth` (`1..10`), `projectFolderMaxDepth` (`1..10`),
  `ensureConsistentVersions`, `suppressNodeLtsWarning`, `projects`, `repository`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rush-json-cfg-hdr-pure-gs/rush_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rush-json-cfg-hdr-pure-gs/rush_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `rush_json_cfg_hdr_pure_gs_gate.elf`: `` B, sha256 ``
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
