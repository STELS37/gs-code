# All-Trees Unified Master Gate v4 (`gs_all_trees_master_gate.elf`)

Top-level deterministic standalone zero-libc x86-64 ELF64 orchestrator gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (raw Linux `fork`/`execve`/`wait4` with empty `envp = { NULL }`, zero libc, zero dynamic linker, zero Node/Python).

## Artifacts
- `gs_all_trees_master_gate.elf` — `9,864 B`, SHA-256 `2c6f18b9dc1ee2db35b871041fce4c9309eceffb51ec67dfcee72c002e1e37c2`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `gs_all_trees_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./gs_all_trees_master_gate.elf /path/to/gs-code
```

## Child Gates Invoked (6/6, Empty Env, Non-Symlink `lstat` Checked)
1. `selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf <root>/selfhost-pure-gs/subsystems`
2. `integration/gate/integration_master_gate.elf <root>/integration`
3. `integration/native-app/zero-libc/native_app_manifest_gate.elf <root>/integration/native-app/zero-libc`
4. `selfhost-pure-gs/gates/legacy-convergence/legacy_convergence_master_gate.elf <root>/selfhost-pure-gs/legacy-convergence`
5. `selfhost-pure-gs/gates/test-suites/test_suites_master_gate.elf <root>/test/zero-libc-core-suites`
6. `selfhost-pure-gs/gates/scripts-generators/scripts_generators_master_gate.elf <root>/scripts/zero-libc-generators`

## Fail-Closed Exit Codes
- `2`: bad argc or empty argument
- `3`: missing/non-dir repo root or `fork`/`wait4` failure
- `4`: symlink repo root or symlink child gate binary
- `7`: missing child gate binary
- `11`: child gate exited non-zero or terminated by signal

## Negative Suite
`10/10_PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `symlink_root=4`, `missing_gate1=7`, `nonzero_child=11`, `missing_gate6=7`, `symlink_gate6=4`, `nonzero_gate6=11`).
