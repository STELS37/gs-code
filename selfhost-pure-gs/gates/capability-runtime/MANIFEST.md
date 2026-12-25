# capability-runtime — MANIFEST

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME` (Phase 1 & Phase 2)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/capability-runtime/`
**Spec:** `docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md` (`3,905 B`, sha256 `c0658aa6077b9c2a829cd622644709c0b0a87457f4426da0d2866232b26dcefb`)

## Phase 1: `gs_cap_effect_gate.elf`

| Field | Value |
|---|---|
| Binary | `gs_cap_effect_gate.elf` |
| Size | `18,384` bytes |
| SHA-256 (ELF) | `9ad0eb391e2b354c5ac54af1132f465a7c751c97a327f635bd392de3f6e38477` |
| Source | `gs_cap_effect_gate.c` |
| SHA-256 (src) | `50cae9c43877e2a1538336203f6ad46fddeb0546776ee7c1c4c2d04b22dbb201` |
| Deterministic Build | `DET=true` (`b1.elf == b2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `lstat` + `O_NOFOLLOW` (`rc=4`) |

- `SELFTEST_RC=0`: `CAP_EFFECT_SELFTEST=PASS checks=5`
- `POS_ALLOW_RC=0`: `allow_mask=0x59`, `deny_mask=0x30`, `effective_mask=0x49`, `requested_mask=0x49`, `escalated=[]`
- `POS_NONE_RC=0`: `requested_mask=0x0`, `escalated=[]`
- Fail-closed negatives (`7/7 PASS`): `NEG_DENY_ESC_RC=10`, `NEG_BAD_MANIFEST_CAP=5`, `NEG_BAD_VER=7`, `NEG_BAD_REQ_CAP=5`, `NEG_MISSING=3`, `NEG_SYMLINK=4`, `NEG_ARGC0=2`

## Phase 2: `gs_cap_seccomp_plan.elf`

| Field | Value |
|---|---|
| Binary | `gs_cap_seccomp_plan.elf` |
| Size | `20,112` bytes |
| SHA-256 (ELF) | `8129c618a8e9b0c6ea0344cd7b2b19c504ec3badf85120bf873e363502036ba7` |
| Source | `gs_cap_seccomp_plan.c` |
| SHA-256 (src) | `af441043be4f6957d67a006ed5aa97a145d54c5f4c2f5d6d1e084c3e368dc559` |
| Deterministic Build | `DET=true` (`b1.elf == b2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `lstat` + `O_NOFOLLOW` (`rc=4`) on manifest and target ELF64 |

### Verification (`env -i PATH=""`)

- `SELFTEST_RC=0`: `CAP_SECCOMP_PLAN_SELFTEST=PASS checks=2 syscalls=33`
- `POS_OK_RC=0`: `.note.gs.caps` `0x49` allowed (`bpf_instruction_count=24`, 18 allowed / 15 denied syscalls)
- `POS_NONOTE_RC=0`: missing `.note.gs.caps` defaults to deny-all (`active_mask=0x0`, `bpf_instruction_count=11`, 5 baseline / 28 denied syscalls)
- Fail-closed negatives (`7/7 PASS`): `NEG_ESC_RC=10` (`["proc.exec","crypto.rand"]`), `NEG_BAD_NOTE=9`, `NEG_SHORT_NOTE=9`, `NEG_CORRUPT_ELF=8`, `NEG_MISSING_ELF=3`, `NEG_SYMLINK_ELF=4`, `NEG_ARGC0=2`
