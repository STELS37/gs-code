import "std/arena.gs"
import "std/fs_io.gs"
import "std/exec.gs"
import "std/test.gs"
import "std/hash_io.gs"
// tools/gs-canon/verify_s4_rs_hop256.gs — Standalone pure-GS zero-libc verifier
// for S4 rs_hop256 cutover readiness (replaces verify-s4-rs-hop256-full-cutover.py).
// Build: cat std/arena.gs std/fs_io.gs std/exec.gs std/test.gs std/hash_io.gs tools/gs-canon/verify_s4_rs_hop256.gs
// Never modifies live selfhost-pure-gs/ binaries and never invokes --apply with confirm.

effect(mmap)
/// verify_s4_rs_hop256: p2 (b, o, c0, c1) -> int =.
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b, o + 1, c1) in
  o + 2 + ((_0 + _1) & 0);

effect(mmap)
/// verify_s4_rs_hop256: p4 (b, o, c0, c1, ...) -> int =.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// verify_s4_rs_hop256: p8 (b, o, c0, c1, ...) -> int =.
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// verify_s4_rs_hop256: pz (b, o) -> int =.
fn pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

// Substring search: returns 1 if needle[0..nlen) occurs in hay[0..hlen), else 0.
effect(mmap)
/// verify_s4_rs_hop256: find step (acc, i, ctx) -> int =.
fn find_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let hlen = k_get_u32_le(ctx, 16) in
  let nlen = k_get_u32_le(ctx, 20) in
  i + nlen > hlen ? 0 :
  k_memeq(k_get_u64_le(ctx, 0), i, k_get_u64_le(ctx, 8), 0, nlen, ctx + 32);

effect(mmap)
/// verify_s4_rs_hop256: bytes contains (hay, hlen, needle, nlen, ...) -> int =.
fn bytes_contains(hay:int, hlen:int, needle:int, nlen:int, scr:int) -> int =
  hlen < nlen ? 0 :
  let _0 = k_put_u64_le(scr, 0, hay) in
  let _1 = k_put_u64_le(scr, 8, needle) in
  let _2 = k_put_u32_le(scr, 16, hlen) in
  let _3 = k_put_u32_le(scr, 20, nlen) in
  let lim = hlen - nlen + 1 in
  iterate(find_step, lim, 0, scr + ((_0 + _1 + _2 + _3) & 0));

// Write fixed 64-byte hex constants.
effect(mmap)
/// verify_s4_rs_hop256: put driver sha (b) -> int =.
fn put_driver_sha(b:int) -> int =
  let o0 = p8(b, 0, 53, 99, 51, 48, 57, 48, 99, 50) in
  let o1 = p8(b, o0, 99, 97, 53, 102, 51, 102, 57, 100) in
  let o2 = p8(b, o1, 100, 55, 98, 99, 98, 99, 55, 101) in
  let o3 = p8(b, o2, 102, 101, 56, 57, 51, 97, 102, 57) in
  let o4 = p8(b, o3, 53, 98, 48, 50, 97, 100, 48, 100) in
  let o5 = p8(b, o4, 54, 101, 52, 48, 101, 51, 100, 54) in
  let o6 = p8(b, o5, 56, 57, 102, 55, 99, 99, 50, 50) in
  let o7 = p8(b, o6, 50, 102, 101, 51, 102, 49, 50, 48) in
  pz(b, o7);

effect(mmap)
/// verify_s4_rs_hop256: put base s4 sha (b) -> int =.
fn put_base_s4_sha(b:int) -> int =
  let o0 = p8(b, 0, 97, 101, 55, 55, 102, 49, 56, 54) in
  let o1 = p8(b, o0, 101, 51, 56, 56, 48, 97, 49, 102) in
  let o2 = p8(b, o1, 51, 49, 53, 50, 49, 97, 52, 51) in
  let o3 = p8(b, o2, 99, 53, 52, 99, 97, 101, 54, 99) in
  let o4 = p8(b, o3, 52, 53, 51, 54, 98, 100, 55, 57) in
  let o5 = p8(b, o4, 49, 98, 99, 98, 97, 51, 102, 49) in
  let o6 = p8(b, o5, 50, 49, 97, 99, 101, 99, 102, 48) in
  let o7 = p8(b, o6, 98, 56, 49, 51, 101, 52, 49, 52) in
  pz(b, o7);

// Paths relative to repo root.
effect(mmap)
/// verify_s4_rs_hop256: put p driver bin (b) -> int =.
fn put_p_driver_bin(b:int) -> int =
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 103, 115, 45, 115, 101, 101) in
  let o = p8(b, o, 100, 46, 120, 56, 54, 95, 54, 52) in
  let o = p4(b, o, 46, 101, 108, 102) in
  p2(b, o, 0, 0);

effect(mmap)
/// verify_s4_rs_hop256: put p driver rt (b) -> int =.
fn put_p_driver_rt(b:int) -> int =
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 103, 115, 45, 115, 101, 101) in
  let o = p8(b, o, 100, 46, 120, 56, 54, 95, 54, 52) in
  let o = p4(b, o, 46, 101, 108, 102) in
  p2(b, o, 0, 0);

effect(mmap)
/// verify_s4_rs_hop256: put p live s4 (b) -> int =.
fn put_p_live_s4(b:int) -> int =
  let o = p8(b, 0, 98, 111, 111, 116, 115, 116, 114, 97) in
  let o = p8(b, o, 112, 47, 115, 116, 97, 103, 101, 115) in
  let o = p8(b, o, 47, 110, 97, 116, 105, 118, 101, 45) in
  let o = p8(b, o, 114, 101, 99, 111, 114, 100, 45, 101) in
  let o = p8(b, o, 109, 105, 116, 116, 101, 114, 45, 108) in
  let o = p8(b, o, 105, 110, 117, 120, 46, 101, 108, 102) in
  p2(b, o, 0, 0);

effect(mmap)
/// verify_s4_rs_hop256: put p env (b) -> int =.
fn put_p_env(b:int) -> int =
  // /usr/bin/env
  let o = p8(b, 0, 47, 117, 115, 114, 47, 98, 105, 110) in
  pz(b, p4(b, o, 47, 101, 110, 118));

effect(mmap)
/// verify_s4_rs_hop256: put path arg (b) -> int =.
fn put_path_arg(b:int) -> int =
  // PATH=/usr/bin:/bin
  let o = p8(b, 0, 80, 65, 84, 72, 61, 47, 117, 115) in
  let o = p8(b, o, 114, 47, 98, 105, 110, 58, 47, 98) in
  pz(b, p2(b, o, 105, 110));

effect(mmap)
/// verify_s4_rs_hop256: put p cutover (b) -> int =.
fn put_p_cutover(b:int) -> int =
  // scripts/cutover-s4-rs-hop256.sh
  let o = p8(b, 0, 115, 99, 114, 105, 112, 116, 115, 47) in
  let o = p8(b, o, 99, 117, 116, 111, 118, 101, 114, 45) in
  let o = p8(b, o, 115, 52, 45, 114, 115, 45, 104, 111) in
  let o = p4(b, o, 112, 50, 53, 54) in
  pz(b, p4(b, o, 46, 115, 104, 0));

effect(mmap)
/// verify_s4_rs_hop256: put arg apply (b) -> int =.
fn put_arg_apply(b:int) -> int =
  // --apply
  let o = p4(b, 0, 45, 45, 97, 112) in
  let o = p2(b, o, 112, 108) in
  pz(b, p2(b, o, 121, 0));

effect(mmap)
/// verify_s4_rs_hop256: put arg dry run (b) -> int =.
fn put_arg_dry_run(b:int) -> int =
  // --dry-run
  let o = p8(b, 0, 45, 45, 100, 114, 121, 45, 114, 117) in
  pz(b, p2(b, o, 110, 0));

effect(mmap)
/// verify_s4_rs_hop256: put n guard (b) -> int =.
fn put_n_guard(b:int) -> int =
  // --confirm-owner-window (22B)
  let o = p8(b, 0, 45, 45, 99, 111, 110, 102, 105, 114) in
  let o = p8(b, o, 109, 45, 111, 119, 110, 101, 114, 45) in
  let o = p4(b, o, 119, 105, 110, 100) in
  p2(b, o, 111, 119);

effect(mmap)
/// verify_s4_rs_hop256: put n dry ok (b) -> int =.
fn put_n_dry_ok(b:int) -> int =
  // CUTOVER_DRY_RUN=PASS live_modified=false (40B)
  let o = p8(b, 0, 67, 85, 84, 79, 86, 69, 82, 95) in
  let o = p8(b, o, 68, 82, 89, 95, 82, 85, 78, 61) in
  let o = p8(b, o, 80, 65, 83, 83, 32, 108, 105, 118) in
  let o = p8(b, o, 101, 95, 109, 111, 100, 105, 102, 105) in
  p8(b, o, 101, 100, 61, 102, 97, 108, 115, 101);

effect(mmap)
/// verify_s4_rs_hop256: put n s4 sha (b) -> int =.
fn put_n_s4_sha(b:int) -> int =
  let o0 = p8(b, 0, 115, 116, 97, 103, 101, 100, 95, 115) in
  let o1 = p8(b, o0, 52, 95, 115, 104, 97, 61, 48, 101) in
  let o2 = p8(b, o1, 50, 50, 101, 53, 101, 50, 102, 55) in
  let o3 = p8(b, o2, 57, 57, 57, 54, 57, 49, 52, 48) in
  let o4 = p8(b, o3, 97, 98, 54, 56, 101, 49, 53, 49) in
  let o5 = p8(b, o4, 51, 57, 55, 97, 97, 99, 48, 97) in
  let o6 = p8(b, o5, 102, 54, 101, 54, 56, 48, 52, 51) in
  let o7 = p8(b, o6, 101, 54, 101, 53, 55, 56, 53, 101) in
  let o8 = p8(b, o7, 102, 97, 56, 53, 50, 54, 99, 48) in
  let o9 = p4(b, o8, 100, 101, 52, 51) in
  let o10 = p2(b, o9, 53, 98) in
  pz(b, o10);

// Short check names.
effect(mmap)
/// verify_s4_rs_hop256: nm drv bin (b) -> int = pz(b, p8(b, 0, 100, 114, 118, 95, 98, 105, 110, 0));.
fn nm_drv_bin(b:int) -> int = pz(b, p8(b, 0, 100, 114, 118, 95, 98, 105, 110, 0));
effect(mmap)
/// verify_s4_rs_hop256: nm drv rt (b) -> int = pz(b, p8(b, 0, 100, 114, 118, 95, 114, 116, 0, 0));.
fn nm_drv_rt(b:int) -> int = pz(b, p8(b, 0, 100, 114, 118, 95, 114, 116, 0, 0));
effect(mmap)
/// verify_s4_rs_hop256: nm s4 pre (b) -> int = pz(b, p8(b, 0, 115, 52, 95, 112, 114, 101, 0, 0));.
fn nm_s4_pre(b:int) -> int = pz(b, p8(b, 0, 115, 52, 95, 112, 114, 101, 0, 0));
effect(mmap)
/// verify_s4_rs_hop256: nm guard (b) -> int = pz(b, p8(b, 0, 103, 117, 97, 114, 100, 95, 114, 99));.
fn nm_guard(b:int) -> int = pz(b, p8(b, 0, 103, 117, 97, 114, 100, 95, 114, 99));
effect(mmap)
/// verify_s4_rs_hop256: nm dry ok (b) -> int = pz(b, p8(b, 0, 100, 114, 121, 95, 114, 117, 110, 0));.
fn nm_dry_ok(b:int) -> int = pz(b, p8(b, 0, 100, 114, 121, 95, 114, 117, 110, 0));
effect(mmap)
/// verify_s4_rs_hop256: nm s4 tgt (b) -> int = pz(b, p8(b, 0, 115, 52, 95, 116, 103, 116, 0, 0));.
fn nm_s4_tgt(b:int) -> int = pz(b, p8(b, 0, 115, 52, 95, 116, 103, 116, 0, 0));
effect(mmap)
/// verify_s4_rs_hop256: nm s4 post (b) -> int = pz(b, p8(b, 0, 115, 52, 95, 112, 111, 115, 116, 0));.
fn nm_s4_post(b:int) -> int = pz(b, p8(b, 0, 115, 52, 95, 112, 111, 115, 116, 0));

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_s4_rs_hop256: check sha (st, out, ctx, chunk, ...) -> int =.
fn check_sha(st:int, out:int, ctx:int, chunk:int, scr:int, path:int, exp:int, nm:int) -> int =
  let h = sha256_file(ctx, path, chunk, 65536, scr) in
  assert_sha256(st + (h & 0), out, ctx, exp, nm);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_s4_rs_hop256: check exec guard (st, out, a, scr, ...) -> int =.
fn check_exec_guard(st:int, out:int, a:int, scr:int, nm:int) -> int =
  let envp = arena_alloc(a, 32) in
  let patha = arena_alloc(a, 32) in
  let cut = arena_alloc(a, 64) in
  let arg = arena_alloc(a, 16) in
  let argv = arena_alloc(a, 64) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 64) in
  let ob = arena_alloc(a, 4096) in
  let eb = arena_alloc(a, 4096) in
  let ndl = arena_alloc(a, 64) in
  let _0 = put_p_env(envp) in
  let _1 = put_path_arg(patha) in
  let _2 = put_p_cutover(cut) in
  let _3 = put_arg_apply(arg) in
  let _4 = put_n_guard(ndl) in
  let _5 = k_put_u64_le(argv, 0, envp) in
  let _6 = k_put_u64_le(argv, 8, patha) in
  let _7 = k_put_u64_le(argv, 16, cut) in
  let _8 = k_put_u64_le(argv, 24, arg) in
  let _9 = k_put_u64_le(argv, 32, 0) in
  let _d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0 in
  let _ex = exec_capture(envp, argv + _d, wrk, res, ob, 4096, eb, 4096, 15000) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  let elen = k_get_u32_le(res, 12) in
  let has = bytes_contains(eb, elen, ndl, 22, scr) in
  assert_eq(st, out, rc != 0 && has == 1 ? 1 : 0, 1, nm);


effect(proc,kill,nanosleep,clock_gettime,mmap)
/// verify_s4_rs_hop256: exec watch 100 (wrk, i, unused) -> int =.
fn exec_watch_100(wrk:int, i:int, unused:int) -> int =
  let _u = iterate(exec_watch_s, 100, wrk, unused) in
  wrk + (_u & 0);

effect(proc,read,close,kill,nanosleep,clock_gettime,mmap,exit_group)
/// verify_s4_rs_hop256: exec capture long (prog, argv_ptrs, wrk, res, ...) -> int =.
fn exec_capture_long(prog:int, argv_ptrs:int, wrk:int, res:int, out_buf:int, out_cap:int, err_buf:int, err_cap:int, timeout_ms:int) -> int =
  let _e = k_put_u64_le(wrk, 32, 0) in
  let p1 = k_fx_pipe2(wrk + (_e & 0), 0) in
  let p2 = k_fx_pipe2(wrk + 104 + (p1 & 0), 0) in
  p1 != 0 || p2 != 0 ? (0 - 1) :
  let r_out = k_get_u32_le(wrk, 0) in
  let w_out = k_get_u32_le(wrk, 4) in
  let r_err = k_get_u32_le(wrk + 104, 0) in
  let w_err = k_get_u32_le(wrk + 104, 4) in
  let pid = k_fx_fork() in
  pid < 0 ? (0 - 2) :
  pid == 0 ?
    let _d1 = k_fx_dup2(w_out, 1) in
    let _d2 = k_fx_dup2(w_err, 2) in
    let _c1 = k_fx_close(r_out) in
    let _c2 = k_fx_close(w_out) in
    let _c3 = k_fx_close(r_err) in
    let _c4 = k_fx_close(w_err) in
    let _ex = k_fx_execve(prog, argv_ptrs, wrk + 32 + ((_d1+_d2+_c1+_c2+_c3+_c4) & 0)) in
    k_fx_exit(127 + (_ex & 0)) :
    let _cw1 = k_fx_close(w_out) in
    let _cw2 = k_fx_close(w_err + (_cw1 & 0)) in
    let _p = k_put_u32_le(wrk, 80, pid) in
    let _d = k_put_u32_le(wrk, 84, 0) in
    let _tm = k_put_u32_le(wrk, 88, timeout_ms) in
    let _t0 = k_put_u64_le(wrk, 96, exec_now_ms(wrk + 16)) in
    let _ws = iterate(exec_watch_100, 240, wrk + ((_cw2+_p+_d+_tm+_t0) & 0), 0) in
    let _o0 = k_put_u32_le(wrk, 64, 0) in
    let _o1 = k_put_u32_le(wrk, 68, out_cap) in
    let _o2 = k_put_u32_le(wrk, 72, 0) in
    let _o3 = k_put_u32_le(wrk, 76, r_out) in
    let _do = iterate(exec_drain_s, 32, out_buf, wrk + ((_ws+_o0+_o1+_o2+_o3) & 0)) in
    let olen = k_get_u32_le(wrk, 64 + (_do & 0)) in
    let _cr1 = k_fx_close(r_out) in
    let _e0 = k_put_u32_le(wrk, 64, 0) in
    let _e1 = k_put_u32_le(wrk, 68, err_cap) in
    let _e2 = k_put_u32_le(wrk, 72, 0) in
    let _e3 = k_put_u32_le(wrk, 76, r_err) in
    let _de = iterate(exec_drain_s, 32, err_buf, wrk + ((_cr1+_e0+_e1+_e2+_e3) & 0)) in
    let elen = k_get_u32_le(wrk, 64 + (_de & 0)) in
    let _cr2 = k_fx_close(r_err) in
    let to = k_get_u32_le(wrk, 84 + (_cr2 & 0)) == 2 ? 1 : 0 in
    let rc = to == 1 ? (0 - 999) : exec_decode_status(k_get_u32_le(wrk, 8)) in
    let _r0 = k_put_u32_le(res, 0, rc) in
    let _r1 = k_put_u32_le(res, 4, to) in
    let _r2 = k_put_u32_le(res, 8, olen) in
    let _r3 = k_put_u32_le(res, 12, elen) in
    rc + ((_r0+_r1+_r2+_r3) & 0);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_s4_rs_hop256: check exec dryrun (st, out, a, scr, ...) -> int =.
fn check_exec_dryrun(st:int, out:int, a:int, scr:int, nm_ok:int, nm_sha:int) -> int =
  let envp = arena_alloc(a, 32) in
  let patha = arena_alloc(a, 32) in
  let cut = arena_alloc(a, 64) in
  let arg = arena_alloc(a, 16) in
  let argv = arena_alloc(a, 64) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 64) in
  let ob = arena_alloc(a, 16384) in
  let eb = arena_alloc(a, 4096) in
  let n_ok = arena_alloc(a, 64) in
  let n_sha = arena_alloc(a, 96) in
  let _0 = put_p_env(envp) in
  let _1 = put_path_arg(patha) in
  let _2 = put_p_cutover(cut) in
  let _3 = put_arg_dry_run(arg) in
  let _4 = put_n_dry_ok(n_ok) in
  let _5 = put_n_s4_sha(n_sha) in
  let _6 = k_put_u64_le(argv, 0, envp) in
  let _7 = k_put_u64_le(argv, 8, patha) in
  let _8 = k_put_u64_le(argv, 16, cut) in
  let _9 = k_put_u64_le(argv, 24, arg) in
  let _10 = k_put_u64_le(argv, 32, 0) in
  let _d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0 in
  let _ex = exec_capture_long(envp, argv + _d, wrk, res, ob, 16384, eb, 4096, 120000) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  let olen = k_get_u32_le(res, 8) in
  let has_ok = bytes_contains(ob, olen, n_ok, 40, scr) in
  let has_sha = bytes_contains(ob, olen, n_sha, 78, scr) in
  let a1 = assert_eq(st, out, rc == 0 && has_ok == 1 ? 1 : 0, 1, nm_ok) in
  assert_eq(st + (a1 & 0), out, has_sha, 1, nm_sha);

effect(openat,write,read,close,proc,clock_gettime,mmap)
/// verify_s4_rs_hop256: main -> int =.
fn main() -> int =
  let mem = k_fx_mmap(262144) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let ctx = mem + 1024 in
  let chunk = mem + 2048 in
  let a = arena_init(mem + 70000, 160000) in
  let _ti = test_init(st) in
  let exp_drv = arena_alloc(a + (_ti & 0), 80) in
  let exp_s4 = arena_alloc(a, 80) in
  let p_db = arena_alloc(a, 64) in
  let p_dr = arena_alloc(a, 64) in
  let p_s4 = arena_alloc(a, 80) in
  let nm1 = arena_alloc(a, 16) in
  let nm2 = arena_alloc(a, 16) in
  let nm3 = arena_alloc(a, 16) in
  let nm4 = arena_alloc(a, 16) in
  let nm5 = arena_alloc(a, 16) in
  let nm6 = arena_alloc(a, 16) in
  let nm7 = arena_alloc(a, 16) in
  let _0 = put_driver_sha(exp_drv) in
  let _1 = put_base_s4_sha(exp_s4) in
  let _2 = put_p_driver_bin(p_db) in
  let _3 = put_p_driver_rt(p_dr) in
  let _4 = put_p_live_s4(p_s4) in
  let _5 = nm_drv_bin(nm1) in
  let _6 = nm_drv_rt(nm2) in
  let _7 = nm_s4_pre(nm3) in
  let _8 = nm_guard(nm4) in
  let _9 = nm_dry_ok(nm5) in
  let _10 = nm_s4_tgt(nm6) in
  let _11 = nm_s4_post(nm7) in
  let _d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0 in
  let c1 = check_sha(st + _d, out, ctx, chunk, scr, p_db, exp_drv, nm1) in
  let c2 = check_sha(st + (c1 & 0), out, ctx, chunk, scr, p_dr, exp_drv, nm2) in
  let c3 = check_sha(st + (c2 & 0), out, ctx, chunk, scr, p_s4, exp_s4, nm3) in
  let c4 = check_exec_guard(st + (c3 & 0), out, a, scr, nm4) in
  let c5 = check_exec_dryrun(st + (c4 & 0), out, a, scr, nm5, nm6) in
  let c6 = check_sha(st + (c5 & 0), out, ctx, chunk, scr, p_s4, exp_s4, nm7) in
  test_finish(st + (c6 & 0), out);
