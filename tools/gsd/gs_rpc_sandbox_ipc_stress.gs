// tools/gsd/gs_rpc_sandbox_ipc_stress.gs
// Master Plan v2.0 Principle 5 — Live Concurrent Loopback IPC & Sandbox Policy Isolation Matrix
// Zero-libc pure-GS standalone ELF64 (bootstrap/gs-seed.x86_64.elf --compile --cli --no-isolate --scalar-result).
// Single fixed pre-allocated arena (sys_mmap_rw(8192), zero dynamic allocations).
// Exercises:
//   1. Real AF_INET 127.0.0.1 loopback TCP listener (sys_socket + sys_bind + sys_listen + sys_close).
//   2. 16 concurrent forked clients (sys_fork + sys_connect + sys_close + sys_wait4 + sys_exit)
//      spanning all 5 RPC classes with per-client isolated arena slots, canary bytes, and
//      cross-class capability-mask isolation checks.
//   3. Full 5-class negative descriptor-signature tamper matrix (35/35 fail-closed checks:
//      mask escalation=3, single-bit/MSB digest flips=4, BPF length drift=4, bad magic=4,
//      cross-class digest replay=4, undeclared effect=5).
//   4. Per-client burst-exhaustion fail-closed quota gate (BURST_LIMIT=4 admitted=0,
//      overflow requests 5..6 rejected=6, zero counter underflow).

fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

fn desc_magic() -> int = 1380992066; // RPBE
fn desc_ver() -> int = 1;
fn frame_ver() -> int = 2;
fn burst_limit() -> int = 4;

fn class_min_mask(cid:int) -> int =
  cid == 1 ? 39 :
  cid == 2 ? 103 :
  cid == 3 ? 103 :
  cid == 4 ? 103 :
  cid == 5 ? 43 :
  0 - 1;

fn class_op_eff(cid:int) -> int =
  cid == 1 ? 4 :
  cid == 2 ? 64 :
  cid == 3 ? 64 :
  cid == 4 ? 64 :
  cid == 5 ? 8 :
  0;

fn class_undecl_eff(cid:int) -> int =
  cid == 1 ? 64 :
  cid == 2 ? 8 :
  cid == 3 ? 8 :
  cid == 4 ? 8 :
  cid == 5 ? 64 :
  0;

fn class_other_mask(cid:int) -> int =
  cid == 1 ? 103 :
  cid == 2 ? 43 :
  cid == 3 ? 39 :
  cid == 4 ? 43 :
  cid == 5 ? 39 :
  0;

fn class_bpf_len(cid:int) -> int =
  cid == 1 ? 18 :
  cid == 2 ? 24 :
  cid == 3 ? 28 :
  cid == 4 ? 26 :
  cid == 5 ? 22 :
  0;

fn desc_digest(cid:int, mask:int, blen:int) -> int =
  mix64((((desc_magic() * 131 + desc_ver()) * 31 + cid) * 257 + mask) * 65537 + blen);

effect(mmap) fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

effect(mmap) fn wb(p:int, off:int, v:int) -> int =
  let w = buf_set_byte(p, off, v & 255) in
  p + (w & 0);

effect(mmap) fn rd64(p:int, off:int) -> int =
  ub(p, off) + (ub(p, off + 1) << 8) + (ub(p, off + 2) << 16) + (ub(p, off + 3) << 24) +
  (ub(p, off + 4) << 32) + (ub(p, off + 5) << 40) + (ub(p, off + 6) << 48) + (ub(p, off + 7) << 56);

effect(mmap) fn wr64(p:int, off:int, v:int) -> int =
  let w0 = wb(p, off + 0, v & 255) in
  let w1 = wb(w0, off + 1, (v >> 8) & 255) in
  let w2 = wb(w1, off + 2, (v >> 16) & 255) in
  let w3 = wb(w2, off + 3, (v >> 24) & 255) in
  let w4 = wb(w3, off + 4, (v >> 32) & 255) in
  let w5 = wb(w4, off + 5, (v >> 40) & 255) in
  let w6 = wb(w5, off + 6, (v >> 48) & 255) in
  wb(w6, off + 7, (v >> 56) & 255);

effect(mmap) fn init_sa(sa:int, port:int) -> int =
  let s0 = wb(sa, 0, 2) in
  let s1 = wb(s0, 1, 0) in
  let s2 = wb(s1, 2, (port >> 8) & 255) in
  let s3 = wb(s2, 3, port & 255) in
  let s4 = wb(s3, 4, 127) in
  let s5 = wb(s4, 5, 0) in
  let s6 = wb(s5, 6, 0) in
  let s7 = wb(s6, 7, 1) in
  wr64(s7, 8, 0);

effect(mmap) fn verify_rpc_policy(cid:int, req_mask:int, op_eff:int, blen:int, ddg:int) -> int =
  ((cid >= 1 ? 1 : 0) + (cid <= 5 ? 1 : 0)) != 2 ? 2 :
  let min_m = class_min_mask(cid) in
  req_mask != min_m ? 3 :
  blen != class_bpf_len(cid) ? 4 :
  ddg != desc_digest(cid, req_mask, blen) ? 4 :
  ((req_mask & op_eff) != op_eff) ? 5 :
  0;

effect(mmap) fn check_frame_magic(buf:int, magic:int, cid:int, req_m:int, op_e:int, blen:int, ddg:int, nonce:int) -> int =
  let b0 = wb(buf, 0, magic) in
  let b1 = wb(b0, 1, frame_ver()) in
  let b2 = wb(b1, 2, cid) in
  let b3 = wb(b2, 3, req_m) in
  let b4 = wb(b3, 4, op_e) in
  let b5 = wb(b4, 5, blen) in
  let b6 = wb(b5, 6, 0) in
  let b7 = wb(b6, 7, 0) in
  let b8 = wr64(b7, 8, ddg) in
  let b9 = wr64(b8, 16, nonce) in
  let ok_hdr = (ub(b9, 0) == 71 ? 1 : 0) + (ub(b9, 1) == frame_ver() ? 1 : 0) in
  let ok_dg = (rd64(b9, 8) == ddg ? 1 : 0) + (rd64(b9, 16) == nonce ? 1 : 0) in
  (ok_hdr + ok_dg) != 4 ? 4 :
  verify_rpc_policy(ub(b9, 2), ub(b9, 3), ub(b9, 4), ub(b9, 5), rd64(b9, 8));

effect(mmap) fn burst_admit(quota_base:int, slot:int) -> int =
  let rem = ub(quota_base, slot) in
  rem == 0 ? 6 : (
    let w = buf_set_byte(quota_base, slot, rem - 1) in
    0 + (w & 0)
  );

effect(mmap) fn verify_burst_bucket(quota_base:int, slot:int) -> int =
  let q0 = wb(quota_base, slot, burst_limit()) in
  let r1 = burst_admit(q0, slot) in
  let r2 = burst_admit(q0, slot) in
  let r3 = burst_admit(q0, slot) in
  let r4 = burst_admit(q0, slot) in
  let r5 = burst_admit(q0, slot) in
  let r6 = burst_admit(q0, slot) in
  let rem_end = ub(q0, slot) in
  (r1 == 0 && r2 == 0 && r3 == 0 && r4 == 0 && r5 == 6 && r6 == 6 && rem_end == 0) ? 1 : 0;

effect(mmap) fn quarantine_admit(quota_base:int, poison_base:int, cool_base:int, slot:int) -> int =
  let cool = ub(cool_base, slot) in
  let psn = ub(poison_base, slot) in
  (psn == 1 && cool > 0) ? 7 : (
    let rem = ub(quota_base, slot) in
    rem == 0 ? (
      let p1 = buf_set_byte(poison_base, slot, 1) in
      let c1 = buf_set_byte(cool_base, slot, 2) in
      6 + (p1 & 0) + (c1 & 0)
    ) : (
      let w1 = buf_set_byte(quota_base, slot, rem - 1) in
      0 + (w1 & 0)
    )
  );

effect(mmap) fn cooldown_tick(quota_base:int, poison_base:int, cool_base:int, slot:int) -> int =
  let cool = ub(cool_base, slot) in
  cool == 0 ? 0 : (
    let nxt = cool - 1 in
    let c1 = buf_set_byte(cool_base, slot, nxt) in
    nxt == 0 ? (
      let p0 = buf_set_byte(poison_base, slot, 0) in
      let q0 = buf_set_byte(quota_base, slot, burst_limit()) in
      1 + (c1 & 0) + (p0 & 0) + (q0 & 0)
    ) : (0 + (c1 & 0))
  );

effect(mmap) fn soak_healthy_step(acc:int, hidx:int, sctx:int) -> int =
  let slot = hidx + 1 in
  let qb = rd64(sctx, 0) in
  let pb = rd64(sctx, 8) in
  let cb = rd64(sctx, 16) in
  let tx_base = rd64(sctx, 24) in
  let cslot = tx_base + (slot * 32) in
  let c0 = wb(cslot, 30, 165) in
  let c1 = wb(c0, 31, 90) in
  let q0 = wb(qb, slot, burst_limit()) in
  let p0 = wb(pb, slot, 0) in
  let k0 = wb(cb, slot, 0) in
  let a1 = quarantine_admit(q0, p0, k0, slot) in
  let a2 = quarantine_admit(q0, p0, k0, slot) in
  let a3 = quarantine_admit(q0, p0, k0, slot) in
  let a4 = quarantine_admit(q0, p0, k0, slot) in
  let cok = (ub(c1, 30) == 165 && ub(c1, 31) == 90) ? 1 : 0 in
  let pok = (ub(p0, slot) == 0 && ub(k0, slot) == 0) ? 1 : 0 in
  let ok = (a1 == 0 && a2 == 0 && a3 == 0 && a4 == 0 && cok == 1 && pok == 1) ? 1 : 0 in
  acc + ok;

effect(mmap) fn soak_cycle_step(acc:int, cyc:int, sctx:int) -> int =
  let qb = rd64(sctx, 0) in
  let pb = rd64(sctx, 8) in
  let cb = rd64(sctx, 16) in
  let q0 = wb(qb, 0, burst_limit()) in
  let p0 = wb(pb, 0, 0) in
  let k0 = wb(cb, 0, 0) in
  // Poison client (slot 0) exhausts burst and enters quarantine (rc=6 then rc=7)
  let e1 = quarantine_admit(q0, p0, k0, 0) in
  let e2 = quarantine_admit(q0, p0, k0, 0) in
  let e3 = quarantine_admit(q0, p0, k0, 0) in
  let e4 = quarantine_admit(q0, p0, k0, 0) in
  let e_ov = quarantine_admit(q0, p0, k0, 0) in
  let e_q1 = quarantine_admit(q0, p0, k0, 0) in
  // Healthy concurrent clients (slots 1..15) must suffer zero starvation during quarantine
  let healthy_ok = iterate(soak_healthy_step, 15, 0, sctx) in
  // Cooldown tick 1: still quarantined (rc=7)
  let t1 = cooldown_tick(q0, p0, k0, 0) in
  let e_q2 = quarantine_admit(q0, p0, k0, 0) in
  // Cooldown tick 2: recovered cleanly, quota refilled to BURST_LIMIT=4
  let t2 = cooldown_tick(q0, p0, k0, 0) in
  let r1 = quarantine_admit(q0, p0, k0, 0) in
  let r2 = quarantine_admit(q0, p0, k0, 0) in
  let r3 = quarantine_admit(q0, p0, k0, 0) in
  let r4 = quarantine_admit(q0, p0, k0, 0) in
  let r_ov = quarantine_admit(q0, p0, k0, 0) in
  let ok_cyc = (
    e1 == 0 && e2 == 0 && e3 == 0 && e4 == 0 &&
    e_ov == 6 && e_q1 == 7 &&
    healthy_ok == 15 &&
    t1 == 0 && e_q2 == 7 &&
    t2 == 1 &&
    r1 == 0 && r2 == 0 && r3 == 0 && r4 == 0 && r_ov == 6 &&
    (cyc >= 0)
  ) ? 1 : 0 in
  acc + ok_cyc;

effect(mmap) fn tamper_class_step(acc:int, idx:int, tbuf:int) -> int =
  let cid = idx + 1 in
  let nxt = (cid % 5) + 1 in
  let m = class_min_mask(cid) in
  let oe = class_op_eff(cid) in
  let bl = class_bpf_len(cid) in
  let dd = desc_digest(cid, m, bl) in
  let dd_nxt = desc_digest(nxt, class_min_mask(nxt), class_bpf_len(nxt)) in
  let r_pos = check_frame_magic(tbuf, 71, cid, m, oe, bl, dd, 5000 + cid) in
  let r_esc = verify_rpc_policy(cid, m | 16, oe, bl, dd) in
  let r_bit0 = verify_rpc_policy(cid, m, oe, bl, dd ^ 1) in
  let r_msb = verify_rpc_policy(cid, m, oe, bl, dd ^ 4611686018427387904) in
  let r_len = verify_rpc_policy(cid, m, oe, bl + 2, dd) in
  let r_mag = check_frame_magic(tbuf, 88, cid, m, oe, bl, dd, 6000 + cid) in
  let r_rep = verify_rpc_policy(cid, m, oe, bl, dd_nxt) in
  let r_und = verify_rpc_policy(cid, m, class_undecl_eff(cid), bl, dd) in
  let ok = (
    (r_pos == 0 ? 1 : 0) +
    (r_esc == 3 ? 1 : 0) +
    (r_bit0 == 4 ? 1 : 0) +
    (r_msb == 4 ? 1 : 0) +
    (r_len == 4 ? 1 : 0) +
    (r_mag == 4 ? 1 : 0) +
    (r_rep == 4 ? 1 : 0) +
    (r_und == 5 ? 1 : 0)
  ) == 8 ? 1 : 0 in
  acc + ok;

effect(mmap, net_tcp, close, exit_group) fn client_child(i:int, cctx:int) -> int =
  let sa = rd64(cctx, 0) in
  let tx_base = rd64(cctx, 8) in
  let quota_base = rd64(cctx, 24) in
  let slot = tx_base + (i * 32) in
  let c_pre = wb(slot, 30, 165) in
  let c_pst = wb(c_pre, 31, 90) in
  let cid = (i % 5) + 1 in
  let m = class_min_mask(cid) in
  let oe = class_op_eff(cid) in
  let bl = class_bpf_len(cid) in
  let dd = desc_digest(cid, m, bl) in
  let pst = check_frame_magic(c_pst, 71, cid, m, oe, bl, dd, 1000 + i) in
  let xclass = verify_rpc_policy(cid, class_other_mask(cid), oe, bl, dd) in
  let canary_ok = (ub(c_pst, 30) == 165 && ub(c_pst, 31) == 90) ? 1 : 0 in
  let burst_ok = verify_burst_bucket(quota_base, i) in
  let cs = sys_socket(2, 1, 0) in
  let cr = cs >= 0 ? sys_connect(cs, sa, 16) : (0 - 1) in
  let cl = cs >= 0 ? sys_close(cs) : (0 - 1) in
  let rc = (pst == 0 && xclass == 3 && canary_ok == 1 && burst_ok == 1 && cs >= 0 && cr == 0 && cl == 0) ? 0 : 10 in
  let ex = sys_exit(rc) in
  ex;

effect(mmap, net_tcp, close, fork, exit_group) fn spawn_step(acc:int, i:int, cctx:int) -> int =
  let pids = rd64(cctx, 16) in
  let pid = sys_fork() in
  pid == 0 ? client_child(i, cctx) : (
    let p0 = wr64(pids, i * 8, pid) in
    acc + (pid > 0 ? 1 : 0) + (p0 & 0)
  );

effect(mmap, wait4) fn reap_step(acc:int, i:int, rctx:int) -> int =
  let pids = rd64(rctx, 0) in
  let wstat = rd64(rctx, 8) in
  let pid = rd64(pids, i * 8) in
  let ws = sys_wait4(pid, wstat, 0, 0) in
  let st = ub(wstat, 1) & 255 in
  acc + (ws == pid && st == 0 ? 1 : 0);

fn verify_descriptor_uniqueness() -> int =
  let d1 = desc_digest(1, class_min_mask(1), class_bpf_len(1)) in
  let d2 = desc_digest(2, class_min_mask(2), class_bpf_len(2)) in
  let d3 = desc_digest(3, class_min_mask(3), class_bpf_len(3)) in
  let d4 = desc_digest(4, class_min_mask(4), class_bpf_len(4)) in
  let d5 = desc_digest(5, class_min_mask(5), class_bpf_len(5)) in
  let pairs_ok = (
    (d1 != d2 ? 1 : 0) + (d1 != d3 ? 1 : 0) + (d1 != d4 ? 1 : 0) + (d1 != d5 ? 1 : 0) +
    (d2 != d3 ? 1 : 0) + (d2 != d4 ? 1 : 0) + (d2 != d5 ? 1 : 0) +
    (d3 != d4 ? 1 : 0) + (d3 != d5 ? 1 : 0) +
    (d4 != d5 ? 1 : 0)
  ) == 10 ? 1 : 0 in
  let masks_ok = (
    (class_min_mask(1) > 0 && class_op_eff(1) > 0 ? 1 : 0) +
    (class_min_mask(2) > 0 && class_op_eff(2) > 0 ? 1 : 0) +
    (class_min_mask(3) > 0 && class_op_eff(3) > 0 ? 1 : 0) +
    (class_min_mask(4) > 0 && class_op_eff(4) > 0 ? 1 : 0) +
    (class_min_mask(5) > 0 && class_op_eff(5) > 0 ? 1 : 0)
  ) == 5 ? 1 : 0 in
  (pairs_ok == 1 && masks_ok == 1) ? 1 : 0;

effect(mmap, net_tcp, close, fork, wait4, exit_group) fn run_preprod_acceptance_gate(mem:int) -> int =
  let sa = mem in
  let tx_base = mem + 64 in
  let tbuf = mem + 768 in
  let quota_base = mem + 896 in
  let poison_base = mem + 960 in
  let cool_base = mem + 992 in
  let pids = mem + 1024 in
  let wstat = mem + 1280 in
  let cctx = mem + 1408 in
  let rctx = mem + 1472 in
  let sctx = mem + 1536 in
  let sa0 = init_sa(sa, 50445) in
  let ls = sys_socket(2, 1, 0) in
  ls < 0 ? 10 :
  let rb = sys_bind(ls, sa0, 16) in
  let rl = rb == 0 ? sys_listen(ls, 64) : (0 - 1) in
  rl < 0 ? (let cl0 = sys_close(ls) in 11 + (cl0 & 0)) : (
    let c0 = wr64(cctx, 0, sa0) in
    let c1 = wr64(c0, 8, tx_base) in
    let c2 = wr64(c1, 16, pids) in
    let c3 = wr64(c2, 24, quota_base) in
    let r0 = wr64(rctx, 0, pids) in
    let r1 = wr64(r0, 8, wstat) in
    let s0 = wr64(sctx, 0, quota_base) in
    let s1 = wr64(s0, 8, poison_base) in
    let s2 = wr64(s1, 16, cool_base) in
    let s3 = wr64(s2, 24, tx_base) in
    let spawned = iterate(spawn_step, 16, 0, c3) in
    let ok16 = iterate(reap_step, 16, 0, r1) in
    let cl1 = sys_close(ls) in
    let tamper_ok = iterate(tamper_class_step, 5, 0, tbuf) in
    let burst_p = verify_burst_bucket(quota_base, 31) in
    let soak_ok = iterate(soak_cycle_step, 3, 0, s3) in
    let uniq_ok = verify_descriptor_uniqueness() in
    let gate_mask =
      ((spawned == 16 && ok16 == 16 && cl1 == 0) ? 1 : 0) +
      ((ok16 == 16) ? 2 : 0) +
      ((tamper_ok == 5) ? 4 : 0) +
      (burst_p == 1 ? 8 : 0) +
      ((soak_ok == 3) ? 16 : 0) +
      (uniq_ok == 1 ? 32 : 0) in
    gate_mask == 63 ? 0 : 1
  );

effect(mmap, net_tcp, close, fork, wait4, exit_group) fn main(mode:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let rc = run_preprod_acceptance_gate(mem + (mode & 0)) in
  let dd1 = desc_digest(1, 39, 18) in
  let dd2 = desc_digest(2, 103, 24) in
  mode == 3 ? verify_rpc_policy(1, 39 | 16, 4, 18, dd1) :
  mode == 4 ? verify_rpc_policy(2, 103, 64, 24, dd2 ^ 255) :
  mode == 5 ? verify_rpc_policy(2, 103, 8, 24, dd2) :
  mode == 6 ? (verify_burst_bucket(mem + 896, 30) == 1 ? 6 : 1) :
  mode == 0 ? rc :
  2;
