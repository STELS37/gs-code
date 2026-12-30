import "gsd_common.gs"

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

/// Returns the fixed descriptor magic tag constant.
fn w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_magic() -> int = 1380992066; // RPBE
/// Returns the maximum allowed burst count per admission window.
fn burst_limit() -> int = 4;

/// Returns the expected effect mask for an RPC operation class.
fn class_op_eff(cid:int) -> int =
  cid == 1 ? 4 :
  cid == 2 ? 64 :
  cid == 3 ? 64 :
  cid == 4 ? 64 :
  cid == 5 ? 8 :
  0;

/// Returns the undeclared effect mask used for negative policy tests.
fn class_undecl_eff(cid:int) -> int =
  cid == 1 ? 64 :
  cid == 2 ? 8 :
  cid == 3 ? 8 :
  cid == 4 ? 8 :
  cid == 5 ? 64 :
  0;

/// Returns an alternate effect mask for cross-class checks.
fn class_other_mask(cid:int) -> int =
  cid == 1 ? 103 :
  cid == 2 ? 43 :
  cid == 3 ? 39 :
  cid == 4 ? 43 :
  cid == 5 ? 39 :
  0;

/// Computes a deterministic digest over an RPC descriptor.
fn w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(cid:int, mask:int, blen:int) -> int =
  mix64((((w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_magic() * 131 + desc_ver()) * 31 + cid) * 257 + mask) * 65537 + blen);

/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn w28_rpcs_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn w28_rpcs_wb(p:int, off:int, v:int) -> int =
  let w = buf_set_byte(p, off, v & 255) in
  p + (w & 0);

/// Initializes a loopback sockaddr_in structure for IPC stress tests.
effect(mmap) fn init_sa(sa:int, port:int) -> int =
  let s0 = w28_rpcs_wb(sa, 0, 2) in
  let s1 = w28_rpcs_wb(s0, 1, 0) in
  let s2 = w28_rpcs_wb(s1, 2, (port >> 8) & 255) in
  let s3 = w28_rpcs_wb(s2, 3, port & 255) in
  let s4 = w28_rpcs_wb(s3, 4, 127) in
  let s5 = w28_rpcs_wb(s4, 5, 0) in
  let s6 = w28_rpcs_wb(s5, 6, 0) in
  let s7 = w28_rpcs_wb(s6, 7, 1) in
  ((buf_set_u64(s7, 8, 0) & 0) + s7);

/// Validates RPC class effect permissions against the policy table.
effect(mmap) fn verify_rpc_policy(cid:int, req_mask:int, op_eff:int, blen:int, ddg:int) -> int =
  ((cid >= 1 ? 1 : 0) + (cid <= 5 ? 1 : 0)) != 2 ? 2 :
  let min_m = class_min_mask(cid) in
  req_mask != min_m ? 3 :
  blen != class_bpf_len(cid) ? 4 :
  ddg != w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(cid, req_mask, blen) ? 4 :
  ((req_mask & op_eff) != op_eff) ? 5 :
  0;

/// Checks the magic header bytes of an RPC IPC frame.
effect(mmap) fn check_frame_magic(buf:int, mc:int, rob:int, ddg:int, nonce:int) -> int =
  let magic = mc >> 8 in let cid = mc & 255 in
  let req_m = rob >> 16 in let op_e = (rob >> 8) & 255 in let blen = rob & 255 in
  let b0 = w28_rpcs_wb(buf, 0, magic) in
  let b1 = w28_rpcs_wb(b0, 1, frame_ver()) in
  let b2 = w28_rpcs_wb(b1, 2, cid) in
  let b3 = w28_rpcs_wb(b2, 3, req_m) in
  let b4 = w28_rpcs_wb(b3, 4, op_e) in
  let b5 = w28_rpcs_wb(b4, 5, blen) in
  let b6 = w28_rpcs_wb(b5, 6, 0) in
  let b7 = w28_rpcs_wb(b6, 7, 0) in
  let b8 = ((buf_set_u64(b7, 8, ddg) & 0) + b7) in
  let b9 = ((buf_set_u64(b8, 16, nonce) & 0) + b8) in
  let ok_hdr = (w28_rpcs_ub(b9, 0) == 71 ? 1 : 0) + (w28_rpcs_ub(b9, 1) == frame_ver() ? 1 : 0) in
  let ok_dg = (buf_u64(b9, 8) == ddg ? 1 : 0) + (buf_u64(b9, 16) == nonce ? 1 : 0) in
  (ok_hdr + ok_dg) != 4 ? 4 :
  verify_rpc_policy(w28_rpcs_ub(b9, 2), w28_rpcs_ub(b9, 3), w28_rpcs_ub(b9, 4), w28_rpcs_ub(b9, 5), buf_u64(b9, 8));

/// Evaluates whether a request is admitted under burst rate limiting.
effect(mmap) fn burst_admit(quota_base:int, slot:int) -> int =
  let rem = w28_rpcs_ub(quota_base, slot) in
  rem == 0 ? 6 : (
    let w = buf_set_byte(quota_base, slot, rem - 1) in
    0 + (w & 0)
  );

/// Verifies token bucket accounting invariants after burst probes.
effect(mmap) fn verify_burst_bucket(quota_base:int, slot:int) -> int =
  let q0 = w28_rpcs_wb(quota_base, slot, burst_limit()) in
  let r1 = burst_admit(q0, slot) in
  let r2 = burst_admit(q0, slot) in
  let r3 = burst_admit(q0, slot) in
  let r4 = burst_admit(q0, slot) in
  let r5 = burst_admit(q0, slot) in
  let r6 = burst_admit(q0, slot) in
  let rem_end = w28_rpcs_ub(q0, slot) in
  (r1 == 0 && r2 == 0 && r3 == 0 && r4 == 0 && r5 == 6 && r6 == 6 && rem_end == 0) ? 1 : 0;

/// Applies quarantine gating logic for misbehaving RPC classes.
effect(mmap) fn quarantine_admit(quota_base:int, poison_base:int, cool_base:int, slot:int) -> int =
  let cool = w28_rpcs_ub(cool_base, slot) in
  let psn = w28_rpcs_ub(poison_base, slot) in
  (psn == 1 && cool > 0) ? 7 : (
    let rem = w28_rpcs_ub(quota_base, slot) in
    rem == 0 ? (
      let p1 = buf_set_byte(poison_base, slot, 1) in
      let c1 = buf_set_byte(cool_base, slot, 2) in
      6 + (p1 & 0) + (c1 & 0)
    ) : (
      let w1 = buf_set_byte(quota_base, slot, rem - 1) in
      0 + (w1 & 0)
    )
  );

/// Advances the quarantine cooldown timer by one tick.
effect(mmap) fn cooldown_tick(quota_base:int, poison_base:int, cool_base:int, slot:int) -> int =
  let cool = w28_rpcs_ub(cool_base, slot) in
  cool == 0 ? 0 : (
    let nxt = cool - 1 in
    let c1 = buf_set_byte(cool_base, slot, nxt) in
    nxt == 0 ? (
      let p0 = buf_set_byte(poison_base, slot, 0) in
      let q0 = buf_set_byte(quota_base, slot, burst_limit()) in
      1 + (c1 & 0) + (p0 & 0) + (q0 & 0)
    ) : (0 + (c1 & 0))
  );

/// Runs one healthy RPC request step during soak testing.
effect(mmap) fn soak_healthy_step(acc:int, hidx:int, sctx:int) -> int =
  let slot = hidx + 1 in
  let qb = buf_u64(sctx, 0) in
  let pb = buf_u64(sctx, 8) in
  let cb = buf_u64(sctx, 16) in
  let tx_base = buf_u64(sctx, 24) in
  let cslot = tx_base + (slot * 32) in
  let c0 = w28_rpcs_wb(cslot, 30, 165) in
  let c1 = w28_rpcs_wb(c0, 31, 90) in
  let q0 = w28_rpcs_wb(qb, slot, burst_limit()) in
  let p0 = w28_rpcs_wb(pb, slot, 0) in
  let k0 = w28_rpcs_wb(cb, slot, 0) in
  let a1 = quarantine_admit(q0, p0, k0, slot) in
  let a2 = quarantine_admit(q0, p0, k0, slot) in
  let a3 = quarantine_admit(q0, p0, k0, slot) in
  let a4 = quarantine_admit(q0, p0, k0, slot) in
  let cok = (w28_rpcs_ub(c1, 30) == 165 && w28_rpcs_ub(c1, 31) == 90) ? 1 : 0 in
  let pok = (w28_rpcs_ub(p0, slot) == 0 && w28_rpcs_ub(k0, slot) == 0) ? 1 : 0 in
  let ok = (a1 == 0 && a2 == 0 && a3 == 0 && a4 == 0 && cok == 1 && pok == 1) ? 1 : 0 in
  acc + ok;

/// Runs one mixed healthy and fault cycle during soak testing.
effect(mmap) fn soak_cycle_step(acc:int, cyc:int, sctx:int) -> int =
  let qb = buf_u64(sctx, 0) in
  let pb = buf_u64(sctx, 8) in
  let cb = buf_u64(sctx, 16) in
  let q0 = w28_rpcs_wb(qb, 0, burst_limit()) in
  let p0 = w28_rpcs_wb(pb, 0, 0) in
  let k0 = w28_rpcs_wb(cb, 0, 0) in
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

/// Verifies rejection of tampered RPC class descriptors.
effect(mmap) fn tamper_class_step(acc:int, idx:int, tbuf:int) -> int =
  let cid = idx + 1 in
  let nxt = (cid % 5) + 1 in
  let m = class_min_mask(cid) in
  let oe = class_op_eff(cid) in
  let bl = class_bpf_len(cid) in
  let dd = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(cid, m, bl) in
  let dd_nxt = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(nxt, class_min_mask(nxt), class_bpf_len(nxt)) in
  let r_pos = check_frame_magic(tbuf, ((71) << 8) | ((cid) & 255), ((m) << 16) | (((oe) & 255) << 8) | ((bl) & 255), dd, 5000 + cid) in
  let r_esc = verify_rpc_policy(cid, m | 16, oe, bl, dd) in
  let r_bit0 = verify_rpc_policy(cid, m, oe, bl, dd ^ 1) in
  let r_msb = verify_rpc_policy(cid, m, oe, bl, dd ^ 4611686018427387904) in
  let r_len = verify_rpc_policy(cid, m, oe, bl + 2, dd) in
  let r_mag = check_frame_magic(tbuf, ((88) << 8) | ((cid) & 255), ((m) << 16) | (((oe) & 255) << 8) | ((bl) & 255), dd, 6000 + cid) in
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

/// Executes the forked client workload for concurrent IPC stress.
effect(mmap, net_tcp, close, exit_group) fn client_child(i:int, cctx:int) -> int =
  let sa = buf_u64(cctx, 0) in
  let tx_base = buf_u64(cctx, 8) in
  let quota_base = buf_u64(cctx, 24) in
  let slot = tx_base + (i * 32) in
  let c_pre = w28_rpcs_wb(slot, 30, 165) in
  let c_pst = w28_rpcs_wb(c_pre, 31, 90) in
  let cid = (i % 5) + 1 in
  let m = class_min_mask(cid) in
  let oe = class_op_eff(cid) in
  let bl = class_bpf_len(cid) in
  let dd = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(cid, m, bl) in
  let pst = check_frame_magic(c_pst, ((71) << 8) | ((cid) & 255), ((m) << 16) | (((oe) & 255) << 8) | ((bl) & 255), dd, 1000 + i) in
  let xclass = verify_rpc_policy(cid, class_other_mask(cid), oe, bl, dd) in
  let canary_ok = (w28_rpcs_ub(c_pst, 30) == 165 && w28_rpcs_ub(c_pst, 31) == 90) ? 1 : 0 in
  let burst_ok = verify_burst_bucket(quota_base, i) in
  let cs = sys_socket(2, 1, 0) in
  let cr = cs >= 0 ? sys_connect(cs, sa, 16) : (0 - 1) in
  let cl = cs >= 0 ? sys_close(cs) : (0 - 1) in
  let rc = (pst == 0 && xclass == 3 && canary_ok == 1 && burst_ok == 1 && cs >= 0 && cr == 0 && cl == 0) ? 0 : 10 in
  let ex = sys_exit(rc) in
  ex;

/// Spawns one stress client worker subprocess recursively.
effect(mmap, net_tcp, close, fork, exit_group) fn spawn_step(acc:int, i:int, cctx:int) -> int =
  let pids = buf_u64(cctx, 16) in
  let pid = sys_fork() in
  pid == 0 ? client_child(i, cctx) : (
    let p0 = ((buf_set_u64(pids, i * 8, pid) & 0) + pids) in
    acc + (pid > 0 ? 1 : 0) + (p0 & 0)
  );

/// Reaps spawned stress client subprocesses and checks exit codes.
effect(mmap, wait4) fn reap_step(acc:int, i:int, rctx:int) -> int =
  let pids = buf_u64(rctx, 0) in
  let wstat = buf_u64(rctx, 8) in
  let pid = buf_u64(pids, i * 8) in
  let ws = sys_wait4(pid, wstat, 0, 0) in
  let st = w28_rpcs_ub(wstat, 1) & 255 in
  acc + (ws == pid && st == 0 ? 1 : 0);

/// Checks that all registered RPC descriptors have unique digests.
fn verify_descriptor_uniqueness() -> int =
  let d1 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(1, class_min_mask(1), class_bpf_len(1)) in
  let d2 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(2, class_min_mask(2), class_bpf_len(2)) in
  let d3 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(3, class_min_mask(3), class_bpf_len(3)) in
  let d4 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(4, class_min_mask(4), class_bpf_len(4)) in
  let d5 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(5, class_min_mask(5), class_bpf_len(5)) in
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

/// Runs the full RPC sandbox IPC pre-production acceptance suite.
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
    let c0 = ((buf_set_u64(cctx, 0, sa0) & 0) + cctx) in
    let c1 = ((buf_set_u64(c0, 8, tx_base) & 0) + c0) in
    let c2 = ((buf_set_u64(c1, 16, pids) & 0) + c1) in
    let c3 = ((buf_set_u64(c2, 24, quota_base) & 0) + c2) in
    let r0 = ((buf_set_u64(rctx, 0, pids) & 0) + rctx) in
    let r1 = ((buf_set_u64(r0, 8, wstat) & 0) + r0) in
    let s0 = ((buf_set_u64(sctx, 0, quota_base) & 0) + sctx) in
    let s1 = ((buf_set_u64(s0, 8, poison_base) & 0) + s0) in
    let s2 = ((buf_set_u64(s1, 16, cool_base) & 0) + s1) in
    let s3 = ((buf_set_u64(s2, 24, tx_base) & 0) + s2) in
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

/// Entry point for the gsd RPC sandbox IPC stress harness.
effect(mmap, net_tcp, close, fork, wait4, exit_group) fn main(mode:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let rc = run_preprod_acceptance_gate(mem + (mode & 0)) in
  let dd1 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(1, 39, 18) in
  let dd2 = w23_gs_rpc_sandbox_ipc_stress_2b7d69_desc_digest(2, 103, 24) in
  mode == 3 ? verify_rpc_policy(1, 39 | 16, 4, 18, dd1) :
  mode == 4 ? verify_rpc_policy(2, 103, 64, 24, dd2 ^ 255) :
  mode == 5 ? verify_rpc_policy(2, 103, 8, 24, dd2) :
  mode == 6 ? (verify_burst_bucket(mem + 896, 30) == 1 ? 6 : 1) :
  mode == 0 ? rc :
  2;
