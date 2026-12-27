import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// tools/gs-canon/verify_phase5_arena_scorer.gs — Pure-GS zero-libc verifier
// for benchmarks/agentic-arena/arena_metric.gs (replaces test-phase5-arena-scorer).
// Reads golden vectors from /tmp/phase5_arena_scorer.tsv (or tests/vectors/phase5_arena_scorer.tsv)
// and executes target ELF (argv[1]) with <6q stdin -> <q stdout under env={}.

effect(mmap)
/// verify_phase5_arena_scorer: p2 (b, o, c0, c1) -> int =.
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b, o + 1, c1) in
  o + 2 + ((_0 + _1) & 0);

effect(mmap)
/// verify_phase5_arena_scorer: p4 (b, o, c0, c1, ...) -> int =.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// verify_phase5_arena_scorer: p8 (b, o, c0, c1, ...) -> int =.
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// verify_phase5_arena_scorer: pz (b, o) -> int =.
fn pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
/// verify_phase5_arena_scorer: put default tsv (b) -> int =.
fn put_default_tsv(b:int) -> int =
  // tests/vectors/phase5_arena_scorer.tsv
  let o = p8(b, 0, 116, 101, 115, 116, 115, 47, 118, 101) in
  let o = p8(b, o, 99, 116, 111, 114, 115, 47, 112, 104) in
  let o = p8(b, o, 97, 115, 101, 53, 95, 97, 114, 101) in
  let o = p8(b, o, 110, 97, 95, 115, 99, 111, 114, 101) in
  let o = p4(b, o, 114, 46, 116, 115) in
  pz(b, p2(b, o, 118, 0));

effect(mmap)
/// verify_phase5_arena_scorer: put default elf (b) -> int =.
fn put_default_elf(b:int) -> int =
  // /tmp/gs_phase5_arena_scorer.elf
  let o = p8(b, 0, 47, 116, 109, 112, 47, 103, 115, 95) in
  let o = p8(b, o, 112, 104, 97, 115, 101, 53, 95, 97) in
  let o = p8(b, o, 114, 101, 110, 97, 95, 115, 99, 111) in
  let o = p8(b, o, 114, 101, 114, 46, 101, 108, 102, 0) in
  pz(b, o);

effect(mmap)
/// verify_phase5_arena_scorer: nm vec (b) -> int = pz(b, p4(b, 0, 118, 101, 99, 0));.
fn nm_vec(b:int) -> int = pz(b, p4(b, 0, 118, 101, 99, 0));

// Spawn ELF with 48-byte stdin and capture 8-byte stdout + exit code under env={}.
effect(proc, write, read, close, mmap, exit_group, time)
/// verify_phase5_arena_scorer: run vec 6q (prog, argv, in_buf, out_buf, ...) -> int =.
fn run_vec_6q(prog:int, argv:int, in_buf:int, out_buf:int, wrk:int, res:int) -> int =
  let _e = k_put_u64_le(wrk, 32, 0) in
  let p_in = k_fx_pipe2(wrk + (_e & 0), 0) in
  let p_out = k_fx_pipe2(wrk + 16 + (p_in & 0), 0) in
  p_in != 0 || p_out != 0 ? (0 - 1) :
  let r_in = k_get_u32_le(wrk, 0) in
  let w_in = k_get_u32_le(wrk, 4) in
  let r_out = k_get_u32_le(wrk + 16, 0) in
  let w_out = k_get_u32_le(wrk + 16, 4) in
  let pid = k_fx_fork() in
  pid < 0 ? (0 - 2) :
  pid == 0 ?
    let _d1 = k_fx_dup2(r_in, 0) in
    let _d2 = k_fx_dup2(w_out, 1) in
    let _c1 = k_fx_close(r_in) in
    let _c2 = k_fx_close(w_in) in
    let _c3 = k_fx_close(r_out) in
    let _c4 = k_fx_close(w_out) in
    let _ex = k_fx_execve(prog, argv, wrk + 32 + ((_d1+_d2+_c1+_c2+_c3+_c4) & 0)) in
    k_fx_exit(127 + (_ex & 0)) :
    let _cr1 = k_fx_close(r_in) in
    let _cw1 = k_fx_close(w_out + (_cr1 & 0)) in
    let _wr = k_fx_write(w_in, in_buf, 48 + (_cw1 & 0)) in
    let _cw2 = k_fx_close(w_in + (_wr & 0)) in
    let rd = k_fx_read(r_out, out_buf, 8 + (_cw2 & 0)) in
    let _cr2 = k_fx_close(r_out) in
    let _w4 = k_fx_wait4(pid, wrk + 8 + (_cr2 & 0), 0) in
    let st = k_get_u32_le(wrk, 8 + (_w4 & 0)) in
    let rc = exec_decode_status(st) in
    let _r0 = k_put_u32_le(res, 0, rc) in
    let _r1 = k_put_u32_le(res, 4, rd) in
    rc + ((_r0 + _r1) & 0);

// Parse signed decimal integer starting at p[*pos_ptr], advancing past trailing spaces.
effect(mmap)
/// verify_phase5_arena_scorer: skip ws s (acc, i, ctx) -> int =.
fn skip_ws_s(acc:int, i:int, ctx:int) -> int =
  let buf = k_get_u64_le(ctx, 0) in
  let lim = k_get_u32_le(ctx, 8) in
  acc >= lim ? acc :
  let c = kb(buf, acc) in
  c == 32 || c == 9 ? acc + 1 : acc;

effect(mmap)
/// verify_phase5_arena_scorer: parse digits s (acc, i, ctx) -> int =.
fn parse_digits_s(acc:int, i:int, ctx:int) -> int =
  let done = k_get_u32_le(ctx, 16) in
  done != 0 ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let lim = k_get_u32_le(ctx, 8) in
  let pos = k_get_u32_le(ctx, 12) in
  pos >= lim ? (let _d = k_put_u32_le(ctx, 16, 1) in acc + (_d & 0)) :
  let c = kb(buf, pos) in
  c >= 48 && c <= 57 ?
    let _p = k_put_u32_le(ctx, 12, pos + 1) in
    acc * 10 + (c - 48) + (_p & 0) :
    let _d = k_put_u32_le(ctx, 16, 1) in acc + (_d & 0);

effect(mmap)
/// verify_phase5_arena_scorer: parse i64 (buf, lim, pos_ptr, scr) -> int =.
fn parse_i64(buf:int, lim:int, pos_ptr:int, scr:int) -> int =
  let p0 = k_get_u32_le(pos_ptr, 0) in
  let _0 = k_put_u64_le(scr, 0, buf) in
  let _1 = k_put_u32_le(scr, 8, lim) in
  let p1 = iterate(skip_ws_s, 32, p0, scr + ((_0 + _1) & 0)) in
  let neg = p1 < lim && kb(buf, p1) == 45 ? 1 : 0 in
  let p2 = p1 + neg in
  let _2 = k_put_u32_le(scr, 12, p2) in
  let _3 = k_put_u32_le(scr, 16, 0) in
  let mag = iterate(parse_digits_s, 24, 0, scr + ((_2 + _3) & 0)) in
  let _4 = k_put_u32_le(pos_ptr, 0, k_get_u32_le(scr, 12)) in
  (neg == 1 ? (0 - mag) : mag) + (_4 & 0);

effect(mmap)
/// verify_phase5_arena_scorer: find nl s (acc, i, ctx) -> int =.
fn find_nl_s(acc:int, i:int, ctx:int) -> int =
  let buf = k_get_u64_le(ctx, 0) in
  let lim = k_get_u32_le(ctx, 8) in
  acc >= lim ? acc :
  kb(buf, acc) == 10 ? acc : acc + 1;

effect(proc, write, read, close, mmap, exit_group, time)
/// verify_phase5_arena_scorer: vec loop s (ctx, i, unused) -> int =.
fn vec_loop_s(ctx:int, i:int, unused:int) -> int =
  let pos_ptr = ctx + 0 in
  let tsv_len = k_get_u32_le(ctx, 8) in
  let p = k_get_u32_le(pos_ptr, 0) in
  p >= tsv_len ? ctx :
  let tsv = k_get_u64_le(ctx, 16) in
  let scr = k_get_u64_le(ctx, 24) in
  let _0 = k_put_u64_le(scr, 0, tsv) in
  let _1 = k_put_u32_le(scr, 8, tsv_len) in
  let nl = iterate(find_nl_s, 128, p, scr + ((_0 + _1) & 0)) in
  let first = kb(tsv, p) in
  let _adv = k_put_u32_le(pos_ptr, 0, nl < tsv_len ? nl + 1 : tsv_len) in
  first == 35 || first == 10 || nl == p ? ctx + (_adv & 0) :
  let vp = scr + 64 in
  let _vp0 = k_put_u32_le(vp, 0, p) in
  let v0 = parse_i64(tsv, nl, vp + (_vp0 & 0), scr) in
  let v1 = parse_i64(tsv, nl, vp, scr) in
  let v2 = parse_i64(tsv, nl, vp, scr) in
  let v3 = parse_i64(tsv, nl, vp, scr) in
  let v4 = parse_i64(tsv, nl, vp, scr) in
  let v5 = parse_i64(tsv, nl, vp, scr) in
  let want = parse_i64(tsv, nl, vp, scr) in
  let fc = parse_i64(tsv, nl, vp, scr) in
  let inb = k_get_u64_le(ctx, 32) in
  let outb = k_get_u64_le(ctx, 40) in
  let wrk = k_get_u64_le(ctx, 48) in
  let res = k_get_u64_le(ctx, 56) in
  let prog = k_get_u64_le(ctx, 64) in
  let argv = k_get_u64_le(ctx, 72) in
  let st = k_get_u64_le(ctx, 80) in
  let _w0 = k_put_u64_le(inb, 0, v0) in
  let _w1 = k_put_u64_le(inb, 8, v1) in
  let _w2 = k_put_u64_le(inb, 16, v2) in
  let _w3 = k_put_u64_le(inb, 24, v3) in
  let _w4 = k_put_u64_le(inb, 32, v4) in
  let _w5 = k_put_u64_le(inb, 40, v5) in
  let _d = (_adv + _w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0 in
  let _ex = run_vec_6q(prog, argv, inb + _d, outb, wrk, res) in
  let rc = k_get_u32_le(res, 0 + (_ex & 0)) in
  let rd = k_get_u32_le(res, 4) in
  let got = rd >= 8 ? k_get_u64_le(outb, 0) : (0 - 999999) in
  let ok = fc == 1 ? (rc != 0 || got == want ? 1 : 0) : (rc == 0 && got == want ? 1 : 0) in
  let _rec = ok == 1 ?
    k_put_u32_le(st, 0, k_get_u32_le(st, 0) + 1) :
    k_put_u32_le(st, 4, k_get_u32_le(st, 4) + 1) in
  ctx + (_rec & 0);

effect(openat,write,read,close,proc,mmap,exit_group)
/// verify_phase5_arena_scorer: main -> int =.
fn main() -> int =
  let mem = k_fx_mmap(131072) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let ctx = mem + 1024 in
  let tsv = mem + 2048 in
  let a = arena_init(mem + 67584, 32768) in
  let _ti = test_init(st) in
  let p_tsv = arena_alloc(a + (_ti & 0), 64) in
  let p_elf = arena_alloc(a, 64) in
  let argv = arena_alloc(a, 32) in
  let inb = arena_alloc(a, 64) in
  let outb = arena_alloc(a, 16) in
  let wrk = arena_alloc(a, 256) in
  let res = arena_alloc(a, 32) in
  let _pt = put_default_tsv(p_tsv) in
  let _pe = put_default_elf(p_elf) in
  let elf_p = cli_argc() >= 2 ? cli_argv_ptr(1) : p_elf in
  let _a0 = k_put_u64_le(argv, 0, elf_p) in
  let _a1 = k_put_u64_le(argv, 8, 0) in
  let tlen = fs_read_all(p_tsv + ((_pt + _pe + _a0 + _a1) & 0), tsv, 32768, scr) in
  tlen <= 0 ? 2 :
  let _c0 = k_put_u32_le(ctx, 0, 0) in
  let _c1 = k_put_u32_le(ctx, 8, tlen) in
  let _c2 = k_put_u64_le(ctx, 16, tsv) in
  let _c3 = k_put_u64_le(ctx, 24, scr) in
  let _c4 = k_put_u64_le(ctx, 32, inb) in
  let _c5 = k_put_u64_le(ctx, 40, outb) in
  let _c6 = k_put_u64_le(ctx, 48, wrk) in
  let _c7 = k_put_u64_le(ctx, 56, res) in
  let _c8 = k_put_u64_le(ctx, 64, elf_p) in
  let _c9 = k_put_u64_le(ctx, 72, argv) in
  let _ca = k_put_u64_le(ctx, 80, st) in
  let _d = (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _ca) & 0 in
  let _it = iterate(vec_loop_s, 128, ctx + _d, 0) in
  test_finish(st + (_it & 0), out);
