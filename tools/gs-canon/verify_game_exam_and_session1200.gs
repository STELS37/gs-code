import "std/arena.gs"
import "std/exec.gs"
import "std/test.gs"
// tools/gs-canon/verify_game_exam_and_session1200.gs — Pure-GS zero-libc verifier
// for Universal Game Exam & persistent 1,200-tick game_session.gs replay.
// Spawns <tmpdir>/gs_game_session.elf over pipes (zero fork+exec per tick),
// checks Frame ABI v1 (<II64i> -> <64i>), 8/8 selftest, valid V1 migration,
// 12/12 negative V1 boundary rejections, 1,200-tick replay (final_hash=990247305,
// score=12, collisions=1), 16.7ms frame budget, and clean EOF rc=0.
// Uses std/kit (arena, fs_io, exec, test); compiled to <tmpdir>/*.elf (preserves ELF=7).

/// [verify_game_exam_and_session1200] put sess path (b) -> int.
effect(mmap)
fn put_sess_path(b:int) -> int =
  // <tmpdir>/gs_game_session.elf (24B + \0)
  let o = k_p8(b, 0, 1886221359, 1601398575) in
  let o = k_p8(b, o, 1701667175, 1936028511) in
  let o = k_p8(b, o, 1852795251, 1718379822) in
  k_pz(b, o);

/// [verify_game_exam_and_session1200] nm6 (b, c0, c1, c2, ...) -> int.
effect(mmap)
fn nm6(b:int, c012:int, c345:int) -> int =
  k_pz(b, k_p4(b, k_p2(b, 0, c012 & 255, (c012 >> 8) & 255), (c012 >> 16) & 255, c345 & 255, (c345 >> 8) & 255, (c345 >> 16) & 255));

/// [verify_game_exam_and_session1200] wr i32 (b, idx, v) -> int.
effect(mmap)
fn wr_i32(b:int, idx:int, v:int) -> int =
  k_put_u32_le(b, idx * 4, v & 4294967295);

/// [verify_game_exam_and_session1200] rd i32 (b, idx) -> int.
effect(mmap)
fn rd_i32(b:int, idx:int) -> int =
  let u = k_get_u32_le(b, idx * 4) in
  u >= 2147483648 ? (u - 4294967296) : u;

/// [verify_game_exam_and_session1200] vgeasw16 zero s (acc, i, b) -> int.
effect(mmap)
fn vgeasw16_zero_s(acc:int, i:int, b:int) -> int =
  let _0 = k_put_u64_le(b, i * 8, 0) in
  acc + (_0 & 0);

/// [verify_game_exam_and_session1200] zero buf256 (b) -> int.
effect(mmap)
fn zero_buf256(b:int) -> int =
  iterate(vgeasw16_zero_s, 32, 0, b);

/// [verify_game_exam_and_session1200] pack frame (hdr_buf, slots) -> int.
effect(mmap)
fn pack_frame(hdr_buf:int, slots:int) -> int =
  let _0 = k_put_u32_le(hdr_buf, 0, 64) in
  let _1 = k_put_u32_le(hdr_buf, 4, 0) in
  let _2 = k_memcpy(hdr_buf, 8, slots, 0, 256) in
  (_0 + _1 + _2) & 0;

/// [verify_game_exam_and_session1200] wr all s (acc, i, ctx) -> int.
effect(write,mmap)
fn wr_all_s(acc:int, i:int, ctx:int) -> int =
  let off = k_get_u64_le(ctx, 16) in
  let tot = k_get_u64_le(ctx, 24) in
  off >= tot ? acc :
  let fd = k_get_u64_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = k_fx_write(fd, buf + off, tot - off) in
  n <= 0 ? (0 - 1) :
  let _0 = k_put_u64_le(ctx, 16, off + n) in
  acc + n + (_0 & 0);

/// [verify_game_exam_and_session1200] wr all (fd, buf, tot, ctx) -> int.
effect(write,mmap)
fn wr_all(fd:int, buf:int, tot:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = k_put_u64_le(ctx, 16, 0) in
  let _3 = k_put_u64_le(ctx, 24, tot) in
  let _w = iterate(wr_all_s, 32, 0, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  let off = k_get_u64_le(ctx, 16 + (_w & 0)) in
  off == tot ? 0 : (0 - 1);

/// [verify_game_exam_and_session1200] rd all s (acc, i, ctx) -> int.
effect(read,mmap)
fn rd_all_s(acc:int, i:int, ctx:int) -> int =
  let off = k_get_u64_le(ctx, 16) in
  let tot = k_get_u64_le(ctx, 24) in
  off >= tot ? acc :
  let fd = k_get_u64_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = k_fx_read(fd, buf + off, tot - off) in
  n <= 0 ? (0 - 1) :
  let _0 = k_put_u64_le(ctx, 16, off + n) in
  acc + n + (_0 & 0);

/// [verify_game_exam_and_session1200] rd all (fd, buf, tot, ctx) -> int.
effect(read,mmap)
fn rd_all(fd:int, buf:int, tot:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = k_put_u64_le(ctx, 16, 0) in
  let _3 = k_put_u64_le(ctx, 24, tot) in
  let _r = iterate(rd_all_s, 32, 0, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  let off = k_get_u64_le(ctx, 16 + (_r & 0)) in
  off == tot ? 0 : (0 - 1);

/// [verify_game_exam_and_session1200] xact (wfd, rfd, frame, slots, ...) -> int.
effect(read,write,mmap)
fn xact(wfd:int, rfd:int, frame:int, slots:int, ctx:int) -> int =
  let _p = pack_frame(frame, slots) in
  let _w = wr_all(wfd, frame + _p, 264, ctx) in
  _w != 0 ? (0 - 1) :
  rd_all(rfd, slots, 256, ctx);

/// [verify_game_exam_and_session1200] fill mig base (s) -> int.
effect(mmap)
fn fill_mig_base(s:int) -> int =
  let _z = zero_buf256(s) in
  let _0 = wr_i32(s + (_z & 0), 0, 1) in
  let _1 = wr_i32(s, 48, 1446199601) in
  let _2 = wr_i32(s, 49, 1) in
  let _3 = wr_i32(s, 50, 1) in
  let _4 = wr_i32(s, 51, 123) in
  let _5 = wr_i32(s, 52, 250) in
  let _6 = wr_i32(s, 53, 750) in
  let _7 = wr_i32(s, 54, 90) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// [verify_game_exam_and_session1200] check bad v1 (wfd, rfd, frame, s, ...) -> int.
effect(read,write,mmap)
fn check_bad_v1(wfd:int, rfd:int, frame:int, s:int, ctx:int, iv:int) -> int =
  let _b = fill_mig_base(s) in
  let _v = wr_i32(s + _b, (iv >> 32) & 4294967295, iv & 4294967295) in
  let _x = xact(wfd, rfd, frame, s + (_v & 0), ctx) in
  _x != 0 ? 0 :
  (rd_i32(s, 1) == 5 ? (rd_i32(s, 2) == 0 ? 1 : 0) : 0);

/// [verify_game_exam_and_session1200] tick step (acc, i, tctx) -> int.
effect(read,write,clock_gettime,mmap)
fn tick_step(acc:int, i:int, tctx:int) -> int =
  let wfd = k_get_u64_le(tctx, 0) in
  let rfd = k_get_u64_le(tctx, 8) in
  let frame = k_get_u64_le(tctx, 16) in
  let s = k_get_u64_le(tctx, 24) in
  let ctx = k_get_u64_le(tctx, 32) in
  let ts = k_get_u64_le(tctx, 40) in
  let dt = (i % 3 != 0) ? 16 : 17 in
  let mx = (i % 7 == 0) ? (0 - 1) : ((i % 2 == 0) ? 1 : 0) in
  let my = (i % 5 == 0) ? 1 : ((i % 11 == 0) ? (0 - 1) : 0) in
  let act = (i % 4 == 0) ? 1 : 0 in
  let _0 = wr_i32(s, 0, 0) in
  let _1 = wr_i32(s, 16, dt) in
  let _2 = wr_i32(s, 17, mx) in
  let _3 = wr_i32(s, 18, my) in
  let _4 = wr_i32(s, 19, act) in
  let t0 = exec_now_ms(ts + ((_0+_1+_2+_3+_4) & 0)) in
  let xr = xact(wfd, rfd, frame, s, ctx) in
  let t1 = exec_now_ms(ts + (xr & 0)) in
  let err_bad = (xr != 0 ? 1 : (rd_i32(s, 1) != 0 ? 1 : 0)) in
  let missed = (t1 - t0 > 16) ? 1 : 0 in
  let _e = k_put_u64_le(tctx, 48, k_get_u64_le(tctx, 48) + err_bad) in
  let _m = k_put_u64_le(tctx, 56, k_get_u64_le(tctx, 56) + missed) in
  acc + ((_e + _m) & 0);

/// [verify_game_exam_and_session1200] run suite (st, out, a, wfd, ...) -> int.
effect(openat,write,read,close,proc,clock_gettime,mmap)
fn run_suite(st:int, out:int, a:int, scfg:int) -> int =
  let wfd = k_get_u64_le(scfg, 0) in
  let rfd = k_get_u64_le(scfg, 8) in
  let pid = k_get_u64_le(scfg, 16) in
  let nm1 = k_get_u64_le(scfg, 24) in
  let nm2 = k_get_u64_le(scfg, 32) in
  let nm3 = k_get_u64_le(scfg, 40) in
  let nm4 = k_get_u64_le(scfg, 48) in
  let nm5 = k_get_u64_le(scfg, 56) in
  let nm6p = k_get_u64_le(scfg, 64) in
  let frame = arena_alloc(a, 320) in
  let s = arena_alloc(a, 320) in
  let ctx = arena_alloc(a, 64) in
  let ts = arena_alloc(a, 32) in
  let tctx = arena_alloc(a, 96) in
  let wst = arena_alloc(a, 16) in
  // 1. selftest mode=3 (8/8)
  let _z1 = zero_buf256(s) in
  let _m3 = wr_i32(s + (_z1 & 0), 0, 3) in
  let _x1 = xact(wfd, rfd, frame, s + (_m3 & 0), ctx) in
  let ok1 = (_x1 == 0 ? (rd_i32(s, 1) == 0 ? (rd_i32(s, 2) == 8 ? 1 : 0) : 0) : 0) in
  let c1 = assert_eq(st, out, ok1, 1, nm1) in
  // 2. valid V1 migration mode=1
  let _mb = fill_mig_base(s + (c1 & 0)) in
  let _x2 = xact(wfd, rfd, frame, s + _mb, ctx) in
  let ok2 = (_x2 == 0 ? (rd_i32(s, 1) == 0 ? (rd_i32(s, 54) == 2 ? (rd_i32(s, 55) == 1 ? 1 : 0) : 0) : 0) : 0) in
  let c2 = assert_eq(st, out, ok2, 1, nm2) in
  // 3. 12/12 negative V1 boundary rejections
  let n1 = check_bad_v1(wfd, rfd, frame, s + (c2 & 0), ctx, ((48) << 32) | ((999) & 4294967295)) in
  let n2 = check_bad_v1(wfd, rfd, frame, s, ctx, ((48) << 32) | ((0) & 4294967295)) in
  let n3 = check_bad_v1(wfd, rfd, frame, s, ctx, ((48) << 32) | ((0 - 1) & 4294967295)) in
  let n4 = check_bad_v1(wfd, rfd, frame, s, ctx, ((49) << 32) | ((2) & 4294967295)) in
  let n5 = check_bad_v1(wfd, rfd, frame, s, ctx, ((50) << 32) | ((0 - 1) & 4294967295)) in
  let n6 = check_bad_v1(wfd, rfd, frame, s, ctx, ((50) << 32) | ((100000001) & 4294967295)) in
  let n7 = check_bad_v1(wfd, rfd, frame, s, ctx, ((51) << 32) | ((0 - 1) & 4294967295)) in
  let n8 = check_bad_v1(wfd, rfd, frame, s, ctx, ((51) << 32) | ((1001) & 4294967295)) in
  let n9 = check_bad_v1(wfd, rfd, frame, s, ctx, ((52) << 32) | ((0 - 1) & 4294967295)) in
  let n10 = check_bad_v1(wfd, rfd, frame, s, ctx, ((52) << 32) | ((1001) & 4294967295)) in
  let n11 = check_bad_v1(wfd, rfd, frame, s, ctx, ((53) << 32) | ((0 - 1) & 4294967295)) in
  let n12 = check_bad_v1(wfd, rfd, frame, s, ctx, ((53) << 32) | ((100000001) & 4294967295)) in
  let nsum = n1 + n2 + n3 + n4 + n5 + n6 + n7 + n8 + n9 + n10 + n11 + n12 in
  let c3 = assert_eq(st, out, nsum, 12, nm3) in
  // 4. 1,200-tick replay
  let _z4 = zero_buf256(s + (c3 & 0)) in
  let _i2 = wr_i32(s + (_z4 & 0), 2, 2) in
  let _i4 = wr_i32(s, 4, 1000) in
  let _i5 = wr_i32(s, 5, 1000) in
  let _i6 = wr_i32(s, 6, 500) in
  let _i7 = wr_i32(s, 7, 500) in
  let _i8 = wr_i32(s, 8, 100) in
  let _i9 = wr_i32(s, 9, 516) in
  let _i10 = wr_i32(s, 10, 500) in
  let _i13 = wr_i32(s, 13, 42) in
  let _p0 = k_put_u64_le(tctx, 0, wfd) in
  let _p1 = k_put_u64_le(tctx, 8, rfd) in
  let _p2 = k_put_u64_le(tctx, 16, frame) in
  let _p3 = k_put_u64_le(tctx, 24, s) in
  let _p4 = k_put_u64_le(tctx, 32, ctx) in
  let _p5 = k_put_u64_le(tctx, 40, ts) in
  let _p6 = k_put_u64_le(tctx, 48, 0) in
  let _p7 = k_put_u64_le(tctx, 56, 0) in
  let _d = (_i2+_i4+_i5+_i6+_i7+_i8+_i9+_i10+_i13+_p0+_p1+_p2+_p3+_p4+_p5+_p6+_p7) & 0 in
  let _tr = iterate(tick_step, 1200, 0, tctx + _d) in
  let errs = k_get_u64_le(tctx, 48 + (_tr & 0)) in
  let missed = k_get_u64_le(tctx, 56) in
  let ok4 = (errs == 0 ? (rd_i32(s, 3) == 1200 ? (rd_i32(s, 15) == 990247305 ? (rd_i32(s, 11) == 12 ? (rd_i32(s, 14) == 1 ? 1 : 0) : 0) : 0) : 0) : 0) in
  let c4 = assert_eq(st, out, ok4, 1, nm4) in
  // 5. frame budget missed_16_7ms == 0
  let c5 = assert_eq(st + (c4 & 0), out, missed, 0, nm5) in
  // 6. clean EOF -> wait4 rc == 0
  let _cw = k_fx_close(wfd + (c5 & 0)) in
  let _cr = k_fx_close(rfd + (_cw & 0)) in
  let _ws = k_put_u32_le(wst, 0, 0) in
  let _wp = k_fx_wait4(pid, wst + ((_cr + _ws) & 0), 0) in
  let rc = exec_decode_status(k_get_u32_le(wst, 0 + (_wp & 0))) in
  assert_rc(st, out, rc, 0, nm6p);

/// [verify_game_exam_and_session1200] main -> int.
effect(openat,write,read,close,proc,clock_gettime,mmap,exit_group)
fn main() -> int =
  let mem = k_fx_mmap(262144) in
  let st = mem in
  let out = mem + 64 in
  let a = arena_init(mem + 4096, 200000) in
  let _ti = test_init(st) in
  let prog = arena_alloc(a + (_ti & 0), 64) in
  let argv = arena_alloc(a, 32) in
  let envp = arena_alloc(a, 16) in
  let pin = arena_alloc(a, 16) in
  let pout = arena_alloc(a, 16) in
  let nm1 = arena_alloc(a, 16) in
  let nm2 = arena_alloc(a, 16) in
  let nm3 = arena_alloc(a, 16) in
  let nm4 = arena_alloc(a, 16) in
  let nm5 = arena_alloc(a, 16) in
  let nm6p = arena_alloc(a, 16) in
  let _sp = put_sess_path(prog) in
  let target = cli_argc() >= 2 ? cli_argv_ptr(1) : prog in
  let _a0 = k_put_u64_le(argv, 0, target) in
  let _a1 = k_put_u64_le(argv, 8, 0) in
  let _e0 = k_put_u64_le(envp, 0, 0) in
  let _n1 = nm6(nm1, 3699827, 7040863) in // st8_ok
  let _n2 = nm6(nm2, 6777197, 7040863) in // mig_ok
  let _n3 = nm6(nm3, 7221622, 3289445) in // v1ne12
  let _n4 = nm6(nm4, 3289460, 6828080) in // t1200h
  let _n5 = nm6(nm5, 6583650, 7628135) in // budget
  let _n6 = nm6(nm6p, 6713189, 3171186) in // eofrc0
  let _p1 = k_fx_pipe2(pin, 0) in
  let _p2 = k_fx_pipe2(pout, 0) in
  let _d = (_sp+_a0+_a1+_e0+_n1+_n2+_n3+_n4+_n5+_n6+_p1+_p2) & 0 in
  let in_r = k_get_u32_le(pin, 0 + _d) in
  let in_w = k_get_u32_le(pin, 4 + _d) in
  let out_r = k_get_u32_le(pout, 0 + _d) in
  let out_w = k_get_u32_le(pout, 4 + _d) in
  let pid = k_fx_fork() in
  pid == 0 ?
    let _c1 = k_fx_close(in_w) in
    let _c2 = k_fx_close(out_r) in
    let _d0 = k_fx_dup2(in_r, 0 + (_c1 & 0)) in
    let _d1 = k_fx_dup2(out_w, 1 + (_c2 & 0)) in
    let _c3 = k_fx_close(in_r + (_d0 & 0)) in
    let _c4 = k_fx_close(out_w + (_d1 & 0)) in
    let _ex = k_fx_execve(target, argv, envp) in
    k_fx_exit(127 + (_ex + _c3 + _c4 & 0))
  :
    let _c1 = k_fx_close(in_r) in
    let _c2 = k_fx_close(out_w) in
    let scfg = arena_alloc(a, 72) in
    let _sc0 = k_put_u64_le(scfg, 0, in_w) + k_put_u64_le(scfg, 8, out_r) + k_put_u64_le(scfg, 16, pid) in
    let _sc1 = k_put_u64_le(scfg, 24, nm1) + k_put_u64_le(scfg, 32, nm2) + k_put_u64_le(scfg, 40, nm3) in
    let _sc2 = k_put_u64_le(scfg, 48, nm4) + k_put_u64_le(scfg, 56, nm5) + k_put_u64_le(scfg, 64, nm6p) in
    let _rs = run_suite(st + ((_c1 + _c2 + _sc0 + _sc1 + _sc2) & 0), out, a, scfg) in
    test_finish(st + (_rs & 0), out);
