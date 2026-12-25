# All-Trees Unified Master Gate v2 (`gs_all_trees_master_gate.elf`)

Top-level deterministic standalone zero-libc x86-64 ELF64 orchestrator gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (raw Linux `fork`/`execve`/`wait4` with empty `envp = { NULL }`, zero libc, zero dynamic linker, zero Node/Python).

## Artifacts
- `gs_all_trees_master_gate.elf` — `9,592 B`, SHA-256 `3a9fe888b72a49ab797e235c403f8e53be7f9f922fb7312c848fcd5f9b9f7991`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `gs_all_trees_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./gs_all_trees_master_gate.elf /path/to/gs-code
```

## Child Gates Invoked (4/4, Empty Env, Non-Symlink `lstat` Checked)
1. `selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf <root>/selfhost-pure-gs/subsystems`
2. `integration/gate/integration_master_gate.elf <root>/integration`
3. `integration/native-app/zero-libc/native_app_manifest_gate.elf <root>/integration/native-app/zero-libc`
4. `selfhost-pure-gs/gates/legacy-convergence/legacy_convergence_master_gate.elf <root>/selfhost-pure-gs/legacy-convergence`

## Fail-Closed Exit Codes
- `2`: bad argc or empty argument
- `3`: missing/non-dir repo root or `fork`/`wait4` failure
- `4`: symlink repo root or symlink child gate binary
- `7`: missing child gate binary
- `11`: child gate exited non-zero or terminated by signal

## Verified Baseline (`c99a1925`)
- `ALL_TREES_MASTER_GATE=PASS gates=4/4 subsystems=PASS integration=PASS native_app=PASS legacy_convergence=PASS zero_libc=PASS`
  - `subsystems`: `dirs=46 sums_ok=142 elfs_ok=131 js=0 bak=0`
  - `integration`: `sums_files=192 sums_ok=980 elfs_ok=276 legacy_js=14 bak=0`
  - `native_app`: `sums_ok=6 elfs_ok=3 js=0 bak=0`
  - `legacy_convergence`: `sums_files=12 sums_ok=36 elfs_ok=36 js=0 bak=0`
- Negative suite: `9/9_PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `symlink_root=4`, `missing_gate=7`, `nonzero_child=11`, `missing_gate4=7`, `symlink_gate4=4`).
