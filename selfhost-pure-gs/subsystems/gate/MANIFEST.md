# Subsystems Unified Master Gate (`subsystems_master_gate.elf`)

Standalone deterministic zero-libc x86-64 ELF64 acceptance gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (in-process `gs_sha256` + `gs_hex_encode`, raw Linux syscalls, no libc, no dynamic linker, no Node/Python).

## Artifacts
- `subsystems_master_gate.elf` — `13,544 B`, SHA-256 `1381dcccbd11a07cf71048fc0c0c4b06de7901d1a297425eca42b12ca36d2b15`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `subsystems_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./subsystems_master_gate.elf /path/to/selfhost-pure-gs/subsystems
```

## Checks Enforced
- Fail-closed argument validation (`argc == 2`, non-empty path, directory exists, not symlink).
- Tree hygiene scan across all subsystem dirs (and `bin/` subdirs): rejects symlinks (`rc=4`) and forbidden `.js`/`.mjs`/`.mcpbackup.*` files (`rc=5`).
- In-process FIPS 180-4 SHA-256 verification of every entry in every subsystem `SHA256SUMS` (supports both `<dir>/<rel>` and `<dir>/bin/<rel>` for legacy bare-basename manifests: `keccak`, `raster-geometry`, `raster-image`, `word-polynomial`, `x86-crypto`).
- Zero-libc ELF64 header verification on every `.elf` target (`e_ident` ELF64 LE x86-64, zero `PT_INTERP`, zero `PT_DYNAMIC`).
- Skips `gate/` itself to prevent self-referential hashing deadlock.

## Verified Results
- Positive tree audit (`origin/main` `bd49d22b`): `SUBSYSTEMS_MASTER_GATE=PASS dirs=42 sums_ok=137 elfs_ok=127 js=0 bak=0 zero_libc=PASS` (`rc=0`).
- Fail-closed negative & sanity suite: `10/10 PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `fixture_ok=0`, `tampered_byte=9`, `missing_file=7`, `symlink=4`, `forbidden_mjs=5`, `forbidden_bak=5`).
