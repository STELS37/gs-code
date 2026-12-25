// Pure-GS Zero-Libc EF_NET_TCP Daemon Event-Loop, seccomp-BPF & Systemd-Canary Contract Gate
// Subsystem: selfhost-pure-gs/integrations/ws-revssh-pure-gs/daemon-prep/ws_bridge_daemon_gate.{gs,elf}
// Anchor: 1d4e3efb (unified-runtime/ws_bridge_unified_gate.{gs,elf})
// Target: myvpn-revssh-ws-bridge.service on de2-netcup (127.0.0.1:20123 -> 127.0.0.1:20023)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[2048]       : magic 1465078068 ("WSD4" / 0x57534434)
//   s[2049]       : op (1=bpf_emit, 2=syscall_gate, 3=guard_endpoints, 4=daemon_init,
//                       5=accept_conn, 6=poll_rw, 7=sigterm, 8=tick, 9=health_check,
//                       99=selftest 16/16)
//   s[2050..2058] : op parameters
//   s[4400..4431] : persistent daemon state block
//   s[4500..4563] : tracked session slots (8 slots x 8 words)
//   s[6144..6399] : emitted classic seccomp-BPF struct sock_filter words (w0, w1 pairs)
//   s[8176..8183] : result [ok, err, out_len, aux0(act/pass), aux1(http/code/tot), aux2(active), aux3(state), aux4(bpf_insns)]

fn d_magic() -> int = 1465078068;
fn d_loopback_ip() -> int = 2130706433;
fn d_listen_port() -> int = 20123;
fn d_upstream_port() -> int = 20023;
fn d_eff_time() -> int = 8;
fn d_eff_net_tcp() -> int = 64;
fn d_eff_daemon() -> int = 72;
fn d_max_sessions_hard() -> int = 256;
fn d_sock_backlog() -> int = 128;
fn d_default_drain_ms() -> int = 15000;
fn d_out_bpf() -> int = 6144;

// Daemon states
fn dst_init() -> int = 0;
fn dst_ready() -> int = 1;
fn dst_serving() -> int = 2;
fn dst_draining() -> int = 3;
fn dst_stopped() -> int = 4;
fn dst_failed() -> int = 5;

// Action flags (returned in aux0)
fn da_listen_bind() -> int = 1;
fn da_bpf_install() -> int = 2;
fn da_accept_conn() -> int = 4;
fn da_reject_limit() -> int = 8;
fn da_reject_policy() -> int = 16;
fn da_relay_c2u() -> int = 32;
fn da_relay_u2c() -> int = 64;
fn da_shut_up_wr() -> int = 128;
fn da_shut_cl_wr() -> int = 256;
fn da_close_pair() -> int = 512;
fn da_drain_start() -> int = 1024;
fn da_graceful_exit() -> int = 2048;
fn da_force_timeout() -> int = 4096;
fn da_ready_ok() -> int = 8192;

fn d_g(s: ints, i: int) -> int = ints_get(s, i, 0);

fn d_set_res(s: ints, ok: int, err: int, olen: int, a0: int, a1: int, a2: int, a3: int, a4: int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 8176, ok), 8177, err), 8178, olen), 8179, a0) in
  ints_set(ints_set(ints_set(ints_set(s0, 8180, a1), 8181, a2), 8182, a3), 8183, a4);

fn d_fail(s: ints, err: int, a0: int, a1: int) -> ints =
  d_set_res(s, 0, err, 0, a0, a1, d_g(s, 4406), d_g(s, 4400), d_g(s, 4418));

// Effect lattice validation (unified 4f712df7: EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32, EF_NET_TCP=64, EF_MEM=128, EF_PROC=256)
fn d_eff_mask_valid(mask: int) -> int =
  (mask < 0 || mask > 504 || (mask & 7) != 0) ? 0 : 1;

fn d_eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

// Daemon seccomp-BPF allowlist for EF_NET_TCP | EF_TIME (fail-closed default: KILL_PROCESS)
fn d_syscall_allowed(mask: int, nr: int) -> int =
  (nr == 0 || nr == 1 || nr == 9 || nr == 60 || nr == 231) ? 1 :
  (nr == 228 ? d_eff_has(mask, d_eff_time()) :
  ((nr == 3 || nr == 7 || nr == 41 || nr == 42 || nr == 43 || nr == 48 ||
    nr == 49 || nr == 50 || nr == 54 || nr == 55 || nr == 232 || nr == 288)
      ? d_eff_has(mask, d_eff_net_tcp()) : 0));

fn d_count_syscalls(mask: int) -> int =
  5
  + d_syscall_allowed(mask, 3)
  + d_syscall_allowed(mask, 7)
  + d_syscall_allowed(mask, 41)
  + d_syscall_allowed(mask, 42)
  + d_syscall_allowed(mask, 43)
  + d_syscall_allowed(mask, 48)
  + d_syscall_allowed(mask, 49)
  + d_syscall_allowed(mask, 50)
  + d_syscall_allowed(mask, 54)
  + d_syscall_allowed(mask, 55)
  + d_syscall_allowed(mask, 228)
  + d_syscall_allowed(mask, 232)
  + d_syscall_allowed(mask, 288);

fn d_put_insn(s: ints, base: int, idx: int, w0: int, w1: int) -> ints =
  let o = base + (idx * 2) in
  ints_set(ints_set(s, o, w0), o + 1, w1);

fn d_maybe_emit_nr(s: ints, base: int, mask: int, nr: int, n: int, slot: int) -> ints =
  (d_syscall_allowed(mask, nr) != 0)
    ? d_put_insn(s, base, 4 + slot, ((n - slot) * 65536) + 21, nr)
    : s;

fn d_next_slot(mask: int, nr: int, slot: int) -> int =
  slot + d_syscall_allowed(mask, nr);

// Classic seccomp-BPF program layout (struct sock_filter[total]):
//   [0] ld [4]                        (0x20, 4)
//   [1] jeq AUDIT_ARCH_X86_64 +0 +1   (0x00010015, 0xC000003E)
//   [2] ret SECCOMP_RET_KILL_PROCESS  (0x06, 0x80000000)
//   [3] ld [0]                        (0x20, 0)
//   [4..4+N-1] jeq <nr> -> ret ALLOW
//   [4+N] ret SECCOMP_RET_KILL_PROCESS (0x06, 0x80000000)
//   [5+N] ret SECCOMP_RET_ALLOW        (0x06, 0x7FFF0000)
fn d_emit_bpf(s: ints, mask: int, sock_type: int) -> ints =
  d_eff_mask_valid(mask) == 0 ? d_fail(s, -103, 0, mask) :
  (d_eff_has(mask, d_eff_daemon()) == 0 || (mask & d_eff_daemon()) != d_eff_daemon()) ? d_fail(s, -103, 0, mask) :
  (sock_type != 0 && (sock_type % 256) != 1) ? d_fail(s, -105, 0, sock_type) :
  let base = d_out_bpf() in
  let n = d_count_syscalls(mask) in
  let total = 6 + n in
  let p0 = d_put_insn(s, base, 0, 32, 4) in
  let p1 = d_put_insn(p0, base, 1, 65557, -1073741762) in
  let p2 = d_put_insn(p1, base, 2, 6, -2147483648) in
  let p3 = d_put_insn(p2, base, 3, 32, 0) in
  let s0 = 0 in
  let e00 = d_maybe_emit_nr(p3, base, mask, 0, n, s0) in
  let s1 = d_next_slot(mask, 0, s0) in
  let e01 = d_maybe_emit_nr(e00, base, mask, 1, n, s1) in
  let s2 = d_next_slot(mask, 1, s1) in
  let e02 = d_maybe_emit_nr(e01, base, mask, 3, n, s2) in
  let s3 = d_next_slot(mask, 3, s2) in
  let e03 = d_maybe_emit_nr(e02, base, mask, 7, n, s3) in
  let s4 = d_next_slot(mask, 7, s3) in
  let e04 = d_maybe_emit_nr(e03, base, mask, 9, n, s4) in
  let s5 = d_next_slot(mask, 9, s4) in
  let e05 = d_maybe_emit_nr(e04, base, mask, 41, n, s5) in
  let s6 = d_next_slot(mask, 41, s5) in
  let e06 = d_maybe_emit_nr(e05, base, mask, 42, n, s6) in
  let s7 = d_next_slot(mask, 42, s6) in
  let e07 = d_maybe_emit_nr(e06, base, mask, 43, n, s7) in
  let s8 = d_next_slot(mask, 43, s7) in
  let e08 = d_maybe_emit_nr(e07, base, mask, 48, n, s8) in
  let s9 = d_next_slot(mask, 48, s8) in
  let e09 = d_maybe_emit_nr(e08, base, mask, 49, n, s9) in
  let s10 = d_next_slot(mask, 49, s9) in
  let e10 = d_maybe_emit_nr(e09, base, mask, 50, n, s10) in
  let s11 = d_next_slot(mask, 50, s10) in
  let e11 = d_maybe_emit_nr(e10, base, mask, 54, n, s11) in
  let s12 = d_next_slot(mask, 54, s11) in
  let e12 = d_maybe_emit_nr(e11, base, mask, 55, n, s12) in
  let s13 = d_next_slot(mask, 55, s12) in
  let e13 = d_maybe_emit_nr(e12, base, mask, 60, n, s13) in
  let s14 = d_next_slot(mask, 60, s13) in
  let e14 = d_maybe_emit_nr(e13, base, mask, 228, n, s14) in
  let s15 = d_next_slot(mask, 228, s14) in
  let e15 = d_maybe_emit_nr(e14, base, mask, 231, n, s15) in
  let s16 = d_next_slot(mask, 231, s15) in
  let e16 = d_maybe_emit_nr(e15, base, mask, 232, n, s16) in
  let s17 = d_next_slot(mask, 232, s16) in
  let e17 = d_maybe_emit_nr(e16, base, mask, 288, n, s17) in
  let pk = d_put_insn(e17, base, 4 + n, 6, -2147483648) in
  let pa = d_put_insn(pk, base, 5 + n, 6, 2147418112) in
  d_set_res(pa, 1, 0, total * 8, da_bpf_install(), total, d_g(pa, 4406), d_g(pa, 4400), total);

fn d_syscall_gate(s: ints, mask: int, nr: int, sock_type: int) -> ints =
  d_eff_mask_valid(mask) == 0 ? d_fail(s, -103, 0, nr) :
  (nr == 41 && sock_type != 0 && (sock_type % 256) != 1) ? d_fail(s, -105, 0, sock_type) :
  d_syscall_allowed(mask, nr) == 0 ? d_fail(s, -101, 0, nr) :
  d_set_res(s, 1, 0, 0, 1, nr, d_g(s, 4406), d_g(s, 4400), d_g(s, 4418));

fn d_guard_endpoints(s: ints, lip: int, lport: int, uip: int, uport: int) -> ints =
  lip != d_loopback_ip() ? d_fail(s, 10, da_reject_policy(), lip) :
  lport != d_listen_port() ? d_fail(s, 11, da_reject_policy(), lport) :
  uip != d_loopback_ip() ? d_fail(s, 12, da_reject_policy(), uip) :
  uport != d_upstream_port() ? d_fail(s, 13, da_reject_policy(), uport) :
  d_set_res(s, 1, 0, 0, da_listen_bind(), uport, d_g(s, 4406), d_g(s, 4400), d_g(s, 4418));

fn d_slot_base(idx: int) -> int = 4500 + (idx * 8);

fn d_clear_slot(s: ints, idx: int) -> ints =
  let b = d_slot_base(idx) in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, b, 0), b + 1, 0), b + 2, 0), b + 3, 0) in
  ints_set(ints_set(ints_set(ints_set(s0, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, 0);

fn d_clear_all_slots(s: ints) -> ints =
  d_clear_slot(d_clear_slot(d_clear_slot(d_clear_slot(
    d_clear_slot(d_clear_slot(d_clear_slot(d_clear_slot(s, 0), 1), 2), 3),
    4), 5), 6), 7);

fn d_daemon_init(s: ints, lip: int, lport: int, uip: int, uport: int, max_sess: int, mask: int, sock_type: int, now_ms: int) -> ints =
  let eg = d_guard_endpoints(s, lip, lport, uip, uport) in
  d_g(eg, 8176) == 0 ? eg :
  (max_sess < 1 || max_sess > d_max_sessions_hard()) ? d_fail(eg, 14, da_reject_policy(), max_sess) :
  let bf = d_emit_bpf(eg, mask, sock_type) in
  d_g(bf, 8176) == 0 ? bf :
  let insns = d_g(bf, 8183) in
  let c0 = d_clear_all_slots(bf) in
  let c1 = ints_set(ints_set(ints_set(ints_set(c0, 4400, dst_ready()), 4401, lip), 4402, lport), 4403, uip) in
  let c2 = ints_set(ints_set(ints_set(ints_set(c1, 4404, uport), 4405, max_sess), 4406, 0), 4407, 0) in
  let c3 = ints_set(ints_set(ints_set(ints_set(c2, 4408, 0), 4409, 0), 4410, 0), 4411, 0) in
  let c4 = ints_set(ints_set(ints_set(ints_set(c3, 4412, 0), 4413, 0), 4414, d_default_drain_ms()), 4415, now_ms) in
  let c5 = ints_set(ints_set(ints_set(ints_set(c4, 4416, 1), 4417, 1), 4418, insns), 4419, mask) in
  let c6 = ints_set(ints_set(ints_set(ints_set(c5, 4420, d_sock_backlog()), 4421, 0), 4422, 0), 4423, 0) in
  let act = da_listen_bind() | da_bpf_install() | da_ready_ok() in
  let c7 = ints_set(c6, 4424, act) in
  d_set_res(c7, 1, 0, insns * 8, act, 200, 0, dst_ready(), insns);

fn d_accept_rej_pol(s: ints, err: int, a1: int) -> ints =
  d_fail(ints_set(s, 4423, d_g(s, 4423) + 1), err, da_reject_policy(), a1);

fn d_accept_rej_lim(s: ints, act_cnt: int) -> ints =
  d_fail(ints_set(s, 4408, d_g(s, 4408) + 1), 23, da_reject_limit(), act_cnt);

fn d_accept_ok(s: ints, slot: int, now_ms: int) -> ints =
  let sb = d_slot_base(slot) in
  let na = d_g(s, 4406) + 1 in
  let ta = d_g(s, 4407) + 1 in
  let bi = d_g(s, 4418) in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, sb, 1), sb + 1, 10 + slot), sb + 2, 100 + slot), sb + 7, now_ms) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4400, dst_serving()), 4406, na), 4407, ta), 4415, now_ms) in
  let s2 = ints_set(s1, 4424, da_accept_conn()) in
  d_set_res(s2, 1, 0, 0, da_accept_conn(), 10 + slot, na, dst_serving(), bi);

fn d_accept_conn(s: ints, slot: int, peer_ip: int, now_ms: int) -> ints =
  let st = d_g(s, 4400) in
  (st != dst_ready() && st != dst_serving()) ? d_accept_rej_pol(s, 20, 503) :
  (slot < 0 || slot > 7) ? d_fail(s, 21, da_reject_policy(), slot) :
  peer_ip != d_loopback_ip() ? d_accept_rej_pol(s, 22, peer_ip) :
  d_g(s, 4406) >= d_g(s, 4405) ? d_accept_rej_lim(s, d_g(s, 4406)) :
  d_g(s, d_slot_base(slot)) != 0 ? d_fail(s, 24, da_reject_policy(), slot) :
  d_accept_ok(s, slot, now_ms);

fn d_poll_do_close(s: ints, slot: int, tot_b: int, act: int) -> ints =
  let na = d_g(s, 4406) > 0 ? (d_g(s, 4406) - 1) : 0 in
  let dr = d_g(s, 4400) == dst_draining() ? 1 : 0 in
  let cc = d_g(s, 4409) + 1 in
  let hc = d_g(s, 4422) + 1 in
  let bi = d_g(s, 4418) in
  let nst = (dr == 1 && na == 0) ? dst_stopped() : (dr == 1 ? dst_draining() : (na == 0 ? dst_ready() : dst_serving())) in
  let nact = (dr == 1 && na == 0) ? (act | da_graceful_exit()) : act in
  let s1 = d_clear_slot(s, slot) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4406, na), 4409, cc), 4422, hc), 4400, nst) in
  let s3 = ints_set(s2, 4424, nact) in
  d_set_res(s3, 1, 0, tot_b, nact, 0, na, nst, bi);

fn d_poll_keep_open(s: ints, sb: int, cfin1: int, ufin1: int, hc_inc: int, now_ms: int, tot_b: int, act: int) -> ints =
  let nsst = cfin1 == 1 ? 2 : (ufin1 == 1 ? 3 : 1) in
  let hc = d_g(s, 4422) + hc_inc in
  let ac = d_g(s, 4406) in
  let st = d_g(s, 4400) in
  let bi = d_g(s, 4418) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, sb, nsst), sb + 5, cfin1), sb + 6, ufin1), sb + 7, now_ms) in
  let s2 = ints_set(ints_set(s1, 4422, hc), 4424, act) in
  d_set_res(s2, 1, 0, tot_b, act, nsst, ac, st, bi);

fn d_poll_rw_ok(s: ints, slot: int, ev: int, bc2u: int, bu2c: int, now_ms: int) -> ints =
  let sb = d_slot_base(slot) in
  let cfin0 = d_g(s, sb + 5) in
  let ufin0 = d_g(s, sb + 6) in
  let r1 = (ev & 1) != 0 ? bc2u : 0 in
  let r2 = (ev & 2) != 0 ? bu2c : 0 in
  let act_r1 = r1 > 0 ? da_relay_c2u() : 0 in
  let act_r2 = r2 > 0 ? da_relay_u2c() : 0 in
  let got_fc = (ev & 4) != 0 ? 1 : 0 in
  let got_fu = (ev & 8) != 0 ? 1 : 0 in
  let got_er = (ev & 16) != 0 ? 1 : 0 in
  let cfin1 = (got_fc == 1 || got_er == 1) ? 1 : cfin0 in
  let ufin1 = (got_fu == 1 || got_er == 1) ? 1 : ufin0 in
  let act_fc = (got_fc == 1 && cfin0 == 0) ? da_shut_up_wr() : 0 in
  let act_fu = (got_fu == 1 && ufin0 == 0) ? da_shut_cl_wr() : 0 in
  let do_close = (cfin1 == 1 && ufin1 == 1) ? 1 : 0 in
  let act = act_r1 | act_r2 | act_fc | act_fu | (do_close == 1 ? da_close_pair() : 0) in
  let hc_inc = (got_fc == 1 || got_fu == 1) ? 1 : 0 in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4410, d_g(s, 4410) + r1), 4411, d_g(s, 4411) + r2), 4421, d_g(s, 4421) + 1), 4415, now_ms) in
  do_close == 1
    ? d_poll_do_close(s0, slot, bc2u + bu2c, act)
    : d_poll_keep_open(s0, sb, cfin1, ufin1, hc_inc, now_ms, bc2u + bu2c, act);

// ev_flags: 1=IN_C, 2=IN_U, 4=FIN_C, 8=FIN_U, 16=ERR/HUP
fn d_poll_rw(s: ints, slot: int, ev: int, bc2u: int, bu2c: int, now_ms: int) -> ints =
  (slot < 0 || slot > 7) ? d_fail(s, 21, da_reject_policy(), slot) :
  (bc2u < 0 || bu2c < 0) ? d_fail(s, 25, da_reject_policy(), bc2u) :
  d_g(s, d_slot_base(slot)) == 0 ? d_fail(s, 26, da_reject_policy(), slot) :
  d_poll_rw_ok(s, slot, ev, bc2u, bu2c, now_ms);

fn d_sigterm_idle(s: ints) -> ints =
  let act = da_drain_start() | da_graceful_exit() in
  let bi = d_g(s, 4418) in
  let s1 = ints_set(ints_set(s, 4400, dst_stopped()), 4424, act) in
  d_set_res(s1, 1, 0, 0, act, 0, 0, dst_stopped(), bi);

fn d_sigterm_drain(s: ints, now_ms: int, dms: int, act_cnt: int) -> ints =
  let act = da_drain_start() in
  let bi = d_g(s, 4418) in
  let s1 = ints_set(ints_set(ints_set(s, 4400, dst_draining()), 4413, now_ms + dms), 4424, act) in
  d_set_res(s1, 1, 0, 0, act, 503, act_cnt, dst_draining(), bi);

fn d_sigterm(s: ints, now_ms: int, drain_ms: int) -> ints =
  let dms = drain_ms > 0 ? drain_ms : d_g(s, 4414) in
  let act_cnt = d_g(s, 4406) in
  let s0 = ints_set(ints_set(ints_set(s, 4412, 1), 4416, 0), 4415, now_ms) in
  act_cnt == 0 ? d_sigterm_idle(s0) : d_sigterm_drain(s0, now_ms, dms, act_cnt);

fn d_tick_graceful(s: ints) -> ints =
  let bi = d_g(s, 4418) in
  let s1 = ints_set(ints_set(s, 4400, dst_stopped()), 4424, da_graceful_exit()) in
  d_set_res(s1, 1, 0, 0, da_graceful_exit(), 0, 0, dst_stopped(), bi);

fn d_tick_timeout(s: ints) -> ints =
  let bi = d_g(s, 4418) in
  let act = da_close_pair() | da_force_timeout() in
  let s1 = d_clear_all_slots(s) in
  let s2 = ints_set(ints_set(ints_set(s1, 4406, 0), 4400, dst_stopped()), 4424, act) in
  d_set_res(s2, 1, 0, 0, act, 124, 0, dst_stopped(), bi);

fn d_tick(s: ints, now_ms: int) -> ints =
  let st = d_g(s, 4400) in
  let act_cnt = d_g(s, 4406) in
  let dl = d_g(s, 4413) in
  let hr = d_g(s, 4416) in
  let bi = d_g(s, 4418) in
  let s0 = ints_set(s, 4415, now_ms) in
  (st == dst_draining() && act_cnt == 0) ? d_tick_graceful(s0) :
  (st == dst_draining() && now_ms >= dl) ? d_tick_timeout(s0) :
  d_set_res(s0, 1, 0, 0, 0, hr == 1 ? 200 : 503, act_cnt, st, bi);

fn d_health_check(s: ints) -> ints =
  let st = d_g(s, 4400) in
  let ok = ((st == dst_ready() || st == dst_serving()) && d_g(s, 4417) == 1 && d_g(s, 4412) == 0 && d_g(s, 4416) == 1) ? 1 : 0 in
  d_set_res(s, ok, ok == 1 ? 0 : 503, 0, ok == 1 ? da_ready_ok() : 0, ok == 1 ? 200 : 503, d_g(s, 4406), st, d_g(s, 4418));

// Built-in deterministic 16/16 selftest
fn d_chk_res(s: ints, ok_v: int, err_v: int, a0_v: int, a1_v: int, a2_v: int, a3_v: int) -> int =
  ((ok_v < 0 || d_g(s, 8176) == ok_v) &&
   (err_v < -999 || d_g(s, 8177) == err_v) &&
   (a0_v < 0 || d_g(s, 8179) == a0_v) &&
   (a1_v < -999 || d_g(s, 8180) == a1_v) &&
   (a2_v < 0 || d_g(s, 8181) == a2_v) &&
   (a3_v < 0 || d_g(s, 8182) == a3_v)) ? 1 : 0;

fn d_st_step(s: ints, slot: int, v: int) -> ints = ints_set(s, slot, v);

fn d_st_p1(s: ints) -> ints =
  let r = d_emit_bpf(s, 72, 1) in
  let ok = (d_g(r, 8176) == 1 && d_g(r, 8183) == 24 && d_g(r, 6144) == 32 && d_g(r, 6144 + ((4 + 18) * 2) + 1) == -2147483648) ? 1 : 0 in
  ints_set(r, 5901, ok);

fn d_st_p2(s: ints) -> ints =
  let r1 = d_emit_bpf(s, 7, 1) in
  let ok1 = d_g(r1, 8177) == -103 ? 1 : 0 in
  let r2 = d_emit_bpf(r1, 512, 1) in
  let ok2 = d_g(r2, 8177) == -103 ? 1 : 0 in
  let r3 = d_emit_bpf(r2, 73, 1) in
  let ok3 = d_g(r3, 8177) == -103 ? 1 : 0 in
  ints_set(r3, 5902, (ok1 + ok2 + ok3 == 3) ? 1 : 0);

fn d_st_p3(s: ints) -> ints =
  let r1 = d_emit_bpf(s, 72, 2) in
  let ok1 = d_g(r1, 8177) == -105 ? 1 : 0 in
  let r2 = d_syscall_gate(r1, 72, 41, 3) in
  let ok2 = d_g(r2, 8177) == -105 ? 1 : 0 in
  ints_set(r2, 5903, (ok1 + ok2 == 2) ? 1 : 0);

fn d_st_p4(s: ints) -> ints =
  let r1 = d_syscall_gate(s, 72, 257, 0) in
  let o1 = d_g(r1, 8177) == -101 ? 1 : 0 in
  let r2 = d_syscall_gate(r1, 72, 59, 0) in
  let o2 = d_g(r2, 8177) == -101 ? 1 : 0 in
  let r3 = d_syscall_gate(r2, 72, 58, 0) in
  let o3 = d_g(r3, 8177) == -101 ? 1 : 0 in
  let r4 = d_syscall_gate(r3, 72, 293, 0) in
  let o4 = d_g(r4, 8177) == -101 ? 1 : 0 in
  let r5 = d_syscall_gate(r4, 72, 101, 0) in
  let o5 = d_g(r5, 8177) == -101 ? 1 : 0 in
  let r6 = d_syscall_gate(r5, 72, 321, 0) in
  let o6 = d_g(r6, 8177) == -101 ? 1 : 0 in
  ints_set(r6, 5904, (o1 + o2 + o3 + o4 + o5 + o6 == 6) ? 1 : 0);

fn d_st_p5(s: ints) -> ints =
  let a1 = d_syscall_gate(s, 72, 0, 0) in let o1 = d_g(a1, 8176) in
  let a2 = d_syscall_gate(a1, 72, 1, 0) in let o2 = d_g(a2, 8176) in
  let a3 = d_syscall_gate(a2, 72, 3, 0) in let o3 = d_g(a3, 8176) in
  let a4 = d_syscall_gate(a3, 72, 7, 0) in let o4 = d_g(a4, 8176) in
  let a5 = d_syscall_gate(a4, 72, 41, 1) in let o5 = d_g(a5, 8176) in
  let a6 = d_syscall_gate(a5, 72, 42, 0) in let o6 = d_g(a6, 8176) in
  let a7 = d_syscall_gate(a6, 72, 48, 0) in let o7 = d_g(a7, 8176) in
  let a8 = d_syscall_gate(a7, 72, 49, 0) in let o8 = d_g(a8, 8176) in
  let a9 = d_syscall_gate(a8, 72, 50, 0) in let o9 = d_g(a9, 8176) in
  let a10 = d_syscall_gate(a9, 72, 228, 0) in let o10 = d_g(a10, 8176) in
  let a11 = d_syscall_gate(a10, 72, 232, 0) in let o11 = d_g(a11, 8176) in
  let a12 = d_syscall_gate(a11, 72, 288, 0) in let o12 = d_g(a12, 8176) in
  ints_set(a12, 5905, (o1+o2+o3+o4+o5+o6+o7+o8+o9+o10+o11+o12 == 12) ? 1 : 0);

fn d_st_p6_p7(s: ints) -> ints =
  let g0 = d_guard_endpoints(s, 2130706433, 20123, 2130706433, 20023) in
  let o6 = d_g(g0, 8176) == 1 ? 1 : 0 in
  let g1 = d_guard_endpoints(g0, 0, 20123, 2130706433, 20023) in
  let o1 = d_g(g1, 8177) == 10 ? 1 : 0 in
  let g2 = d_guard_endpoints(g1, 2130706433, 20124, 2130706433, 20023) in
  let o2 = d_g(g2, 8177) == 11 ? 1 : 0 in
  let g3 = d_guard_endpoints(g2, 2130706433, 20123, 167772161, 20023) in
  let o3 = d_g(g3, 8177) == 12 ? 1 : 0 in
  let g4 = d_guard_endpoints(g3, 2130706433, 20123, 2130706433, 22) in
  let o4 = d_g(g4, 8177) == 13 ? 1 : 0 in
  ints_set(ints_set(g4, 5906, o6), 5907, (o1+o2+o3+o4 == 4) ? 1 : 0);

fn d_st_p8(s: ints) -> ints =
  let di = d_daemon_init(s, 2130706433, 20123, 2130706433, 20023, 2, 72, 1, 1000) in
  let o8a = (d_g(di, 8176) == 1 && d_g(di, 4400) == dst_ready() && d_g(di, 4417) == 1) ? 1 : 0 in
  let h1 = d_health_check(di) in
  let o8b = (d_g(h1, 8176) == 1 && d_g(h1, 8180) == 200) ? 1 : 0 in
  ints_set(h1, 5908, (o8a + o8b == 2) ? 1 : 0);

fn d_r9(s: ints) -> ints =
  ints_set(s, 5909, (d_g(s, 8176) == 1 && d_g(s, 4400) == dst_serving() && d_g(s, 4406) == 1 && d_g(s, 4407) == 1) ? 1 : 0);
fn d_r10a(s: ints) -> ints = ints_set(s, 5920, d_g(s, 8176) == 1 ? 1 : 0);
fn d_r10b(s: ints) -> ints =
  ints_set(s, 5910, (d_g(s, 5920) == 1 && d_g(s, 8176) == 0 && d_g(s, 8177) == 23 && d_g(s, 4408) == 1) ? 1 : 0);
fn d_r11(s: ints) -> ints =
  ints_set(s, 5911, (d_g(s, 8176) == 1 && d_g(s, 4410) == 41 && d_g(s, 4411) == 41 && (d_g(s, 8179) & 96) == 96) ? 1 : 0);
fn d_r12a(s: ints) -> ints =
  ints_set(s, 5921, ((d_g(s, 8179) & da_shut_up_wr()) != 0 && d_g(s, 4406) == 2) ? 1 : 0);
fn d_r12b(s: ints) -> ints =
  ints_set(s, 5912, (d_g(s, 5921) == 1 && (d_g(s, 8179) & da_close_pair()) != 0 && d_g(s, 4406) == 1) ? 1 : 0);
fn d_r13a(s: ints) -> ints =
  ints_set(s, 5922, (d_g(s, 4400) == dst_draining() && d_g(s, 4416) == 0) ? 1 : 0);
fn d_r13b(s: ints) -> ints =
  ints_set(s, 5923, (d_g(s, 5922) == 1 && d_g(s, 8180) == 503) ? 1 : 0);
fn d_r13c(s: ints) -> ints =
  ints_set(s, 5913, (d_g(s, 5923) == 1 && d_g(s, 8177) == 20) ? 1 : 0);
fn d_r14a(s: ints) -> ints =
  ints_set(s, 5924, (d_g(s, 4406) == 0 && d_g(s, 4400) == dst_stopped() && (d_g(s, 8179) & da_graceful_exit()) != 0) ? 1 : 0);
fn d_r14b(s: ints) -> ints =
  ints_set(s, 5914, (d_g(s, 5924) == 1 && d_g(s, 4400) == dst_stopped()) ? 1 : 0);

fn d_st_p9_p10(s: ints) -> ints =
  d_r10b(d_accept_conn(d_r10a(d_accept_conn(d_r9(d_accept_conn(s, 0, 2130706433, 1010)), 1, 2130706433, 1020)), 2, 2130706433, 1030));

fn d_st_p11_p12(s: ints) -> ints =
  d_r12b(d_poll_rw(d_r12a(d_poll_rw(d_r11(d_poll_rw(s, 0, 3, 41, 41, 1040)), 0, 4, 0, 0, 1050)), 0, 8, 0, 0, 1060));

fn d_st_p13_p14(s: ints) -> ints =
  d_r14b(d_tick(d_r14a(d_poll_rw(d_r13c(d_accept_conn(d_r13b(d_health_check(d_r13a(d_sigterm(s, 2000, 15000)))), 2, 2130706433, 2010)), 1, 12, 0, 0, 2100)), 2110));

fn d_st_p15(s: ints) -> ints =
  let t0 = d_daemon_init(s, 2130706433, 20123, 2130706433, 20023, 4, 72, 1, 10000) in
  let t1 = d_accept_conn(t0, 0, 2130706433, 10010) in
  let t2 = d_sigterm(t1, 10100, 5000) in
  let t3 = d_tick(t2, 15100) in
  let o15 = (d_g(t3, 4400) == dst_stopped() && d_g(t3, 4406) == 0 && (d_g(t3, 8179) & da_force_timeout()) != 0) ? 1 : 0 in
  ints_set(t3, 5915, o15);

fn d_st_p16(s: ints) -> ints =
  let i0 = d_daemon_init(s, 2130706433, 20123, 2130706433, 20023, 4, 72, 1, 20000) in
  let i1 = d_sigterm(i0, 20050, 5000) in
  let o16 = (d_g(i1, 4400) == dst_stopped() && (d_g(i1, 8179) & da_graceful_exit()) != 0) ? 1 : 0 in
  ints_set(i1, 5916, o16);

fn d_st_a(s: ints) -> ints =
  d_st_p8(d_st_p6_p7(d_st_p5(d_st_p4(d_st_p3(d_st_p2(d_st_p1(s)))))));

fn d_sum_st(r: ints) -> ints =
  let tot = d_g(r,5901)+d_g(r,5902)+d_g(r,5903)+d_g(r,5904)+d_g(r,5905)+d_g(r,5906)+d_g(r,5907)+d_g(r,5908)+
            d_g(r,5909)+d_g(r,5910)+d_g(r,5911)+d_g(r,5912)+d_g(r,5913)+d_g(r,5914)+d_g(r,5915)+d_g(r,5916) in
  let ac = d_g(r, 4406) in
  let st = d_g(r, 4400) in
  let bi = d_g(r, 4418) in
  d_set_res(r, tot == 16 ? 1 : 0, tot == 16 ? 0 : 1, 0, tot, 16, ac, st, bi);

fn d_st_b(s: ints) -> ints =
  d_sum_st(d_st_p16(d_st_p15(d_st_p13_p14(d_st_p11_p12(d_st_p9_p10(s))))));

fn d_selftest(s: ints) -> ints = d_st_b(d_st_a(s));

fn d_dispatch(s: ints) -> ints =
  ints_len(s) < 8192 ? d_fail(s, 1, 0, 0) :
  d_g(s, 2048) != d_magic() ? d_fail(s, 1, 0, 0) :
  let op = d_g(s, 2049) in
  op == 1 ? d_emit_bpf(s, d_g(s, 2050), d_g(s, 2051)) :
  op == 2 ? d_syscall_gate(s, d_g(s, 2050), d_g(s, 2051), d_g(s, 2052)) :
  op == 3 ? d_guard_endpoints(s, d_g(s, 2050), d_g(s, 2051), d_g(s, 2052), d_g(s, 2053)) :
  op == 4 ? d_daemon_init(s, d_g(s, 2050), d_g(s, 2051), d_g(s, 2052), d_g(s, 2053),
                          d_g(s, 2054), d_g(s, 2055), d_g(s, 2056), d_g(s, 2057)) :
  op == 5 ? d_accept_conn(s, d_g(s, 2050), d_g(s, 2051), d_g(s, 2052)) :
  op == 6 ? d_poll_rw(s, d_g(s, 2050), d_g(s, 2051), d_g(s, 2052), d_g(s, 2053), d_g(s, 2054)) :
  op == 7 ? d_sigterm(s, d_g(s, 2050), d_g(s, 2051)) :
  op == 8 ? d_tick(s, d_g(s, 2050)) :
  op == 9 ? d_health_check(s) :
  op == 99 ? d_selftest(s) :
  d_fail(s, 1, 0, op);

fn main(s: ints) -> ints = d_dispatch(s);
