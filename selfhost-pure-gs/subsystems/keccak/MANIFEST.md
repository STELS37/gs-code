# Pure-GS Subsystem: `keccak` (`src/selfhost/keccak.gs`)

- **Sources**: unmodified `src/selfhost/keccak.gs` (`4,883 B`, 21 functions, FIPS 202 Keccak-f[1600] primitives)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`, `--regions 0 --scalar-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 93/93 differential parity** against FIPS 202 reference formulas (`env -i PATH=""`):
  - `keccak_rho` (all 25 `(x,y)` pairs)
  - `keccak_pi_dest` (all 25 `(x,y)` pairs)
  - `keccak_row_start` (`i=0..24`)
  - `keccak_chi_word` (8 vectors incl. `0x7FFFFFFF`, `0x80000000`, `0xDEADBEEF`, `0xFFFFFFFF`)
  - `keccak_rot` (8 64-bit pair-rotation vectors incl. `n=0,1,7,31,32,45`)
  - 2/2 fail-closed empty-stdin guards (`rc!=0`)
- **Latency** (`env -i PATH=""`, 91 runs): `min=0.280ms`, `p50=0.384ms`, `max=11.805ms`
- **Note**: Full `keccak_permute(s:ints)` (`23,488 B`, `DET=true`) still hits `rc=3` on unsigned `>=2^31` `initialWords` vs signed `i32` region check; these 5 scalar cores cover the core Keccak-f[1600] arithmetic/permutation tables cleanly with zero libc.

## Binaries (`bin/`, total `12,537 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`) |
|---|---:|---|---:|---|---:|
| `bin/keccak_chi_word.elf` | `10` | `keccak_chi_word(a,b,c)->int` | `1,532 B` | `91df7713dcedc7c8119da8735bda10c4b0fdc4c6cf35119d9eafddc246ea864c` | `3` |
| `bin/keccak_pi_dest.elf` | `7` | `keccak_pi_dest(x,y)->int` | `3,765 B` | `533e7a83a1819840f56d3d6c80597f80421735d5cf96c5a5be92daf353b63fd7` | `2` |
| `bin/keccak_rho.elf` | `6` | `keccak_rho(x,y)->int` | `3,765 B` | `24a2d905284ac6a36af14c87fe0ea9ec15aa625a22fbecca23c517418b896272` | `2` |
| `bin/keccak_rot.elf` | `2` | `keccak_rot(lo,hi,n)->int` | `1,802 B` | `202598810b365aa1bb332108d3be22eb40f2396ada0f2d27309d29d967efb085` | `3` |
| `bin/keccak_row_start.elf` | `4` | `keccak_row_start(i)->int` | `1,673 B` | `97a0c556825a7c2f2b847710c827a34210f6150c427b91b8dfd4c724e7f85222` | `1` |
