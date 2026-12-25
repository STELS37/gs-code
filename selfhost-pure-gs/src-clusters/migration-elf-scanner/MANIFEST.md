# Cluster: migration-elf-scanner

Canonical zero-libc ELF64 recursive repository scanner for `src/migration-elf-scanner.mjs`.

- Binary: `gs_migration_elf_scanner.elf`
- Entrypoints: `selftest`, `scan <dir> [--max-files N]`, `classify-type <type>`, `can-resident <params_csv> <result_type>`, `normalize-reason <reason>`
- Syscalls: raw Linux `openat(O_RDONLY|O_DIRECTORY|O_NOFOLLOW)`, `getdents64`, `fstat`, `read`, `close`.
- Security: zero libc, zero libgcc, static `-nostdlib`, symlink refusal, deterministic relink.
