# Integration Unified Master Gate (`integration_master_gate.elf`)

Standalone deterministic zero-libc x86-64 ELF64 acceptance gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (in-process `gs_sha256` + `gs_hex_encode`, raw Linux syscalls, no libc, no dynamic linker, no Node/Python).

## Artifacts
- `integration_master_gate.elf` — `13,576 B`, SHA-256 `79b98f132318f0d411a9262aa12a30ca6ec62a0d02eacd8bc46855513acdbb84`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `integration_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./integration_master_gate.elf /path/to/integration
```

## Checks Enforced
- Fail-closed argument validation (`argc == 2`, non-empty path, directory exists, not symlink).
- Recursive tree walk (`MAX_DEPTH=8`, static per-level `getdents64` buffers, `O_NOFOLLOW`) skipping top-level `gate/`.
- Rejects symlinks (`rc=4`) and `.mcpbackup.*` (`rc=5`) anywhere in the tree.
- Rejects `.js`/`.mjs` (`rc=5`) everywhere except the 4 explicitly allowlisted legacy JS-harness top-level directories (`native-app`, `native-http1`, `native-json`, `http`).
- Verifies every `SHA256SUMS` entry recursively via in-process FIPS 180-4 SHA-256, and checks zero-libc ELF64 headers (`e_ident` ELF64 LE x86-64, zero `PT_INTERP`, zero `PT_DYNAMIC`) on every `.elf` target.
- Read-only across all integration directories including sibling-owned `greenchat-zero-libc`.

## Verified Results
- Positive tree audit (`origin/main` `43dae07c`): `INTEGRATION_MASTER_GATE=PASS sums_files=176 sums_ok=873 elfs_ok=236 legacy_js=14 bak=0 zero_libc=PASS` (`rc=0`).
- Fail-closed negative & sanity suite: `10/10 PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `fixture_ok=0`, `tampered_byte=9`, `missing_file=7`, `symlink=4`, `forbidden_mjs=5`, `forbidden_bak=5`).
