# Subsystem: motion (Gap Matrix Block #26)

- Source module: `src/generated/native-motion.mjs` (`1,095 B`), `semanticHash=263c5ce7c617435c0eb2f86d24bdf0971640c9b1ce27374fcbc0cc33767dad56`
- Pure-GS source: `src/selfhost/motion.gs` (`530 B`, 3 fns, unmodified)
- Compiler: `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""`
- Verification: `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ALL_PASS=10` (3/3 differential parity vs `nativeFunctions`, 3/3 wire/precondition checks incl. exit `3` on negative scalar-0 wire input + JS `NativeCompiledPreconditionError` check, 4/4 fail-closed negative wire checks), `SHA256SUMS 3/3 OK`
- Total binary size: `4,138 B`

| Binary | Entry Point | Flags | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `motion_linear.elf` | `motion_linear` (ord `0`) | `--regions 0 --scalars 1 --bool-mask 0 --scalar-result` | `1,290` | `ef5e67f78cca1faf551f4c5d5c289a4fd734918ebcd74c306cebf4e5afcd4cc7` |
| `motion_smooth.elf` | `motion_smooth` (ord `1`) | `--regions 0 --scalars 1 --bool-mask 0 --scalar-result` | `1,381` | `ec2cbced51a07ead090f2b8520ae0ba8af1bddbde9161d548aa3fb57570c9d17` |
| `motion_mix.elf` | `motion_mix` (ord `2`) | `--regions 0 --scalars 3 --bool-mask 0 --scalar-result` | `1,467` | `bea4130473bc3330eac7035d71b4facdbe131c4dfa6e3c6af89f9e81c0e62d1b` |
