# Pillar 5 Zero-MD Comparison: `apps/pure-gs/myvpn/main.gs` vs `myvpn_zero_md_mirror.gs`

| Dimension | Original (`main.gs` excerpt) | Zero-MD Mirror (`myvpn_zero_md_mirror.gs`) | Delta |
|---|---|---|---|
| `mvpn_v326_transport` | Raw magic ints (`1`, `2`, `3`, `5`, `15`, `200`) | Named helpers (`zmd_transport_*`, `zmd_quic_max_*`, `zmd_bypass_min_loss`) | 0 magic codes |
| `mvpn_v326_mid` top ladder | Raw decimal masks (`524288`..`32768`) + inline `dc`/`dg`/`dm` | Named `cf_*`/`gf_*` locals + `zmd_dc`/`zmd_dg`/`zmd_dm` | 100% parity |
| `mvpn_v326_hi3` | 63 lines of 19-digit decimal bitmasks (`4611686018427387904`..`4294967296`) | 6-line closed-form `bit_k` formula (`630000 + (k-33)*20000 + dc`, `640000 + (k-32)*20000 + dg`) | **-57 lines** |
| Runtime safety | Implicit | `law ru_dpi_bypass_mandatory` + negative mutation test | Fail-closed |
| Artifact | Part of unified MyVPN ELF | Deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`) | `env -i PATH=""` |
