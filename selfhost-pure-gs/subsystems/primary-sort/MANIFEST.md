# Subsystem: primary-sort (Gap Matrix Block #23)

- Source module: `src/generated/native-primary-sort.mjs` (`2,197 B`, `semanticHash=c0a1649569688ad389b77ed59a1bcaf2196cb2f43e11f13f51c8cf9c139810f5`)
- Pure-GS source: `src/selfhost/primary-sort.gs` (`1,450 B`, 6 fns, unmodified)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (6/6 differential WASM parity incl. 1-pass, 3-pass, 8-pass with high-bit `>=2^31` & ties, 128-element LCG page, empty, no-op + 4/4 fail-closed negative wire checks), `SHA256SUMS 1/1 OK`
- Total binary size: `6,863 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `primary_sort.elf` | `primary_sort` (ord `5`) | `--regions 1 --scalars 2 --bool-mask 0 --geo 529,0,0 --region-result` | `6,863` | `466a0c220eab757f5efcd62866dcbc9a1b68008b2c531cefb7747a59f7bbba79` |
