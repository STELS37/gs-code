// Pure-GS zero-libc port of wave-76-80/native_language_prefix/native_language_prefix_core_harness.c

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
fn s_missing(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 69) + buf_set_byte(m, 1025, 82) + buf_set_byte(m, 1026, 82) + buf_set_byte(m, 1027, 61) + buf_set_byte(m, 1028, 109) + buf_set_byte(m, 1029, 105) + buf_set_byte(m, 1030, 115) + buf_set_byte(m, 1031, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 105) + buf_set_byte(m, 1033, 110) + buf_set_byte(m, 1034, 103) + buf_set_byte(m, 1035, 95) + buf_set_byte(m, 1036, 99) + buf_set_byte(m, 1037, 109) + buf_set_byte(m, 1038, 100) + buf_set_byte(m, 1039, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bad_argc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 69) + buf_set_byte(m, 1049, 82) + buf_set_byte(m, 1050, 82) + buf_set_byte(m, 1051, 61) + buf_set_byte(m, 1052, 98) + buf_set_byte(m, 1053, 97) + buf_set_byte(m, 1054, 100) + buf_set_byte(m, 1055, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1056, 97) + buf_set_byte(m, 1057, 114) + buf_set_byte(m, 1058, 103) + buf_set_byte(m, 1059, 99) + buf_set_byte(m, 1060, 10) + buf_set_byte(m, 1061, 0)) & 0 in
  m + 1048 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_inv_arg(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 69) + buf_set_byte(m, 1065, 82) + buf_set_byte(m, 1066, 82) + buf_set_byte(m, 1067, 61) + buf_set_byte(m, 1068, 105) + buf_set_byte(m, 1069, 110) + buf_set_byte(m, 1070, 118) + buf_set_byte(m, 1071, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 108) + buf_set_byte(m, 1073, 105) + buf_set_byte(m, 1074, 100) + buf_set_byte(m, 1075, 95) + buf_set_byte(m, 1076, 97) + buf_set_byte(m, 1077, 114) + buf_set_byte(m, 1078, 103) + buf_set_byte(m, 1079, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1080, 0)) & 0 in
  m + 1064 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_inv_len(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 69) + buf_set_byte(m, 1089, 82) + buf_set_byte(m, 1090, 82) + buf_set_byte(m, 1091, 61) + buf_set_byte(m, 1092, 105) + buf_set_byte(m, 1093, 110) + buf_set_byte(m, 1094, 118) + buf_set_byte(m, 1095, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 108) + buf_set_byte(m, 1097, 105) + buf_set_byte(m, 1098, 100) + buf_set_byte(m, 1099, 95) + buf_set_byte(m, 1100, 108) + buf_set_byte(m, 1101, 101) + buf_set_byte(m, 1102, 110) + buf_set_byte(m, 1103, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_inv_tok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 69) + buf_set_byte(m, 1113, 82) + buf_set_byte(m, 1114, 82) + buf_set_byte(m, 1115, 61) + buf_set_byte(m, 1116, 105) + buf_set_byte(m, 1117, 110) + buf_set_byte(m, 1118, 118) + buf_set_byte(m, 1119, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 108) + buf_set_byte(m, 1121, 105) + buf_set_byte(m, 1122, 100) + buf_set_byte(m, 1123, 95) + buf_set_byte(m, 1124, 116) + buf_set_byte(m, 1125, 111) + buf_set_byte(m, 1126, 107) + buf_set_byte(m, 1127, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 110) + buf_set_byte(m, 1129, 95) + buf_set_byte(m, 1130, 105) + buf_set_byte(m, 1131, 100) + buf_set_byte(m, 1132, 10) + buf_set_byte(m, 1133, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_inc_mod(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 105) + buf_set_byte(m, 1141, 110) + buf_set_byte(m, 1142, 99) + buf_set_byte(m, 1143, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 109) + buf_set_byte(m, 1145, 112) + buf_set_byte(m, 1146, 97) + buf_set_byte(m, 1147, 116) + buf_set_byte(m, 1148, 105) + buf_set_byte(m, 1149, 98) + buf_set_byte(m, 1150, 108) + buf_set_byte(m, 1151, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 95) + buf_set_byte(m, 1153, 109) + buf_set_byte(m, 1154, 111) + buf_set_byte(m, 1155, 100) + buf_set_byte(m, 1156, 101) + buf_set_byte(m, 1157, 108) + buf_set_byte(m, 1158, 10) + buf_set_byte(m, 1159, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 69) + buf_set_byte(m, 1161, 82) + buf_set_byte(m, 1162, 82) + buf_set_byte(m, 1163, 61) + buf_set_byte(m, 1164, 117) + buf_set_byte(m, 1165, 110) + buf_set_byte(m, 1166, 107) + buf_set_byte(m, 1167, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 111) + buf_set_byte(m, 1169, 119) + buf_set_byte(m, 1170, 110) + buf_set_byte(m, 1171, 95) + buf_set_byte(m, 1172, 99) + buf_set_byte(m, 1173, 109) + buf_set_byte(m, 1174, 100) + buf_set_byte(m, 1175, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 45) + buf_set_byte(m, 1185, 45) + buf_set_byte(m, 1186, 115) + buf_set_byte(m, 1187, 101) + buf_set_byte(m, 1188, 108) + buf_set_byte(m, 1189, 102) + buf_set_byte(m, 1190, 116) + buf_set_byte(m, 1191, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 115) + buf_set_byte(m, 1193, 116) + buf_set_byte(m, 1194, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_pm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 112) + buf_set_byte(m, 1201, 114) + buf_set_byte(m, 1202, 101) + buf_set_byte(m, 1203, 102) + buf_set_byte(m, 1204, 105) + buf_set_byte(m, 1205, 120) + buf_set_byte(m, 1206, 95) + buf_set_byte(m, 1207, 109)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 97) + buf_set_byte(m, 1209, 116) + buf_set_byte(m, 1210, 99) + buf_set_byte(m, 1211, 104) + buf_set_byte(m, 1212, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_vr(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 118) + buf_set_byte(m, 1217, 97) + buf_set_byte(m, 1218, 108) + buf_set_byte(m, 1219, 105) + buf_set_byte(m, 1220, 100) + buf_set_byte(m, 1221, 97) + buf_set_byte(m, 1222, 116) + buf_set_byte(m, 1223, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 95) + buf_set_byte(m, 1225, 114) + buf_set_byte(m, 1226, 101) + buf_set_byte(m, 1227, 113) + buf_set_byte(m, 1228, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_la(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 108) + buf_set_byte(m, 1233, 114) + buf_set_byte(m, 1234, 117) + buf_set_byte(m, 1235, 95) + buf_set_byte(m, 1236, 97) + buf_set_byte(m, 1237, 100) + buf_set_byte(m, 1238, 109) + buf_set_byte(m, 1239, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 116) + buf_set_byte(m, 1241, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 83) + buf_set_byte(m, 1249, 69) + buf_set_byte(m, 1250, 76) + buf_set_byte(m, 1251, 70) + buf_set_byte(m, 1252, 84) + buf_set_byte(m, 1253, 69) + buf_set_byte(m, 1254, 83) + buf_set_byte(m, 1255, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 95) + buf_set_byte(m, 1257, 80) + buf_set_byte(m, 1258, 65) + buf_set_byte(m, 1259, 83) + buf_set_byte(m, 1260, 83) + buf_set_byte(m, 1261, 32) + buf_set_byte(m, 1262, 110) + buf_set_byte(m, 1263, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1264, 116) + buf_set_byte(m, 1265, 105) + buf_set_byte(m, 1266, 118) + buf_set_byte(m, 1267, 101) + buf_set_byte(m, 1268, 95) + buf_set_byte(m, 1269, 108) + buf_set_byte(m, 1270, 97) + buf_set_byte(m, 1271, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1272, 103) + buf_set_byte(m, 1273, 117) + buf_set_byte(m, 1274, 97) + buf_set_byte(m, 1275, 103) + buf_set_byte(m, 1276, 101) + buf_set_byte(m, 1277, 95) + buf_set_byte(m, 1278, 112) + buf_set_byte(m, 1279, 114)) & 0 in
  let _z4 = (buf_set_byte(m, 1280, 101) + buf_set_byte(m, 1281, 102) + buf_set_byte(m, 1282, 105) + buf_set_byte(m, 1283, 120) + buf_set_byte(m, 1284, 61) + buf_set_byte(m, 1285, 56) + buf_set_byte(m, 1286, 47) + buf_set_byte(m, 1287, 56)) & 0 in
  let _z5 = (buf_set_byte(m, 1288, 10) + buf_set_byte(m, 1289, 0)) & 0 in
  m + 1248 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_pm_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 79) + buf_set_byte(m, 1297, 75) + buf_set_byte(m, 1298, 32) + buf_set_byte(m, 1299, 112) + buf_set_byte(m, 1300, 114) + buf_set_byte(m, 1301, 101) + buf_set_byte(m, 1302, 102) + buf_set_byte(m, 1303, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 120) + buf_set_byte(m, 1305, 95) + buf_set_byte(m, 1306, 109) + buf_set_byte(m, 1307, 97) + buf_set_byte(m, 1308, 116) + buf_set_byte(m, 1309, 99) + buf_set_byte(m, 1310, 104) + buf_set_byte(m, 1311, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 109) + buf_set_byte(m, 1313, 97) + buf_set_byte(m, 1314, 116) + buf_set_byte(m, 1315, 99) + buf_set_byte(m, 1316, 104) + buf_set_byte(m, 1317, 101) + buf_set_byte(m, 1318, 100) + buf_set_byte(m, 1319, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1320, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_pm_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 114) + buf_set_byte(m, 1330, 101) + buf_set_byte(m, 1331, 117) + buf_set_byte(m, 1332, 115) + buf_set_byte(m, 1333, 101) + buf_set_byte(m, 1334, 100) + buf_set_byte(m, 1335, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_pm_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 32) + buf_set_byte(m, 1345, 99) + buf_set_byte(m, 1346, 111) + buf_set_byte(m, 1347, 109) + buf_set_byte(m, 1348, 112) + buf_set_byte(m, 1349, 117) + buf_set_byte(m, 1350, 116) + buf_set_byte(m, 1351, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 100) + buf_set_byte(m, 1353, 61) + buf_set_byte(m, 1354, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_pm_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 101) + buf_set_byte(m, 1362, 120) + buf_set_byte(m, 1363, 97) + buf_set_byte(m, 1364, 99) + buf_set_byte(m, 1365, 116) + buf_set_byte(m, 1366, 95) + buf_set_byte(m, 1367, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 105) + buf_set_byte(m, 1369, 116) + buf_set_byte(m, 1370, 61) + buf_set_byte(m, 1371, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_vr_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 79) + buf_set_byte(m, 1377, 75) + buf_set_byte(m, 1378, 32) + buf_set_byte(m, 1379, 118) + buf_set_byte(m, 1380, 97) + buf_set_byte(m, 1381, 108) + buf_set_byte(m, 1382, 105) + buf_set_byte(m, 1383, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 97) + buf_set_byte(m, 1385, 116) + buf_set_byte(m, 1386, 101) + buf_set_byte(m, 1387, 95) + buf_set_byte(m, 1388, 114) + buf_set_byte(m, 1389, 101) + buf_set_byte(m, 1390, 113) + buf_set_byte(m, 1391, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 118) + buf_set_byte(m, 1393, 97) + buf_set_byte(m, 1394, 108) + buf_set_byte(m, 1395, 105) + buf_set_byte(m, 1396, 100) + buf_set_byte(m, 1397, 61) + buf_set_byte(m, 1398, 49) + buf_set_byte(m, 1399, 10)) & 0 in
  let _z3 = (buf_set_byte(m, 1400, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_la_dis(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 79) + buf_set_byte(m, 1409, 75) + buf_set_byte(m, 1410, 32) + buf_set_byte(m, 1411, 108) + buf_set_byte(m, 1412, 114) + buf_set_byte(m, 1413, 117) + buf_set_byte(m, 1414, 95) + buf_set_byte(m, 1415, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 100) + buf_set_byte(m, 1417, 109) + buf_set_byte(m, 1418, 105) + buf_set_byte(m, 1419, 116) + buf_set_byte(m, 1420, 32) + buf_set_byte(m, 1421, 101) + buf_set_byte(m, 1422, 110) + buf_set_byte(m, 1423, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1424, 114) + buf_set_byte(m, 1425, 105) + buf_set_byte(m, 1426, 101) + buf_set_byte(m, 1427, 115) + buf_set_byte(m, 1428, 61) + buf_set_byte(m, 1429, 48) + buf_set_byte(m, 1430, 32) + buf_set_byte(m, 1431, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 1432, 118) + buf_set_byte(m, 1433, 105) + buf_set_byte(m, 1434, 99) + buf_set_byte(m, 1435, 116) + buf_set_byte(m, 1436, 105) + buf_set_byte(m, 1437, 111) + buf_set_byte(m, 1438, 110) + buf_set_byte(m, 1439, 115)) & 0 in
  let _z4 = (buf_set_byte(m, 1440, 61) + buf_set_byte(m, 1441, 48) + buf_set_byte(m, 1442, 32) + buf_set_byte(m, 1443, 100) + buf_set_byte(m, 1444, 105) + buf_set_byte(m, 1445, 115) + buf_set_byte(m, 1446, 97) + buf_set_byte(m, 1447, 98)) & 0 in
  let _z5 = (buf_set_byte(m, 1448, 108) + buf_set_byte(m, 1449, 101) + buf_set_byte(m, 1450, 100) + buf_set_byte(m, 1451, 61) + buf_set_byte(m, 1452, 49) + buf_set_byte(m, 1453, 10) + buf_set_byte(m, 1454, 0)) & 0 in
  m + 1408 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_la_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 79) + buf_set_byte(m, 1457, 75) + buf_set_byte(m, 1458, 32) + buf_set_byte(m, 1459, 108) + buf_set_byte(m, 1460, 114) + buf_set_byte(m, 1461, 117) + buf_set_byte(m, 1462, 95) + buf_set_byte(m, 1463, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 100) + buf_set_byte(m, 1465, 109) + buf_set_byte(m, 1466, 105) + buf_set_byte(m, 1467, 116) + buf_set_byte(m, 1468, 32) + buf_set_byte(m, 1469, 101) + buf_set_byte(m, 1470, 110) + buf_set_byte(m, 1471, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1472, 114) + buf_set_byte(m, 1473, 105) + buf_set_byte(m, 1474, 101) + buf_set_byte(m, 1475, 115) + buf_set_byte(m, 1476, 61) + buf_set_byte(m, 1477, 0)) & 0 in
  m + 1456 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_la_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1480, 32) + buf_set_byte(m, 1481, 101) + buf_set_byte(m, 1482, 118) + buf_set_byte(m, 1483, 105) + buf_set_byte(m, 1484, 99) + buf_set_byte(m, 1485, 116) + buf_set_byte(m, 1486, 105) + buf_set_byte(m, 1487, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1488, 110) + buf_set_byte(m, 1489, 115) + buf_set_byte(m, 1490, 61) + buf_set_byte(m, 1491, 0)) & 0 in
  m + 1480 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_la_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1496, 32) + buf_set_byte(m, 1497, 100) + buf_set_byte(m, 1498, 105) + buf_set_byte(m, 1499, 115) + buf_set_byte(m, 1500, 97) + buf_set_byte(m, 1501, 98) + buf_set_byte(m, 1502, 108) + buf_set_byte(m, 1503, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1504, 100) + buf_set_byte(m, 1505, 61) + buf_set_byte(m, 1506, 48) + buf_set_byte(m, 1507, 10) + buf_set_byte(m, 1508, 0)) & 0 in
  m + 1496 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1512, 10) + buf_set_byte(m, 1513, 0)) & 0 in
  m + 1512 + ((_z0) & 0);


effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let argc = cli_argc() in
  let av = 0 in
  argc < 2 ? (let _ = wr_cstr(1, box, s_missing(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(av, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ? (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_pm(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let req_len = rd64le(o1, 0) in
     let matched = rd64le(o2, 0) in
     let exact = rd64le(o3, 0) in
     (req_len == 0 || u_gt(matched, req_len) != 0) ? (let _ = wr_cstr(1, box, s_inv_len(m)) in 1 + (_ & 0)) :
     let exact_hit = (exact != 0 && matched == req_len) ? 1 : 0 in
     let reused = exact_hit != 0 ? req_len : (matched == req_len ? matched - 1 : matched) in
     let computed = exact_hit != 0 ? 0 : (matched == req_len ? 1 : req_len - matched) in
     let _0 = wr_cstr(1, box, s_pm_a(m)) + wr_u64(1, box, tmp, matched) + wr_cstr(1, box, s_pm_b(m)) + wr_u64(1, box, tmp, reused) in
     let _1 = wr_cstr(1, box, s_pm_c(m)) + wr_u64(1, box, tmp, computed) + wr_cstr(1, box, s_pm_d(m)) + wr_u64(1, box, tmp, exact_hit) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  c_streq(box, cmd, s_vr(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     u_ge(rd64le(o1, 0), rd64le(o2, 0)) != 0 ? (let _ = wr_cstr(1, box, s_inv_tok(m)) in 1 + (_ & 0)) :
     rd64le(o3, 0) == 0 ? (let _ = wr_cstr(1, box, s_inc_mod(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_vr_ok(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_la(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let entries = rd64le(o1, 0) in
     let max_e = rd64le(o2, 0) in
     let cap = rd64le(o3, 0) in
     (cap == 0 || max_e == 0) ? (let _ = wr_cstr(1, box, s_la_dis(m)) in 0 + (_ & 0)) :
     let ev = u_gt(entries, max_e) != 0 ? entries - max_e : 0 in
     let kept = u_gt(entries, max_e) != 0 ? max_e : entries in
     (let _ = wr_cstr(1, box, s_la_a(m)) + wr_u64(1, box, tmp, kept) + wr_cstr(1, box, s_la_b(m)) + wr_u64(1, box, tmp, ev) + wr_cstr(1, box, s_la_c(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
