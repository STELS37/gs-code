import "gsd_common.gs"
// tools/gsd/gs_rpc_effect_binder.gs
// Master Plan v2.0 Principle 5 — Per-Call Effect Policy & Auto-Seccomp Profile Binder for Agent RPC
// Standalone zero-libc pure-GS module mapping 5 agent RPC method classes to:
//   - minimal declared effect bitmask (1=write, 2=mmap, 4=fs_ro, 8=net, 16=exec, 32=exit_group, 64=fs_rw)
//   - verifiable seccomp-BPF allowlist descriptor (magic, ver, class_id, eff_mask, bpf_len, mix64 digest)
// Fail-closed CLI: default/--self -> 0, --escalate -> 3, --corrupt -> 4, unknown flag -> 2

/// Returns the RPBE RPC descriptor magic constant.
fn w23_gs_rpc_effect_binder_c4ceb5_desc_magic() -> int = 1380992066;

// Minimal least-privilege effect bitmask per RPC method class:
//   1 = read-only query   -> write|mmap|fs_ro|exit_group (39)
//   2 = body-shard edit   -> write|mmap|fs_ro|fs_rw|exit_group (103)
//   3 = contract-bump     -> write|mmap|fs_ro|fs_rw|exit_group (103)
//   4 = snapshot export   -> write|mmap|fs_ro|fs_rw|exit_group (103)
//   5 = compute offload   -> write|mmap|net|exit_group (43)

/// Computes integrity digest over RPC descriptor header fields.
fn w23_gs_rpc_effect_binder_c4ceb5_desc_digest(magic:int, ver:int, cid:int, mask:int, blen:int) -> int =
  mix64((((magic * 131 + ver) * 31 + cid) * 257 + mask) * 65537 + blen);

/// Checks whether requested effect mask is permitted for class ID cid.
fn bind_check(cid:int, requested_mask:int) -> int =
  let min_m = class_min_mask(cid) in
  let blen = class_bpf_len(cid) in
  let cid_ok = ((cid >= 1 ? 1 : 0) + (cid <= 5 ? 1 : 0)) == 2 ? 1 : 0 in
  let exact_lp = requested_mask == min_m ? 1 : 0 in
  let bpf_ok = ((blen >= 1 ? 1 : 0) + (blen <= 4096 ? 1 : 0)) == 2 ? 1 : 0 in
  (cid_ok + exact_lp + bpf_ok) == 3 ? 1 : 0;

/// Verifies RPC descriptor magic, version, binding, and digest integrity.
fn verify_desc(magic:int, ver:int, cid:int, mask:int, blen:int, digest:int) -> int =
  let m_ok = magic == w23_gs_rpc_effect_binder_c4ceb5_desc_magic() ? 1 : 0 in
  let v_ok = ver == desc_ver() ? 1 : 0 in
  let b_ok = bind_check(cid, mask) in
  let l_ok = blen == class_bpf_len(cid) ? 1 : 0 in
  let d_ok = digest == w23_gs_rpc_effect_binder_c4ceb5_desc_digest(magic, ver, cid, mask, blen) ? 1 : 0 in
  (m_ok + v_ok + b_ok + l_ok + d_ok) == 5 ? 1 : 0;

/// Checks round-trip effect binding consistency for class ID cid.
fn verify_class_roundtrip(cid:int) -> int =
  let mask = class_min_mask(cid) in
  let blen = class_bpf_len(cid) in
  let dg = w23_gs_rpc_effect_binder_c4ceb5_desc_digest(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), cid, mask, blen) in
  verify_desc(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), cid, mask, blen, dg);

/// Writes structured RPC effect binder PASS or FAIL status output.
effect(write, mmap) fn emit_status(b:int, pass:int) -> int =
  // "RPC_BINDER=PASS\n" or "RPC_BINDER=FAIL\n"
  let p0 = wr_c(b, 0, 82) in     // R
  let p1 = wr_c(b, p0, 80) in    // P
  let p2 = wr_c(b, p1, 67) in    // C
  let p3 = wr_c(b, p2, 95) in    // _
  let p4 = wr_c(b, p3, 66) in    // B
  let p5 = wr_c(b, p4, 73) in    // I
  let p6 = wr_c(b, p5, 78) in    // N
  let p7 = wr_c(b, p6, 68) in    // D
  let p8 = wr_c(b, p7, 69) in    // E
  let p9 = wr_c(b, p8, 82) in    // R
  let p10 = wr_c(b, p9, 61) in   // =
  let p11 = wr_c(b, p10, pass == 1 ? 80 : 70) in
  let p12 = wr_c(b, p11, 65) in
  let p13 = wr_c(b, p12, pass == 1 ? 83 : 73) in
  let p14 = wr_c(b, p13, pass == 1 ? 83 : 76) in
  let p15 = wr_c(b, p14, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b, p15) in
  0 + (_w & 0);

/// Runs the full effect binder permission matrix across classes.
effect(write, mmap, exit_group) fn run_matrix() -> int =
  let b = sys_mmap_rw(4096) in
  // 5 positive least-privilege round-trips
  let pos =
    verify_class_roundtrip(1) +
    verify_class_roundtrip(2) +
    verify_class_roundtrip(3) +
    verify_class_roundtrip(4) +
    verify_class_roundtrip(5) in
  // 5 privilege-escalation rejections (exec, net, fs_rw on disallowed classes)
  let esc_rej =
    (bind_check(1, 39 | 16) == 0 ? 1 : 0) +
    (bind_check(1, 39 | 64) == 0 ? 1 : 0) +
    (bind_check(2, 103 | 8) == 0 ? 1 : 0) +
    (bind_check(3, 103 | 16) == 0 ? 1 : 0) +
    (bind_check(5, 43 | 4) == 0 ? 1 : 0) in
  // 2 unknown-method fail-closed rejections
  let unk_rej =
    (bind_check(0, 39) == 0 ? 1 : 0) +
    (bind_check(99, 39) == 0 ? 1 : 0) in
  // 3 corrupt-descriptor rejections (bad magic, bad version, tampered digest)
  let dg1 = w23_gs_rpc_effect_binder_c4ceb5_desc_digest(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), 1, 39, 18) in
  let cor_rej =
    (verify_desc(w23_gs_rpc_effect_binder_c4ceb5_desc_magic() + 1, desc_ver(), 1, 39, 18, dg1) == 0 ? 1 : 0) +
    (verify_desc(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), 2, 1, 39, 18, dg1) == 0 ? 1 : 0) +
    (verify_desc(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), 1, 39, 18, dg1 ^ 1) == 0 ? 1 : 0) in
  let ok = ((pos == 5 ? 1 : 0) + (esc_rej == 5 ? 1 : 0) + (unk_rej == 2 ? 1 : 0) + (cor_rej == 3 ? 1 : 0)) == 4 ? 1 : 0 in
  let _e = emit_status(b, ok) in
  (ok == 1 ? 0 : 1) + (_e & 0);

/// Verifies rejection of unauthorized effect escalation requests.
effect(write, mmap, exit_group) fn run_escalate() -> int =
  let b = sys_mmap_rw(4096) in
  let ok = bind_check(1, 39 | 16) in
  let _e = emit_status(b, 0) in
  (ok == 0 ? 3 : 1) + (_e & 0);

/// Verifies rejection of corrupted RPC descriptor digests.
effect(write, mmap, exit_group) fn run_corrupt() -> int =
  let b = sys_mmap_rw(4096) in
  let dg = w23_gs_rpc_effect_binder_c4ceb5_desc_digest(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), 2, 103, 24) in
  let ok = verify_desc(w23_gs_rpc_effect_binder_c4ceb5_desc_magic(), desc_ver(), 2, 103, 24, dg ^ 255) in
  let _e = emit_status(b, 0) in
  (ok == 0 ? 4 : 1) + (_e & 0);

/// CLI entry point dispatching RPC effect binder gate modes.
effect(write, mmap, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? run_matrix() :
  let a1 = cli_argv_ptr(1) in
  let is_self = (
    (buf_byte(a1, 0) == 45 ? 1 : 0) +
    (buf_byte(a1, 1) == 45 ? 1 : 0) +
    (buf_byte(a1, 2) == 115 ? 1 : 0) +
    (buf_byte(a1, 3) == 101 ? 1 : 0) +
    (buf_byte(a1, 4) == 108 ? 1 : 0) +
    (buf_byte(a1, 5) == 102 ? 1 : 0)
  ) == 6 ? 1 : 0 in
  let is_esc = (
    (buf_byte(a1, 0) == 45 ? 1 : 0) +
    (buf_byte(a1, 1) == 45 ? 1 : 0) +
    (buf_byte(a1, 2) == 101 ? 1 : 0) +
    (buf_byte(a1, 3) == 115 ? 1 : 0) +
    (buf_byte(a1, 4) == 99 ? 1 : 0) +
    (buf_byte(a1, 5) == 97 ? 1 : 0) +
    (buf_byte(a1, 6) == 108 ? 1 : 0) +
    (buf_byte(a1, 7) == 97 ? 1 : 0) +
    (buf_byte(a1, 8) == 116 ? 1 : 0) +
    (buf_byte(a1, 9) == 101 ? 1 : 0)
  ) == 10 ? 1 : 0 in
  let is_cor = (
    (buf_byte(a1, 0) == 45 ? 1 : 0) +
    (buf_byte(a1, 1) == 45 ? 1 : 0) +
    (buf_byte(a1, 2) == 99 ? 1 : 0) +
    (buf_byte(a1, 3) == 111 ? 1 : 0) +
    (buf_byte(a1, 4) == 114 ? 1 : 0) +
    (buf_byte(a1, 5) == 114 ? 1 : 0) +
    (buf_byte(a1, 6) == 117 ? 1 : 0) +
    (buf_byte(a1, 7) == 112 ? 1 : 0) +
    (buf_byte(a1, 8) == 116 ? 1 : 0)
  ) == 9 ? 1 : 0 in
  is_self == 1 ? run_matrix() :
  is_esc == 1 ? run_escalate() :
  is_cor == 1 ? run_corrupt() :
  2;
