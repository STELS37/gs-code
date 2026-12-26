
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
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 117) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 120) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 95) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 114) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 101) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 103) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 105) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 111) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 110) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 115) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 95) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 99) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 111) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 114) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 101) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 95) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 104) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 97) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 114) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 110) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 101) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 115) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 115) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 46) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 101) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 108) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 102) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 32) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 45) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 45) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 115) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 101) in
  let _s42 = buf_set_byte(p + (_s41 & 0), 42, 108) in
  let _s43 = buf_set_byte(p + (_s42 & 0), 43, 102) in
  let _s44 = buf_set_byte(p + (_s43 & 0), 44, 116) in
  let _s45 = buf_set_byte(p + (_s44 & 0), 45, 101) in
  let _s46 = buf_set_byte(p + (_s45 & 0), 46, 115) in
  let _s47 = buf_set_byte(p + (_s46 & 0), 47, 116) in
  let _s48 = buf_set_byte(p + (_s47 & 0), 48, 32) in
  let _s49 = buf_set_byte(p + (_s48 & 0), 49, 124) in
  let _s50 = buf_set_byte(p + (_s49 & 0), 50, 32) in
  let _s51 = buf_set_byte(p + (_s50 & 0), 51, 45) in
  let _s52 = buf_set_byte(p + (_s51 & 0), 52, 45) in
  let _s53 = buf_set_byte(p + (_s52 & 0), 53, 111) in
  let _s54 = buf_set_byte(p + (_s53 & 0), 54, 112) in
  let _s55 = buf_set_byte(p + (_s54 & 0), 55, 32) in
  let _s56 = buf_set_byte(p + (_s55 & 0), 56, 60) in
  let _s57 = buf_set_byte(p + (_s56 & 0), 57, 110) in
  let _s58 = buf_set_byte(p + (_s57 & 0), 58, 97) in
  let _s59 = buf_set_byte(p + (_s58 & 0), 59, 109) in
  let _s60 = buf_set_byte(p + (_s59 & 0), 60, 101) in
  let _s61 = buf_set_byte(p + (_s60 & 0), 61, 62) in
  let _s62 = buf_set_byte(p + (_s61 & 0), 62, 10) in
  let _s63 = buf_set_byte(p + (_s62 & 0), 63, 0) in
  _s63 & 0;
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
effect(mmap) fn str_text_eq_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 113) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_text_neq_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 113) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_text_slice_eq_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 108) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 105) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 99) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 95) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 113) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_text_at_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_text_len_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 108) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_ints_get_u8_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 56) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_ints_get_u16_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 49) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 54) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_ints_get_u32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 51) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 50) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_ints_get_s32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 115) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 51) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 50) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_ints_put_u16_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 112) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 117) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 49) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 54) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_ints_swap_s32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 95) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 119) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 112) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 95) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 115) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 51) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 50) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_guarded_get_s32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 103) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 103) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 116) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 115) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 51) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 50) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_graph_child_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 103) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 104) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 95) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 104) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 108) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_mulberry32_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 109) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 98) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 114) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 121) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 51) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 50) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_op_flag_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_pass_msg_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_usage_init(base + 48 + (_i2 & 0)) in
  let _i4 = str_unk_op_init(base + 112 + (_i3 & 0)) in
  let _i5 = str_text_eq_init(base + 128 + (_i4 & 0)) in
  let _i6 = str_text_neq_init(base + 136 + (_i5 & 0)) in
  let _i7 = str_text_slice_eq_init(base + 152 + (_i6 & 0)) in
  let _i8 = str_text_at_init(base + 168 + (_i7 & 0)) in
  let _i9 = str_text_len_init(base + 176 + (_i8 & 0)) in
  let _i10 = str_ints_get_u8_init(base + 192 + (_i9 & 0)) in
  let _i11 = str_ints_get_u16_init(base + 208 + (_i10 & 0)) in
  let _i12 = str_ints_get_u32_init(base + 224 + (_i11 & 0)) in
  let _i13 = str_ints_get_s32_init(base + 240 + (_i12 & 0)) in
  let _i14 = str_ints_put_u16_init(base + 256 + (_i13 & 0)) in
  let _i15 = str_ints_swap_s32_init(base + 272 + (_i14 & 0)) in
  let _i16 = str_guarded_get_s32_init(base + 288 + (_i15 & 0)) in
  let _i17 = str_graph_child_init(base + 304 + (_i16 & 0)) in
  let _i18 = str_mulberry32_init(base + 320 + (_i17 & 0)) in
  _i18 & 0;

effect(mmap)
fn mem_eq_step(mc:int, i:int) -> int =
  rd64le(mc, 24) == 0 ? mc :
  buf_byte(rd64le(mc, 0), i) != buf_byte(rd64le(mc, 8), i) ?
    (let _0 = wr64le(mc, 24, 0) in mc + (_0 & 0)) : mc;

effect(mmap)
fn mem_eq_b(mc:int, a:int, b:int, n:int) -> int =
  n == 0 ? 1 :
  let _0 = wr64le(mc, 0, a) in
  let _1 = wr64le(mc + (_0 & 0), 8, b) in
  let _2 = wr64le(mc + (_1 & 0), 16, n) in
  let _3 = wr64le(mc + (_2 & 0), 24, 1) in
  let _4 = iterate(mem_eq_step, n, mc + (_3 & 0)) in
  rd64le(mc + (_4 & 0), 24);

effect(mmap)
fn mem_cp_step(mc:int, i:int) -> int =
  let _0 = buf_set_byte(rd64le(mc, 0), i, buf_byte(rd64le(mc, 8), i)) in
  mc + (_0 & 0);

effect(mmap)
fn mem_cp_b(mc:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _0 = wr64le(mc, 0, dst) in
  let _1 = wr64le(mc + (_0 & 0), 8, src) in
  let _2 = iterate(mem_cp_step, n, mc + (_1 & 0)) in
  _2 & 0;

// mulberry32: lc @ 4300: 0:state, 8:out
effect(mmap)
fn mul32_step(lc:int, i:int) -> int =
  let a = (rd64le(lc, 0) + 1831565813) & 4294967295 in
  let _0 = wr64le(lc, 0, a) in
  let t0 = ((a ^ (a >> 15)) * (1 | a)) & 4294967295 in
  let t1 = ((t0 + (((t0 ^ (t0 >> 7)) * (61 | t0)) & 4294967295)) ^ t0) & 4294967295 in
  let res = (t1 ^ (t1 >> 14)) & 4294967295 in
  let _1 = wr64le(lc + (_0 & 0), 8, res) in
  lc + (_1 & 0);

effect(mmap, write)
fn wr_i64_le(out:int, v:int) -> int =
  let _0 = wr64le(out, 0, v) in
  fx_write(1, out + (_0 & 0), 8);

effect(mmap, read, write)
fn main() -> int =
  let mem = sys_mmap_rw(1100000) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let out = sbase + 4160 in
  let rctx = sbase + 4224 in
  let mc = sbase + 4300 in
  let gin = sbase + 8192 in
  let gout = sbase + 540672 in
  let argc = count_argc(box) in
  (argc >= 2 && c_streq(box, argv_ptr(box, 1), (sbase + 0)) != 0) ? (let _w = fx_write(1, (sbase + 24), 18) in _w & 0) :
  (argc != 3 || c_streq(box, argv_ptr(box, 1), (sbase + 16)) == 0) ? (let _w = fx_write(2, (sbase + 48), 63) in 2 + (_w & 0)) :
  let op = argv_ptr(box, 2) in
  let nb = read_all_stdin(rctx, gin, 524288) in
  (c_streq(box, op, (sbase + 128)) != 0 || c_streq(box, op, (sbase + 136)) != 0) ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let l1 = rd64le(gin, 8) in
    (u_gt(l0, 1048576) != 0 || u_gt(l1, 1048576) != 0) ? 3 :
    nb != 16 + l0 * 2 + l1 * 2 ? 2 :
    let eq = (l0 == l1 && mem_eq_b(mc, gin + 16, gin + 16 + l0 * 2, l0 * 2) != 0) ? 1 : 0 in
    let v = c_streq(box, op, (sbase + 128)) != 0 ? eq : (1 - eq) in
    (let _w = wr_i64_le(out, v) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 152)) != 0 ? (
    nb < 24 ? 2 :
    let l0 = rd64le(gin, 0) in
    let l1 = rd64le(gin, 8) in
    let st0 = rd64le(gin, 16) in
    (u_gt(l0, 1048576) != 0 || u_gt(l1, 1048576) != 0) ? 3 :
    nb != 24 + l0 * 2 + l1 * 2 ? 2 :
    let st1 = st0 < 0 ? 0 : st0 in
    let st = u_gt(st1, l0) != 0 ? l0 : st1 in
    let slen = l0 - st in
    let eq = (slen == l1 && mem_eq_b(mc, gin + 24 + st * 2, gin + 24 + l0 * 2, slen * 2) != 0) ? 1 : 0 in
    (let _w = wr_i64_le(out, eq) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 168)) != 0 ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 16 + l0 * 2 ? 2 :
    (idx < 0 || u_ge(idx, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 1) in _w & 0) :
    (let _w = wr_i64_le(out, rd16le(gin + 16, idx * 2)) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 176)) != 0 ? (
    nb < 8 ? 2 :
    let l0 = rd64le(gin, 0) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 8 + l0 * 2 ? 2 :
    (let _w = wr_i64_le(out, l0) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 192)) != 0 ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 16 + l0 ? 2 :
    (idx < 0 || u_ge(idx, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 17) in _w & 0) :
    (let _w = wr_i64_le(out, buf_byte(gin + 16, idx)) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 208)) != 0 ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 16 + l0 * 2 ? 2 :
    (idx < 0 || u_ge(idx, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 17) in _w & 0) :
    (let _w = wr_i64_le(out, rd16le(gin + 16, idx * 2)) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 224)) != 0 ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 16 + l0 * 4 ? 2 :
    (idx < 0 || u_ge(idx, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 17) in _w & 0) :
    (let _w = wr_i64_le(out, rd32le(gin + 16, idx * 4) & 4294967295) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 240)) != 0 ? (
    nb < 16 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 16 + l0 * 4 ? 2 :
    (idx < 0 || u_ge(idx, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 17) in _w & 0) :
    (let _w = wr_i64_le(out, sext32(rd32le(gin + 16, idx * 4))) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 256)) != 0 ? (
    nb < 24 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    let val = rd64le(gin, 16) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 24 + l0 * 2 ? 2 :
    (idx < (0 - 10) || idx > 10 || val < (0 - 100) || val > 100000) ? 3 :
    let ob = l0 * 2 in
    ob > 524288 ? 3 :
    let _c = mem_cp_b(mc, gout, gin + 24, ob) in
    let inb = (idx >= 0 && u_lt(idx, l0) != 0) ? 1 : 0 in
    (inb != 0 && (val < 0 || val > 65535)) ? 3 :
    let _u = inb != 0 ? wr16le(gout + (_c & 0), idx * 2, val) : (_c & 0) in
    let _w = ob > 0 ? fx_write(1, gout + (_u & 0), ob) : 0 in
    _w & 0
  ) :
  c_streq(box, op, (sbase + 272)) != 0 ? (
    nb < 8 ? 2 :
    let l0 = rd64le(gin, 0) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 8 + l0 * 4 ? 2 :
    let ob = l0 * 4 in
    ob > 524288 ? 3 :
    let _c = mem_cp_b(mc, gout, gin + 8, ob) in
    let _u = l0 >= 2 ? (
      let o0 = rd32le(gin + 8, 0) in
      let o1 = rd32le(gin + 8, 4) in
      let _a = wr32le(gout + (_c & 0), 0, o1) in
      wr32le(gout + (_a & 0), 4, o0)
    ) : (_c & 0) in
    let _w = ob > 0 ? fx_write(1, gout + (_u & 0), ob) : 0 in
    _w & 0
  ) :
  c_streq(box, op, (sbase + 288)) != 0 ? (
    nb < 24 ? 2 :
    let l0 = rd64le(gin, 0) in
    let idx = rd64le(gin, 8) in
    let b = rd64le(gin, 16) in
    u_gt(l0, 1048576) != 0 ? 3 :
    nb != 24 + l0 * 4 ? 2 :
    (idx < (0 - 100) || idx > 100 || (b != 0 && b != 1) || idx < 0 || u_ge(idx, l0) != 0) ? 3 :
    b != 0 ? (let _w = wr_i64_le(out, sext32(rd32le(gin + 24, idx * 4))) in _w & 0) :
    (let _w = wr_i64_le(out, 0 - 1) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 304)) != 0 ? (
    nb < 32 ? 2 :
    let l0 = rd64le(gin, 0) in
    let l1 = rd64le(gin, 8) in
    let node = rd64le(gin, 16) in
    let idx = rd64le(gin, 24) in
    (u_gt(l0, 1048576) != 0 || u_gt(l1, 1048576) != 0) ? 3 :
    nb != 32 + l0 * 4 + l1 * 4 ? 2 :
    (node < 0 || idx < 0 || u_ge(node + 1, l0) != 0) ? (let _w = wr_i64_le(out, 0 - 1) in _w & 0) :
    let offs = gin + 32 in
    let eds = offs + l0 * 4 in
    let st = sext32(rd32le(offs, node * 4)) in
    let en = sext32(rd32le(offs, (node + 1) * 4)) in
    let pos = st + idx in
    (st < 0 || en < st || pos >= en || pos < 0 || u_ge(pos, l1) != 0) ? (let _w = wr_i64_le(out, 0 - 1) in _w & 0) :
    (let _w = wr_i64_le(out, sext32(rd32le(eds, pos * 4))) in _w & 0)
  ) :
  c_streq(box, op, (sbase + 320)) != 0 ? (
    nb != 16 ? 2 :
    let st = rd64le(gin, 0) & 4294967295 in
    let steps = rd64le(gin, 8) in
    (steps < 1 || steps > 100000) ? 3 :
    let _0 = wr64le(mc, 0, st) in
    let _1 = wr64le(mc + (_0 & 0), 8, 0) in
    let _2 = iterate(mul32_step, steps, mc + (_1 & 0)) in
    (let _w = wr_i64_le(out, rd64le(mc + (_2 & 0), 8)) in _w & 0)
  ) :
  (let _w = fx_write(2, (sbase + 112), 13) in 2 + (_w & 0));
