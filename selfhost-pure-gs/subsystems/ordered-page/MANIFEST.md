# Subsystem: ordered-page (Gap Matrix Block #25)

- Source modules: `src/generated/native-ordered-page-s32.mjs` (`1,151 B`) and `src/generated/native-ordered-page.mjs` (`1,149 B`), shared `semanticHash=0966935a48aafc8c199a8be1122dcc6c43bc85ac6e15fa6bece0f9c3e1cade7b`
- Pure-GS source: `src/selfhost/ordered-page.gs` (`813 B`, 2 fns, unmodified)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (6/6 differential WASM parity against both `s32` and `u32` modules incl. lower/upper bound, duplicates, interleaved `stride=2`, empty `n=0`, 128-element page, signed 32-bit boundary values `[-2147483648,-1,0,1,2147483647]` vs `s32` + 31-bit non-negative `[0,1,0x7fffffff]` vs both `s32` and `u32` + 4/4 fail-closed negative wire checks), `SHA256SUMS 1/1 OK`
- Total binary size: `2,896 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `ordered_page_bound.elf` | `ordered_page_bound` (ord `1`) | `--regions 1 --scalars 5 --bool-mask 32 --geo 256,0,0` | `2,896` | `2ff61edd919b51b058b0a2168e58c44eba8ec7f383299d17e4bdb05d5b3f0386` |
