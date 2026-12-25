# capability-runtime — MANIFEST

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME` (Phases 1, 2 & 3)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/capability-runtime/`
**Spec:** `docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md` (`3,905 B`, sha256 `c0658aa6077b9c2a829cd622644709c0b0a87457f4426da0d2866232b26dcefb`)

## Phase 1: `gs_cap_effect_gate.elf`

| Field | Value |
|---|---|
| Binary | `gs_cap_effect_gate.elf` (`18,384 B`, sha256 `9ad0eb391e2b354c5ac54af1132f465a7c751c97a327f635bd392de3f6e38477`) |
| Source | `gs_cap_effect_gate.c` (`10,497 B`, sha256 `50cae9c43877e2a1538336203f6ad46fddeb0546776ee7c1c4c2d04b22dbb201`) |
| Build | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `lstat`+`O_NOFOLLOW`, in-process `gs_sha256` |

## Phase 2: `gs_cap_seccomp_plan.elf`

| Field | Value |
|---|---|
| Binary | `gs_cap_seccomp_plan.elf` (`20,112 B`, sha256 `8129c618a8e9b0c6ea0344cd7b2b19c504ec3badf85120bf873e363502036ba7`) |
| Source | `gs_cap_seccomp_plan.c` (`15,772 B`, sha256 `af441043be4f6957d67a006ed5aa97a145d54c5f4c2f5d6d1e084c3e368dc559`) |
| Build | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `lstat`+`O_NOFOLLOW`, in-process `gs_sha256` |

## Phase 3: `gs_cap_seccomp_launch.elf` (Kernel Seccomp-BPF Enforcer & Suite Gate)

| Field | Value |
|---|---|
| Binary | `gs_cap_seccomp_launch.elf` (`18,416 B`, sha256 `6a124a980b1f55ce27bfca0f3edfd12198f9ead801e0a9a9067dbb00952e4751`) |
| Source | `gs_cap_seccomp_launch.c` (`9,046 B`, sha256 `fe7485615989cf11cbc4d343b53a0ba683deeef90ac277c218b7094fbdeb704d`) |
| Build | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `lstat`+`O_NOFOLLOW`, in-process `gs_sha256` |

### Verification (`env -i PATH=""`)

- `CAP_SECCOMP_LAUNCH_SELFTEST=PASS kernel_bpf=ENFORCED blocked_syscall=getrandom errno=EPERM`
- `CAP_SUITE_GATE=PASS pinned=2/2 kernel_bpf=ENFORCED`
- Fail-closed negatives (`4/4 PASS`): `NEG_TAMPER=9`, `NEG_MISSING=3`, `NEG_SYMLINK=4`, `NEG_ARGC0=2`
