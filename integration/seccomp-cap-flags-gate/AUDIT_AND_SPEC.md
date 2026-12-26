# Seccomp-BPF & Capability Flags 0..31 Unification Audit

**Task:** `GS-CODE-SECCOMP-CAP-FLAGS-AND-UNIFIED-GATE-CLOSURE`
**Isolated module:** `integration/seccomp-cap-flags-gate/cap_flags_unify_gate.{gs,elf}`

## 1. Findings Across `std/*.gs`, `tools/gs-cap-runtime/`, and `selfhost-pure-gs/runtime/`

| Source | Current state | Gap / Unification note |
|---|---|---|
| `std/frame_envelope_schema.gs` | Bits `0..4` (`1,2,4,8,16`), `fschema_cap_all()=31`. | Bits `5..7` and `8..31` are undeclared; `fschema_cap_mask_ok` rejects `>31`. |
| `std/stateful_cap_token.gs` | Enforces `fschema_cap_mask_ok`, monotonic attenuation, expiry, tag check. | Consistent with `std/frame_envelope_schema.gs` (`0..4` only). |
| `std/seccomp_bpf_insn.gs` | Validates `len in 1..4096`, `ld_abs k in 0..60` (4B-aligned), jumps, actions `{0, 0x7fff0000, 0x00050000, 0x00030000}`. | Standalone; not unified with capability mask checks. |
| `tools/gs-cap-runtime/gs_cap.gs` | Uses overloaded bits `0..4` (`1=event-loop, 2=net-tcp, 4=net-unix, 8=mmap-kv, 16=http1`). Hard-denies `{59,322,101,321,165,246,425}`. Allows `51` (`getsockname`) in `net-tcp`. | Does not include `55` (`getsockopt`) or `13` (`rt_sigaction`); bit semantics differ from GSE4 (`16=net` vs `2=net-tcp`). |
| `selfhost-pure-gs/runtime/gs_rt_net.s` | Exports `gs_sys_getsockopt` (`SYS=55`, lines 107–112) and `gs_sys_getsockname` (`SYS=51`, lines 114–118). | Implemented in ASM; pending wiring in `gs_driver_p3.c` once unlocked. |
| `selfhost-pure-gs/runtime/gs_rt_proc.s` | 12 process/time primitives. | `gs_sys_rt_sigaction` (`SYS=13`) is absent; gated by `rt_sig_ready` (`ERR=713`). |
| `std/frame-envelope.gs` | GSE4 4-region ABI v1. | Minor duplicate `fn fenv_err_cap() -> int = 5;` (lines 27–28), left untouched. |

## 2. Unified Policy Enforced by `cap_flags_unify_gate.elf`

- `cap_mask`, `scope_mask`: non-negative 31-bit ints (`0..2147483647`), fail-closed `701`/`702`.
- Reserved `flags 8..31` (`cap_mask >= 256`): fail-closed **`704`**.
- Undeclared `flags 5..7` (`cap_mask > 31`): fail-closed **`705`**.
- Attenuation `(cap_mask & scope_mask) != cap_mask`: fail-closed **`703`**.
- Seccomp hard-deny `{59,322,101,321,165,246,425}`: fail-closed **`710`**.
- `getsockname` (`51`): requires net bit (`16` in `mode=0`, `2` in `mode=1`), else **`711`**.
- `getsockopt` (`55`): requires net bit (`16` in `mode=0`, `2` in `mode=1`), else **`712`**.
- `rt_sigaction` (`13`): requires `rt_sig_ready == 1`, else **`713`**.
- Classic BPF / seccomp invariants: `bpf_len in 1..4096` (`720`), `bpf_off in 0..60` & 4B-aligned (`721`), `bpf_act in {0, 0x7fff0000, 0x00050000, 0x00030000}` (`722`).
