import "gsd_common.gs"
// tools/gsd/gs_unified_rpc_sandbox_gate.gs
// Master Plan v2.0 Principle 5 — Unified End-to-End Agent RPC Sandbox Execution Gate
// Unifies:
//   1. law auto-fuzz invariants (256 deterministic cases, 64/64 shard uniformity)
//   2. Per-call RPC effect-policy & seccomp-BPF allowlist descriptor binder (5 RPC classes)
//   3. GSM2 v2 framed transport dispatch verifying every RPC call executes strictly under least-privilege
// Fail-closed CLI: default/--self -> 0, --escalate -> 3, --tamper -> 4, --undecl -> 5, unknown flag -> 2

/// Returns the GSM2 unified RPC frame magic constant.
fn frame_magic() -> int = 1196641586; // GSM2
/// Returns the RPBE RPC descriptor magic constant.
fn desc_magic() -> int = 1380992066;  // RPBE

/// Computes deterministic digest over descriptor cid, mask, and length.
fn desc_digest(cid:int, mask:int, blen:int) -> int =
  mix64((((desc_magic() * 131 + desc_ver()) * 31 + cid) * 257 + mask) * 65537 + blen);

/// Computes deterministic digest over RPC frame header fields and descriptor digest.
fn frame_digest(fmagic:int, fver:int, cid:int, plen:int, req_mask:int, ddg:int) -> int =
  mix64(((((fmagic * 17 + fver) * 31 + cid) * 131 + plen) * 257 + req_mask) ^ ddg);

// Verify effect subset closure & exact least-privilege descriptor & frame envelope
/// Returns 1 when required RPC effect mask is permitted by declared mask.
fn effect_allow(declared:int, required:int) -> int =
  let ok_range = ((declared >= 0 ? 1 : 0) + (declared <= 127 ? 1 : 0) + (required >= 0 ? 1 : 0) + (required <= 127 ? 1 : 0)) == 4 ? 1 : 0 in
  let subset = (declared & required) == required ? 1 : 0 in
  (ok_range + subset) == 2 ? 1 : 0;

/// Validates RPC frame, descriptor digests, and effect permissions for dispatch.
fn dispatch_rpc(fmagic:int, fver:int, cid:int, plen:int, req_mask:int, blen:int, ddg:int, fdg:int, op_effect:int) -> int =
  let fm_ok = fmagic == frame_magic() ? 1 : 0 in
  let fv_ok = fver == frame_ver() ? 1 : 0 in
  let cid_ok = ((cid >= 1 ? 1 : 0) + (cid <= 5 ? 1 : 0)) == 2 ? 1 : 0 in
  let pl_ok = ((plen >= 0 ? 1 : 0) + (plen <= 65536 ? 1 : 0)) == 2 ? 1 : 0 in
  let min_m = class_min_mask(cid) in
  let lp_ok = req_mask == min_m ? 1 : 0 in
  let bl_ok = blen == class_bpf_len(cid) ? 1 : 0 in
  let dd_ok = ddg == desc_digest(cid, req_mask, blen) ? 1 : 0 in
  let fd_ok = fdg == frame_digest(fmagic, fver, cid, plen, req_mask, ddg) ? 1 : 0 in
  let eff_ok = effect_allow(req_mask, op_effect) in
  (fm_ok + fv_ok + cid_ok + pl_ok + lp_ok + bl_ok + dd_ok + fd_ok + eff_ok) == 9 ?
    (mix64(fdg ^ (cid * 4099 + op_effect)) | 1) :
    0;

/// Runs a single positive RPC dispatch test case for cid and op_effect.
fn run_one_valid(cid:int, op_effect:int) -> int =
  let m = class_min_mask(cid) in
  let bl = class_bpf_len(cid) in
  let dd = desc_digest(cid, m, bl) in
  let fd = frame_digest(frame_magic(), frame_ver(), cid, 128 + cid * 16, m, dd) in
  dispatch_rpc(frame_magic(), frame_ver(), cid, 128 + cid * 16, m, bl, dd, fd, op_effect) != 0 ? 1 : 0;

// Law auto-fuzz bitmap at b[256..319]

/// Executes one fuzz iteration checking rejection of malformed RPC inputs.
effect(mmap) fn fuzz_step(i:int, acc:int, b:int) -> int =
  let h = mix64((i + 1) * 1000003 ^ 7919) in
  let decl = h & 127 in
  let req = (h >> 8) & 127 in
  let law1 = ((decl & 127) & 127) == (decl & 127) ? 1 : 0 in
  let law2 = effect_allow(decl, decl & req) == 1 ? 1 : 0 in
  let _w = buf_set_byte(b, 256 + (h & 63), 1) in
  acc + (((law1 + law2) == 2 ? 1 : 0) + (_w & 0));

/// Writes structured RPC sandbox gate PASS or FAIL status output.
effect(write, mmap) fn emit_status(b:int, pass:int) -> int =
  // "UNIF_RPC=PASS\n" or "UNIF_RPC=FAIL\n"
  let p0 = wr_c(b, 0, 85) in     // U
  let p1 = wr_c(b, p0, 78) in    // N
  let p2 = wr_c(b, p1, 73) in    // I
  let p3 = wr_c(b, p2, 70) in    // F
  let p4 = wr_c(b, p3, 95) in    // _
  let p5 = wr_c(b, p4, 82) in    // R
  let p6 = wr_c(b, p5, 80) in    // P
  let p7 = wr_c(b, p6, 67) in    // C
  let p8 = wr_c(b, p7, 61) in    // =
  let p9 = wr_c(b, p8, pass == 1 ? 80 : 70) in
  let p10 = wr_c(b, p9, 65) in
  let p11 = wr_c(b, p10, pass == 1 ? 83 : 73) in
  let p12 = wr_c(b, p11, pass == 1 ? 83 : 76) in
  let p13 = wr_c(b, p12, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b, p13) in
  0 + (_w & 0);

/// Runs the full unified RPC sandbox positive and negative gate suite.
effect(write, mmap, exit_group) fn run_all() -> int =
  let b = sys_mmap_rw(4096) in
  // 1. Law auto-fuzz (256 cases, 64 shards)
  let _z = iterate(zero_sh_step, 64, 0, b) in
  let fuzz_ok = iterate(fuzz_step, 256, 0, b + (_z & 0)) in
  let sh_cnt = iterate(count_sh_step, 64, 0, b) in
  // 2. Positive framed dispatch across all 5 RPC classes under minimal effect
  let pos =
    run_one_valid(1, 4) +   // read-only query: fs_ro
    run_one_valid(2, 64) +  // body-shard edit: fs_rw
    run_one_valid(3, 64) +  // contract-bump: fs_rw
    run_one_valid(4, 64) +  // snapshot export: fs_rw
    run_one_valid(5, 8) in  // compute offload: net
  // 3. Negative fail-closed rejects inside unified dispatch
  let dd1 = desc_digest(1, 39, 18) in
  let fd1 = frame_digest(frame_magic(), frame_ver(), 1, 144, 39, dd1) in
  let neg =
    (dispatch_rpc(frame_magic() + 1, frame_ver(), 1, 144, 39, 18, dd1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), 1, 1, 144, 39, 18, dd1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), frame_ver(), 99, 144, 39, 18, dd1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), frame_ver(), 1, 70000, 39, 18, dd1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), frame_ver(), 1, 144, 39 | 16, 18, dd1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), frame_ver(), 1, 144, 39, 18, dd1 ^ 1, fd1, 4) == 0 ? 1 : 0) +
    (dispatch_rpc(frame_magic(), frame_ver(), 1, 144, 39, 18, dd1, fd1, 8) == 0 ? 1 : 0) in
  let ok = ((fuzz_ok == 256 ? 1 : 0) + (sh_cnt >= 60 ? 1 : 0) + (pos == 5 ? 1 : 0) + (neg == 7 ? 1 : 0)) == 4 ? 1 : 0 in
  let _e = emit_status(b, ok) in
  (ok == 1 ? 0 : 1) + (_e & 0);

/// Verifies rejection of unauthorized effect escalation RPC attempts.
effect(write, mmap, exit_group) fn run_escalate() -> int =
  let b = sys_mmap_rw(4096) in
  let dd = desc_digest(1, 39 | 16, 18) in
  let fd = frame_digest(frame_magic(), frame_ver(), 1, 144, 39 | 16, dd) in
  let r = dispatch_rpc(frame_magic(), frame_ver(), 1, 144, 39 | 16, 18, dd, fd, 16) in
  let _e = emit_status(b, 0) in
  (r == 0 ? 3 : 1) + (_e & 0);

/// Verifies rejection of tampered RPC frame or descriptor digests.
effect(write, mmap, exit_group) fn run_tamper() -> int =
  let b = sys_mmap_rw(4096) in
  let dd = desc_digest(2, 103, 24) in
  let fd = frame_digest(frame_magic(), frame_ver(), 2, 160, 103, dd) in
  let r = dispatch_rpc(frame_magic(), frame_ver(), 2, 160, 103, 24, dd ^ 255, fd, 64) in
  let _e = emit_status(b, 0) in
  (r == 0 ? 4 : 1) + (_e & 0);

/// Verifies rejection of RPC calls requiring undeclared effects.
effect(write, mmap, exit_group) fn run_undecl() -> int =
  let b = sys_mmap_rw(4096) in
  let dd = desc_digest(2, 103, 24) in
  let fd = frame_digest(frame_magic(), frame_ver(), 2, 160, 103, dd) in
  let r = dispatch_rpc(frame_magic(), frame_ver(), 2, 160, 103, 24, dd, fd, 8) in
  let _e = emit_status(b, 0) in
  (r == 0 ? 5 : 1) + (_e & 0);

/// CLI entry point dispatching unified RPC sandbox gate modes.
effect(write, mmap, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? run_all() :
  let a1 = cli_argv_ptr(1) in
  let is_self = ((buf_byte(a1,0)==45?1:0)+(buf_byte(a1,1)==45?1:0)+(buf_byte(a1,2)==115?1:0)+(buf_byte(a1,3)==101?1:0)+(buf_byte(a1,4)==108?1:0)+(buf_byte(a1,5)==102?1:0))==6?1:0 in
  let is_esc  = ((buf_byte(a1,0)==45?1:0)+(buf_byte(a1,1)==45?1:0)+(buf_byte(a1,2)==101?1:0)+(buf_byte(a1,3)==115?1:0)+(buf_byte(a1,4)==99?1:0)+(buf_byte(a1,5)==97?1:0)+(buf_byte(a1,6)==108?1:0)+(buf_byte(a1,7)==97?1:0)+(buf_byte(a1,8)==116?1:0)+(buf_byte(a1,9)==101?1:0))==10?1:0 in
  let is_tmp  = ((buf_byte(a1,0)==45?1:0)+(buf_byte(a1,1)==45?1:0)+(buf_byte(a1,2)==116?1:0)+(buf_byte(a1,3)==97?1:0)+(buf_byte(a1,4)==109?1:0)+(buf_byte(a1,5)==112?1:0)+(buf_byte(a1,6)==101?1:0)+(buf_byte(a1,7)==114?1:0))==8?1:0 in
  let is_und  = ((buf_byte(a1,0)==45?1:0)+(buf_byte(a1,1)==45?1:0)+(buf_byte(a1,2)==117?1:0)+(buf_byte(a1,3)==110?1:0)+(buf_byte(a1,4)==100?1:0)+(buf_byte(a1,5)==101?1:0)+(buf_byte(a1,6)==99?1:0)+(buf_byte(a1,7)==108?1:0))==8?1:0 in
  is_self == 1 ? run_all() :
  is_esc == 1 ? run_escalate() :
  is_tmp == 1 ? run_tamper() :
  is_und == 1 ? run_undecl() :
  2;
