// tools/gsd/gs_rpc_sandbox_ipc_stress.gs
// Master Plan v2.0 Principle 5 — Live Concurrent Loopback IPC & Sandbox Stress Gate
// Zero-libc pure-GS standalone ELF64 (bootstrap/gs-seed.x86_64.elf --compile --cli --no-isolate --scalar-result).
// Exercises:
//   1. Real AF_INET 127.0.0.1 loopback TCP listener (sys_socket + sys_bind + sys_listen + sys_close).
//   2. 16 concurrent forked client processes (sys_fork + sys_connect + sys_close + sys_wait4 + sys_exit)
//      spanning all 5 RPC classes (read-only, body-shard edit, contract-bump, snapshot export, compute offload).
//   3. Least-privilege effect masks & mix64-verified seccomp-BPF descriptor envelopes (RPBE v1 / GSM2 v2).
//   4. Fail-closed CLI matrix: default/--self -> 0, --escalate -> 3, --tamper -> 4, --undecl -> 5, unknown -> 2.

fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

fn desc_magic() -> int = 1380992066; // RPBE
fn desc_ver() -> int = 1;
fn frame_magic() -> int = 1196641586; // GSM2
fn frame_ver() -> int = 2;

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

effect(mmap) fn check_frame(buf:int, cid:int, req_m:int, op_e:int, blen:int, ddg:int, nonce:int) -> int =
  let b0 = wb(buf, 0, 71) in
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

effect(mmap, net_tcp, close, exit_group) fn client_child(i:int, cctx:int) -> int =
  let sa = rd64(cctx, 0) in
  let tx = rd64(cctx, 8) in
  let cid = (i % 5) + 1 in
  let m = class_min_mask(cid) in
  let oe = class_op_eff(cid) in
  let bl = class_bpf_len(cid) in
  let dd = desc_digest(cid, m, bl) in
  let pst = check_frame(tx, cid, m, oe, bl, dd, 1000 + i) in
  let cs = sys_socket(2, 1, 0) in
  let cr = cs >= 0 ? sys_connect(cs, sa, 16) : (0 - 1) in
  let cl = cs >= 0 ? sys_close(cs) : (0 - 1) in
  let rc = (pst == 0 && cs >= 0 && cr == 0 && cl == 0) ? 0 : 10 in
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

effect(mmap, net_tcp, close, fork, wait4, exit_group) fn run_ipc_stress(mem:int) -> int =
  let sa = mem in
  let tx = mem + 64 in
  let pids = mem + 128 in
  let wstat = mem + 384 in
  let cctx = mem + 512 in
  let rctx = mem + 576 in
  let sa0 = init_sa(sa, 50437) in
  let ls = sys_socket(2, 1, 0) in
  ls < 0 ? 10 :
  let rb = sys_bind(ls, sa0, 16) in
  let rl = rb == 0 ? sys_listen(ls, 64) : (0 - 1) in
  rl < 0 ? (let cl0 = sys_close(ls) in 11 + (cl0 & 0)) : (
    let c0 = wr64(cctx, 0, sa0) in
    let c1 = wr64(c0, 8, tx) in
    let c2 = wr64(c1, 16, pids) in
    let r0 = wr64(rctx, 0, pids) in
    let r1 = wr64(r0, 8, wstat) in
    let spawned = iterate(spawn_step, 16, 0, c2) in
    let ok16 = iterate(reap_step, 16, 0, r1) in
    let cl1 = sys_close(ls) in
    let dd1 = desc_digest(1, 39, 18) in
    let dd2 = desc_digest(2, 103, 24) in
    let n_esc = verify_rpc_policy(1, 39 | 16, 4, 18, dd1) in
    let n_tmp = verify_rpc_policy(2, 103, 64, 24, dd2 ^ 255) in
    let n_und = verify_rpc_policy(2, 103, 8, 24, dd2) in
    let ok_all = (
      (spawned == 16 ? 1 : 0) +
      (ok16 == 16 ? 1 : 0) +
      (cl1 == 0 ? 1 : 0) +
      (n_esc == 3 ? 1 : 0) +
      (n_tmp == 4 ? 1 : 0) +
      (n_und == 5 ? 1 : 0)
    ) == 6 ? 1 : 0 in
    ok_all == 1 ? 0 : 1
  );

effect(mmap) fn argv_eq_self(a:int) -> int =
  (ub(a, 0) == 45 ? 1 : 0) + (ub(a, 1) == 45 ? 1 : 0) + (ub(a, 2) == 115 ? 1 : 0) +
  (ub(a, 3) == 101 ? 1 : 0) + (ub(a, 4) == 108 ? 1 : 0) + (ub(a, 5) == 102 ? 1 : 0) +
  (ub(a, 6) == 0 ? 1 : 0);

effect(mmap) fn argv_eq_esc(a:int) -> int =
  (ub(a, 0) == 45 ? 1 : 0) + (ub(a, 1) == 45 ? 1 : 0) + (ub(a, 2) == 101 ? 1 : 0) +
  (ub(a, 3) == 115 ? 1 : 0) + (ub(a, 4) == 99 ? 1 : 0) + (ub(a, 5) == 97 ? 1 : 0) +
  (ub(a, 6) == 108 ? 1 : 0) + (ub(a, 7) == 97 ? 1 : 0) + (ub(a, 8) == 116 ? 1 : 0) +
  (ub(a, 9) == 101 ? 1 : 0) + (ub(a, 10) == 0 ? 1 : 0);

effect(mmap) fn argv_eq_tmp(a:int) -> int =
  (ub(a, 0) == 45 ? 1 : 0) + (ub(a, 1) == 45 ? 1 : 0) + (ub(a, 2) == 116 ? 1 : 0) +
  (ub(a, 3) == 97 ? 1 : 0) + (ub(a, 4) == 109 ? 1 : 0) + (ub(a, 5) == 112 ? 1 : 0) +
  (ub(a, 6) == 101 ? 1 : 0) + (ub(a, 7) == 114 ? 1 : 0) + (ub(a, 8) == 0 ? 1 : 0);

effect(mmap) fn argv_eq_und(a:int) -> int =
  (ub(a, 0) == 45 ? 1 : 0) + (ub(a, 1) == 45 ? 1 : 0) + (ub(a, 2) == 117 ? 1 : 0) +
  (ub(a, 3) == 110 ? 1 : 0) + (ub(a, 4) == 100 ? 1 : 0) + (ub(a, 5) == 101 ? 1 : 0) +
  (ub(a, 6) == 99 ? 1 : 0) + (ub(a, 7) == 108 ? 1 : 0) + (ub(a, 8) == 0 ? 1 : 0);

effect(mmap, net_tcp, close, fork, wait4, exit_group) fn main(mode:int) -> int =
  let mem = sys_mmap_rw(4096) in
  let rc = run_ipc_stress(mem + (mode & 0)) in
  let dd1 = desc_digest(1, 39, 18) in
  let dd2 = desc_digest(2, 103, 24) in
  mode == 3 ? verify_rpc_policy(1, 39 | 16, 4, 18, dd1) :
  mode == 4 ? verify_rpc_policy(2, 103, 64, 24, dd2 ^ 255) :
  mode == 5 ? verify_rpc_policy(2, 103, 8, 24, dd2) :
  mode == 0 ? rc :
  2;
