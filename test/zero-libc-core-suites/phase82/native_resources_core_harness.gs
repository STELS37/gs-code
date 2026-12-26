// Pure-GS zero-libc port of phase82/native_resources_core_harness.c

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
  let _1 = iterate(strlen_step, 512, box + (_0 & 0)) in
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
  let _1 = iterate(streq_step, 512, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap)
fn copy_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let src = rd64le(box, 8) in
  let _ = buf_set_byte(dst, i, buf_byte(src, i)) in
  box + (_ & 0);

effect(mmap)
fn c_copy(box:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  (let _0 = wr64le(box, 0, dst) + wr64le(box, 8, src) in
   iterate(copy_step, n, box + (_0 & 0)) & 0);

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
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn lit_put(m:int, off:int, s:int, i:int) -> int = buf_set_byte(m, off + i, s);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 45) + buf_set_byte(m, 1025, 45) + buf_set_byte(m, 1026, 115) + buf_set_byte(m, 1027, 101) + buf_set_byte(m, 1028, 108) + buf_set_byte(m, 1029, 102) + buf_set_byte(m, 1030, 116) + buf_set_byte(m, 1031, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 115) + buf_set_byte(m, 1033, 116) + buf_set_byte(m, 1034, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_rec(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 114) + buf_set_byte(m, 1041, 101) + buf_set_byte(m, 1042, 99) + buf_set_byte(m, 1043, 108) + buf_set_byte(m, 1044, 97) + buf_set_byte(m, 1045, 105) + buf_set_byte(m, 1046, 109) + buf_set_byte(m, 1047, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 69) + buf_set_byte(m, 1049, 82) + buf_set_byte(m, 1050, 82) + buf_set_byte(m, 1051, 10) + buf_set_byte(m, 1052, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 83) + buf_set_byte(m, 1057, 69) + buf_set_byte(m, 1058, 76) + buf_set_byte(m, 1059, 70) + buf_set_byte(m, 1060, 84) + buf_set_byte(m, 1061, 69) + buf_set_byte(m, 1062, 83) + buf_set_byte(m, 1063, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 95) + buf_set_byte(m, 1065, 80) + buf_set_byte(m, 1066, 65) + buf_set_byte(m, 1067, 83) + buf_set_byte(m, 1068, 83) + buf_set_byte(m, 1069, 32) + buf_set_byte(m, 1070, 56) + buf_set_byte(m, 1071, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1072, 56) + buf_set_byte(m, 1073, 10) + buf_set_byte(m, 1074, 0)) & 0 in
  m + 1056 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 116) + buf_set_byte(m, 1081, 111) + buf_set_byte(m, 1082, 116) + buf_set_byte(m, 1083, 97) + buf_set_byte(m, 1084, 108) + buf_set_byte(m, 1085, 61) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 32) + buf_set_byte(m, 1089, 114) + buf_set_byte(m, 1090, 101) + buf_set_byte(m, 1091, 99) + buf_set_byte(m, 1092, 108) + buf_set_byte(m, 1093, 97) + buf_set_byte(m, 1094, 105) + buf_set_byte(m, 1095, 109)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 101) + buf_set_byte(m, 1097, 100) + buf_set_byte(m, 1098, 61) + buf_set_byte(m, 1099, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 32) + buf_set_byte(m, 1105, 111) + buf_set_byte(m, 1106, 118) + buf_set_byte(m, 1107, 101) + buf_set_byte(m, 1108, 114) + buf_set_byte(m, 1109, 61) + buf_set_byte(m, 1110, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 108) + buf_set_byte(m, 1114, 101) + buf_set_byte(m, 1115, 102) + buf_set_byte(m, 1116, 116) + buf_set_byte(m, 1117, 61) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_comma(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 44) + buf_set_byte(m, 1121, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 10) + buf_set_byte(m, 1129, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 85) + buf_set_byte(m, 1137, 83) + buf_set_byte(m, 1138, 65) + buf_set_byte(m, 1139, 71) + buf_set_byte(m, 1140, 69) + buf_set_byte(m, 1141, 58) + buf_set_byte(m, 1142, 32) + buf_set_byte(m, 1143, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 45) + buf_set_byte(m, 1145, 115) + buf_set_byte(m, 1146, 101) + buf_set_byte(m, 1147, 108) + buf_set_byte(m, 1148, 102) + buf_set_byte(m, 1149, 116) + buf_set_byte(m, 1150, 101) + buf_set_byte(m, 1151, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 116) + buf_set_byte(m, 1153, 32) + buf_set_byte(m, 1154, 124) + buf_set_byte(m, 1155, 32) + buf_set_byte(m, 1156, 114) + buf_set_byte(m, 1157, 101) + buf_set_byte(m, 1158, 99) + buf_set_byte(m, 1159, 108)) & 0 in
  let _z3 = (buf_set_byte(m, 1160, 97) + buf_set_byte(m, 1161, 105) + buf_set_byte(m, 1162, 109) + buf_set_byte(m, 1163, 32) + buf_set_byte(m, 1164, 60) + buf_set_byte(m, 1165, 98) + buf_set_byte(m, 1166, 117) + buf_set_byte(m, 1167, 100)) & 0 in
  let _z4 = (buf_set_byte(m, 1168, 103) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 116) + buf_set_byte(m, 1171, 62) + buf_set_byte(m, 1172, 32) + buf_set_byte(m, 1173, 60) + buf_set_byte(m, 1174, 112) + buf_set_byte(m, 1175, 105)) & 0 in
  let _z5 = (buf_set_byte(m, 1176, 110) + buf_set_byte(m, 1177, 110) + buf_set_byte(m, 1178, 101) + buf_set_byte(m, 1179, 100) + buf_set_byte(m, 1180, 62) + buf_set_byte(m, 1181, 32) + buf_set_byte(m, 1182, 60) + buf_set_byte(m, 1183, 105)) & 0 in
  let _z6 = (buf_set_byte(m, 1184, 100) + buf_set_byte(m, 1185, 120) + buf_set_byte(m, 1186, 62) + buf_set_byte(m, 1187, 32) + buf_set_byte(m, 1188, 60) + buf_set_byte(m, 1189, 112) + buf_set_byte(m, 1190, 97) + buf_set_byte(m, 1191, 99)) & 0 in
  let _z7 = (buf_set_byte(m, 1192, 107) + buf_set_byte(m, 1193, 62) + buf_set_byte(m, 1194, 32) + buf_set_byte(m, 1195, 60) + buf_set_byte(m, 1196, 114) + buf_set_byte(m, 1197, 101) + buf_set_byte(m, 1198, 115) + buf_set_byte(m, 1199, 62)) & 0 in
  let _z8 = (buf_set_byte(m, 1200, 32) + buf_set_byte(m, 1201, 60) + buf_set_byte(m, 1202, 101) + buf_set_byte(m, 1203, 118) + buf_set_byte(m, 1204, 62) + buf_set_byte(m, 1205, 10) + buf_set_byte(m, 1206, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);


fn umin(a:int, b:int) -> int = u_lt(a, b) != 0 ? a : b;

effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let o4 = m + 280 in
  let o5 = m + 288 in
  let o6 = m + 296 in
  let argc = cli_argc() in
  let av = 0 in
  (argc >= 2 && c_streq(box, argv_ptr(av, 1), s_st(m)) != 0) ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (argc == 8 && c_streq(box, argv_ptr(av, 1), s_rec(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(av, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(av, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(av, 6), o5) in
     let k6 = parse_u64(box, argv_ptr(av, 7), o6) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let budget = rd64le(o1, 0) in
     let pinned = rd64le(o2, 0) in
     let idx0 = rd64le(o3, 0) in
     let pack0 = rd64le(o4, 0) in
     let res0 = rd64le(o5, 0) in
     let ev0 = rd64le(o6, 0) in
     let total0 = pinned + idx0 + pack0 + res0 + ev0 in
     let need0 = u_gt(total0, budget) != 0 ? (total0 - budget) : 0 in
     let t1 = umin(idx0, need0) in
     let idx1 = idx0 - t1 in
     let need1 = need0 - t1 in
     let t2 = umin(pack0, need1) in
     let pack1 = pack0 - t2 in
     let need2 = need1 - t2 in
     let t3 = umin(res0, need2) in
     let res1 = res0 - t3 in
     let need3 = need2 - t3 in
     let t4 = umin(ev0, need3) in
     let ev1 = ev0 - t4 in
     let reclaimed = t1 + t2 + t3 + t4 in
     let total1 = pinned + idx1 + pack1 + res1 + ev1 in
     let over = u_gt(total1, budget) != 0 ? (total1 - budget) : 0 in
     let _0 = wr_cstr(1, box, s_a(m)) + wr_u64(1, box, tmp, total1) + wr_cstr(1, box, s_b(m)) + wr_u64(1, box, tmp, reclaimed) + wr_cstr(1, box, s_c(m)) + wr_u64(1, box, tmp, over) in
     let _1 = wr_cstr(1, box, s_d(m)) + wr_u64(1, box, tmp, idx1) + wr_cstr(1, box, s_comma(m)) + wr_u64(1, box, tmp, pack1) + wr_cstr(1, box, s_comma(m)) + wr_u64(1, box, tmp, res1) + wr_cstr(1, box, s_comma(m)) + wr_u64(1, box, tmp, ev1) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
