# Subsystem: primary-directory-resident (Gap Matrix Block #24)

- Source module: `src/generated/native-primary-directory-resident.mjs` (`1,725 B`, `semanticHash=6af88d140fbebba1fe084f0d42c0f655b53c19dba3509ed5e218cbc7453a0a26`)
- Pure-GS source: `src/selfhost/primary-directory.gs` (read-only, unmodified)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (6/6 differential WASM parity incl. multi-entry, OOB slot guard, `n=0`, duplicate overwrite, full 128-slot `>=2^31` patch, `n>128` guard + 4/4 fail-closed negative wire checks), `SHA256SUMS 1/1 OK`
- Total binary size: `2,787 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `primary_key_page_resident.elf` | `primary_key_page_resident` (ord `9`) | `--regions 2 --scalars 1 --bool-mask 0 --geo 128,256,0 --region-result` | `2,787` | `241800acafca6d31fe95d724b1de4bc01c000ef327714d2a7d2868ce4f8c6d25` |
