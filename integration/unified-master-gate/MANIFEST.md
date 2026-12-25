# `integration/unified-master-gate`

Standalone pure-GS zero-libc ELF64 unified master verifier covering **27** real behavioral suite gates across `gs-code/integration/`:

- `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`
- Invokes each suite gate via `SYS_fork` + `SYS_chdir` + `SYS_execve` with empty `envp = { NULL }`
- Fail-closed probe with `O_RDONLY | O_NOFOLLOW` on every target ELF and `SHA256SUMS` manifest
- Built-in FIPS 180-4 SHA-256 verification (`--verify-manifest <dir>` and automatic self-check of `integration/unified-master-gate/SHA256SUMS`)
- Reports per-suite `PASS|FAIL`, `rc`, wall-clock `ms`, and unified totals

## Covered Gates (27)
`tests-behavioral`, `live-node-audit`, `nr-dispatch`, `evolution-transport`, `src-adapters-stdlib-zero-libc`, `greenchat-io-runtime`, `greenchat-finance-core`, `greenchat-subsystems-core`, `greenchat-io-wave1`, `greenchat-io-wave2`, `greenchat-io-wave3`, `http-zero-libc`, `native-checkers-zero-libc`, `native-runtime-closure`, `native-runtime-engines`, `native-runtime-engines-part2`, `native-runtime-engines-other`, `native-extra-zero-libc`, `native-subsystems-zero-libc`, `greenchat-zero-libc`, `greenchat-mjs-zero-libc`, `src-zero-ts-gate`, `vscode-zero-libc`, `myvpn`, `office-managers`, `office-managers-zero-libc`, `core-tests-final-closure`.
