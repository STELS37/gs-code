// Pure-GS zero-libc port of phase83/native_language_model_core_harness.c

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
fn s_ckpt(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 99) + buf_set_byte(m, 1041, 107) + buf_set_byte(m, 1042, 112) + buf_set_byte(m, 1043, 116) + buf_set_byte(m, 1044, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_step(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 115) + buf_set_byte(m, 1049, 116) + buf_set_byte(m, 1050, 101) + buf_set_byte(m, 1051, 112) + buf_set_byte(m, 1052, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_am(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 97) + buf_set_byte(m, 1057, 114) + buf_set_byte(m, 1058, 103) + buf_set_byte(m, 1059, 109) + buf_set_byte(m, 1060, 97) + buf_set_byte(m, 1061, 120) + buf_set_byte(m, 1062, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 69) + buf_set_byte(m, 1065, 82) + buf_set_byte(m, 1066, 82) + buf_set_byte(m, 1067, 10) + buf_set_byte(m, 1068, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 83) + buf_set_byte(m, 1073, 69) + buf_set_byte(m, 1074, 76) + buf_set_byte(m, 1075, 70) + buf_set_byte(m, 1076, 84) + buf_set_byte(m, 1077, 69) + buf_set_byte(m, 1078, 83) + buf_set_byte(m, 1079, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 95) + buf_set_byte(m, 1081, 80) + buf_set_byte(m, 1082, 65) + buf_set_byte(m, 1083, 83) + buf_set_byte(m, 1084, 83) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 56) + buf_set_byte(m, 1087, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1088, 56) + buf_set_byte(m, 1089, 10) + buf_set_byte(m, 1090, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_c_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 98) + buf_set_byte(m, 1097, 121) + buf_set_byte(m, 1098, 116) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 115) + buf_set_byte(m, 1101, 61) + buf_set_byte(m, 1102, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_c_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 32) + buf_set_byte(m, 1105, 116) + buf_set_byte(m, 1106, 105) + buf_set_byte(m, 1107, 101) + buf_set_byte(m, 1108, 100) + buf_set_byte(m, 1109, 61) + buf_set_byte(m, 1110, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_c_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 104) + buf_set_byte(m, 1114, 101) + buf_set_byte(m, 1115, 97) + buf_set_byte(m, 1116, 100) + buf_set_byte(m, 1117, 95) + buf_set_byte(m, 1118, 100) + buf_set_byte(m, 1119, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 109) + buf_set_byte(m, 1121, 61) + buf_set_byte(m, 1122, 0)) & 0 in
  m + 1112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_s_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 111) + buf_set_byte(m, 1129, 107) + buf_set_byte(m, 1130, 61) + buf_set_byte(m, 1131, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_s_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 32) + buf_set_byte(m, 1137, 110) + buf_set_byte(m, 1138, 101) + buf_set_byte(m, 1139, 120) + buf_set_byte(m, 1140, 116) + buf_set_byte(m, 1141, 95) + buf_set_byte(m, 1142, 108) + buf_set_byte(m, 1143, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 110) + buf_set_byte(m, 1145, 61) + buf_set_byte(m, 1146, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_s_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 32) + buf_set_byte(m, 1153, 110) + buf_set_byte(m, 1154, 101) + buf_set_byte(m, 1155, 120) + buf_set_byte(m, 1156, 116) + buf_set_byte(m, 1157, 95) + buf_set_byte(m, 1158, 114) + buf_set_byte(m, 1159, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 118) + buf_set_byte(m, 1161, 61) + buf_set_byte(m, 1162, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_a_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 116) + buf_set_byte(m, 1169, 111) + buf_set_byte(m, 1170, 107) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 110) + buf_set_byte(m, 1173, 61) + buf_set_byte(m, 1174, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_a_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 32) + buf_set_byte(m, 1177, 115) + buf_set_byte(m, 1178, 99) + buf_set_byte(m, 1179, 111) + buf_set_byte(m, 1180, 114) + buf_set_byte(m, 1181, 101) + buf_set_byte(m, 1182, 61) + buf_set_byte(m, 1183, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 10) + buf_set_byte(m, 1185, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 85) + buf_set_byte(m, 1193, 83) + buf_set_byte(m, 1194, 65) + buf_set_byte(m, 1195, 71) + buf_set_byte(m, 1196, 69) + buf_set_byte(m, 1197, 58) + buf_set_byte(m, 1198, 32) + buf_set_byte(m, 1199, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 45) + buf_set_byte(m, 1201, 115) + buf_set_byte(m, 1202, 101) + buf_set_byte(m, 1203, 108) + buf_set_byte(m, 1204, 102) + buf_set_byte(m, 1205, 116) + buf_set_byte(m, 1206, 101) + buf_set_byte(m, 1207, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1208, 116) + buf_set_byte(m, 1209, 32) + buf_set_byte(m, 1210, 124) + buf_set_byte(m, 1211, 32) + buf_set_byte(m, 1212, 99) + buf_set_byte(m, 1213, 107) + buf_set_byte(m, 1214, 112) + buf_set_byte(m, 1215, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 1216, 32) + buf_set_byte(m, 1217, 60) + buf_set_byte(m, 1218, 104) + buf_set_byte(m, 1219, 62) + buf_set_byte(m, 1220, 32) + buf_set_byte(m, 1221, 60) + buf_set_byte(m, 1222, 105) + buf_set_byte(m, 1223, 62)) & 0 in
  let _z4 = (buf_set_byte(m, 1224, 32) + buf_set_byte(m, 1225, 60) + buf_set_byte(m, 1226, 76) + buf_set_byte(m, 1227, 62) + buf_set_byte(m, 1228, 32) + buf_set_byte(m, 1229, 60) + buf_set_byte(m, 1230, 81) + buf_set_byte(m, 1231, 62)) & 0 in
  let _z5 = (buf_set_byte(m, 1232, 32) + buf_set_byte(m, 1233, 60) + buf_set_byte(m, 1234, 75) + buf_set_byte(m, 1235, 62) + buf_set_byte(m, 1236, 32) + buf_set_byte(m, 1237, 60) + buf_set_byte(m, 1238, 86) + buf_set_byte(m, 1239, 62)) & 0 in
  let _z6 = (buf_set_byte(m, 1240, 32) + buf_set_byte(m, 1241, 60) + buf_set_byte(m, 1242, 84) + buf_set_byte(m, 1243, 62) + buf_set_byte(m, 1244, 32) + buf_set_byte(m, 1245, 60) + buf_set_byte(m, 1246, 116) + buf_set_byte(m, 1247, 105)) & 0 in
  let _z7 = (buf_set_byte(m, 1248, 101) + buf_set_byte(m, 1249, 100) + buf_set_byte(m, 1250, 62) + buf_set_byte(m, 1251, 32) + buf_set_byte(m, 1252, 124) + buf_set_byte(m, 1253, 32) + buf_set_byte(m, 1254, 115) + buf_set_byte(m, 1255, 116)) & 0 in
  let _z8 = (buf_set_byte(m, 1256, 101) + buf_set_byte(m, 1257, 112) + buf_set_byte(m, 1258, 32) + buf_set_byte(m, 1259, 60) + buf_set_byte(m, 1260, 86) + buf_set_byte(m, 1261, 62) + buf_set_byte(m, 1262, 32) + buf_set_byte(m, 1263, 60)) & 0 in
  let _z9 = (buf_set_byte(m, 1264, 109) + buf_set_byte(m, 1265, 97) + buf_set_byte(m, 1266, 120) + buf_set_byte(m, 1267, 95) + buf_set_byte(m, 1268, 115) + buf_set_byte(m, 1269, 101) + buf_set_byte(m, 1270, 113) + buf_set_byte(m, 1271, 62)) & 0 in
  let _z10 = (buf_set_byte(m, 1272, 32) + buf_set_byte(m, 1273, 60) + buf_set_byte(m, 1274, 99) + buf_set_byte(m, 1275, 117) + buf_set_byte(m, 1276, 114) + buf_set_byte(m, 1277, 95) + buf_set_byte(m, 1278, 108) + buf_set_byte(m, 1279, 101)) & 0 in
  let _z11 = (buf_set_byte(m, 1280, 110) + buf_set_byte(m, 1281, 62) + buf_set_byte(m, 1282, 32) + buf_set_byte(m, 1283, 60) + buf_set_byte(m, 1284, 97) + buf_set_byte(m, 1285, 100) + buf_set_byte(m, 1286, 100) + buf_set_byte(m, 1287, 62)) & 0 in
  let _z12 = (buf_set_byte(m, 1288, 32) + buf_set_byte(m, 1289, 60) + buf_set_byte(m, 1290, 99) + buf_set_byte(m, 1291, 117) + buf_set_byte(m, 1292, 114) + buf_set_byte(m, 1293, 95) + buf_set_byte(m, 1294, 114) + buf_set_byte(m, 1295, 101)) & 0 in
  let _z13 = (buf_set_byte(m, 1296, 118) + buf_set_byte(m, 1297, 62) + buf_set_byte(m, 1298, 32) + buf_set_byte(m, 1299, 124) + buf_set_byte(m, 1300, 32) + buf_set_byte(m, 1301, 97) + buf_set_byte(m, 1302, 114) + buf_set_byte(m, 1303, 103)) & 0 in
  let _z14 = (buf_set_byte(m, 1304, 109) + buf_set_byte(m, 1305, 97) + buf_set_byte(m, 1306, 120) + buf_set_byte(m, 1307, 32) + buf_set_byte(m, 1308, 60) + buf_set_byte(m, 1309, 115) + buf_set_byte(m, 1310, 99) + buf_set_byte(m, 1311, 111)) & 0 in
  let _z15 = (buf_set_byte(m, 1312, 114) + buf_set_byte(m, 1313, 101) + buf_set_byte(m, 1314, 115) + buf_set_byte(m, 1315, 46) + buf_set_byte(m, 1316, 46) + buf_set_byte(m, 1317, 46) + buf_set_byte(m, 1318, 62) + buf_set_byte(m, 1319, 10)) & 0 in
  let _z16 = (buf_set_byte(m, 1320, 0)) & 0 in
  m + 1192 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13 + _z14 + _z15 + _z16) & 0);


fn ckpt_bytes(h:int, inter:int, L:int, Q:int, K:int, V:int, T:int, tied:int) -> int =
  let d = h / Q in
  let k = K * d in
  let per_layer = h + (h * h) + (2 * k * h) + (h * h) + h + (3 * inter * h) in
  let fields = (V * h) + (L * per_layer) + h + (T * d) + (tied != 0 ? 0 : (V * h)) in
  28 + fields * 4;

effect(mmap)
fn argmax_step(box:int, i:int) -> int =
  let failed = rd64le(box, 32) in
  failed != 0 ? box :
  let av = rd64le(box, 40) in
  let tmp_o = rd64le(box, 48) in
  let pbox = rd64le(box, 56) in
  let ok = parse_i64(pbox, cli_argv_ptr(i + 2) + (av & 0), tmp_o) in
  ok == 0 ? (let _ = wr64le(box, 32, 1) in box + (_ & 0)) :
  let v = rd64le(tmp_o, 0) in
  let best_v = rd64le(box, 16) in
  (i == 0 || v > best_v) ?
    (let _ = wr64le(box, 16, v) + wr64le(box, 24, i) in box + (_ & 0)) : box;

effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let tmp = m + 128 in
  let o = m + 256 in
  let abox = m + 384 in
  let argc = cli_argc() in
  let av = 0 in
  (argc >= 2 && c_streq(box, argv_ptr(av, 1), s_st(m)) != 0) ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (argc == 10 && c_streq(box, argv_ptr(av, 1), s_ckpt(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(av, 2), o) in
     let k2 = parse_u64(box, argv_ptr(av, 3), o + 8) in
     let k3 = parse_u64(box, argv_ptr(av, 4), o + 16) in
     let k4 = parse_u64(box, argv_ptr(av, 5), o + 24) in
     let k5 = parse_u64(box, argv_ptr(av, 6), o + 32) in
     let k6 = parse_u64(box, argv_ptr(av, 7), o + 40) in
     let k7 = parse_u64(box, argv_ptr(av, 8), o + 48) in
     let k8 = parse_u64(box, argv_ptr(av, 9), o + 56) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0 || k7 == 0 || k8 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let h = rd64le(o, 0) in
     let Q = rd64le(o, 24) in
     let tied = rd64le(o, 56) in
     (Q == 0 || (h % Q) != 0 || u_gt(tied, 1) != 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let bytes = ckpt_bytes(h, rd64le(o, 8), rd64le(o, 16), Q, rd64le(o, 32), rd64le(o, 40), rd64le(o, 48), tied) in
     let _0 = wr_cstr(1, box, s_c_a(m)) + wr_u64(1, box, tmp, bytes) + wr_cstr(1, box, s_c_b(m)) + wr_u64(1, box, tmp, tied) in
     let _1 = wr_cstr(1, box, s_c_c(m)) + wr_u64(1, box, tmp, h / Q) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  (argc == 7 && c_streq(box, argv_ptr(av, 1), s_step(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(av, 2), o) in
     let k2 = parse_u64(box, argv_ptr(av, 3), o + 8) in
     let k3 = parse_u64(box, argv_ptr(av, 4), o + 16) in
     let k4 = parse_u64(box, argv_ptr(av, 5), o + 24) in
     let k5 = parse_u64(box, argv_ptr(av, 6), o + 32) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let max_seq = rd64le(o, 8) in
     let cur_len = rd64le(o, 16) in
     let add = rd64le(o, 24) in
     let cur_rev = rd64le(o, 32) in
     let ok = (add != 0 && u_le(cur_len + add, max_seq) != 0) ? 1 : 0 in
     let _0 = wr_cstr(1, box, s_s_a(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_s_b(m)) + wr_u64(1, box, tmp, ok != 0 ? cur_len + add : cur_len) in
     let _1 = wr_cstr(1, box, s_s_c(m)) + wr_u64(1, box, tmp, ok != 0 ? cur_rev + 1 : cur_rev) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + ((_0 + _1) & 0)) :
  (argc >= 3 && c_streq(box, argv_ptr(av, 1), s_am(m)) != 0) ?
    (let _0 = wr64le(abox, 16, 0) + wr64le(abox, 24, 0) + wr64le(abox, 32, 0) + wr64le(abox, 40, av) + wr64le(abox, 48, o) + wr64le(abox, 56, box) in
     let _1 = iterate(argmax_step, argc - 2, abox + (_0 & 0)) in
     rd64le(abox + (_1 & 0), 32) != 0 ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let best_i = rd64le(abox + (_1 & 0), 24) in
     let best_v = rd64le(abox + (_1 & 0), 16) in
     (let _2 = wr_cstr(1, box, s_a_a(m)) + wr_u64(1, box, tmp, best_i) + wr_cstr(1, box, s_a_b(m)) + wr_i64(1, box, tmp, best_v) + wr_cstr(1, box, s_nl(m)) in 0 + (_2 & 0))) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
