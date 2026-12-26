
effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn wr16le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

fn sext32(x:int) -> int =
  let v = x & 4294967295 in
  (v & 2147483648) != 0 ? (v - 4294967296) : v;

fn sext8(x:int) -> int =
  let v = x & 255 in
  (v & 128) != 0 ? (v - 256) : v;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _0 = wr64le(box, 8, 1) in let _1 = wr64le(box + (_0 & 0), 16, i) in box + (_1 & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = iterate(strlen_step, 4096, box + (_2 & 0)) in
  rd64le(box + (_3 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 0) in box + (_1 & 0)) :
  ca == 0 ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) in
  let _1 = wr64le(box + (_0 & 0), 8, b) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = iterate(streq_step, 4096, box + (_3 & 0)) in
  rd64le(box + (_4 & 0), 24);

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
  tot >= cap ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  (let _0 = wr64le(rctx, 16, tot + n) in rctx + (_0 & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) in
  let _1 = wr64le(rctx + (_0 & 0), 8, cap) in
  let _2 = wr64le(rctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(rctx + (_2 & 0), 24, 0) in
  let _4 = iterate(read_all_step, 128, rctx + (_3 & 0)) in
  rd64le(rctx + (_4 & 0), 16);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  fx_write(1, out + (_3 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  let _4 = wr64le(out + (_3 & 0), 32, o3) in
  fx_write(1, out + (_4 & 0), 40);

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

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

effect(mmap) fn str_selftest_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 45) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 45) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 115) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 102) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 115) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 116) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_op_flag_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 45) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 45) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_pass_msg_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 83) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 69) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 76) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 70) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 84) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 69) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 83) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 84) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 80) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 65) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 83) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 83) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 61) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 54) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 47) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 54) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 10) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 0) in
  _s18 & 0;
effect(mmap) fn str_usage_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 117) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 103) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 58) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 32) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 99) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 114) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 100) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 95) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 115) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 101) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 113) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 95) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 100) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 101) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 109) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 97) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 110) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 100) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 95) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 104) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 97) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 114) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 110) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 101) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 115) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 115) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 46) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 101) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 108) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 102) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 32) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 45) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 45) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 115) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 101) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 108) in
  let _s42 = buf_set_byte(p + (_s41 & 0), 42, 102) in
  let _s43 = buf_set_byte(p + (_s42 & 0), 43, 116) in
  let _s44 = buf_set_byte(p + (_s43 & 0), 44, 101) in
  let _s45 = buf_set_byte(p + (_s44 & 0), 45, 115) in
  let _s46 = buf_set_byte(p + (_s45 & 0), 46, 116) in
  let _s47 = buf_set_byte(p + (_s46 & 0), 47, 32) in
  let _s48 = buf_set_byte(p + (_s47 & 0), 48, 124) in
  let _s49 = buf_set_byte(p + (_s48 & 0), 49, 32) in
  let _s50 = buf_set_byte(p + (_s49 & 0), 50, 45) in
  let _s51 = buf_set_byte(p + (_s50 & 0), 51, 45) in
  let _s52 = buf_set_byte(p + (_s51 & 0), 52, 111) in
  let _s53 = buf_set_byte(p + (_s52 & 0), 53, 112) in
  let _s54 = buf_set_byte(p + (_s53 & 0), 54, 32) in
  let _s55 = buf_set_byte(p + (_s54 & 0), 55, 60) in
  let _s56 = buf_set_byte(p + (_s55 & 0), 56, 110) in
  let _s57 = buf_set_byte(p + (_s56 & 0), 57, 97) in
  let _s58 = buf_set_byte(p + (_s57 & 0), 58, 109) in
  let _s59 = buf_set_byte(p + (_s58 & 0), 59, 101) in
  let _s60 = buf_set_byte(p + (_s59 & 0), 60, 62) in
  let _s61 = buf_set_byte(p + (_s60 & 0), 61, 10) in
  let _s62 = buf_set_byte(p + (_s61 & 0), 62, 0) in
  _s62 & 0;
effect(mmap) fn str_unk_op_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 117) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 107) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 110) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 111) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 119) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 45) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 45) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 112) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_seq_additive_fold_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 113) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 105) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 118) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 95) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 102) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 111) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 108) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 100) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 0) in
  _s17 & 0;
effect(mmap) fn str_seq_add_fold_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 113) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 102) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 108) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_seq_weighted_fold_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 113) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 119) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 105) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 103) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 104) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 116) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 101) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 95) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 102) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 111) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 108) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 100) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 0) in
  _s17 & 0;
effect(mmap) fn str_seq_scale_fold_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 113) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 99) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 97) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 95) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 102) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 111) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 108) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 100) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_seq_vec_fold_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 113) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 102) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 108) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_record_bump_s32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 95) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 98) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 117) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 109) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 112) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 115) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 51) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 50) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_record_bump_safe64_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 95) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 98) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 117) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 109) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 112) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 115) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 97) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 102) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 101) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 54) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 52) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 0) in
  _s18 & 0;
effect(mmap) fn str_lcg_step_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 108) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 103) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 112) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_op_flag_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_pass_msg_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_usage_init(base + 48 + (_i2 & 0)) in
  let _i4 = str_unk_op_init(base + 112 + (_i3 & 0)) in
  let _i5 = str_seq_additive_fold_init(base + 128 + (_i4 & 0)) in
  let _i6 = str_seq_add_fold_init(base + 152 + (_i5 & 0)) in
  let _i7 = str_seq_weighted_fold_init(base + 168 + (_i6 & 0)) in
  let _i8 = str_seq_scale_fold_init(base + 192 + (_i7 & 0)) in
  let _i9 = str_seq_vec_fold_init(base + 208 + (_i8 & 0)) in
  let _i10 = str_record_bump_s32_init(base + 224 + (_i9 & 0)) in
  let _i11 = str_record_bump_safe64_init(base + 240 + (_i10 & 0)) in
  let _i12 = str_lcg_step_init(base + 264 + (_i11 & 0)) in
  _i12 & 0;

fn add_ovf(a:int, b:int) -> int =
  let r = a + b in
  (((a > 0 && b > 0 && r < 0) || (a < 0 && b < 0 && r >= 0)) ? 1 : 0);

fn mul_ovf(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  let r = a * b in
  ((a == (0 - 9223372036854775807 - 1) && b == (0 - 1)) ||
   (b == (0 - 9223372036854775807 - 1) && a == (0 - 1)) ||
   (r / a != b)) ? 1 : 0;

// ctx @ 4300: 0:data, 8:n, 16:acc0, 24:acc1, 32:c, 40:kind, 48:ovf
effect(mmap)
fn fold_step(ctx:int, i:int) -> int =
  rd64le(ctx, 48) != 0 ? ctx :
  let data = rd64le(ctx, 0) in
  let v = rd64le(data, i * 8) in
  let acc0 = rd64le(ctx, 16) in
  let acc1 = rd64le(ctx, 24) in
  let c = rd64le(ctx, 32) in
  let k = rd64le(ctx, 40) in
  k == 1 ? (
    // seq_additive_fold: acc += v*v + i*c
    let vv = v * v in
    let ic = i * c in
    let s1 = vv + ic in
    let na = acc0 + s1 in
    (mul_ovf(v, v) != 0 || mul_ovf(i, c) != 0 || add_ovf(vv, ic) != 0 || add_ovf(acc0, s1) != 0) ?
      (let _0 = wr64le(ctx, 48, 3) in ctx + (_0 & 0)) :
      (let _0 = wr64le(ctx, 16, na) in ctx + (_0 & 0))
  ) :
  k == 2 ? (
    let vv = v * v in
    (mul_ovf(v, v) != 0 || add_ovf(acc0, vv) != 0) ?
      (let _0 = wr64le(ctx, 48, 3) in ctx + (_0 & 0)) :
      (let _0 = wr64le(ctx, 16, acc0 + vv) in ctx + (_0 & 0))
  ) :
  k == 3 ? (
    let vi = v * i in
    (mul_ovf(v, i) != 0 || add_ovf(acc0, vi) != 0) ?
      (let _0 = wr64le(ctx, 48, 3) in ctx + (_0 & 0)) :
      (let _0 = wr64le(ctx, 16, acc0 + vi) in ctx + (_0 & 0))
  ) :
  k == 4 ? (
    let ca = c * acc0 in
    let vi = v * i in
    (mul_ovf(c, acc0) != 0 || mul_ovf(v, i) != 0 || add_ovf(ca, vi) != 0) ?
      (let _0 = wr64le(ctx, 48, 3) in ctx + (_0 & 0)) :
      (let _0 = wr64le(ctx, 16, ca + vi) in ctx + (_0 & 0))
  ) :
  (
    let vc = v * c in
    let vi = v * i in
    (mul_ovf(v, c) != 0 || add_ovf(acc0, vc) != 0 || mul_ovf(v, i) != 0 || add_ovf(acc1, vi) != 0) ?
      (let _0 = wr64le(ctx, 48, 3) in ctx + (_0 & 0)) :
      (let _0 = wr64le(ctx, 16, acc0 + vc) in let _1 = wr64le(ctx + (_0 & 0), 24, acc1 + vi) in ctx + (_1 & 0))
  );

// bump ctx: 0:cur, 8:k, 16:lo, 24:hi, 32:err
effect(mmap)
fn bump_step(bc:int, i:int) -> int =
  rd64le(bc, 32) != 0 ? bc :
  let cur = rd64le(bc, 0) in
  let k = rd64le(bc, 8) in
  let lo = rd64le(bc, 16) in
  let hi = rd64le(bc, 24) in
  let r = cur + k in
  (add_ovf(cur, k) != 0 || r < lo || r > hi) ?
    (let _0 = wr64le(bc, 32, 3) in bc + (_0 & 0)) :
    (let _0 = wr64le(bc, 0, r) in bc + (_0 & 0));

// lcg ctx: 0:seed, 8:modn, 16:out
effect(mmap)
fn lcg_iter(lc:int, i:int) -> int =
  let s = ((rd64le(lc, 0) * 1664525) + 1013904223) & 4294967295 in
  let modn = rd64le(lc, 8) in
  let _0 = wr64le(lc, 0, s) in
  let _1 = wr64le(lc + (_0 & 0), 16, ((s >> 8) & 16777215) % modn) in
  lc + (_1 & 0);

effect(mmap, write)
fn wr_i64_le(out:int, v:int) -> int =
  let _0 = wr64le(out, 0, v) in
  fx_write(1, out + (_0 & 0), 8);

effect(mmap, write)
fn wr_2i64_le(out:int, a:int, b:int) -> int =
  let _0 = wr64le(out, 0, a) in
  let _1 = wr64le(out + (_0 & 0), 8, b) in
  fx_write(1, out + (_1 & 0), 16);

effect(mmap, read, write)
fn main() -> int =
  let mem = sys_mmap_rw(655360) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let out = sbase + 4160 in
  let rctx = sbase + 4224 in
  let ctx = sbase + 4300 in
  let gin = sbase + 8192 in
  let argc = count_argc(box) in
  (argc >= 2 && c_streq(box, argv_ptr(box, 1), (sbase + 0)) != 0) ? (let _w = fx_write(1, (sbase + 24), 18) in _w & 0) :
  (argc != 3 || c_streq(box, argv_ptr(box, 1), (sbase + 16)) == 0) ? (let _w = fx_write(2, (sbase + 48), 62) in 2 + (_w & 0)) :
  let op = argv_ptr(box, 2) in
  let nb = read_all_stdin(rctx, gin, 524288) in
  let kind = c_streq(box, op, (sbase + 128)) != 0 ? 1 :
             c_streq(box, op, (sbase + 152)) != 0 ? 2 :
             c_streq(box, op, (sbase + 168)) != 0 ? 3 :
             c_streq(box, op, (sbase + 192)) != 0 ? 4 :
             c_streq(box, op, (sbase + 208)) != 0 ? 5 : 0 in
  kind != 0 ? (
    let nscal = (kind == 1 || kind == 4) ? 2 : (kind == 5 ? 3 : 0) in
    let bhdr = (1 + nscal) * 8 in
    nb < bhdr ? 2 :
    let n = rd64le(gin, 0) in
    u_gt(n, 65536) != 0 ? 3 :
    nb != bhdr + n * 8 ? 2 :
    let a0 = (kind == 1 || kind == 4 || kind == 5) ? rd64le(gin, 8) : 0 in
    let a1 = kind == 5 ? rd64le(gin, 16) : 0 in
    let c = (kind == 1 || kind == 4) ? rd64le(gin, 16) : (kind == 5 ? rd64le(gin, 24) : 0) in
    let _0 = wr64le(ctx, 0, gin + bhdr) in
    let _1 = wr64le(ctx + (_0 & 0), 8, n) in
    let _2 = wr64le(ctx + (_1 & 0), 16, a0) in
    let _3 = wr64le(ctx + (_2 & 0), 24, a1) in
    let _4 = wr64le(ctx + (_3 & 0), 32, c) in
    let _5 = wr64le(ctx + (_4 & 0), 40, kind) in
    let _6 = wr64le(ctx + (_5 & 0), 48, 0) in
    let _7 = iterate(fold_step, n, ctx + (_6 & 0)) in
    rd64le(ctx + (_7 & 0), 48) != 0 ? 3 :
    kind == 5 ? (let _w = wr_2i64_le(out, rd64le(ctx, 16), rd64le(ctx, 24)) in _w & 0) :
    (let _w = wr_i64_le(out, rd64le(ctx, 16)) in _w & 0)
  ) :
  (c_streq(box, op, (sbase + 224)) != 0 || c_streq(box, op, (sbase + 240)) != 0) ? (
    nb != 24 ? 2 :
    let is_s32 = c_streq(box, op, (sbase + 224)) in
    let cur = rd64le(gin, 0) in
    let n = rd64le(gin, 8) in
    let k = rd64le(gin, 16) in
    let lo = is_s32 != 0 ? (0 - 2147483648) : (0 - 9007199254740991) in
    let hi = is_s32 != 0 ? 2147483647 : 9007199254740991 in
    (cur < lo || cur > hi || n < 0 || n > 65536) ? 3 :
    let _0 = wr64le(ctx, 0, cur) in
    let _1 = wr64le(ctx + (_0 & 0), 8, k) in
    let _2 = wr64le(ctx + (_1 & 0), 16, lo) in
    let _3 = wr64le(ctx + (_2 & 0), 24, hi) in
    let _4 = wr64le(ctx + (_3 & 0), 32, 0) in
    let _5 = iterate(bump_step, n, ctx + (_4 & 0)) in
    rd64le(ctx + (_5 & 0), 32) != 0 ? 3 :
    (let _w = wr_i64_le(out, rd64le(ctx, 0)) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 264)) != 0 ? (
    nb != 24 ? 2 :
    let seed = rd64le(gin, 0) & 4294967295 in
    let modn = rd64le(gin, 8) & 4294967295 in
    let steps = rd64le(gin, 16) in
    (modn == 0 || steps < 1 || steps > 100000) ? 3 :
    let _0 = wr64le(ctx, 0, seed) in
    let _1 = wr64le(ctx + (_0 & 0), 8, modn) in
    let _2 = wr64le(ctx + (_1 & 0), 16, 0) in
    let _3 = iterate(lcg_iter, steps, ctx + (_2 & 0)) in
    (let _w = wr_i64_le(out, rd64le(ctx + (_3 & 0), 16)) in _w & 0)
  ) :
  (let _w = fx_write(2, (sbase + 112), 13) in 2 + (_w & 0));
