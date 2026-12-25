# Staging Bundle #41 (`cores-bundle-41` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-118` | `gs_fold_parallel_core` | 9,280 B | `c4bae0cd30d7fb1f4b6087b3b6b7188576d548d39f3a67848f3b45f4c04ec46c` | 3,821 B | `f78a094e3448b88e99caecb314cf0ad79b6d2b1acbd1cd9bc30b81ffb76db695` | 43/43 | 22.90× |
| `next-119` | `gs_proof_interface_core` | 10,896 B | `95c1d42b94f5ef6963556ca7d80056aee9aef35094f5e5aa7df16ee8f399ade8` | 5,888 B | `d547a90b2ea1ad886d2f32d156e29bb53c7692eb379aa540581e06ed8dd6a4e5` | 66/66 | 90.19× |
| `next-120` | `gs_sequence_demand_slice_core` | 6,400 B | `c3d66d9ad15d76f4dff666a8fd04450555452ed56b57f211d2678b12a391df10` | 3,137 B | `04fec0f77fa037077cc89316f9824343e0dc03cd96e2640ec989d6da6b05451f` | 37/37 | 32.26× |

Totals: `ELF64_BYTES=26576` (3/3), `SRC_BYTES=12846` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
