// Pure-GS zero-libc port for 00_phase5

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) +
   buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) +
   buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b, off + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(strlen_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) :
  ca == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(streq_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  (let _ = wr64le(rctx, 16, tot + n) in rctx + (_ & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) + wr64le(rctx, 8, cap) + wr64le(rctx, 16, 0) + wr64le(rctx, 24, 0) in
  let _1 = iterate(read_all_step, 64, rctx + (_0 & 0)) in
  rd64le(rctx + (_1 & 0), 16);

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u64(h:int, v:int) -> int =
  let h1 = fnv64_byte(h, v) in
  let h2 = fnv64_byte(h1, v >> 8) in
  let h3 = fnv64_byte(h2, v >> 16) in
  let h4 = fnv64_byte(h3, v >> 24) in
  let h5 = fnv64_byte(h4, v >> 32) in
  let h6 = fnv64_byte(h5, v >> 40) in
  let h7 = fnv64_byte(h6, v >> 48) in
  fnv64_byte(h7, v >> 56);

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

fn s_0(m:int) -> int = m + 1024;
fn s_1(m:int) -> int = m + 1040;
fn s_2(m:int) -> int = m + 1048;
fn s_3(m:int) -> int = m + 1056;
fn s_4(m:int) -> int = m + 1064;
fn s_5(m:int) -> int = m + 1072;
fn s_6(m:int) -> int = m + 1128;
fn s_7(m:int) -> int = m + 1144;
fn s_8(m:int) -> int = m + 1168;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 45) + buf_set_byte(m + 1040, 1, 45) + buf_set_byte(m + 1040, 2, 111) + buf_set_byte(m + 1040, 3, 112) + buf_set_byte(m + 1040, 4, 0)) +
   (buf_set_byte(m + 1048, 0, 112) + buf_set_byte(m + 1048, 1, 114) + buf_set_byte(m + 1048, 2, 101) + buf_set_byte(m + 1048, 3, 102) + buf_set_byte(m + 1048, 4, 105) + buf_set_byte(m + 1048, 5, 120) + buf_set_byte(m + 1048, 6, 0)) +
   (buf_set_byte(m + 1056, 0, 114) + buf_set_byte(m + 1056, 1, 101) + buf_set_byte(m + 1056, 2, 115) + buf_set_byte(m + 1056, 3, 101) + buf_set_byte(m + 1056, 4, 114) + buf_set_byte(m + 1056, 5, 118) + buf_set_byte(m + 1056, 6, 101) + buf_set_byte(m + 1056, 7, 0)) +
   (buf_set_byte(m + 1064, 0, 114) + buf_set_byte(m + 1064, 1, 101) + buf_set_byte(m + 1064, 2, 108) + buf_set_byte(m + 1064, 3, 101) + buf_set_byte(m + 1064, 4, 97) + buf_set_byte(m + 1064, 5, 115) + buf_set_byte(m + 1064, 6, 101) + buf_set_byte(m + 1064, 7, 0)) +
   (buf_set_byte(m + 1072, 0, 117) + buf_set_byte(m + 1072, 1, 115) + buf_set_byte(m + 1072, 2, 97) + buf_set_byte(m + 1072, 3, 103) + buf_set_byte(m + 1072, 4, 101) + buf_set_byte(m + 1072, 5, 58) + buf_set_byte(m + 1072, 6, 32) + buf_set_byte(m + 1072, 7, 45) + buf_set_byte(m + 1072, 8, 45) + buf_set_byte(m + 1072, 9, 115) + buf_set_byte(m + 1072, 10, 101) + buf_set_byte(m + 1072, 11, 108) + buf_set_byte(m + 1072, 12, 102) + buf_set_byte(m + 1072, 13, 116) + buf_set_byte(m + 1072, 14, 101) + buf_set_byte(m + 1072, 15, 115) + buf_set_byte(m + 1072, 16, 116) + buf_set_byte(m + 1072, 17, 32) + buf_set_byte(m + 1072, 18, 124) + buf_set_byte(m + 1072, 19, 32) + buf_set_byte(m + 1072, 20, 45) + buf_set_byte(m + 1072, 21, 45) + buf_set_byte(m + 1072, 22, 111) + buf_set_byte(m + 1072, 23, 112) + buf_set_byte(m + 1072, 24, 32) + buf_set_byte(m + 1072, 25, 60) + buf_set_byte(m + 1072, 26, 112) + buf_set_byte(m + 1072, 27, 114) + buf_set_byte(m + 1072, 28, 101) + buf_set_byte(m + 1072, 29, 102) + buf_set_byte(m + 1072, 30, 105) + buf_set_byte(m + 1072, 31, 120) + buf_set_byte(m + 1072, 32, 124) + buf_set_byte(m + 1072, 33, 114) + buf_set_byte(m + 1072, 34, 101) + buf_set_byte(m + 1072, 35, 115) + buf_set_byte(m + 1072, 36, 101) + buf_set_byte(m + 1072, 37, 114) + buf_set_byte(m + 1072, 38, 118) + buf_set_byte(m + 1072, 39, 101) + buf_set_byte(m + 1072, 40, 124) + buf_set_byte(m + 1072, 41, 114) + buf_set_byte(m + 1072, 42, 101) + buf_set_byte(m + 1072, 43, 108) + buf_set_byte(m + 1072, 44, 101) + buf_set_byte(m + 1072, 45, 97) + buf_set_byte(m + 1072, 46, 115) + buf_set_byte(m + 1072, 47, 101) + buf_set_byte(m + 1072, 48, 62) + buf_set_byte(m + 1072, 49, 10) + buf_set_byte(m + 1072, 50, 0)) +
   (buf_set_byte(m + 1128, 0, 117) + buf_set_byte(m + 1128, 1, 110) + buf_set_byte(m + 1128, 2, 107) + buf_set_byte(m + 1128, 3, 110) + buf_set_byte(m + 1128, 4, 111) + buf_set_byte(m + 1128, 5, 119) + buf_set_byte(m + 1128, 6, 110) + buf_set_byte(m + 1128, 7, 32) + buf_set_byte(m + 1128, 8, 45) + buf_set_byte(m + 1128, 9, 45) + buf_set_byte(m + 1128, 10, 111) + buf_set_byte(m + 1128, 11, 112) + buf_set_byte(m + 1128, 12, 10) + buf_set_byte(m + 1128, 13, 0)) +
   (buf_set_byte(m + 1144, 0, 83) + buf_set_byte(m + 1144, 1, 69) + buf_set_byte(m + 1144, 2, 76) + buf_set_byte(m + 1144, 3, 70) + buf_set_byte(m + 1144, 4, 84) + buf_set_byte(m + 1144, 5, 69) + buf_set_byte(m + 1144, 6, 83) + buf_set_byte(m + 1144, 7, 84) + buf_set_byte(m + 1144, 8, 95) + buf_set_byte(m + 1144, 9, 80) + buf_set_byte(m + 1144, 10, 65) + buf_set_byte(m + 1144, 11, 83) + buf_set_byte(m + 1144, 12, 83) + buf_set_byte(m + 1144, 13, 61) + buf_set_byte(m + 1144, 14, 54) + buf_set_byte(m + 1144, 15, 47) + buf_set_byte(m + 1144, 16, 54) + buf_set_byte(m + 1144, 17, 10) + buf_set_byte(m + 1144, 18, 0)) +
   (buf_set_byte(m + 1168, 0, 83) + buf_set_byte(m + 1168, 1, 69) + buf_set_byte(m + 1168, 2, 76) + buf_set_byte(m + 1168, 3, 70) + buf_set_byte(m + 1168, 4, 84) + buf_set_byte(m + 1168, 5, 69) + buf_set_byte(m + 1168, 6, 83) + buf_set_byte(m + 1168, 7, 84) + buf_set_byte(m + 1168, 8, 95) + buf_set_byte(m + 1168, 9, 70) + buf_set_byte(m + 1168, 10, 65) + buf_set_byte(m + 1168, 11, 73) + buf_set_byte(m + 1168, 12, 76) + buf_set_byte(m + 1168, 13, 10) + buf_set_byte(m + 1168, 14, 0))) & 0;

effect(mmap)
fn prefix_step(box:int, slot:int) -> int =
  let n = rd64le(box, 24) in
  u_ge(slot, n) != 0 ? box :
  let wi = slot >> 5 in
  let bit = 1 << (slot & 31) in
  let cur = rd32le(box, wi * 4) in
  let _ = wr32le(box, wi * 4, cur | bit) in
  box + (_ & 0);

effect(mmap)
fn row_page_prefix(w:int, n:int) -> int =
  u_gt(n, 128) != 0 ? 3 :
  let _0 = wr32le(w, 0, 0) + wr32le(w, 4, 0) + wr32le(w, 8, 0) + wr32le(w, 12, 0) + wr32le(w, 16, 4294967295) + wr64le(w, 24, n) in
  let _1 = iterate(prefix_step, 128, w + (_0 & 0)) in
  _1 & 0;

effect(mmap)
fn reserve_step(w:int, i:int) -> int =
  let done = rd64le(w, 24) in
  done != 0 ? w :
  let wi = i >> 5 in
  let bi = i & 31 in
  let cur = rd32le(w, wi * 4) in
  ((cur >> bi) & 1) != 0 ? w :
  let _ = wr32le(w, wi * 4, cur | (1 << bi)) + wr32le(w, 16, i) + wr64le(w, 24, 1) in
  w + (_ & 0);

effect(mmap)
fn row_page_reserve(w:int) -> int =
  let _0 = wr32le(w, 16, 128) + wr64le(w, 24, 0) in
  let _1 = iterate(reserve_step, 128, w + (_0 & 0)) in
  _1 & 0;

effect(mmap)
fn row_page_release(w:int, slot:int) -> int =
  u_ge(slot, 128) != 0 ? 3 :
  let wi = slot >> 5 in
  let bit = 1 << (slot & 31) in
  let cur = rd32le(w, wi * 4) in
  let _ = wr32le(w, wi * 4, cur & (4294967295 ^ bit)) in
  _ & 0;

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let w = m + 8192 in
  let box = m + 8500 in
  let r1 = row_page_prefix(w, 0) in
  let p1 = (r1 == 0 && rd32le(w, 0) == 0 && rd32le(w, 4) == 0 && rd32le(w, 8) == 0 && rd32le(w, 12) == 0 && rd32le(w, 16) == 4294967295) ? 1 : 0 in
  let r2 = row_page_prefix(w, 33) in
  let p2 = (r2 == 0 && rd32le(w, 0) == 4294967295 && rd32le(w, 4) == 1 && rd32le(w, 8) == 0 && rd32le(w, 12) == 0) ? 1 : 0 in
  let r3 = row_page_prefix(w, 128) in
  let p3 = (r3 == 0 && rd32le(w, 0) == 4294967295 && rd32le(w, 4) == 4294967295 && rd32le(w, 8) == 4294967295 && rd32le(w, 12) == 4294967295) ? 1 : 0 in
  let r4 = row_page_reserve(w) in
  let p4 = (r4 == 0 && rd32le(w, 16) == 128) ? 1 : 0 in
  let r5a = row_page_release(w, 65) in
  let r5b = row_page_reserve(w) in
  let p5 = (r5a == 0 && r5b == 0 && rd32le(w, 16) == 65) ? 1 : 0 in
  let r6a = row_page_prefix(w, 129) in
  let r6b = row_page_release(w, 128) in
  let p6 = (r6a == 3 && r6b == 3) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6) == 6 ?
    (let _ = wr_cstr(1, box, s_7(m)) in _ & 0) :
    (let _ = wr_cstr(2, box, s_8(m)) in 1 + (_ & 0));

effect(mmap)
fn copy_words5(dst:int, src:int) -> int =
  (wr32le(dst, 0, rd32le(src, 0)) +
   wr32le(dst, 4, rd32le(src, 4)) +
   wr32le(dst, 8, rd32le(src, 8)) +
   wr32le(dst, 12, rd32le(src, 12)) +
   wr32le(dst, 16, rd32le(src, 16))) & 0;

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  (ac < 3 || c_streq(box, argv_ptr(box, 1), s_1(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
  let op = argv_ptr(box, 2) in
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let nbytes = read_all_stdin(rctx, gin, 64) in
  let w = m + 8192 in
  c_streq(box, op, s_3(m)) != 0 ?
    (nbytes != 28 ? 2 :
     rd64le(gin, 0) != 5 ? 3 :
     let _0 = copy_words5(w, gin + 8) in
     let rc = row_page_reserve(w + _0) in
     rc != 0 ? rc :
     let _1 = fx_write(1, w, 20) in _1 < 0 ? 2 : 0) :
  c_streq(box, op, s_2(m)) != 0 ?
    (nbytes != 28 ? 2 :
     let n = rd64le(gin, 0) in
     let _0 = copy_words5(w, gin + 8) in
     let rc = row_page_prefix(w + _0, n) in
     rc != 0 ? rc :
     let _1 = fx_write(1, w, 20) in _1 < 0 ? 2 : 0) :
  c_streq(box, op, s_4(m)) != 0 ?
    (nbytes != 28 ? 2 :
     let slot = rd64le(gin, 0) in
     let _0 = copy_words5(w, gin + 8) in
     let rc = row_page_release(w + _0, slot) in
     rc != 0 ? rc :
     let _1 = fx_write(1, w, 20) in _1 < 0 ? 2 : 0) :
  (let _ = wr_cstr(2, box, s_6(m)) in 2 + (_ & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
