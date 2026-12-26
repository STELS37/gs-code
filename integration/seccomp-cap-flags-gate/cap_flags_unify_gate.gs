// integration/seccomp-cap-flags-gate/cap_flags_unify_gate.gs
// Unified Pure-GS Zero-Libc Gate: seccomp-BPF + capability flags 0..31 (fail-closed on 8..31)
// + SYSCALL_UNLOCK_SPEC.md enforcement for getsockname(51), getsockopt(55), rt_sigaction(13).
//
// Entry: --ordinal 0 --regions 0 --scalars 8 --scalar-result
// Return codes:
//     0 = PASS
//   701 = ERR_CAP_MASK_RANGE (cap_mask < 0 || cap_mask > 2147483647)
//   702 = ERR_SCOPE_MASK_RANGE (scope_mask < 0 || scope_mask > 2147483647)
//   703 = ERR_CAP_ESCALATION ((cap_mask & scope_mask) != cap_mask)
//   704 = ERR_HIGH_CAP_FLAG_8_31 (any reserved flag bit 8..31 set: cap_mask >= 256)
//   705 = ERR_MID_CAP_FLAG_5_7 (any undeclared flag bit 5..7 set: cap_mask > 31)
//   706 = ERR_BAD_MODE (mode not in {0=GSE4, 1=cap-runtime})
//   707 = ERR_BAD_RT_SIG_READY (rt_sig_ready not in {0, 1})
//   710 = ERR_SECCOMP_HARD_DENIED_SYSCALL (59,322,101,321,165,246,425)
//   711 = ERR_GETSOCKNAME_DENIED (nr=51 without net cap bit)
//   712 = ERR_GETSOCKOPT_DENIED (nr=55 without net cap bit)
//   713 = ERR_RT_SIGACTION_NOT_UNLOCKED (nr=13 while rt_sig_ready == 0)
//   720 = ERR_SECCOMP_BPF_LEN (bpf_len < 1 || bpf_len > 4096)
//   721 = ERR_SECCOMP_BPF_OFF (bpf_off < 0 || bpf_off > 60 || (bpf_off & 3) != 0)
//   722 = ERR_SECCOMP_BPF_ACT (not in {KILL=0, ALLOW=2147418112, ERRNO=327680, TRAP=196608})

fn cfu_hard_denied(nr: int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

fn cfu_has_net_cap(cap_mask: int, mode: int) -> int =
  mode == 0 ? (((cap_mask & 16) != 0) ? 1 : 0) : (((cap_mask & 2) != 0) ? 1 : 0);

fn cfu_bpf_act_ok(act: int) -> int =
  (act == 0 || act == 2147418112 || act == 327680 || act == 196608) ? 1 : 0;

fn cap_flags_unify_gate(
  cap_mask: int,
  scope_mask: int,
  syscall_nr: int,
  bpf_len: int,
  bpf_off: int,
  bpf_act: int,
  mode: int,
  rt_sig_ready: int
) -> int =
  (mode != 0 && mode != 1) ? 706 :
  ((rt_sig_ready != 0 && rt_sig_ready != 1) ? 707 :
  ((cap_mask < 0 || cap_mask > 2147483647) ? 701 :
  ((scope_mask < 0 || scope_mask > 2147483647) ? 702 :
  ((cap_mask >= 256) ? 704 :
  ((cap_mask > 31) ? 705 :
  (((cap_mask & scope_mask) != cap_mask) ? 703 :
  ((cfu_hard_denied(syscall_nr) == 1) ? 710 :
  ((syscall_nr == 51 && cfu_has_net_cap(cap_mask, mode) == 0) ? 711 :
  ((syscall_nr == 55 && cfu_has_net_cap(cap_mask, mode) == 0) ? 712 :
  ((syscall_nr == 13 && rt_sig_ready == 0) ? 713 :
  ((bpf_len < 1 || bpf_len > 4096) ? 720 :
  ((bpf_off < 0 || bpf_off > 60 || (bpf_off & 3) != 0) ? 721 :
  ((cfu_bpf_act_ok(bpf_act) == 0) ? 722 : 0)))))))))))));
