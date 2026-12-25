# gs-code Staging Bundle #75

- **Directory:** `/tmp/gs-staging-src-bundle-75/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-223`–`next-225`), `17,600 B` ELF64, `6,569 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-223` | `native-physical-proof.mjs` | `src/gs_physical_proof_core.gs` (`2,770 B`) | `bin/gs_physical_proof_core.elf` (`6,816 B`) | `c77dfdf7a46777d75bb75a4415b75fbd2bc230ec3f84803b932512513e23daba` | `8b4c87bd626d5daf4997a42f68b705ad601c1a0ed6befd181fc7b06031084354` |
| `next-224` | `native-tensor-numeric.mjs` | `src/native_tensor_numeric_core.gs` (`2,121 B`) | `bin/native_tensor_numeric_core.elf` (`5,584 B`) | `0b7358d4842d910d86957b25af271e67ca89135319de5b5289028c966b935625` | `1ed1cd20198d05cb4d76e59ff29cbea2c6e2c1bd31b5ef76c197664443c918c0` |
| `next-225` | `guided-mcp.mjs` | `src/gs_guided_mcp_core.gs` (`1,678 B`) | `bin/gs_guided_mcp_core.elf` (`5,200 B`) | `c59831bb8b33835b9a4df7cd71063de59303aa874b6e924b064296094515fa34` | `4878ff2df8bfac47f0cc55dc44b0ce5319651259d07237eb68dc3f70e609ebd0` |
