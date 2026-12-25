# capability-runtime — MANIFEST

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME` (Phases 1–4 **DONE**) + `GS-SELFHOST-PURE-GS-NEXT-C-CLUSTER-PORT3` (**DONE**)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/capability-runtime/`
**Spec:** `docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md` (`3,905 B`, sha256 `c0658aa6077b9c2a829cd622644709c0b0a87457f4426da0d2866232b26dcefb`)

## Binaries (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `O_RDONLY|O_NOFOLLOW|O_NONBLOCK` + `fstat`, in-process FIPS 180-4 SHA-256)

| Phase | Binary | Bytes | SHA-256 | Source |
|---:|---|---:|---|---|
| P1 | `gs_cap_effect_gate.elf` | `79,462` | `aa87e60ae937f1db5955d39a9ba26d84a7518316a2888cfd4d73e9f0cce27354` | `gs_cap_effect_gate_pure.gs` (pure-GS zero-libc; self-sandboxed via compiler-emitted `prctl`+`seccomp` filter `len=74`) |
| P2 | `gs_cap_seccomp_plan.elf` | `107,408` | `563fae43247b42201faf2ffd428bb38d6ec0f1d2cfc307ceb300acde92cc3b48` | `gs_cap_seccomp_plan_pure.gs` (pure-GS zero-libc; self-sandboxed via compiler-emitted `prctl`+`seccomp` filter) |
| P3 | `gs_cap_seccomp_launch.elf` | `18,416` | `e69e1c34dbaf9f61be23ea1ebd60afdae90894bb5fd3184f616cb495930587d9` | `gs_cap_seccomp_launch.c` (`8,375 B`) |

## Phase 4: Fleet Adoption Manifests (`manifests/`)

| App | Manifest | Effective Mask | Allowed | Denied |
|---|---|---:|---|---|
| `myvpn` | `manifests/myvpn.caps` | `0x49` | `fs.read,net.listen,clock.now` | `proc.exec,env.read` |
| `greenchat` | `manifests/greenchat.caps` | `0x4f` | `fs.read,fs.write,net.connect,net.listen,clock.now` | `proc.exec,env.read` |
| `ledger` | `manifests/ledger.caps` | `0xc3` | `fs.read,fs.write,clock.now,crypto.rand` | `proc.exec,env.read,net.connect,net.listen` |

### Pure-GS Cutover Verification Receipts (`env -i PATH=""`)

- `PARITY_RESULT ok=32 fail=0 total=32` (100% byte-for-byte CLI parity + fail-closed negative cases against retired C baselines `gs_cap_effect_gate.c` `8,992 B` + `gs_cap_seccomp_plan.c` `14,230 B` = `-23,222 B` C removed)
- Determinism: 2x `--det-compile --regions 0 --scalars 0 --zero-owned` identical SHA-256 on both ELFs
- Zero-libc: `INTERP=0 DYN=0 NEEDED=0` on both ELFs
- `CAP_SECCOMP_LAUNCH_SELFTEST=PASS kernel_bpf=ENFORCED blocked_syscall=getrandom errno=EPERM`
- Note: pure-GS `gs_cap_effect_gate.elf` / `gs_cap_seccomp_plan.elf` install their own compiler-emitted `prctl(PR_SET_NO_NEW_PRIVS)` + `seccomp(SECCOMP_SET_MODE_FILTER)` sandbox at process start derived from `effect(...)`, so running them nested under `gs_cap_seccomp_launch.elf exec-strict` (whose 7-syscall baseline omits `prctl`/`seccomp`) returns `EPERM` from the nested filter installation (exit code 5).
