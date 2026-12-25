// Pure-GS Negative Isolation & seccomp-BPF Policy Verifier (C-FREEZE: zero C, zero .sh).
// Compiled via gs_driver_p3.elf --det-compile to static zero-libc ELF64
// (INTERP=0 DYNAMIC=0 NEEDED=0 DET=true).
//
// Frame ABI v1 (16 x i32 region, --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0):
//   buf[0] = op:
//     0 = verify (effect_mask, bpf_insns, bpf_bytes) layout against golden table
//     1 = check syscall decision (effect_mask, nr, arg0_low, arg2_flags, expected)
//   buf[1] = effect_mask (0=base/pure, 8=time, 16=fs_ro, 32=fs_rw, 64=net_tcp, 128=mem,
//                         24=time+fs_ro, 160=fs_rw+mem, 48=fs_ro+fs_rw, 192=net_tcp+mem, 248=all)
//   buf[2] = observed_insns (op=0) or syscall_nr (op=1)
//   buf[3] = observed_bytes (op=0) or arg0_low / clk_id / domain (op=1)
//   buf[4] = arg2_flags (op=1: openat flags, mmap prot, socket type)
//   buf[5] = expected_decision (op=1: 1=ALLOW, 0=SIG_31)
//
// Output:
//   buf[0] = status (0=PASS, -501=unknown op, -502=unknown effect_mask,
//                    -503=BPF layout drift, -504=policy decision mismatch)
//   buf[1] = expected_insns (op=0) or computed_decision (op=1)
//   buf[2] = expected_bytes (op=0) or audit_flag (op=1: 0=clean, 1=fs_ro_O_CREAT_TRUNC_APPEND_gap, 2=net_tcp_socktype_gap)

fn pack_out(buf: ints, st: int, v1: int, v2: int) -> ints =
  let b0 = ints_set(buf, 0, st) in
  let b1 = ints_set(b0, 1, v1) in
  ints_set(b1, 2, v2);

fn exp_insns(mask: int) -> int =
  (mask == 0 ? 57
  : (mask == 8 ? 66
  : (mask == 16 ? 65
  : (mask == 32 ? 62
  : (mask == 64 ? 68
  : (mask == 256 ? 69
  : (mask == 272 ? 77
  : (mask == 128 ? 59
  : (mask == 24 ? 74
  : (mask == 160 ? 64
  : (mask == 48 ? 62
  : (mask == 192 ? 70
  : (mask == 248 ? 85
  : (mask == 504 ? 97 : -1))))))))))))));

fn has_bit(mask: int, bit: int) -> int =
  (((mask / bit) % 2) == 1) ? 1 : 0;

fn eval_openat(ro_on: int, rw_on: int, a2: int) -> int =
  let has_nof = has_bit(a2, 131072) in
  let accmode = a2 % 4 in
  let ro_bad = (has_bit(a2, 64) == 1 || has_bit(a2, 512) == 1 || has_bit(a2, 1024) == 1) ? 1 : 0 in
  ((has_nof == 0) ? 0
  : ((rw_on == 1) ? 1
  : ((ro_on == 1 && accmode == 0 && ro_bad == 0) ? 1 : 0)));

fn eval_syscall(mask: int, nr: int, a0: int, a2: int) -> int =
  let t_on  = has_bit(mask, 8) in
  let ro_on = has_bit(mask, 16) in
  let rw_on = has_bit(mask, 32) in
  let nt_on = has_bit(mask, 64) in
  let mm_on = has_bit(mask, 128) in
  let pr_on = has_bit(mask, 256) in
  ((nr == 60 || nr == 231) ? 1
  : ((nr == 0 || nr == 1) ? 1
  : ((nr == 9) ? ((a2 == 3) ? 1 : 0)
  : ((nr == 228) ? ((t_on == 1 && (a0 == 0 || a0 == 1)) ? 1 : 0)
  : ((nr == 3) ? ((ro_on == 1 || rw_on == 1) ? 1 : 0)
  : ((nr == 257) ? eval_openat(ro_on, rw_on, a2)
  : ((nr == 41) ? ((nt_on == 1 && (a0 == 2 || a0 == 10) && (a2 % 256) == 1) ? 1 : 0)
  : ((nr == 232) ? nt_on
  : ((nr == 11) ? mm_on
  : ((nr == 58 || nr == 59 || nr == 61) ? pr_on
  : ((nr == 293) ? ((pr_on == 1 && (a2 & (0 - 526337)) == 0) ? 1 : 0) : 0)))))))))));

fn audit_flag(mask: int, nr: int, a2: int) -> int =
  let ro_on = has_bit(mask, 16) in
  let rw_on = has_bit(mask, 32) in
  let nt_on = has_bit(mask, 64) in
  let ro_gap = (has_bit(a2, 64) == 1 || has_bit(a2, 512) == 1 || has_bit(a2, 1024) == 1) ? 1 : 0 in
  ((nr == 257 && ro_on == 1 && rw_on == 0 && ro_gap == 1) ? 1
  : ((nr == 41 && nt_on == 1 && (a2 % 256) != 1) ? 2 : 0));

fn check_layout(buf: ints, mask: int, obs_i: int, obs_b: int) -> ints =
  let ei = exp_insns(mask) in
  let eb = ei * 8 in
  ((ei < 0) ? pack_out(buf, -502, 0, 0)
  : ((obs_i == ei && obs_b == eb) ? pack_out(buf, 0, ei, eb)
  : pack_out(buf, -503, ei, eb)));

fn check_policy(buf: ints, mask: int, nr: int, a0: int, a2: int, exp: int) -> ints =
  let got = eval_syscall(mask, nr, a0, a2) in
  let af  = audit_flag(mask, nr, a2) in
  ((got == exp) ? pack_out(buf, 0, got, af)
  : pack_out(buf, -504, got, af));

fn effect_isolation_matrix(buf: ints) -> ints =
  let op   = ints_get(buf, 0, 0) in
  let mask = ints_get(buf, 1, 0) in
  let v2   = ints_get(buf, 2, 0) in
  let v3   = ints_get(buf, 3, 0) in
  let v4   = ints_get(buf, 4, 0) in
  let exp  = ints_get(buf, 5, 0) in
  ((op == 0) ? check_layout(buf, mask, v2, v3)
  : ((op == 1) ? check_policy(buf, mask, v2, v3, v4, exp)
  : pack_out(buf, -501, 0, 0)));
