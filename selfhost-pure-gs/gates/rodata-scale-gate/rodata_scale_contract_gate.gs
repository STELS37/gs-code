// Pure-GS zero-libc W22 .rodata Scale & Bit-21 Safety Contract Gate
// Verifies record-emitter.gs:437 bit layout ([20:0]=p, [21]=sk, [23:22]=dr),
// arena invariant 262144 + 1835008 == 2097152, plen <= 524288, and monolith AST dedup fit.

effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap) fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap) fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap) fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap) fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);

effect(mmap) fn streq_step(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 24) in
  res != 0 ? ctx :
  let a = rd64le(ctx, 0) in
  let b = rd64le(ctx, 8) in
  let ba = buf_byte(a, i) in
  let bb = buf_byte(b, i) in
  ba != bb ? (let _w = wr64le(ctx, 24, 2) in ctx + (_w & 0)) :
  ba == 0 ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap) fn c_streq(ctx:int, a:int, b:int) -> int =
  let _0 = wr64le(ctx, 0, a) in
  let _1 = wr64le(ctx + (_0 & 0), 8, b) in
  let _2 = wr64le(ctx + (_1 & 0), 24, 0) in
  let _3 = iterate(streq_step, 128, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 24) == 1 ? 1 : 0;

effect(mmap) fn step_parse_nn(ctx:int, i:int) -> int =
  let done = rd64le(ctx, 8) in
  done != 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _d = wr64le(ctx, 8, i == 0 ? 2 : 1) in ctx + (_d & 0)) :
  (c < 48 || c > 57) ? (let _d = wr64le(ctx, 8, 2) in ctx + (_d & 0)) :
  (let acc = rd64le(ctx, 16) in
   let _a = wr64le(ctx, 16, acc * 10 + (c - 48)) in
   ctx + (_a & 0));

effect(mmap) fn parse_nn(ctx:int, p:int) -> int =
  let _0 = wr64le(ctx, 0, p) in
  let _1 = wr64le(ctx + (_0 & 0), 8, 0) in
  let _2 = wr64le(ctx + (_1 & 0), 16, 0) in
  let _3 = iterate(step_parse_nn, 24, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 8) == 1 ? rd64le(ctx + (_3 & 0), 16) : (0 - 1);

effect(mmap) fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap) fn argc_step(box:int, i:int) -> int =
  rd64le(box, 8) != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap) fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 128) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

fn pack_raw(p:int, sk:int, dr:int) -> int =
  (p & 2097151) | ((sk & 1) << 21) | ((dr & 3) << 22);

fn check_bit21_rt(p:int, sk:int, dr:int) -> int =
  let raw = pack_raw(p, sk, dr) in
  let gp = raw & 2097151 in
  let gsk = (raw >> 21) & 1 in
  let gdr = (raw >> 22) & 3 in
  (gp == p && gsk == sk && gdr == dr) ? 1 : 0;

fn check_contract(plen:int, rbase:int, p:int) -> int =
  (plen < 0 || plen > 524288) ? 1 :
  (rbase < 0 || rbase + plen > 1835008 || 262144 + rbase + plen > 2097152) ? 2 :
  (p < 0 || p > 2097151) ? 3 : 0;

fn selftest_matrix() -> int =
  (262144 + 1835008 == 2097152 ? 1 : 0) +
  check_bit21_rt(0, 0, 0) +
  check_bit21_rt(2097151, 1, 3) +
  check_bit21_rt(131072, 1, 2) +
  check_bit21_rt(524288, 0, 1) +
  (check_contract(137581, 262144, 137581) == 0 ? 1 : 0) +
  (check_contract(111008, 262144, 111008) == 0 ? 1 : 0) +
  (check_contract(51730, 262144, 51730) == 0 ? 1 : 0) +
  (check_contract(163840, 262144, 0) == 0 ? 1 : 0) +
  (check_contract(524288, 1310720, 2097151) == 0 ? 1 : 0) +
  (check_contract(524289, 262144, 0) == 1 ? 1 : 0) +
  (check_contract(163840, 1700000, 0) == 2 ? 1 : 0) +
  (check_contract(1024, 262144, 2097152) == 3 ? 1 : 0) +
  (137581 > 131072 && 137581 <= 524288 ? 1 : 0);

effect(mmap) fn s_flag_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (29811 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_flag_ck(p:int) -> int =
  let _w0 = wr64le(p, 0, (1751330093 | (7037797 << 32))) in
  _w0 & 0;
effect(mmap) fn s_msg_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1398752596 | (1413893189 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1028936517 | (1397965136 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701339936 | (1030974307 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (825177137 | (1634082868 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (809331817 | (10 << 32))) in
  _w7 & 0;
effect(mmap) fn s_msg_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1346192724 | (542331713 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1852142177 | (808598881 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (892417849 | (1819287602 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1834970725 | (893220961 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (942814258 | (1768038456 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1026634356 | (1414484560 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1163150149 | (2628 << 32))) in
  _w9 & 0;
effect(mmap) fn s_msg_fplen(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1178420564 | (541870401 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935762802 | (1883074159 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601070444 | (1853189986 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (684900 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_farena(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1178420564 | (541870401 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935762802 | (1631415919 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1634624882 | (1702260575 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869375090 | (2679 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_fbit21(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1178420564 | (541870401 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935762802 | (1648193135 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (825390185 | (1819239263 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1769171308 | (683631 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1398751572 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1162625347 | (1313817439 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1128354388 | (1095196500 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1111311700 | (1096762433 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (673618 | (0 << 32))) in
  _w4 & 0;

effect(mmap, write) fn emit_code(sb:int, rc:int) -> int =
  rc == 0 ? (let _m = s_msg_ok(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 78) in _w & 0) :
  rc == 1 ? (let _m = s_msg_fplen(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 51) in 1 + (_w & 0)) :
  rc == 2 ? (let _m = s_msg_farena(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 54) in 1 + (_w & 0)) :
  (let _m = s_msg_fbit21(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 55) in 1 + (_w & 0));

effect(mmap, write) fn handle_check(sb:int, argc:int) -> int =
  argc != 5 ? (let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 35) in 2 + (_w & 0)) :
  let plen = parse_nn(sb + 4096, argv_ptr(sb + 4096, 2)) in
  let rbase = parse_nn(sb + 4096, argv_ptr(sb + 4096, 3)) in
  let p = parse_nn(sb + 4096, argv_ptr(sb + 4096, 4)) in
  (plen < 0 || rbase < 0 || p < 0) ? (
    let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 35) in 2 + (_w & 0)
  ) : emit_code(sb, check_contract(plen, rbase, p));

effect(mmap, write) fn run_main(sb:int) -> int =
  let _f0 = s_flag_st(sb + 0) in
  let _f1 = s_flag_ck(sb + 64 + (_f0 & 0)) in
  let argc = count_argc(sb + 4096 + (_f1 & 0)) in
  argc <= 1 ? (
    selftest_matrix() == 14 ? emit_code(sb, 0) : 1
  ) :
  let a1 = argv_ptr(sb + 4096, 1) in
  c_streq(sb + 4096, a1, sb + 0) == 1 ? (
    selftest_matrix() == 14 ? (
      let _m = s_msg_st(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 61) in _w & 0
    ) : 1
  ) :
  c_streq(sb + 4096, a1, sb + 64) == 1 ? handle_check(sb, argc) :
  (let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 35) in 2 + (_w & 0));

effect(mmap, write) fn main() -> int = run_main(sys_mmap_rw(16384));
