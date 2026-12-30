import "std/arena.gs"
import "std/fs_io.gs"
import "std/exec.gs"
import "std/test.gs"
import "std/hash_io.gs"
// tools/gs-canon/verify_s4_rs_hop256.gs — Standalone pure-GS zero-libc verifier
// for S4 rs_hop256 cutover readiness (replaces verify-s4-rs-hop256-full-cutover.py).
// Build: cat std/arena.gs std/fs_io.gs std/exec.gs std/test.gs std/hash_io.gs tools/gs-canon/verify_s4_rs_hop256.gs
// Never modifies live selfhost-pure-gs/ binaries and never invokes --apply with confirm.





// Substring search: returns 1 if needle[0..nlen) occurs in hay[0..hlen), else 0.
// Write fixed 64-byte hex constants.
/// verify_s4_rs_hop256: put driver sha (b) -> int =.
effect(mmap)
fn put_driver_sha(b:int) -> int =
  let o0 = k_p8(b, 0, 808674101, 845361209) in
  let o1 = k_p8(b, o0, 1714774371, 1681483315) in
  let o2 = k_p8(b, o1, 1667381092, 1698128738) in
  let o3 = k_p8(b, o2, 959997286, 963010867) in
  let o4 = k_p8(b, o3, 842031669, 1680893025) in
  let o5 = k_p8(b, o4, 808740150, 912536421) in
  let o6 = k_p8(b, o5, 929446200, 842163043) in
  let o7 = k_p8(b, o6, 862283314, 808595814) in
  k_pz(b, o7);

/// verify_s4_rs_hop256: put base s4 sha (b) -> int =.
effect(mmap)
fn put_base_s4_sha(b:int) -> int =
  let o0 = k_p8(b, 0, 926377313, 909652326) in
  let o1 = k_p8(b, o0, 943207269, 1714512176) in
  let o2 = k_p8(b, o1, 842346803, 859070769) in
  let o3 = k_p8(b, o2, 1664365923, 1664509281) in
  let o4 = k_p8(b, o3, 909325620, 959931490) in
  let o5 = k_p8(b, o4, 1650680369, 828781409) in
  let o6 = k_p8(b, o5, 1667313970, 812016485) in
  let o7 = k_p8(b, o6, 858863714, 875639909) in
  k_pz(b, o7);

// Paths relative to repo root.
/// verify_s4_rs_hop256: put p driver bin (b) -> int =.
effect(mmap)
fn put_p_driver_bin(b:int) -> int =
  let o = k_p8(b, 0, 1953460066, 1634890867) in
  let o = k_p8(b, o, 1936142192, 1701147437) in
  let o = k_p8(b, o, 947400292, 875978550) in
  let o = k_p4(b, o, 46, 101, 108, 102) in
  k_p2(b, o, 0, 0);

effect(mmap)

/// verify_s4_rs_hop256: put p live s4 (b) -> int =.
effect(mmap)
fn put_p_live_s4(b:int) -> int =
  let o = k_p8(b, 0, 1953460066, 1634890867) in
  let o = k_p8(b, o, 1953705840, 1936025441) in
  let o = k_p8(b, o, 1952542255, 761624169) in
  let o = k_p8(b, o, 1868785010, 1697473650) in
  let o = k_p8(b, o, 1953786221, 1814917733) in
  let o = k_p8(b, o, 2020961897, 1718379822) in
  k_p2(b, o, 0, 0);

/// verify_s4_rs_hop256: put p env (b) -> int =.
effect(mmap)
fn put_p_env(b:int) -> int =
  // /usr/bin/env
  let o = k_p8(b, 0, 1920169263, 1852400175) in
  k_pz(b, k_p4(b, o, 47, 101, 110, 118));

/// verify_s4_rs_hop256: put path arg (b) -> int =.
effect(mmap)
fn put_path_arg(b:int) -> int =
  // PATH=/usr/bin:/bin
  let o = k_p8(b, 0, 1213481296, 1937059645) in
  let o = k_p8(b, o, 1768042354, 1647262318) in
  k_pz(b, k_p2(b, o, 105, 110));

/// verify_s4_rs_hop256: put p cutover (b) -> int =.
effect(mmap)
fn put_p_cutover(b:int) -> int =
  // scripts/cutover-s4-rs-hop256.sh
  let o = k_p8(b, 0, 1769104243, 796095600) in
  let o = k_p8(b, o, 1869903203, 762471798) in
  let o = k_p8(b, o, 1915565171, 1869098355) in
  let o = k_p4(b, o, 112, 50, 53, 54) in
  k_pz(b, k_p4(b, o, 46, 115, 104, 0));

/// verify_s4_rs_hop256: put arg apply (b) -> int =.
effect(mmap)
fn put_arg_apply(b:int) -> int =
  // --apply
  let o = k_p4(b, 0, 45, 45, 97, 112) in
  let o = k_p2(b, o, 112, 108) in
  k_pz(b, k_p2(b, o, 121, 0));

/// verify_s4_rs_hop256: put arg dry run (b) -> int =.
effect(mmap)
fn put_arg_dry_run(b:int) -> int =
  // --dry-run
  let o = k_p8(b, 0, 1919167789, 1970417017) in
  k_pz(b, k_p2(b, o, 110, 0));

/// verify_s4_rs_hop256: put n guard (b) -> int =.
effect(mmap)
fn put_n_guard(b:int) -> int =
  // --confirm-owner-window (22B)
  let o = k_p8(b, 0, 1868770605, 1919510126) in
  let o = k_p8(b, o, 2003774829, 762471790) in
  let o = k_p4(b, o, 119, 105, 110, 100) in
  k_p2(b, o, 111, 119);

/// verify_s4_rs_hop256: put n dry ok (b) -> int =.
effect(mmap)
fn put_n_dry_ok(b:int) -> int =
  // CUTOVER_DRY_RUN=PASS live_modified=false (40B)
  let o = k_p8(b, 0, 1330926915, 1599227222) in
  let o = k_p8(b, o, 1599689284, 1028543826) in
  let o = k_p8(b, o, 1397965136, 1986620448) in
  let o = k_p8(b, o, 1869438821, 1768319332) in
  k_p8(b, o, 1715299429, 1702063201);

/// verify_s4_rs_hop256: put n s4 sha (b) -> int =.
effect(mmap)
fn put_n_s4_sha(b:int) -> int =
  let o0 = k_p8(b, 0, 1734440051, 1935631461) in
  let o1 = k_p8(b, o0, 1752391476, 1697660257) in
  let o2 = k_p8(b, o1, 895824434, 929444453) in
  let o3 = k_p8(b, o2, 909719865, 808726841) in
  let o4 = k_p8(b, o3, 943088225, 825569637) in
  let o5 = k_p8(b, o4, 1631009075, 1630561121) in
  let o6 = k_p8(b, o5, 912602726, 859058232) in
  let o7 = k_p8(b, o6, 895825509, 1697986615) in
  let o8 = k_p8(b, o7, 892887398, 811808306) in
  let o9 = k_p4(b, o8, 100, 101, 52, 51) in
  let o10 = k_p2(b, o9, 53, 98) in
  k_pz(b, o10);

// Short check names.
/// verify_s4_rs_hop256: nm drv bin (b) -> int = k_pz(b, k_p8(b, 0, 1601598052, 7235938));.
effect(mmap)
fn nm_drv_bin(b:int) -> int = k_pz(b, k_p8(b, 0, 1601598052, 7235938));
/// verify_s4_rs_hop256: nm drv rt (b) -> int = k_pz(b, k_p8(b, 0, 1601598052, 29810));.
effect(mmap)
fn nm_drv_rt(b:int) -> int = k_pz(b, k_p8(b, 0, 1601598052, 29810));
/// verify_s4_rs_hop256: nm s4 pre (b) -> int = k_pz(b, k_p8(b, 0, 1885287539, 25970));.
effect(mmap)
fn nm_s4_pre(b:int) -> int = k_pz(b, k_p8(b, 0, 1885287539, 25970));
/// verify_s4_rs_hop256: nm guard (b) -> int = k_pz(b, k_p8(b, 0, 1918989671, 1668439908));.
effect(mmap)
fn nm_guard(b:int) -> int = k_pz(b, k_p8(b, 0, 1918989671, 1668439908));
/// verify_s4_rs_hop256: nm dry ok (b) -> int = k_pz(b, k_p8(b, 0, 1601794660, 7239026));.
effect(mmap)
fn nm_dry_ok(b:int) -> int = k_pz(b, k_p8(b, 0, 1601794660, 7239026));
/// verify_s4_rs_hop256: nm s4 tgt (b) -> int = k_pz(b, k_p8(b, 0, 1952396403, 29799));.
effect(mmap)
fn nm_s4_tgt(b:int) -> int = k_pz(b, k_p8(b, 0, 1952396403, 29799));
/// verify_s4_rs_hop256: nm s4 post (b) -> int = k_pz(b, k_p8(b, 0, 1885287539, 7631727));.
effect(mmap)
fn nm_s4_post(b:int) -> int = k_pz(b, k_p8(b, 0, 1885287539, 7631727));

/// verify_s4_rs_hop256: check sha (st, out, ctx, chunk, scr, cfg) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn check_sha(st:int, out:int, ctx:int, chunk:int, scr:int, cfg:int) -> int =
  let path = k_get_u64_le(cfg, 0) in
  let exp = k_get_u64_le(cfg, 8) in
  let nm = k_get_u64_le(cfg, 16) in
  let h = sha256_file(ctx, path, chunk, 65536, scr) in
  assert_sha256(st + (h & 0), out, ctx, exp, nm);

/// verify_s4_rs_hop256: put sha cfg (cfg, path, exp, nm) -> int =.
effect(mmap)
fn put_sha_cfg(cfg:int, path:int, exp:int, nm:int) -> int =
  let _0 = k_put_u64_le(cfg, 0, path) in
  let _1 = k_put_u64_le(cfg, 8, exp) in
  let _2 = k_put_u64_le(cfg, 16, nm) in
  (_0 + _1 + _2) & 0;

/// verify_s4_rs_hop256: check exec guard (st, out, a, scr, ...) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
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
  let _ex = exec_capture(envp, argv + _d, exec_capture_cfg(wrk, 4096, 4096, 15000), res, ob, eb) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  let elen = k_get_u32_le(res, 12) in
  let has = k_bytes_contains(eb, elen, ndl, 22, scr) in
  assert_eq(st, out, rc != 0 && has == 1 ? 1 : 0, 1, nm);


/// verify_s4_rs_hop256: exec watch 100 (wrk, i, unused) -> int =.
effect(proc,kill,nanosleep,clock_gettime,mmap)
fn exec_watch_100(wrk:int, i:int, unused:int) -> int =
  let _u = iterate(exec_watch_s, 100, wrk, unused) in
  wrk + (_u & 0);

/// verify_s4_rs_hop256: exec capture long (prog, argv_ptrs, wrk, res, out_buf, err_buf) -> int =.
effect(proc,read,close,kill,nanosleep,clock_gettime,mmap,exit_group)
fn exec_capture_long(prog:int, argv_ptrs:int, wrk:int, res:int, out_buf:int, err_buf:int) -> int =
  let out_cap = k_get_u32_le(wrk, 112) in
  let err_cap = k_get_u32_le(wrk, 116) in
  let timeout_ms = k_get_u32_le(wrk, 120) in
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

/// verify_s4_rs_hop256: check exec dryrun (st, out, a, scr, ...) -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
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
  let _w0 = k_put_u32_le(wrk, 112, 16384) in
  let _w1 = k_put_u32_le(wrk, 116, 4096) in
  let _w2 = k_put_u32_le(wrk, 120, 120000) in
  let _d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _w0 + _w1 + _w2) & 0 in
  let _ex = exec_capture_long(envp, argv + _d, wrk, res, ob, eb) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  let olen = k_get_u32_le(res, 8) in
  let has_ok = k_bytes_contains(ob, olen, n_ok, 40, scr) in
  let has_sha = k_bytes_contains(ob, olen, n_sha, 78, scr) in
  let a1 = assert_eq(st, out, rc == 0 && has_ok == 1 ? 1 : 0, 1, nm_ok) in
  assert_eq(st + (a1 & 0), out, has_sha, 1, nm_sha);

/// verify_s4_rs_hop256: main -> int =.
effect(openat,write,read,close,proc,clock_gettime,mmap)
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
  let _3 = put_p_driver_bin(p_dr) in
  let _4 = put_p_live_s4(p_s4) in
  let _5 = nm_drv_bin(nm1) in
  let _6 = nm_drv_rt(nm2) in
  let _7 = nm_s4_pre(nm3) in
  let _8 = nm_guard(nm4) in
  let _9 = nm_dry_ok(nm5) in
  let _10 = nm_s4_tgt(nm6) in
  let _11 = nm_s4_post(nm7) in
  let _d = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0 in
  let sha_cfg = arena_alloc(a + _d, 24) in
  let _s1 = put_sha_cfg(sha_cfg, p_db, exp_drv, nm1) in
  let c1 = check_sha(st + (_s1 & 0), out, ctx, chunk, scr, sha_cfg) in
  let _s2 = put_sha_cfg(sha_cfg + (c1 & 0), p_dr, exp_drv, nm2) in
  let c2 = check_sha(st + (_s2 & 0), out, ctx, chunk, scr, sha_cfg) in
  let _s3 = put_sha_cfg(sha_cfg + (c2 & 0), p_s4, exp_s4, nm3) in
  let c3 = check_sha(st + (_s3 & 0), out, ctx, chunk, scr, sha_cfg) in
  let c4 = check_exec_guard(st + (c3 & 0), out, a, scr, nm4) in
  let c5 = check_exec_dryrun(st + (c4 & 0), out, a, scr, nm5, nm6) in
  let _s6 = put_sha_cfg(sha_cfg + (c5 & 0), p_s4, exp_s4, nm7) in
  let c6 = check_sha(st + (_s6 & 0), out, ctx, chunk, scr, sha_cfg) in
  test_finish(st + (c6 & 0), out);
