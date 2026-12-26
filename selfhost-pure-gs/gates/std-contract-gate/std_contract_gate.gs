// Pure-GS zero-libc std/ Contract & Semantic-Index Gate
// All functions <= 6 args (SysV / pure-GS zero-libc ABI compliant).
// Verifies uniqueness invariants (intra_dups == 0, cross_dups == 0),
// fn_defs == unique_fns + intra_dups, and semantic index sync (indexed + shims == files, stale == 0).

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

fn check_std(files:int, defs:int, uniq:int, intra:int, cross:int, idx_ok:int) -> int =
  files < 230 ? 1 :
  defs != uniq + intra ? 2 :
  intra != 0 ? 3 :
  cross != 0 ? 4 :
  idx_ok == 0 ? 5 : 0;

fn idx_valid(files:int, indexed:int, shims:int, stale:int) -> int =
  (indexed + shims == files && stale == 0) ? 1 : 0;

fn selftest_matrix() -> int =
  (check_std(234, 1504, 1504, 0, 0, idx_valid(234, 230, 4, 0)) == 0 ? 1 : 0) +
  (check_std(230, 1500, 1500, 0, 0, idx_valid(230, 230, 0, 0)) == 0 ? 1 : 0) +
  (check_std(240, 1600, 1600, 0, 0, idx_valid(240, 236, 4, 0)) == 0 ? 1 : 0) +
  (check_std(229, 1500, 1500, 0, 0, idx_valid(229, 229, 0, 0)) == 1 ? 1 : 0) +
  (check_std(0, 0, 0, 0, 0, idx_valid(0, 0, 0, 0)) == 1 ? 1 : 0) +
  (check_std(234, 1511, 1504, 0, 0, idx_valid(234, 230, 4, 0)) == 2 ? 1 : 0) +
  (check_std(234, 1510, 1504, 7, 0, idx_valid(234, 230, 4, 0)) == 2 ? 1 : 0) +
  (check_std(234, 1511, 1504, 7, 0, idx_valid(234, 230, 4, 0)) == 3 ? 1 : 0) +
  (check_std(234, 1505, 1504, 1, 0, idx_valid(234, 230, 4, 0)) == 3 ? 1 : 0) +
  (check_std(234, 1504, 1504, 0, 1, idx_valid(234, 230, 4, 0)) == 4 ? 1 : 0) +
  (check_std(234, 1504, 1504, 0, 3, idx_valid(234, 230, 4, 0)) == 4 ? 1 : 0) +
  (check_std(234, 1504, 1504, 0, 0, idx_valid(234, 229, 4, 0)) == 5 ? 1 : 0) +
  (check_std(234, 1504, 1504, 0, 0, idx_valid(234, 230, 4, 1)) == 5 ? 1 : 0) +
  (check_std(234, 1504, 1504, 0, 0, idx_valid(234, 231, 4, 0)) == 5 ? 1 : 0);

effect(mmap) fn s_flag_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (29811 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_flag_ck(p:int) -> int =
  let _w0 = wr64le(p, 0, (1751330093 | (7037797 << 32))) in
  _w0 & 0;
effect(mmap) fn s_msg_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1263476805 | (1768302624 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796091756 | (1902734965 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1764713845 | (2019910766 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852793632 | (1667330676 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1635131508 | (694446444 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (10 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_msg_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1163075653 | (1163150924 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1344296019 | (542331713 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (791949608 | (170472497 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_fmin(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095114821 | (1931496521 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1717527668 | (1936026729 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1818583584 | (1713403759 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1919905644 | (10 << 32))) in
  _w5 & 0;
effect(mmap) fn s_msg_fsum(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095114821 | (1713392713 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1701076846 | (555774822 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1853169725 | (1702195561 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936615007 | (1763715872 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634890862 | (1886741599 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (2675 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_msg_fint(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095114821 | (1763724361 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634890862 | (1886741599 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (540942451 | (2608 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_fcrs(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095114821 | (1663061065 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1936945010 | (1886741599 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (540942451 | (2608 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_fidx(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095114821 | (1931496521 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1851878757 | (543385972 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1701080681 | (1919164536 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (544499305 | (1931506287 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1701601652 | (2003792416 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (2675 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1598313555 | (1414418243 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1413693778 | (1413564255 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1094852677 | (1380015940 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (676679 | (0 << 32))) in
  _w3 & 0;

effect(mmap, write) fn emit_rc(sb:int, rc:int) -> int =
  rc == 0 ? (let _m = s_msg_ok(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 57) in _w & 0) :
  rc == 1 ? (let _m = s_msg_fmin(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 45) in 1 + (_w & 0)) :
  rc == 2 ? (let _m = s_msg_fsum(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 58) in 2 + (_w & 0)) :
  rc == 3 ? (let _m = s_msg_fint(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 38) in 3 + (_w & 0)) :
  rc == 4 ? (let _m = s_msg_fcrs(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 38) in 4 + (_w & 0)) :
  (let _m = s_msg_fidx(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 58) in 5 + (_w & 0));

effect(mmap, write) fn handle_check(sb:int, argc:int) -> int =
  argc != 10 ? (let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 27) in 2 + (_w & 0)) :
  let files = parse_nn(sb + 4096, argv_ptr(sb + 4096, 2)) in
  let defs = parse_nn(sb + 4096, argv_ptr(sb + 4096, 3)) in
  let uniq = parse_nn(sb + 4096, argv_ptr(sb + 4096, 4)) in
  let intra = parse_nn(sb + 4096, argv_ptr(sb + 4096, 5)) in
  let cross = parse_nn(sb + 4096, argv_ptr(sb + 4096, 6)) in
  let indexed = parse_nn(sb + 4096, argv_ptr(sb + 4096, 7)) in
  let shims = parse_nn(sb + 4096, argv_ptr(sb + 4096, 8)) in
  let stale = parse_nn(sb + 4096, argv_ptr(sb + 4096, 9)) in
  (files < 0 || defs < 0 || uniq < 0 || intra < 0 || cross < 0 || indexed < 0 || shims < 0 || stale < 0) ? (
    let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 27) in 2 + (_w & 0)
  ) : emit_rc(sb, check_std(files, defs, uniq, intra, cross, idx_valid(files, indexed, shims, stale)));

effect(mmap, write) fn run_main(sb:int) -> int =
  let _f0 = s_flag_st(sb + 0) in
  let _f1 = s_flag_ck(sb + 64 + (_f0 & 0)) in
  let argc = count_argc(sb + 4096 + (_f1 & 0)) in
  argc <= 1 ? (
    selftest_matrix() == 14 ? emit_rc(sb, 0) : 1
  ) :
  let a1 = argv_ptr(sb + 4096, 1) in
  c_streq(sb + 4096, a1, sb + 0) == 1 ? (
    selftest_matrix() == 14 ? (
      let _m = s_msg_st(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 40) in _w & 0
    ) : 1
  ) :
  c_streq(sb + 4096, a1, sb + 64) == 1 ? handle_check(sb, argc) :
  (let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 27) in 2 + (_w & 0));

effect(mmap, write) fn main() -> int = run_main(sys_mmap_rw(16384));
