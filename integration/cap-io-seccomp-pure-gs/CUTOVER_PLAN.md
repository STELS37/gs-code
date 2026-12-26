# Pure-GS Cap-IO Seccomp Sandbox Prototype & Cutover Plan

**Task:** `GS-MASTER-CAP-IO-SECCOMP-PURE-GS` → `GS-MASTER-CAP-IO-REAL-PARITY-AND-SWITCHOVER`  
**Status:** Isolated prototype complete & real-app parity verified (`29/29 PASS` in `build_and_test.sh`, `DET=2/2`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `GS_CAP_BPF_RUN_BIN` override wired in `scripts/test-cap-bpf-apps.sh` (passes `ops_policy_oracle_gs.elf` zero-libc check; pre-existing `ERR S1` on `greenchat` `law` block blocks full `6/6`)).  
**`examples/cap-io-service/gs_cap_bpf_run.c`:** **RETAINED** (default C reference for mandatory check `test-cap-bpf-apps` in `ci/mandatory-checks.json`, plus 4 caller scripts & 2 docs; active `gs_driver_p3.elf` runtime fence untouched). Opt-in prototype testing is now wired via `GS_CAP_BPF_RUN_BIN`.

## 1. Delivered Prototype (`integration/cap-io-seccomp-pure-gs/`)

- `gs_rt_seccomp.s`: Zero-libc x86-64 SysV AMD64 assembly syscall/ABI module exporting 10 primitives:
  - `gs_sys_mmap(addr, len, prot, flags, fd, off)` (NR `9`, `r10=rcx`)
  - `gs_sys_munmap(addr, len)` (NR `11`)
  - `gs_sys_prctl(option, arg2, arg3, arg4, arg5)` (NR `157`, `r10=rcx`)
  - `gs_sys_seccomp(op, flags, args)` (NR `317`)
  - `gs_sys_openat(dirfd, path, flags, mode)` (NR `257`, `r10=rcx`)
  - `gs_sys_read(fd, buf, len)` (NR `0`)
  - `gs_sys_write(fd, buf, len)` (NR `1`)
  - `gs_sys_close(fd)` (NR `3`)
  - `gs_sys_exit_group(status)` (NR `231`)
  - `gs_rt_exec_at_entry(e_entry, initial_sp)` (synthetic SysV stack switch + `jmp rdi`)
- `gs_cap_bpf_run_proto.s`: Standalone zero-libc ELF64 seccomp-BPF sandbox runner (linked at `-Ttext-segment=0x1000000`, `gs_cap_bpf_run_proto.elf` = `8,984 B`, SHA-256 `5f874d439a28cc3d5a2ed62066e15eaf64a603b7c1f100eb58e0d09c0ecb1d3f`). Embeds the exact 20-insn / 160-byte `pure-kv --allow-stack-seccomp` classic BPF filter matching `scripts/pure-gs/gs_cap_bpf_gen.elf`.
- `build_and_test.sh`: Pure-POSIX build, `DET=2/2` reproducibility check, ELF64 hygiene check, symbol check, positive/negative seccomp fail-closed suite, and exact parity comparison against a temporary compile of `examples/cap-io-service/gs_cap_bpf_run.c`.

## 2. Verification Summary

- Build: `as --64` + `ld -static --no-dynamic-linker -s -nostdlib -e _start -Ttext-segment=0x1000000` (zero `.c`, zero libc).
- Binary: `8,984 B` (696 B smaller than the `9,680 B` C reference), `INTERP=0 DYN_SEC=0 NEEDED=0`, `LOAD` vaddr `0x0000000001000000`.
- Reproducibility: `2/2` bit-exact (`5f874d439a28cc3d5a2ed62066e15eaf64a603b7c1f100eb58e0d09c0ecb1d3f`).
- Tests: `29/29 PASS, FAIL=0` (positive `guest_ok`, `guest_mmap_rw`; negative fail-closed seccomp `getpid`→`-EPERM`/`rc=42`, `mmap(PROT_EXEC)`→`-EPERM`/`rc=43`, `openat`→`-EPERM`/`rc=44`; negative loader codes `2/10/11/12/13/18`; `env -i PATH=""`; 1:1 parity on rc/stdout/stderr with `gs_cap_bpf_run.c`; `real_cap_io_service_parity` **4/4** binary `u64` vectors `405/65929/403/403`).
- `scripts/build-pure-gs.sh` root cause on `examples/cap-io-service/main.gs`: returns `ERR S1` (`rc=1`) solely because `gs_launcher_p2.elf` does not flatten `import std/*` directives (10 transitive deps via `scripts/pure-gs/gs_build.elf --list-deps`). Once flattened (or built via `scripts/gs build --incremental`), `scripts/build-pure-gs.sh`, `gs_driver_p3.elf --det-compile`, and `scripts/gs build --incremental` all produce the identical zero-libc `4,387 B` ELF64 (`sha256=dab7f0b02c5be6c79fa4ef76013cede7d708c19731c4ec0540b51eb2dfa8b823`, `INTERP=0`, `DYNAMIC=0`, `LOAD=0x400000`). No blocker in fenced `gs_driver_p3.elf`.
- `GS_CAP_BPF_RUN_BIN` switchover check: `GS_CAP_BPF_RUN_BIN` override is wired in `scripts/test-cap-bpf-apps.sh` (`runner_mode=prebuilt` vs `gcc_ref`); `gs_cap_bpf_run_proto.elf` passes the `ops_policy_oracle_gs.elf` zero-libc check, and `scripts/test-cap-bpf-apps.sh` now invokes `gs_cap_bpf_gen.elf` directly (fixing `sh "$GEN"`). Full `6/6` run is currently blocked in both `prebuilt` and `gcc_ref` modes by a pre-existing `ERR S1` when `gs_driver_p3.elf` compiles `apps/pure-gs/greenchat/main.gs` (`law gc_zero_baseline_contract`).

## 3. Cutover Plan (When `gs_driver_p3.elf` Fence Lifts)

1. Promote `gs_sys_mmap`, `gs_sys_munmap`, `gs_sys_prctl`, `gs_sys_seccomp`, and `gs_rt_exec_at_entry` from `gs_rt_seccomp.s` into `selfhost-pure-gs/runtime/gs_rt_proc.s` (gated under explicit capability flags per `docs/SYSCALL_UNLOCK_CUTOVER_PLAN.md`).
2. Add high-base link flag (`-Ttext-segment=0x1000000`) support to the pure-GS emitter/linker.
3. Update all 4 caller scripts (`scripts/gs`, `scripts/test-cap-bpf-apps.sh`, `examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh`, `selfhost-pure-gs/gates/frame-envelope/test_bpf_sandbox.sh`) and 2 docs (`docs/CAPABILITY_IO_RUNTIME_SPEC.md`, `docs/ZERO_COPY_FRAME_ABI_SPEC.md`) to use `gs_cap_bpf_run_proto.elf` (or the compiler-emitted successor).
4. Delete `examples/cap-io-service/gs_cap_bpf_run.c` in the same cutover commit after `test-cap-bpf-apps` and `test-effect-seccomp-bpf` pass green.
