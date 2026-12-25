# capability-runtime — MANIFEST

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME` (Phase 1)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/capability-runtime/`
**Spec:** `docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md` (`3,905 B`, sha256 `c0658aa6077b9c2a829cd622644709c0b0a87457f4426da0d2866232b26dcefb`)

## Artifact Metadata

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

## Verification (`env -i PATH=""`)

- `SELFTEST_RC=0`: `CAP_EFFECT_SELFTEST=PASS checks=5`
- `POS_ALLOW_RC=0`: `allow_mask=0x59`, `deny_mask=0x30`, `effective_mask=0x49`, `requested_mask=0x49`, `escalated=[]`
- `POS_NONE_RC=0`: `requested_mask=0x0`, `escalated=[]`
- Fail-closed negatives (`7/7 PASS`): `NEG_DENY_ESC_RC=10` (`["proc.exec","crypto.rand"]`), `NEG_BAD_MANIFEST_CAP=5`, `NEG_BAD_VER=7`, `NEG_BAD_REQ_CAP=5`, `NEG_MISSING=3`, `NEG_SYMLINK=4`, `NEG_ARGC0=2`
