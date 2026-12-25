# Staging Bundle #56 (`cores-bundle-56` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 |
|---|---|---:|---|---:|---|
| `next-164` | `native_contract_compat_core` | 4,576 B | `db133f87a7f0178fda1ca640e5103f0de1d9904fd99db954c2a08c0362059713` | 1,631 B | `f9973cd1c898fd99956f93a13ac7d9993f20c2c3c16c9c7c9d3776a3448ef616` |
| `next-165` | `gs_rewrite_core` | 7,472 B | `0826854022a4487e86b6372f40730bc352a4c3f0078940feecaec43840815393` | 3,335 B | `1d30cd1622f34509e18d3f4c0a6aca4fff9abee6039e35a6e2219a506ba4afcf` |
| `next-166` | `zero_dep_ts_cjs_core` | 5,200 B | `8ae0e35e551807105c647f232e469eef62b9343a14ac9b056750930472ed34b1` | 1,699 B | `be79136e3c6dd57ef4e8df5e8c9abaf134173ef2d0e2c1b4814f733ae3445a15` |

Totals: `ELF64_BYTES=17248` (3/3), `SRC_BYTES=6665` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
