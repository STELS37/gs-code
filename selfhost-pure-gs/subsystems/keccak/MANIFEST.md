# Pure-GS Subsystem: `keccak` (`src/selfhost/keccak.gs`)

- **Sources**: unmodified `src/selfhost/keccak.gs` (`4,883 B`, 21 functions, FIPS 202 Keccak-f[1600] primitives); full permutation/absorb binaries compiled from subsystem-local `keccak-i32.gs` wrap copy (adds `fn keccak_i32(x:int)->int=x>2147483647?x-4294967296:x;`, wraps `keccak_get` with `u32(...)`, wraps `RC` constants as signed `i32`, wraps all 5 `ints_set` sites with `keccak_i32`; **zero edits to `src/selfhost/keccak.gs`**)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED `93/93` scalar FIPS 202 parity + `9/9` full Keccak-f[1600] SHA3-256 parity** (`env -i PATH=""`):
  - Scalar cores (`--regions 0 --scalar-result`, `93/93` PASS, `p50=0.384ms`, `min=0.280ms`, `max=11.805ms`):
    - `keccak_rho` (all 25 `(x,y)` pairs)
    - `keccak_pi_dest` (all 25 `(x,y)` pairs)
    - `keccak_row_start` (`i=0..24`)
    - `keccak_chi_word` (8 vectors incl. `0x7FFFFFFF`, `0x80000000`, `0xDEADBEEF`, `0xFFFFFFFF`)
    - `keccak_rot` (8 64-bit pair-rotation vectors incl. `n=0,1,7,31,32,45`)
    - 2/2 fail-closed empty-stdin guards (`rc!=0`)
  - Full Keccak-f[1600] region cores (`--region-result`, `9/9` PASS, `failed=0`, `p50=2.79ms`):
    - `keccak_permute`: `SHA3-256("") == a7ffc6f8bf1ed766` (`4.44ms`, `DET ba6540c0f2e1`, neg `rc=2,2`)
    - `keccak_absorb`: `SHA3-256("abc") == 3a985da74fe225b2` (`2.20ms`, `DET 48c2c766dfa2`, neg `rc=2,2`)
    - `keccak_absorb_batch`: `SHA3-256("a"*200) == cce34485baf2bf2a` (`2.79ms`, `DET 3774379e58c8`, neg `rc=2,2`)
    - `DET=true` (`3/3`), `NEG rc=2,2` (`3/3`), `INTERP=0 DYN_SEC=0 NEEDED=0` (`3/3`)

## Binaries (`bin/`, total `165,921 B`, 8 ELFs)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI |
|---|---:|---|---:|---|---|
| `bin/keccak_absorb.elf` | `19` | `keccak_absorb(s:ints,byte_count:int)->ints` | `51,329 B` | `cff4c3adbc10d1ff0bf83013223aea6ae0b7937f88cb441a72124024cd73dfc1` | `--regions 1 --scalars 1 --geo 256,0,0 --region-result` |
| `bin/keccak_absorb_batch.elf` | `21` | `keccak_absorb_batch(s:ints,blocks:int,rate:int)->ints` | `51,667 B` | `45297e52a8f6811acad840b538f6f37da0a6a926362df24ef39e6366402316d9` | `--regions 1 --scalars 2 --geo 512,0,0 --region-result` |
| `bin/keccak_chi_word.elf` | `10` | `keccak_chi_word(a,b,c)->int` | `1,532 B` | `91df7713dcedc7c8119da8735bda10c4b0fdc4c6cf35119d9eafddc246ea864c` | `--regions 0 --scalars 3 --scalar-result` |
| `bin/keccak_permute.elf` | `16` | `keccak_permute(s:ints)->ints` | `50,388 B` | `b1bdf9e3ab55a5856c35d3c9694ea38914b91e9ced4fdd9801818175c83dd306` | `--regions 1 --scalars 0 --geo 256,0,0 --region-result` |
| `bin/keccak_pi_dest.elf` | `7` | `keccak_pi_dest(x,y)->int` | `3,765 B` | `533e7a83a1819840f56d3d6c80597f80421735d5cf96c5a5be92daf353b63fd7` | `--regions 0 --scalars 2 --scalar-result` |
| `bin/keccak_rho.elf` | `6` | `keccak_rho(x,y)->int` | `3,765 B` | `24a2d905284ac6a36af14c87fe0ea9ec15aa625a22fbecca23c517418b896272` | `--regions 0 --scalars 2 --scalar-result` |
| `bin/keccak_rot.elf` | `2` | `keccak_rot(lo,hi,n)->int` | `1,802 B` | `202598810b365aa1bb332108d3be22eb40f2396ada0f2d27309d29d967efb085` | `--regions 0 --scalars 3 --scalar-result` |
| `bin/keccak_row_start.elf` | `4` | `keccak_row_start(i)->int` | `1,673 B` | `97a0c556825a7c2f2b847710c827a34210f6150c427b91b8dfd4c724e7f85222` | `--regions 0 --scalars 1 --scalar-result` |
