# Cluster: native-zero-cli

Canonical zero-libc ELF64 port of `src/native-zero-cli.mjs` core logic:
- CLI flag parsing (`parseFlags`) with strict integer/value validation
- Command dispatch routing (`runZeroCli`) with fail-closed missing-arg and unknown-command guards
- Safe output-directory boundary checks (`assertSafeDistOutDir`, `UNSAFE_DIST_OUT_DIR`)
- Zero-dep import specifier classifier (`extractPkg`) and file boundary scanner (`auditZeroDepBoundary`)

- Binary: `gs_native_zero_cli.elf`
- Entrypoints: `selftest`, `help`, `parse-flags [args...]`, `dispatch [cmd] [args...]`, `check-dist-out <outDir> <absSrc>`, `extract-pkg <spec>`, `audit-file <path>`
- Security: `O_NOFOLLOW=0400000`, regular-file `fstat` check, zero libc, zero libgcc, static `-nostdlib`, deterministic relink.
