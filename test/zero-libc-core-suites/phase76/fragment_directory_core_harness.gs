// Pure-GS zero-libc port of phase76/fragment_directory_core_harness.c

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
fn s_plan(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 112) + buf_set_byte(m, 1041, 108) + buf_set_byte(m, 1042, 97) + buf_set_byte(m, 1043, 110) + buf_set_byte(m, 1044, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_delta(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 100) + buf_set_byte(m, 1049, 101) + buf_set_byte(m, 1050, 108) + buf_set_byte(m, 1051, 116) + buf_set_byte(m, 1052, 97) + buf_set_byte(m, 1053, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 69) + buf_set_byte(m, 1057, 82) + buf_set_byte(m, 1058, 82) + buf_set_byte(m, 1059, 10) + buf_set_byte(m, 1060, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 83) + buf_set_byte(m, 1065, 69) + buf_set_byte(m, 1066, 76) + buf_set_byte(m, 1067, 70) + buf_set_byte(m, 1068, 84) + buf_set_byte(m, 1069, 69) + buf_set_byte(m, 1070, 83) + buf_set_byte(m, 1071, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 95) + buf_set_byte(m, 1073, 80) + buf_set_byte(m, 1074, 65) + buf_set_byte(m, 1075, 83) + buf_set_byte(m, 1076, 83) + buf_set_byte(m, 1077, 32) + buf_set_byte(m, 1078, 56) + buf_set_byte(m, 1079, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1080, 56) + buf_set_byte(m, 1081, 10) + buf_set_byte(m, 1082, 0)) & 0 in
  m + 1064 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_p_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 112) + buf_set_byte(m, 1089, 97) + buf_set_byte(m, 1090, 103) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 115) + buf_set_byte(m, 1093, 61) + buf_set_byte(m, 1094, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_p_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 32) + buf_set_byte(m, 1097, 99) + buf_set_byte(m, 1098, 104) + buf_set_byte(m, 1099, 117) + buf_set_byte(m, 1100, 110) + buf_set_byte(m, 1101, 107) + buf_set_byte(m, 1102, 115) + buf_set_byte(m, 1103, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1104, 0)) & 0 in
  m + 1096 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_p_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 98) + buf_set_byte(m, 1114, 117) + buf_set_byte(m, 1115, 99) + buf_set_byte(m, 1116, 107) + buf_set_byte(m, 1117, 101) + buf_set_byte(m, 1118, 116) + buf_set_byte(m, 1119, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 0)) & 0 in
  m + 1112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_p_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 32) + buf_set_byte(m, 1129, 107) + buf_set_byte(m, 1130, 101) + buf_set_byte(m, 1131, 121) + buf_set_byte(m, 1132, 61) + buf_set_byte(m, 1133, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_d_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 114) + buf_set_byte(m, 1137, 101) + buf_set_byte(m, 1138, 117) + buf_set_byte(m, 1139, 115) + buf_set_byte(m, 1140, 101) + buf_set_byte(m, 1141, 100) + buf_set_byte(m, 1142, 61) + buf_set_byte(m, 1143, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_d_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 32) + buf_set_byte(m, 1145, 99) + buf_set_byte(m, 1146, 104) + buf_set_byte(m, 1147, 97) + buf_set_byte(m, 1148, 110) + buf_set_byte(m, 1149, 103) + buf_set_byte(m, 1150, 101) + buf_set_byte(m, 1151, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1152, 61) + buf_set_byte(m, 1153, 0)) & 0 in
  m + 1144 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_d_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 32) + buf_set_byte(m, 1161, 110) + buf_set_byte(m, 1162, 101) + buf_set_byte(m, 1163, 119) + buf_set_byte(m, 1164, 95) + buf_set_byte(m, 1165, 112) + buf_set_byte(m, 1166, 97) + buf_set_byte(m, 1167, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 101) + buf_set_byte(m, 1169, 115) + buf_set_byte(m, 1170, 61) + buf_set_byte(m, 1171, 0)) & 0 in
  m + 1160 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_d_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 32) + buf_set_byte(m, 1177, 105) + buf_set_byte(m, 1178, 109) + buf_set_byte(m, 1179, 109) + buf_set_byte(m, 1180, 117) + buf_set_byte(m, 1181, 116) + buf_set_byte(m, 1182, 97) + buf_set_byte(m, 1183, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 1184, 108) + buf_set_byte(m, 1185, 101) + buf_set_byte(m, 1186, 61) + buf_set_byte(m, 1187, 49) + buf_set_byte(m, 1188, 10) + buf_set_byte(m, 1189, 0)) & 0 in
  m + 1176 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 85) + buf_set_byte(m, 1193, 83) + buf_set_byte(m, 1194, 65) + buf_set_byte(m, 1195, 71) + buf_set_byte(m, 1196, 69) + buf_set_byte(m, 1197, 58) + buf_set_byte(m, 1198, 32) + buf_set_byte(m, 1199, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 45) + buf_set_byte(m, 1201, 115) + buf_set_byte(m, 1202, 101) + buf_set_byte(m, 1203, 108) + buf_set_byte(m, 1204, 102) + buf_set_byte(m, 1205, 116) + buf_set_byte(m, 1206, 101) + buf_set_byte(m, 1207, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1208, 116) + buf_set_byte(m, 1209, 32) + buf_set_byte(m, 1210, 124) + buf_set_byte(m, 1211, 32) + buf_set_byte(m, 1212, 112) + buf_set_byte(m, 1213, 108) + buf_set_byte(m, 1214, 97) + buf_set_byte(m, 1215, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1216, 32) + buf_set_byte(m, 1217, 60) + buf_set_byte(m, 1218, 114) + buf_set_byte(m, 1219, 101) + buf_set_byte(m, 1220, 99) + buf_set_byte(m, 1221, 111) + buf_set_byte(m, 1222, 114) + buf_set_byte(m, 1223, 100)) & 0 in
  let _z4 = (buf_set_byte(m, 1224, 115) + buf_set_byte(m, 1225, 62) + buf_set_byte(m, 1226, 32) + buf_set_byte(m, 1227, 60) + buf_set_byte(m, 1228, 112) + buf_set_byte(m, 1229, 101) + buf_set_byte(m, 1230, 114) + buf_set_byte(m, 1231, 95)) & 0 in
  let _z5 = (buf_set_byte(m, 1232, 112) + buf_set_byte(m, 1233, 97) + buf_set_byte(m, 1234, 103) + buf_set_byte(m, 1235, 101) + buf_set_byte(m, 1236, 62) + buf_set_byte(m, 1237, 32) + buf_set_byte(m, 1238, 60) + buf_set_byte(m, 1239, 98)) & 0 in
  let _z6 = (buf_set_byte(m, 1240, 121) + buf_set_byte(m, 1241, 116) + buf_set_byte(m, 1242, 101) + buf_set_byte(m, 1243, 115) + buf_set_byte(m, 1244, 62) + buf_set_byte(m, 1245, 32) + buf_set_byte(m, 1246, 124) + buf_set_byte(m, 1247, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 1248, 100) + buf_set_byte(m, 1249, 101) + buf_set_byte(m, 1250, 108) + buf_set_byte(m, 1251, 116) + buf_set_byte(m, 1252, 97) + buf_set_byte(m, 1253, 32) + buf_set_byte(m, 1254, 60) + buf_set_byte(m, 1255, 116)) & 0 in
  let _z8 = (buf_set_byte(m, 1256, 111) + buf_set_byte(m, 1257, 116) + buf_set_byte(m, 1258, 97) + buf_set_byte(m, 1259, 108) + buf_set_byte(m, 1260, 62) + buf_set_byte(m, 1261, 32) + buf_set_byte(m, 1262, 60) + buf_set_byte(m, 1263, 99)) & 0 in
  let _z9 = (buf_set_byte(m, 1264, 104) + buf_set_byte(m, 1265, 97) + buf_set_byte(m, 1266, 110) + buf_set_byte(m, 1267, 103) + buf_set_byte(m, 1268, 101) + buf_set_byte(m, 1269, 100) + buf_set_byte(m, 1270, 62) + buf_set_byte(m, 1271, 10)) & 0 in
  let _z10 = (buf_set_byte(m, 1272, 0)) & 0 in
  m + 1192 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 10) + buf_set_byte(m, 1281, 0)) & 0 in
  m + 1280 + ((_z0) & 0);


fn fnv_byte(h:int, b:int) -> int = (h ^ (b & 255)) * 1099511628211;
fn fnv_u64(h0:int, x:int) -> int =
  let h1 = fnv_byte(h0, x) in
  let h2 = fnv_byte(h1, x >> 8) in
  let h3 = fnv_byte(h2, x >> 16) in
  let h4 = fnv_byte(h3, x >> 24) in
  let h5 = fnv_byte(h4, x >> 32) in
  let h6 = fnv_byte(h5, x >> 40) in
  let h7 = fnv_byte(h6, x >> 48) in
  fnv_byte(h7, x >> 56);

fn fnv1a_pair(a:int, b:int) -> int =
  let h0 = (0 - 3750763034362895579) in
  fnv_u64(fnv_u64(h0, a), b);

fn calc_ceil(n:int, d:int) -> int = (n == 0 || d == 0) ? 0 : ((n + d - 1) / d);

effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let argc = cli_argc() in
  let av = 0 in
  (argc >= 2 && c_streq(box, argv_ptr(av, 1), s_st(m)) != 0) ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (argc == 5 && c_streq(box, argv_ptr(av, 1), s_plan(m)) != 0) ?
    (let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let records = rd64le(o1, 0) in
     let pp = rd64le(o2, 0) in
     let bytes = rd64le(o3, 0) in
     pp == 0 ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let pages = calc_ceil(records, pp) in
     let chunks = calc_ceil(bytes, 4096) in
     let key = fnv1a_pair(records, bytes) in
     let bucket = key & 63 in
     let _0 = wr_cstr(1, box, s_p_a(m)) + wr_u64(1, box, tmp, pages) + wr_cstr(1, box, s_p_b(m)) + wr_u64(1, box, tmp, chunks) in
     let _1 = wr_cstr(1, box, s_p_c(m)) + wr_u64(1, box, tmp, bucket) + wr_cstr(1, box, s_p_d(m)) + wr_u64(1, box, tmp, key) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  (argc == 4 && c_streq(box, argv_ptr(av, 1), s_delta(m)) != 0) ?
    (let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     (ok1 == 0 || ok2 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let total = rd64le(o1, 0) in
     let chg = rd64le(o2, 0) in
     u_gt(chg, total) != 0 ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let _0 = wr_cstr(1, box, s_d_a(m)) + wr_u64(1, box, tmp, total - chg) + wr_cstr(1, box, s_d_b(m)) + wr_u64(1, box, tmp, chg) in
     let _1 = wr_cstr(1, box, s_d_c(m)) + wr_u64(1, box, tmp, calc_ceil(chg, 16)) + wr_cstr(1, box, s_d_d(m)) in
     0 + ((_0 + _1) & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
