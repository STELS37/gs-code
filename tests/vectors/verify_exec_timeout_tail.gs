// tests/vectors/verify_exec_timeout_tail.gs — Deterministic zero-libc self-test for std/exec.gs
// Triggers real timeouts via self-exec (--hang-child and --flood-child), verifying:
//   1. Non-empty stdout & stderr tail capture on timeout (rc=-999, timed_out=1, elapsed_ms>=100)
//   2. Structured error format: GS_ERR|E_TIMEOUT|stage=...|elapsed_ms=...|tail_bytes=...
//   3. 64 KiB (65536 B) sliding tail preservation on >72 KiB stderr flood
// Compile: cat std/arena.gs std/exec.gs tests/vectors/verify_exec_timeout_tail.gs > /tmp/vett.gs
//          bootstrap/gs-seed.x86_64.elf --det-compile /tmp/vett.gs /tmp/vett.elf --cli --scalar-result
// Run:     env -i PATH="" /tmp/vett.elf

effect(mmap)
fn vett_contains_s(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let hay = k_get_u64_le(ctx, 0) in
  let ndl = k_get_u64_le(ctx, 8) in
  let nlen = k_get_u32_le(ctx, 16) in
  k_memeq(hay, i, ndl, 0, nlen, ctx + 32) == 1 ? 1 : 0;

effect(mmap)
fn vett_contains(hay:int, hlen:int, ndl:int, nlen:int, ctx:int) -> int =
  nlen <= 0 || hlen < nlen ? 0 :
  let _0 = k_put_u64_le(ctx, 0, hay) in
  let _1 = k_put_u64_le(ctx, 8, ndl) in
  let _2 = k_put_u32_le(ctx, 16, nlen) in
  let c0 = ctx + ((_0 + _1 + _2) & 0) in
  let lim = hlen - nlen + 1 in
  iterate(vett_contains_s, 65536, 0, c0) & (lim > 0 ? 1 : 0);

// Exact-range bounded substring search (stops at lim = hlen - nlen + 1)
effect(mmap)
fn vett_find_s(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let lim = k_get_u32_le(ctx, 20) in
  i >= lim ? 0 :
  let hay = k_get_u64_le(ctx, 0) in
  let ndl = k_get_u64_le(ctx, 8) in
  let nlen = k_get_u32_le(ctx, 16) in
  k_memeq(hay, i, ndl, 0, nlen, ctx + 32) == 1 ? 1 : 0;

effect(mmap)
fn vett_find(hay:int, hlen:int, ndl:int, nlen:int, ctx:int) -> int =
  nlen <= 0 || hlen < nlen ? 0 :
  let _0 = k_put_u64_le(ctx, 0, hay) in
  let _1 = k_put_u64_le(ctx, 8, ndl) in
  let _2 = k_put_u32_le(ctx, 16, nlen) in
  let _3 = k_put_u32_le(ctx, 20, hlen - nlen + 1) in
  iterate(vett_find_s, 65536, 0, ctx + ((_0 + _1 + _2 + _3) & 0));

effect(mmap)
fn vett_put_str_hang_out(b:int) -> int =
  let _0 = k_p8(b, 0, 83, 84, 68, 79, 85, 84, 95, 72) in   // "STDOUT_H"
  let _1 = k_p8(b, 8, 65, 78, 71, 95, 77, 65, 82, 75) in   // "ANG_MARK"
  let _2 = k_p8(b, 16, 69, 82, 95, 49, 50, 51, 52, 53) in  // "ER_12345"
  let _3 = ksb(b, 24, 10) in
  25 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn vett_put_str_hang_err(b:int) -> int =
  let _0 = k_p8(b, 0, 83, 84, 68, 69, 82, 82, 95, 72) in   // "STDERR_H"
  let _1 = k_p8(b, 8, 65, 78, 71, 95, 77, 65, 82, 75) in   // "ANG_MARK"
  let _2 = k_p8(b, 16, 69, 82, 95, 54, 55, 56, 57, 48) in  // "ER_67890"
  let _3 = ksb(b, 24, 10) in
  25 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn vett_put_str_tail_end(b:int) -> int =
  let _0 = k_p8(b, 0, 84, 65, 73, 76, 95, 69, 78, 68) in   // "TAIL_END"
  let _1 = k_p8(b, 8, 95, 77, 65, 82, 75, 69, 82, 95) in   // "_MARKER_"
  let _2 = k_p2(b, 16, 79, 75) in                          // "OK"
  let _3 = ksb(b, 18, 10) in
  19 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn vett_put_flag_hang(b:int) -> int =
  let _0 = k_p8(b, 0, 45, 45, 104, 97, 110, 103, 45, 99) in // "--hang-c"
  let _1 = k_p4(b, 8, 104, 105, 108, 100) in                // "hild"
  let _2 = ksb(b, 12, 0) in
  12 + ((_0 + _1 + _2) & 0);

effect(mmap)
fn vett_put_flag_flood(b:int) -> int =
  let _0 = k_p8(b, 0, 45, 45, 102, 108, 111, 111, 100, 45) in // "--flood-"
  let _1 = k_p4(b, 8, 99, 104, 105, 108) in                   // "chil"
  let _2 = k_p2(b, 12, 100, 0) in                             // "d\0"
  13 + ((_0 + _1 + _2) & 0);

effect(mmap)
fn vett_put_stage_hang(b:int) -> int =
  let _0 = k_p8(b, 0, 115, 101, 108, 102, 116, 101, 115, 116) in // "selftest"
  let _1 = k_p4(b, 8, 95, 104, 97, 110) in                       // "_han"
  let _2 = ksb(b, 12, 103) in                                    // "g"
  13 + ((_0 + _1 + _2) & 0);

effect(mmap)
fn vett_put_expect_pfx(b:int) -> int =
  let _0 = k_p8(b, 0, 71, 83, 95, 69, 82, 82, 124, 69) in   // "GS_ERR|E"
  let _1 = k_p8(b, 8, 95, 84, 73, 77, 69, 79, 85, 84) in    // "_TIMEOUT"
  let _2 = k_p8(b, 16, 124, 115, 116, 97, 103, 101, 61, 115) in // "|stage=s"
  let _3 = k_p8(b, 24, 101, 108, 102, 116, 101, 115, 116, 95) in // "elftest_"
  let _4 = k_p8(b, 32, 104, 97, 110, 103, 124, 101, 108, 97) in // "hang|ela"
  let _5 = k_p8(b, 40, 112, 115, 101, 100, 95, 109, 115, 61) in // "psed_ms="
  48 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap)
fn vett_put_tb_needle(b:int) -> int =
  let _0 = k_p8(b, 0, 124, 116, 97, 105, 108, 95, 98, 121) in // "|tail_by"
  let _1 = k_p4(b, 8, 116, 101, 115, 61) in                   // "tes="
  12 + ((_0 + _1) & 0);

effect(write,nanosleep,mmap)
fn vett_flood_chunk_s(buf:int, i:int, scr:int) -> int =
  let _w = k_write_all_fd(2, buf, 0, 4096, scr) in
  let _p = (i & 3) == 3 ? exec_sleep_ms(scr + 64 + (_w & 0), 15) : 0 in
  buf + ((_w + _p) & 0);

effect(write,nanosleep,mmap,exit_group)
fn vett_run_hang_child(mem:int) -> int =
  let scr = mem + 512 in
  let ob = mem + 1024 in
  let eb = mem + 2048 in
  let on = vett_put_str_hang_out(ob) in
  let en = vett_put_str_hang_err(eb) in
  let _w1 = k_write_all_fd(1, ob, 0, on, scr) in
  let _w2 = k_write_all_fd(2, eb, 0, en, scr + (_w1 & 0)) in
  let _sl = exec_sleep_ms(mem + 4096 + (_w2 & 0), 5000) in
  0 + (_sl & 0);

effect(write,nanosleep,mmap,exit_group)
fn vett_run_flood_child(mem:int) -> int =
  let scr = mem + 512 in
  let fbuf = mem + 8192 in
  let _fill = k_memset(fbuf, 0, 65, 4096) in
  let _fc = iterate(vett_flood_chunk_s, 18, fbuf + (_fill & 0), scr) in // 73728 B
  let m = mem + 2048 in
  let mn = vett_put_str_tail_end(m) in
  let _wm = k_write_all_fd(2, m + (_fc & 0), 0, mn, scr) in
  let _sl = exec_sleep_ms(mem + 4096 + (_wm & 0), 5000) in
  0 + (_sl & 0);

effect(write,mmap)
fn vett_print_ok(buf:int, scr:int) -> int =
  let _0 = k_p8(buf, 0, 69, 88, 69, 67, 95, 84, 73, 77) in   // "EXEC_TIM"
  let _1 = k_p8(buf, 8, 69, 79, 85, 84, 95, 84, 65, 73) in   // "EOUT_TAI"
  let _2 = k_p8(buf, 16, 76, 95, 79, 75, 61, 49, 10, 0) in   // "L_OK=1\n"
  k_write_all_fd(1, buf + ((_0 + _1 + _2) & 0), 0, 23, scr);

effect(write,mmap)
fn vett_print_fail(buf:int, code:int, scr:int) -> int =
  let _0 = k_p8(buf, 0, 69, 88, 69, 67, 95, 84, 73, 77) in   // "EXEC_TIM"
  let _1 = k_p8(buf, 8, 69, 79, 85, 84, 95, 84, 65, 73) in   // "EOUT_TAI"
  let _2 = k_p8(buf, 16, 76, 95, 70, 65, 73, 76, 61, 0) in   // "L_FAIL="
  let pos = 23 + ((_0 + _1 + _2) & 0) in
  let endp = k_put_i64(buf, pos, code, scr) in
  let _nl = ksb(buf, endp, 10) in
  let _w = k_write_all_fd(2, buf, 0, endp + 1 + (_nl & 0), scr) in
  1 + (_w & 0);

effect(openat,write,read,close,proc,kill,nanosleep,clock_gettime,mmap,exit_group)
fn vett_run_parent(mem:int) -> int =
  let a = arena_init(mem + 16384, 262144) in
  let scr = arena_alloc(a, 512) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let av = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 65536) in
  let eb = arena_alloc(a, 65536) in
  let hdr = arena_alloc(a, 256) in
  let flg = arena_alloc(a, 32) in
  let m_out = arena_alloc(a, 64) in
  let m_err = arena_alloc(a, 64) in
  let m_end = arena_alloc(a, 64) in
  let stage = arena_alloc(a, 32) in
  let pfx = arena_alloc(a, 64) in
  let tbn = arena_alloc(a, 32) in
  let prog = cli_argv_ptr(0) in

  // --- Test 1: real hang timeout with stdout & stderr tail capture ---
  let _fh = vett_put_flag_hang(flg) in
  let _a0 = k_put_u64_le(av, 0, prog) in
  let _a1 = k_put_u64_le(av, 8, flg + (_fh & 0)) in
  let _a2 = k_put_u64_le(av, 16, 0) in
  let _ex1 = exec_capture(prog, av + ((_a0 + _a1 + _a2) & 0), wrk, res, ob, 65536, eb, 65536, 120) in
  let rc1 = k_get_u32_le(res, 0 + (_ex1 & 0)) in
  let to1 = k_get_u32_le(res, 4) in
  let ol1 = k_get_u32_le(res, 8) in
  let el1 = k_get_u32_le(res, 12) in
  let ms1 = k_get_u32_le(res, 16) in
  let _mo = vett_put_str_hang_out(m_out) in
  let _me = vett_put_str_hang_err(m_err) in
  let has_out1 = vett_find(ob, ol1, m_out, 24 + (_mo & 0), scr) in
  let has_err1 = vett_find(eb, el1, m_err, 24 + (_me & 0), scr) in
  let sn = vett_put_stage_hang(stage) in
  let hn = exec_fmt_timeout_err(hdr, stage, sn, ms1, ol1 + el1, scr) in
  let pn = vett_put_expect_pfx(pfx) in
  let tn = vett_put_tb_needle(tbn) in
  let hdr_ok = k_memeq(hdr, 0, pfx, 0, pn, scr) == 1 && vett_find(hdr, hn, tbn, tn, scr) == 1 ? 1 : 0 in
  let _p_hdr = k_write_all_fd(1, hdr, 0, hn, scr) in
  let t1_ok = to1 == 1 && rc1 == ((0 - 999) & 4294967295) && ms1 >= 100 && ol1 > 0 && el1 > 0 && has_out1 == 1 && has_err1 == 1 && hdr_ok == 1 ? 1 : 0 in
  t1_ok != 1 ? vett_print_fail(hdr, 1000 + to1 * 100 + has_out1 * 10 + has_err1 + hdr_ok * 2, scr + (_p_hdr & 0)) :

  // --- Test 2: >64 KiB stderr flood preserves trailing 65536 B on timeout ---
  let _ff = vett_put_flag_flood(flg) in
  let _b0 = k_put_u64_le(av, 0, prog) in
  let _b1 = k_put_u64_le(av, 8, flg + (_ff & 0)) in
  let _b2 = k_put_u64_le(av, 16, 0) in
  let _ex2 = exec_capture(prog, av + ((_b0 + _b1 + _b2) & 0), wrk, res, ob, 65536, eb, 65536, 250) in
  let rc2 = k_get_u32_le(res, 0 + (_ex2 & 0)) in
  let to2 = k_get_u32_le(res, 4) in
  let el2 = k_get_u32_le(res, 12) in
  let et2 = k_get_u32_le(res, 24) in
  let _mend = vett_put_str_tail_end(m_end) in
  let has_end2 = vett_find(eb, el2, m_end, 18 + (_mend & 0), scr) in
  let t2_ok = to2 == 1 && rc2 == ((0 - 999) & 4294967295) && el2 == 65536 && et2 > 65536 && has_end2 == 1 ? 1 : 0 in
  t2_ok != 1 ? vett_print_fail(hdr, 2000 + to2 * 100 + has_end2 * 10 + (el2 == 65536 ? 1 : 0) + (et2 > 65536 ? 2 : 0), scr) :
  let _ok = vett_print_ok(hdr, scr) in
  0 + (_ok & 0);

effect(openat,write,read,close,proc,kill,nanosleep,clock_gettime,mmap,exit_group)
fn main() -> int =
  let mem = k_fx_mmap(524288) in
  let scr = mem + 256 in
  let argc = cli_argc() in
  argc < 2 ? vett_run_parent(mem) :
  let a1 = cli_argv_ptr(1) in
  let fh = mem in
  let ff = mem + 64 in
  let _0 = vett_put_flag_hang(fh) in
  let _1 = vett_put_flag_flood(ff) in
  k_cstr_eq(a1, 0, fh + (_0 & 0), 0, 16, scr) == 1 ? vett_run_hang_child(mem) :
  k_cstr_eq(a1, 0, ff + (_1 & 0), 0, 16, scr) == 1 ? vett_run_flood_child(mem) :
  vett_run_parent(mem);
