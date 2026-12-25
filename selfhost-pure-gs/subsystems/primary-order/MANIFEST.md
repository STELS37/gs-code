# Subsystem: primary-order (Gap Matrix Block #22)

- Source module: `src/generated/native-primary-order.mjs` (`3,699 B`, `semanticHash=c56953caf6c2baf604a0ed3011c89c651ca9624548c3a52d61f0868037ed043d`)
- Pure-GS source: `src/selfhost/primary-order.gs` (`1,914 B`, 7 fns, unmodified)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET_PACK=true`, `DET_UNPACK=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (6/6 differential WASM parity incl. pack/unpack round-trip + OOB descriptor guard + 4/4 fail-closed negative wire checks), `SHA256SUMS 2/2 OK`
- Total binary size: `11,839 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `primary_order_pack.elf` | `primary_order_pack` (ord `2`) | `--regions 1 --scalars 2 --bool-mask 0 --geo 769,0,0 --region-result` | `6,917` | `5a284ce8420d940946c36730b2c39cf7a9e639def10df00bc5fc932018a44912` |
| `primary_order_unpack.elf` | `primary_order_unpack` (ord `6`) | `--regions 1 --scalars 2 --bool-mask 0 --geo 769,0,0 --region-result` | `4,922` | `23503bfae664435f46586e915f8aaed3ecf8112889497db69c28edb4fc6c40a2` |
