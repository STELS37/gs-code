# waku-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Waku minimal React Server Components framework JSON configuration.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `basePath`, `srcDir`, `distDir`, `publicDir`, `assetsDir`,
  `privateDir`, `rscBase`, `middleware`, `vite`, `build`, `unstable_honoEnhancer`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/waku-json-cfg-hdr-pure-gs/waku_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/waku-json-cfg-hdr-pure-gs/waku_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `waku_json_cfg_hdr_pure_gs_gate.elf`: `65962` B, sha256 `7624546e905a33d9e707505afddb6db3f38111cdf184712614c7521949a8c7c5`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
