// Pure-GS zero-libc port of phase97_native_persistent_sequence_core_harness.c

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) + buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0 in
  let _1 = (buf_set_byte(b, off + 4, (v >> 32) & 255) + buf_set_byte(b, off + 5, (v >> 40) & 255) + buf_set_byte(b, off + 6, (v >> 48) & 255) + buf_set_byte(b, off + 7, (v >> 56) & 255)) & 0 in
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

fn u_mod10(v:int) -> int =
  v >= 0 ? (v % 10) :
  let q = (((v >> 1) & 9223372036854775807) / 5) in
  let r = v - q * 10 in
  r < 0 ? r + 10 : r;

fn u_div10(v:int) -> int =
  v >= 0 ? (v / 10) :
  let q = (((v >> 1) & 9223372036854775807) / 5) in
  let r = v - q * 10 in
  r < 0 ? q - 1 : q;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;

effect(mmap)
fn fmt_u64_step(box:int, i:int) -> int =
  let v = rd64le(box, 0) in
  v == 0 ? box :
  let pos = rd64le(box, 8) in
  let tmp = rd64le(box, 16) in
  let _0 = buf_set_byte(tmp, pos, 48 + u_mod10(v)) in
  let _1 = wr64le(box, 0, u_div10(v)) + wr64le(box, 8, pos + 1) in
  box + ((_0 + _1) & 0);

effect(mmap)
fn rev_copy_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let tmp = rd64le(box, 8) in
  let n = rd64le(box, 16) in
  let _ = buf_set_byte(dst, i, buf_byte(tmp, n - 1 - i)) in
  box + (_ & 0);

effect(mmap)
fn u64_to_str(box:int, dst:int, tmp:int, v:int) -> int =
  v == 0 ?
    (let _ = buf_set_byte(dst, 0, 48) + buf_set_byte(dst, 1, 0) in 1 + (_ & 0)) :
  (let _0 = wr64le(box, 0, v) + wr64le(box, 8, 0) + wr64le(box, 16, tmp) in
   let _1 = iterate(fmt_u64_step, 24, box + (_0 & 0)) in
   let n = rd64le(box + (_1 & 0), 8) in
   let _2 = wr64le(box, 0, dst) + wr64le(box, 8, tmp) + wr64le(box, 16, n) in
   let _3 = iterate(rev_copy_step, n, box + (_2 & 0)) in
   let _4 = buf_set_byte(dst, n, 0) in
   n + ((_3 + _4) & 0));

effect(mmap, write)
fn wr_u64(fd:int, box:int, tmp:int, v:int) -> int =
  let out = tmp + 32 in
  let n = u64_to_str(box, out, tmp, v) in
  fx_write(fd, out, n);

effect(mmap, write)
fn wr_i64(fd:int, box:int, tmp:int, v:int) -> int =
  v < 0 ?
    (let _1 = buf_set_byte(tmp + 63, 0, 45) in
     let _2 = fx_write(fd, tmp + 63, 1) in
     let _3 = wr_u64(fd, box, tmp, 0 - v) in
     (_1 + _2 + _3) & 0) :
  wr_u64(fd, box, tmp, v);

effect(mmap)
fn pu64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ?
    (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ?
    (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let d = c - 48 in
  let v = rd64le(box, 8) in
  let lim_q = 1844674407370955161 in
  let lim_r = 5 in
  (u_gt(v, lim_q) != 0 || (v == lim_q && d > lim_r)) ?
    (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, v * 10 + d) in box + (_ & 0));

effect(mmap)
fn parse_u64(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(pu64_step, 32, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let v = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, v) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn parse_i64(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = (c0 == 45 || c0 == 43) ? (p + 1) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  let ok = parse_u64(box, sp, out_p) in
  ok == 0 ? 0 :
  let u = rd64le(out_p, 0) in
  let max_pos = 9223372036854775807 in
  let max_neg = (0 - 9223372036854775807) - 1 in
  neg != 0 ?
    (u == max_neg ? 1 :
     u_gt(u, max_pos) != 0 ? 0 :
     (let _ = wr64le(out_p, 0, 0 - u) in 1 + (_ & 0))) :
  (u_gt(u, max_pos) != 0 ? 0 : 1);

effect(mmap)
fn pi64_wrap_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  let _ = wr64le(box, 8, v * 10 + (c - 48)) in
  box + (_ & 0);

effect(mmap)
fn parse_i64_wrap(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = neg != 0 ? (p + 1) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, sp) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(pi64_wrap_step, 32, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let u = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, neg != 0 ? (0 - u) : u) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn parse_i64_strict_noplus(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  c0 == 43 ? 0 :
  parse_i64(box, p, out_p);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn count_argc(av:int) -> int =
  argv_ptr(av, 0) == 0 ? 0 :
  argv_ptr(av, 1) == 0 ? 1 :
  argv_ptr(av, 2) == 0 ? 2 :
  argv_ptr(av, 3) == 0 ? 3 :
  argv_ptr(av, 4) == 0 ? 4 :
  argv_ptr(av, 5) == 0 ? 5 :
  argv_ptr(av, 6) == 0 ? 6 :
  argv_ptr(av, 7) == 0 ? 7 :
  argv_ptr(av, 8) == 0 ? 8 : 9;

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 45) + buf_set_byte(m, 1025, 45) + buf_set_byte(m, 1026, 115) + buf_set_byte(m, 1027, 101) + buf_set_byte(m, 1028, 108) + buf_set_byte(m, 1029, 102) + buf_set_byte(m, 1030, 116) + buf_set_byte(m, 1031, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 115) + buf_set_byte(m, 1033, 116) + buf_set_byte(m, 1034, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_edge(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 101) + buf_set_byte(m, 1041, 100) + buf_set_byte(m, 1042, 103) + buf_set_byte(m, 1043, 101) + buf_set_byte(m, 1044, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_sharing(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 115) + buf_set_byte(m, 1049, 104) + buf_set_byte(m, 1050, 97) + buf_set_byte(m, 1051, 114) + buf_set_byte(m, 1052, 105) + buf_set_byte(m, 1053, 110) + buf_set_byte(m, 1054, 103) + buf_set_byte(m, 1055, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_bound(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 98) + buf_set_byte(m, 1057, 111) + buf_set_byte(m, 1058, 117) + buf_set_byte(m, 1059, 110) + buf_set_byte(m, 1060, 100) + buf_set_byte(m, 1061, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_safe(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 115) + buf_set_byte(m, 1065, 97) + buf_set_byte(m, 1066, 102) + buf_set_byte(m, 1067, 101) + buf_set_byte(m, 1068, 95) + buf_set_byte(m, 1069, 105) + buf_set_byte(m, 1070, 110) + buf_set_byte(m, 1071, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 0)) & 0 in
  m + 1064 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_splice(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 115) + buf_set_byte(m, 1081, 112) + buf_set_byte(m, 1082, 108) + buf_set_byte(m, 1083, 105) + buf_set_byte(m, 1084, 99) + buf_set_byte(m, 1085, 101) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 83) + buf_set_byte(m, 1089, 69) + buf_set_byte(m, 1090, 76) + buf_set_byte(m, 1091, 70) + buf_set_byte(m, 1092, 84) + buf_set_byte(m, 1093, 69) + buf_set_byte(m, 1094, 83) + buf_set_byte(m, 1095, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 95) + buf_set_byte(m, 1097, 80) + buf_set_byte(m, 1098, 65) + buf_set_byte(m, 1099, 83) + buf_set_byte(m, 1100, 83) + buf_set_byte(m, 1101, 32) + buf_set_byte(m, 1102, 56) + buf_set_byte(m, 1103, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 56) + buf_set_byte(m, 1105, 10) + buf_set_byte(m, 1106, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_edge(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 101) + buf_set_byte(m, 1113, 100) + buf_set_byte(m, 1114, 103) + buf_set_byte(m, 1115, 101) + buf_set_byte(m, 1116, 61) + buf_set_byte(m, 1117, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_k_copied(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 99) + buf_set_byte(m, 1121, 111) + buf_set_byte(m, 1122, 112) + buf_set_byte(m, 1123, 105) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 100) + buf_set_byte(m, 1126, 61) + buf_set_byte(m, 1127, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_k_reused(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 32) + buf_set_byte(m, 1129, 114) + buf_set_byte(m, 1130, 101) + buf_set_byte(m, 1131, 117) + buf_set_byte(m, 1132, 115) + buf_set_byte(m, 1133, 101) + buf_set_byte(m, 1134, 100) + buf_set_byte(m, 1135, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 0)) & 0 in
  m + 1128 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_idx(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 105) + buf_set_byte(m, 1145, 100) + buf_set_byte(m, 1146, 120) + buf_set_byte(m, 1147, 61) + buf_set_byte(m, 1148, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_k_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 111) + buf_set_byte(m, 1153, 107) + buf_set_byte(m, 1154, 61) + buf_set_byte(m, 1155, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_k_len(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 108) + buf_set_byte(m, 1161, 101) + buf_set_byte(m, 1162, 110) + buf_set_byte(m, 1163, 61) + buf_set_byte(m, 1164, 0)) & 0 in
  m + 1160 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 10) + buf_set_byte(m, 1169, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn bnd_step(box:int, i:int) -> int =
  let lo = rd64le(box, 0) in
  let hi = rd64le(box, 8) in
  u_lt(lo, hi) == 0 ? box :
  let seed = rd64le(box, 16) in
  let tgt = rd64le(box, 24) in
  let mid = lo + (((hi - lo) >> 1) & 9223372036854775807) in
  let val = seed + mid in
  val < tgt ? (let _ = wr64le(box, 0, mid + 1) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, mid) in box + (_ & 0));

effect(mmap)
fn ordered_bound(box:int, n:int, seed:int, tgt:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, n) + wr64le(box, 16, seed) + wr64le(box, 24, tgt) in
  let _1 = iterate(bnd_step, 65, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ac = count_argc(m) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 5 && c_streq(box, cmd, s_edge(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let n = rd64le(o1, 0) in
     let idx = rd64le(o2, 0) in
     let fr = rd64le(o3, 0) in
     (u_ge(idx, n) != 0 || u_gt(fr, 1) != 0) ? 2 :
     let res = fr != 0 ? (n - idx - 1) : idx in
     let _0 = wr_cstr(1, box, s_k_edge(m)) + wr_u64(1, box, tmp, res) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 5 && c_streq(box, cmd, s_sharing(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let n = rd64le(o1, 0) in
     let blk = rd64le(o2, 0) in
     let chg = rd64le(o3, 0) in
     (blk == 0 || u_gt(chg, 1) != 0) ? 2 :
     let copied = chg == 1 ? (u_le(blk, n) != 0 ? blk : n) : 0 in
     let _0 = wr_cstr(1, box, s_k_copied(m)) + wr_u64(1, box, tmp, copied) + wr_cstr(1, box, s_k_reused(m)) + wr_u64(1, box, tmp, n - copied) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 5 && c_streq(box, cmd, s_bound(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_strict_noplus(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_strict_noplus(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let n = rd64le(o1, 0) in
     let seed = rd64le(o2, 0) in
     let tgt = rd64le(o3, 0) in
     let idx = ordered_bound(m + 640, n, seed, tgt) in
     let _0 = wr_cstr(1, box, s_k_idx(m)) + wr_u64(1, box, tmp, idx) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 3 && c_streq(box, cmd, s_safe(m)) != 0 ?
    (let k1 = parse_i64_strict_noplus(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? 2 :
     let v = rd64le(o1, 0) in
     let lim = 9007199254740991 in
     let ok = (v >= (0 - lim) && v <= lim) ? 1 : 0 in
     let _0 = wr_cstr(1, box, s_k_ok(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + (_0 & 0)) :
  ac == 6 && c_streq(box, cmd, s_splice(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(m, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? 2 :
     let n = rd64le(o1, 0) in
     let at = rd64le(o2, 0) in
     let rem = rd64le(o3, 0) in
     let ins = rd64le(o4, 0) in
     (u_gt(at, n) != 0 || u_gt(rem, n - at) != 0) ? 2 :
     let _0 = wr_cstr(1, box, s_k_len(m)) + wr_u64(1, box, tmp, n - rem + ins) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
