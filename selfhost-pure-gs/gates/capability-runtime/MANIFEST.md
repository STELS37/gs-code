# capability-runtime — MANIFEST

**Task:** `GSR-CAPABILITY-IO-EFFECT-RUNTIME` (Phases 1–4 **DONE**)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/capability-runtime/`
**Spec:** `docs/CAPABILITY_IO_EFFECT_RUNTIME_SPEC.md` (`3,905 B`, sha256 `c0658aa6077b9c2a829cd622644709c0b0a87457f4426da0d2866232b26dcefb`)

## Binaries (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `lstat`+`O_NOFOLLOW`, in-process `gs_sha256`)

| Phase | Binary | Bytes | SHA-256 | Source |
|---:|---|---:|---|---|
| P1 | `gs_cap_effect_gate.elf` | `18,384` | `9ad0eb391e2b354c5ac54af1132f465a7c751c97a327f635bd392de3f6e38477` | `gs_cap_effect_gate.c` (`10,497 B`) |
| P2 | `gs_cap_seccomp_plan.elf` | `20,112` | `8129c618a8e9b0c6ea0344cd7b2b19c504ec3badf85120bf873e363502036ba7` | `gs_cap_seccomp_plan.c` (`15,772 B`) |
| P3 | `gs_cap_seccomp_launch.elf` | `18,416` | `6a124a980b1f55ce27bfca0f3edfd12198f9ead801e0a9a9067dbb00952e4751` | `gs_cap_seccomp_launch.c` (`9,046 B`) |

## Phase 4: Fleet Adoption Manifests (`manifests/`)

| App | Manifest | Effective Mask | Allowed | Denied |
|---|---|---:|---|---|
| `myvpn` | `manifests/myvpn.caps` | `0x49` | `fs.read,net.listen,clock.now` | `proc.exec,env.read` |
| `greenchat` | `manifests/greenchat.caps` | `0x4f` | `fs.read,fs.write,net.connect,net.listen,clock.now` | `proc.exec,env.read` |
| `ledger` | `manifests/ledger.caps` | `0xc3` | `fs.read,fs.write,clock.now,crypto.rand` | `proc.exec,env.read,net.connect,net.listen` |

### Phase 4 Verification Receipts (`env -i PATH=""`)

- `CAP_SUITE_GATE=PASS pinned=2/2 kernel_bpf=ENFORCED`
- `EXEC_STRICT_RC=0`: `gs_cap_effect_gate.elf selftest` inside strict baseline deny-all seccomp-bpf sandbox (`empty envp`) → `CAP_EFFECT_SELFTEST=PASS checks=5`
- `MYVPN_ALLOW_RC=0` (`0x49`), `GREENCHAT_ALLOW_RC=0` (`0x4f`), `LEDGER_ALLOW_RC=0` (`0xc3`), `LEDGER_DENY_RC=10` (`["net.connect","proc.exec"]`)
- `PLAN_MYVPN_RC=0` (`note_present=false`, deny-all fallback: `5` baseline / `28` denied syscalls)
