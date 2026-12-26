# Pure-GS Cap-IO Seccomp Sandbox Prototype & Cutover Plan

**Task:** `GS-MASTER-CAP-IO-SECCOMP-PURE-GS` → `GS-MASTER-CAP-IO-REAL-PARITY-AND-SWITCHOVER` → `GS-MASTER-TEST-CAP-BPF-APPS-6-OF-6` → `GS-REVOLUTION-GATE-AND-CAP-BPF-CUTOVER`  
**Status:** Isolated prototype complete & full `6/6 PASS` verified in **both** `gcc_ref` (`9,680 B`) and `prebuilt` (`gs_cap_bpf_run_proto.elf`, `8,984 B`) modes of `scripts/test-cap-bpf-apps.sh` (plus `29/29 PASS` in `build_and_test.sh`, `DET=2/2`, `INTERP=0 DYN_SEC=0 NEEDED=0`).  
**`examples/cap-io-service/gs_cap_bpf_run.c`:** **RETAINED** as fallback/comparison reference (`GS_CAP_BPF_USE_GCC_REF=1`), while `scripts/test-cap-bpf-apps.sh` now defaults to the prebuilt zero-libc pure-GS runner `integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.elf` (`8,984 B`, overrideable via `GS_CAP_BPF_RUN_BIN`). Active `gs_driver_p3.elf` runtime fence untouched.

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
- `scripts/test-cap-bpf-apps.sh` `ERR S1` root cause & fix: all 6 `apps/pure-gs/*/main.gs` contain Pillar 5 Zero-MD `law` blocks (`greenchat=2`, `office-managers-os=3`, `myvpn=5`, `slteshka=2`, `ledger=6`, `tender=1`). `scripts/test-cap-bpf-apps.sh` flattened `import std/*` but passed the raw snapshot directly to `gs_driver_p3.elf --det-compile` without running `scripts/pure-gs/gs_semantic_lower_cli.elf`, unlike `scripts/verify-pure-gs-revolution.sh:412-420`. Adding the exact canonical `gs_semantic_lower_cli.elf` lowering pass (leaving all `apps/pure-gs/*/main.gs` `law` blocks and Pillar 5 untouched) resolved `ERR S1` completely.
- Full `scripts/test-cap-bpf-apps.sh` verification (`6/6` zero & nz parity, `zero_libc=1`):
  - `runner_mode=gcc_ref` (`9,680 B`): `GS_CAP_BPF_APPS=PASS apps=6/6 zero_parity=6/6 nz_parity=6/6 runs=5 total_raw_ms=77 total_bpf_ms=103 zero_libc=1`.
  - `runner_mode=prebuilt` (`GS_CAP_BPF_RUN_BIN=integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.elf`, `8,984 B`): `GS_CAP_BPF_APPS=PASS apps=6/6 zero_parity=6/6 nz_parity=6/6 runs=5 total_raw_ms=49 total_bpf_ms=48 zero_libc=1`.
  - Per-app exact vectors (`zero` / `nz`): `greenchat` (`16q`, `139,363 B`, `90003`/`90044`), `office-managers-os` (`8q`, `145,299 B`, `-1`/`-1`), `myvpn` (`15q`, `51,283 B`, `60050`/`71605`), `slteshka` (`15q`, `173,091 B`, `3010101`/`99000`), `ledger` (`15q`, `94,467 B`, `19`/`12`), `tender` (`6q`, `200,931 B`, `90099`/`90001`).

## 3. Cutover Plan (When `gs_driver_p3.elf` Fence Lifts)

1. Promote `gs_sys_mmap`, `gs_sys_munmap`, `gs_sys_prctl`, `gs_sys_seccomp`, and `gs_rt_exec_at_entry` from `gs_rt_seccomp.s` into `selfhost-pure-gs/runtime/gs_rt_proc.s` (gated under explicit capability flags per `docs/SYSCALL_UNLOCK_CUTOVER_PLAN.md`).
2. Add high-base link flag (`-Ttext-segment=0x1000000`) support to the pure-GS emitter/linker.
3. Update all 4 caller scripts (`scripts/gs`, `scripts/test-cap-bpf-apps.sh`, `examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh`, `selfhost-pure-gs/gates/frame-envelope/test_bpf_sandbox.sh`) and 2 docs (`docs/CAPABILITY_IO_RUNTIME_SPEC.md`, `docs/ZERO_COPY_FRAME_ABI_SPEC.md`) to use `gs_cap_bpf_run_proto.elf` (or the compiler-emitted successor).
4. Delete `examples/cap-io-service/gs_cap_bpf_run.c` in the same cutover commit after `test-cap-bpf-apps` and `test-effect-seccomp-bpf` pass green.

## 4. `GS-REVOLUTION-GATE-AND-CAP-BPF-CUTOVER` (2026-12-26)

- **`scripts/test-cap-bpf-apps.sh` default cutover:** switched default runner to `integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.elf` (`8,984 B`, `runner_mode=prebuilt`), keeping `GS_CAP_BPF_RUN_BIN` override and `GS_CAP_BPF_USE_GCC_REF=1` fallback/comparison against `examples/cap-io-service/gs_cap_bpf_run.c` (`9,680 B`, `runner_mode=gcc_ref`).
- **Dual-mode verification (`6/6 PASS`, `zero_parity=6/6`, `nz_parity=6/6`, `zero_libc=1`, concurrent runs):**
  - Default (`runner_mode=prebuilt`, `8,984 B`): `GS_CAP_BPF_APPS=PASS apps=6/6 zero_parity=6/6 nz_parity=6/6 runner_mode=prebuilt runner=8984B bpf=insns/B runs=5 total_raw_ms=126 total_bpf_ms=148 zero_libc=1`.
  - Fallback (`GS_CAP_BPF_USE_GCC_REF=1`, `runner_mode=gcc_ref`, `9,680 B`): `GS_CAP_BPF_APPS=PASS apps=6/6 zero_parity=6/6 nz_parity=6/6 runner_mode=gcc_ref runner=9680B bpf=insns/B runs=5 total_raw_ms=63 total_bpf_ms=112 zero_libc=1`.
  - Note: under sequential load (prior run), `prebuilt` measured `49/48 ms` vs `gcc_ref` `77/103 ms`.
- **Pillar 5 gate fix (`scripts/verify-pure-gs-revolution.sh:605-607`):** repaired the broken Batch 9 (`f2031467`) substitution (`if [ -x ]; then sh "$APPS_DIR"`) to invoke `"$ROOT/scripts/pure-gs/gs_semantic_suite.elf" "$APPS_DIR"` (matching steps 5b–5e).
- **Pre-existing Pillar 5 findings observed during end-to-end check (out of scope, tracked for next slice):**
  - `scripts/pure-gs/gs_semantic_suite.elf` (Batch 9 embedded wrapper) still calls 3 retired `.sh` scripts internally: `gs-law-verify.sh` (rc=2 `No such file`), `gs-xray.sh`, and `gs-machine-prove.sh`.
  - `scripts/pure-gs/gs_law_verify.elf --dir apps/pure-gs` currently fails (`GS_LAW_VERIFY_DIR=FAIL files=0/2`, `GS_ERR|E_S1_PARSE|.../law_harness.clean.gs:1:1`).
  - `scripts/pure-gs/gs_xray_cli.elf audit apps/pure-gs` (`files=2 semantic_files=2/2 auto_covered=160/160`) and `scripts/pure-gs/gs_machine_prove.elf --dir apps/pure-gs` (`files=2/2 PASS`) both exit `0`.
