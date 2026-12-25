# `integration/unified-master-gate`

Standalone pure-GS zero-libc ELF64 unified master verifier covering **41** real behavioral suite gates + **17** `O_NOFOLLOW` FIPS 180-4 SHA-256 manifests across `gs-code/integration/`:

- `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`
- Zero warnings under `-Wall -Wextra -Werror`
- Invokes all 41 behavioral suite gates via `SYS_fork` + `SYS_chdir` + `SYS_execve` with empty `envp = { NULL }`
- Fail-closed `O_RDONLY | O_NOFOLLOW` check on every target ELF and every `SHA256SUMS` manifest (`--verify-manifest <dir>` for standalone tamper/symlink testing)
- Wired into `scripts/gs-zero-node-doctor.sh` (default on, opt-out via `GS_SKIP_UNIFIED_GATE=1`)

## Executable Behavioral Suite Gates (41)
`tests-behavioral`, `live-node-audit`, `nr-dispatch`, `evolution-transport`, `evolution-core`, `pkg-cli-gs`, `src-adapters-stdlib-zero-libc`, `greenchat-io-runtime`, `greenchat-finance-core`, `greenchat-subsystems-core`, `greenchat-io-wave1`, `greenchat-io-wave2`, `greenchat-io-wave3`, `http-zero-libc`, `native-app`, `native-checkers-zero-libc`, `native-crypto-zero-libc`, `native-dns-zero-libc`, `native-storage-zero-libc`, `native-mcp-zero-libc`, `native-runtime-closure`, `native-runtime-engines`, `native-runtime-engines-part2`, `native-runtime-engines-other`, `native-extra-zero-libc`, `native-subsystems-zero-libc`, `greenchat-zero-libc`, `greenchat-mjs-zero-libc`, `src-zero-ts-gate`, `vscode-zero-libc`, `myvpn`, `office-managers`, `office-managers-zero-libc`, `core-tests-p121-130`, `core-tests-p131-140`, `core-tests-p141-150`, `core-tests-p151-160`, `core-tests-p161-170`, `core-tests-final-closure`, `native-symbol-store-zero-libc`, `native-visual-zero-libc`.

## Pinned `SHA256SUMS` Manifest Checks (17)
`agentic-arena`, `all-trees-master-gate`, `apps-zero-libc`, `gate`, `greenchat-standalone`, `gso-cache-zero-libc`, `native-bench-zero-libc`, `native-http-ipv6-zero-libc`, `native-http-wire-zero-libc`, `native-http1/zero-libc`, `native-json/zero-libc`, `native-json-zero-libc`, `native-symbol-store-zero-libc`, `native-verify-suite-zero-libc`, `native-visual-zero-libc`, `slteshka`, `unified-master-gate`.

## Remaining Legacy Counterpart Directories (3)
- `greenchat` (source counterpart covered by `greenchat-zero-libc`)
- `http` (source counterpart covered by `http-zero-libc`)
- `vscode` (shell harness counterpart covered by `vscode-zero-libc`)
