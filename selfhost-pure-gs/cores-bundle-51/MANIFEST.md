# Staging Bundle #51 (`cores-bundle-51` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-149` | `gs_effect_schedule_core` | 7,584 B | `a31cc93b32c71a283b1163da59140ad40b5ef32e60540f424f4ec920ce39d330` | 3,648 B | `63cd12f0de46c2a03ede7a5fa6a8060c63ebcd489938a37b34a5a6e586a51fb0` | 55/55 | 84.48× |
| `next-151` | `gs_observations_core` | 10,400 B | `8110c2428becbf1171631767ef6b4cabf718e76604f0b758341c4502550077bb` | 4,776 B | `a8baceb3841060de806780dbedddcfdf9a188cdebf149e13b89cbcadae490892` | 83/83 | 188.20× |
| `next-152` | `gs_record_continuations_core` | 7,808 B | `972a10bc42eeeb74a884b4941453b5e7d42ffc34b594b51f206a53f83ae8d2ef` | 3,407 B | `421a4a631306f8777ea64f521230d0ad803b77ca69f2c7ddac7b0224965923e3` | 60/60 | 87.84× |

Totals: `ELF64_BYTES=25792` (3/3), `SRC_BYTES=11831` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
