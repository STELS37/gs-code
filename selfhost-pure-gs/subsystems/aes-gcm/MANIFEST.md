# Pure-GS Subsystem: `aes-gcm` (`src/selfhost/aes-gcm.gs`)

- **Source**: `src/selfhost/aes-gcm.gs` (`11,521 B`, 48 functions, post `aab34861` `u32_shr`/`u32_shl` fix in `gcm_length_block`, FIPS 197 AES-256 + NIST SP 800-38D GCM, composite-field S-box, no secret-indexed lookup tables) + subsystem-local branchless `gcm_i32(x)` signed-32-bit range-wrap workaround (`38` `ints_set` sites + `u32(ints_get(...))` in `aes_get`; zero changes to `src/selfhost/*.gs`)
- **Covers Gap Matrix Block**: #9 `native-aes-gcm.mjs` (`14,571 B` in `/tmp/gs-locks/gs_88_gap_matrix.md`)
- **Toolchain**: `scripts/gs-selfhost-compile.sh` (`selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen`, `env -i PATH=""`, `--regions 1 --geo 2048,0,0 --region-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, executed under `env -i PATH=""`, `gs_driver_p3.elf --check-elf64` PASS (5/5)
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS 5/5 OK`

## Binaries (`bin/`, total `1,192,579 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`, `bool-mask`) |
|---|---:|---|---:|---|---|
| `bin/aes256_expand.elf` | `16` | `aes256_expand(s)` | `283,509 B` | `f40faac6b80bf4ce0c66532c4921e3426d7c50b9ca62497a6eeeed66a23220a3` | `0`, `0` |
| `bin/aes256_block.elf` | `23` | `aes256_block(s)` | `14,069 B` | `f965fac99f2e5f50193c0bc43385cece90c8208b42b6d376c9cab4378e850593` | `0`, `0` |
| `bin/aes256_gcm_seal.elf` | `45` | `aes256_gcm_seal(s,ab,db,an,dn)` | `296,197 B` | `5f988f7c1bd1b2ca30ece615e7be15ac04d92d9f9e33a87621c4a894b682b89f` | `4`, `0` |
| `bin/aes256_gcm_open.elf` | `46` | `aes256_gcm_open(s,ab,db,an,dn)` | `298,597 B` | `60a2a5fcd5e5ac5949cdda71d795bc77ccdef3b87096a96a1280822244d06ad8` | `4`, `0` |
| `bin/aes256_gcm_record.elf` | `48` | `aes256_gcm_record(s,ab,db,an,dn,decrypt)` | `300,207 B` | `f64171bd6e72c088035aa7fd9e56ee664bfd7d747a2879958ce6cd574395e4d3` | `5`, `16` |

## Verification (`env -i PATH=""`, 100% Bit-Exact)

- **Differential Parity & NIST Vectors**: rebuilt post `aab34861` with branchless `gcm_i32(x)=u32_and(x,2147483647)-u32_shr(x,31)*2147483647-u32_shr(x,31)` (`38` `ints_set` sites wrapped recursively)
  - `aes256_expand` + `aes256_block` FIPS 197 zero key/block (`dc95c078a2408989ad48a21492842087`): PASS
  - NIST SP 800-38D Case 13 (empty AAD/PT, tag `530f8afbc74536b9a963b4f1c4cb738b`): seal PASS
  - NIST SP 800-38D Case 14 (empty AAD, 16B zero PT, ct `cea7403d4d606b6e074ec5d3baf39d18`, tag `d0d1c8a799996bf0265b98b5d48ab919`): seal + open round-trip PASS
  - Fail-closed 1-bit tag mismatch (`s[100]=0`): PASS
  - `aes256_gcm_record` dispatch (`decrypt=0` seal, `decrypt=1` open): PASS
- **Root-Cause Note**: Same `record-emitter.gs` signed-32-bit `ints_set` range check (`[-2147483648, 2147483647]`) documented in `mldsa-protocol/MANIFEST.md`; wrapped via branchless subsystem-local `gcm_i32` with zero modifications to `src/selfhost/*.gs`.
