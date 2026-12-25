# All-Trees Unified Master Gate (`gs_all_trees_master_gate.elf`)

Top-level deterministic standalone zero-libc x86-64 ELF64 orchestrator gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (raw Linux `fork`/`execve`/`wait4` with empty `envp = { NULL }`, zero libc, zero dynamic linker, zero Node/Python).

## Artifacts
- `gs_all_trees_master_gate.elf` — `9,432 B`, SHA-256 `d65a50bf2f60049e3d0f1345c0efb0b64605424c5eb63394b2c2d9d758a6d7d8`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `gs_all_trees_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./gs_all_trees_master_gate.elf /path/to/gs-code
```

## Child Gates Invoked (Empty Env, Non-Symlink `lstat` Checked)
1. `selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf <root>/selfhost-pure-gs/subsystems`
2. `integration/gate/integration_master_gate.elf <root>/integration`
3. `integration/native-app/zero-libc/native_app_manifest_gate.elf <root>/integration/native-app/zero-libc`

## Fail-Closed Exit Codes
- `2`: bad argc or empty argument
- `3`: missing/non-dir repo root or `fork`/`wait4` failure
- `4`: symlink repo root or symlink child gate binary
- `7`: missing child gate binary
- `11`: child gate exited non-zero or terminated by signal

## Verified Negative Suite
`7/7 PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `symlink_root=4`, `missing_gate=7`, `nonzero_child=11`).
