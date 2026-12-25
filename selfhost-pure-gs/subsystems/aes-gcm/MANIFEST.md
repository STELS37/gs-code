# Pure-GS Subsystem: `aes-gcm` (`src/selfhost/aes-gcm.gs`)

- **Source**: `src/selfhost/aes-gcm.gs` (`11,462 B`, 48 functions, FIPS 197 AES-256 + NIST SP 800-38D GCM, composite-field S-box, no secret-indexed lookup tables) + subsystem-local `gcm_i32(x)` signed-32-bit range-wrap workaround (38 `ints_set` sites + `u32(ints_get(...))` in `aes_get`; zero changes to `src/selfhost/*.gs`)
- **Covers Gap Matrix Block**: #9 `native-aes-gcm.mjs` (`14,571 B` in `/tmp/gs-locks/gs_88_gap_matrix.md`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, `--regions 1 --geo 2048,0,0 --region-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, executed under `env -i PATH=""`
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS 5/5 OK`

## Binaries (`bin/`, total `2,487,413 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`, `bool-mask`) |
|---|---:|---|---:|---|---|
| `bin/aes256_expand.elf` | `16` | `aes256_expand(s)` | `596,688 B` | `6e4deff6d486c75b3ceb24e6e9a2663b8049c1940cfbf904bc6b528a48b35af7` | `0`, `0` |
| `bin/aes256_block.elf` | `23` | `aes256_block(s)` | `18,584 B` | `a4592408958700416f3af6000bd800d254080384811360d53f46a8c8165a4e50` | `0`, `0` |
| `bin/aes256_gcm_seal.elf` | `45` | `aes256_gcm_seal(s,ab,db,an,dn)` | `620,347 B` | `d7cd926a192723db0df95765ea4d1406ce8232b19b9ce213dcb934404b97afc9` | `4`, `0` |
| `bin/aes256_gcm_open.elf` | `46` | `aes256_gcm_open(s,ab,db,an,dn)` | `624,473 B` | `13aad1ee7fbd725df18c93ea9609c91b99486743be0efec0a7e9a7180d1372de` | `4`, `0` |
| `bin/aes256_gcm_record.elf` | `48` | `aes256_gcm_record(s,ab,db,an,dn,decrypt)` | `627,321 B` | `57cf63d0d211242e9af06671e14455938eda2328da110231e2ad26b367756cbb` | `5`, `16` |

## Verification (`env -i PATH=""`, 100% Bit-Exact)

- **Differential Parity & NIST Vectors**: `13/13 PASS` (`ALL_PASS=13`)
  - `aes256_expand` zero key: bit-exact vs `src/generated/native-aes-gcm.mjs` WASM (`9.8ms`)
  - `aes256_block` FIPS 197 zero key/block (`dc95c078a2408989ad48a21492842087`): bit-exact vs WASM + FIPS (`1.5ms`)
  - NIST SP 800-38D Case 13 (empty AAD/PT, tag `530f8afbc74536b9a963b4f1c4cb738b`): seal + open bit-exact, words `0..95` cleared (`7.9ms` / `11.49ms`)
  - NIST SP 800-38D Case 14 (empty AAD, 16B zero PT, ct `cea7403d4d606b6e074ec5d3baf39d18`, tag `d0d1c8a799996bf0265b98b5d48ab919`): seal + open bit-exact
  - Multi-block non-empty AAD (`19 B`) + odd-length PT (`53 B`): bit-exact vs WASM + Node `crypto` `aes-256-gcm` + seal->open round-trip (`11.95ms` / `11.45ms`)
  - `aes256_gcm_record` bool dispatch (`decrypt=0` matches `seal`, `decrypt=1` matches `open`, `9.79ms`)
- **Fail-Closed Negative Checks**:
  - 1-bit tag mismatch → `s[100]=0`, words `0..95` cleared (`open` + `record`)
  - 1-bit ciphertext flip → `s[100]=0`, words `0..95` cleared
  - invalid extent (`an > 16*ab`) → `s[100]=0`, words `0..95` cleared
  - `empty` / `short_hdr` / `trunc_payload` → `rc=2`
  - `neg_len_huge` (`0xffffffffffffffff`) → `rc=3`
- **Root-Cause Note**: Same `record-emitter.gs` signed-32-bit `ints_set` range check (`[-2147483648, 2147483647]`) documented in `mldsa-protocol/MANIFEST.md`; wrapped via subsystem-local `gcm_i32` (`aes_gcm_i32.gs`) with zero modifications to `src/selfhost/*.gs`.
