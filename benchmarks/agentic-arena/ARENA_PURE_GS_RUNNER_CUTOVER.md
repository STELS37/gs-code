# Pure-GS `effect(proc)` Arena Runner Cutover Spec

Baseline: `origin/main` `` (`tasks-v2.tsv` currently holds **** tasks, evolved past 52/68/84).

## Status
- **Verified pure-GS contract landed**: `arena_runner_contract.gs` → `arena_runner_contract.elf` ( B, sha256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, 6/6 live `env -i PATH=""` checks PASS).
- **Shell wrapper retained (not yet retired)**: `run-arena52-native.sh` remains active until S1–S5 lower the 4 `EF_PROC` syscalls (`sys_pipe2`, `sys_vfork`, `sys_execve`, `sys_wait4`).

## Empirical Compile Probes (`gs_driver_p3.elf`)
1. **`effect(proc)` calling `sys_pipe2` / `sys_vfork` / `sys_execve` / `sys_wait4`**: passes `gs_driver_p3.c` effect verification (`EF_PROC = 256`), strips `effect(proc)`, then fails at S1 with `E_S1_PARSE|check_syntax_or_function_signature`.
2. **`effect(pure)` calling `sys_pipe2`**: fails with `E_EFFECT_UNKNOWN|unknown_effect_pure` (no-effect functions omit `effect(...)`).
3. **`effect(proc)` pure-GS contract (no `sys_*` calls)**: builds cleanly (`GS_BUILD=OK zero_libc=1`).

## Updated Dependency Status (post `38567b49`)
`GS-PILLAR1-SYSCALL-AND-ARGC-LOWERING-FULL-CLOSURE` (`38567b49`) landed file-level S1-native `effect(openat..exit_group)` + `gs_cli_args` lowering in `gs_driver_p3.c` (verified by `native_cli_e2e.gs`).

| Runner Phase (`run-arena52-native.sh`) | Effect Mask | Status |
| --- | --- | --- |
| Parse `--limit` / `--all` / `--manifest` / `--tsv` | pure (`0`) | `gs_cli_args` landed in `38567b49` |
| Read `tasks-v2.tsv` & task `.gs` headers | `EF_FS_RO` (`16`) | `openat`/`read`/`close` landed in `38567b49` |
| Write output TSV & temp artifacts | `EF_FS_RW` (`32`) | `write`/`close` landed in `38567b49` |
| Spawn `gs_driver_p3.elf` & task ELF64 | `EF_PROC` (`256`) | **BLOCKED**: S1–S5 lowering missing for `sys_pipe2` (293, `flags & ~0x80800 == 0`), `sys_vfork` (58), `sys_execve` (59), `sys_wait4` (61) |
| Cold/cache/run timing | `EF_TIME` (`1`) | Pending `sys_clock_gettime` (228) lowering |
| Clean termination | baseline | `exit_group` (231) landed in `38567b49` |

Combined mask for the full runner: `EF_TIME | EF_FS_RO | EF_FS_RW | EF_PROC = 305`.
Once S1–S5 lower the 4 `EF_PROC` syscalls (and optional `sys_clock_gettime`), replace the contract stub with the live loop over `tasks-v2.tsv`, verify byte-exact parity against `run-arena52-native.sh`, and retire `run-arena52-native.sh`.
