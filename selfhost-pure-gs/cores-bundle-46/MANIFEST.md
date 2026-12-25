# Staging Bundle #46 (`cores-bundle-46` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-133` | `gs_contracts_core` | 8,432 B | `4e5c628a7e2a7300b0d469349155494aaed70475823a85bf73e153ffdcf4769e` | 4,502 B | `5afeb3f093095d6fac4f15a540328d42e02be5fe5bbcb0bb3e9cd21fc7668dd7` | 69/69 | 14.47× |
| `next-134` | `gs_components_core` | 7,520 B | `4a2ac63b4caca1ceb424276a86c752ad36b2551c2641789cddbd7fa256948502` | 3,885 B | `9cac5a01be3c890123d7339680040b3b454686c9a056bac12dedc830552965ae` | 59/59 | 76.41× |
| `next-135` | `gs_physical_batch_core` | 7,776 B | `22b3bc47b196e749cba6a4412385674f59a530c2f287496d714d029c9066c9f5` | 4,489 B | `83aa63b4e45ecf1ae4bf7c738950b82129071997662c4a949f650d4d407dbe4f` | 65/65 | 78.34× |

Totals: `ELF64_BYTES=23728` (3/3), `SRC_BYTES=12876` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
