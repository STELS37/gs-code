// Pure-GS zero-libc port of wave-76-80/native_machine_region/native_machine_region_core_harness.c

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
fn s_inv_type(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 69) + buf_set_byte(m, 1065, 82) + buf_set_byte(m, 1066, 82) + buf_set_byte(m, 1067, 61) + buf_set_byte(m, 1068, 105) + buf_set_byte(m, 1069, 110) + buf_set_byte(m, 1070, 118) + buf_set_byte(m, 1071, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 108) + buf_set_byte(m, 1073, 105) + buf_set_byte(m, 1074, 100) + buf_set_byte(m, 1075, 95) + buf_set_byte(m, 1076, 116) + buf_set_byte(m, 1077, 121) + buf_set_byte(m, 1078, 112) + buf_set_byte(m, 1079, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1080, 10) + buf_set_byte(m, 1081, 0)) & 0 in
  m + 1064 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_inv_arg(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 69) + buf_set_byte(m, 1089, 82) + buf_set_byte(m, 1090, 82) + buf_set_byte(m, 1091, 61) + buf_set_byte(m, 1092, 105) + buf_set_byte(m, 1093, 110) + buf_set_byte(m, 1094, 118) + buf_set_byte(m, 1095, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 108) + buf_set_byte(m, 1097, 105) + buf_set_byte(m, 1098, 100) + buf_set_byte(m, 1099, 95) + buf_set_byte(m, 1100, 97) + buf_set_byte(m, 1101, 114) + buf_set_byte(m, 1102, 103) + buf_set_byte(m, 1103, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_cnt_ovf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 69) + buf_set_byte(m, 1113, 82) + buf_set_byte(m, 1114, 82) + buf_set_byte(m, 1115, 61) + buf_set_byte(m, 1116, 99) + buf_set_byte(m, 1117, 111) + buf_set_byte(m, 1118, 117) + buf_set_byte(m, 1119, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 116) + buf_set_byte(m, 1121, 95) + buf_set_byte(m, 1122, 111) + buf_set_byte(m, 1123, 118) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 114) + buf_set_byte(m, 1126, 102) + buf_set_byte(m, 1127, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 111) + buf_set_byte(m, 1129, 119) + buf_set_byte(m, 1130, 10) + buf_set_byte(m, 1131, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_inv_sig(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 105) + buf_set_byte(m, 1141, 110) + buf_set_byte(m, 1142, 118) + buf_set_byte(m, 1143, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 108) + buf_set_byte(m, 1145, 105) + buf_set_byte(m, 1146, 100) + buf_set_byte(m, 1147, 95) + buf_set_byte(m, 1148, 115) + buf_set_byte(m, 1149, 105) + buf_set_byte(m, 1150, 103) + buf_set_byte(m, 1151, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_lane_ovf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 69) + buf_set_byte(m, 1161, 82) + buf_set_byte(m, 1162, 82) + buf_set_byte(m, 1163, 61) + buf_set_byte(m, 1164, 108) + buf_set_byte(m, 1165, 97) + buf_set_byte(m, 1166, 110) + buf_set_byte(m, 1167, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 95) + buf_set_byte(m, 1169, 111) + buf_set_byte(m, 1170, 118) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 114) + buf_set_byte(m, 1173, 102) + buf_set_byte(m, 1174, 108) + buf_set_byte(m, 1175, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 119) + buf_set_byte(m, 1177, 10) + buf_set_byte(m, 1178, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 69) + buf_set_byte(m, 1185, 82) + buf_set_byte(m, 1186, 82) + buf_set_byte(m, 1187, 61) + buf_set_byte(m, 1188, 117) + buf_set_byte(m, 1189, 110) + buf_set_byte(m, 1190, 107) + buf_set_byte(m, 1191, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 111) + buf_set_byte(m, 1193, 119) + buf_set_byte(m, 1194, 110) + buf_set_byte(m, 1195, 95) + buf_set_byte(m, 1196, 99) + buf_set_byte(m, 1197, 109) + buf_set_byte(m, 1198, 100) + buf_set_byte(m, 1199, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 45) + buf_set_byte(m, 1209, 45) + buf_set_byte(m, 1210, 115) + buf_set_byte(m, 1211, 101) + buf_set_byte(m, 1212, 108) + buf_set_byte(m, 1213, 102) + buf_set_byte(m, 1214, 116) + buf_set_byte(m, 1215, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1216, 115) + buf_set_byte(m, 1217, 116) + buf_set_byte(m, 1218, 0)) & 0 in
  m + 1208 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_gl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 103) + buf_set_byte(m, 1225, 117) + buf_set_byte(m, 1226, 97) + buf_set_byte(m, 1227, 114) + buf_set_byte(m, 1228, 100) + buf_set_byte(m, 1229, 95) + buf_set_byte(m, 1230, 108) + buf_set_byte(m, 1231, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1232, 121) + buf_set_byte(m, 1233, 111) + buf_set_byte(m, 1234, 117) + buf_set_byte(m, 1235, 116) + buf_set_byte(m, 1236, 0)) & 0 in
  m + 1224 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_al(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 97) + buf_set_byte(m, 1241, 98) + buf_set_byte(m, 1242, 105) + buf_set_byte(m, 1243, 95) + buf_set_byte(m, 1244, 108) + buf_set_byte(m, 1245, 97) + buf_set_byte(m, 1246, 110) + buf_set_byte(m, 1247, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1248, 115) + buf_set_byte(m, 1249, 0)) & 0 in
  m + 1240 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ints(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 105) + buf_set_byte(m, 1257, 110) + buf_set_byte(m, 1258, 116) + buf_set_byte(m, 1259, 115) + buf_set_byte(m, 1260, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_text(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 116) + buf_set_byte(m, 1265, 101) + buf_set_byte(m, 1266, 120) + buf_set_byte(m, 1267, 116) + buf_set_byte(m, 1268, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 83) + buf_set_byte(m, 1273, 69) + buf_set_byte(m, 1274, 76) + buf_set_byte(m, 1275, 70) + buf_set_byte(m, 1276, 84) + buf_set_byte(m, 1277, 69) + buf_set_byte(m, 1278, 83) + buf_set_byte(m, 1279, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 95) + buf_set_byte(m, 1281, 80) + buf_set_byte(m, 1282, 65) + buf_set_byte(m, 1283, 83) + buf_set_byte(m, 1284, 83) + buf_set_byte(m, 1285, 32) + buf_set_byte(m, 1286, 110) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1288, 116) + buf_set_byte(m, 1289, 105) + buf_set_byte(m, 1290, 118) + buf_set_byte(m, 1291, 101) + buf_set_byte(m, 1292, 95) + buf_set_byte(m, 1293, 109) + buf_set_byte(m, 1294, 97) + buf_set_byte(m, 1295, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1296, 104) + buf_set_byte(m, 1297, 105) + buf_set_byte(m, 1298, 110) + buf_set_byte(m, 1299, 101) + buf_set_byte(m, 1300, 95) + buf_set_byte(m, 1301, 114) + buf_set_byte(m, 1302, 101) + buf_set_byte(m, 1303, 103)) & 0 in
  let _z4 = (buf_set_byte(m, 1304, 105) + buf_set_byte(m, 1305, 111) + buf_set_byte(m, 1306, 110) + buf_set_byte(m, 1307, 61) + buf_set_byte(m, 1308, 56) + buf_set_byte(m, 1309, 47) + buf_set_byte(m, 1310, 56) + buf_set_byte(m, 1311, 10)) & 0 in
  let _z5 = (buf_set_byte(m, 1312, 0)) & 0 in
  m + 1272 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_gl_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1320, 79) + buf_set_byte(m, 1321, 75) + buf_set_byte(m, 1322, 32) + buf_set_byte(m, 1323, 103) + buf_set_byte(m, 1324, 117) + buf_set_byte(m, 1325, 97) + buf_set_byte(m, 1326, 114) + buf_set_byte(m, 1327, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1328, 95) + buf_set_byte(m, 1329, 108) + buf_set_byte(m, 1330, 97) + buf_set_byte(m, 1331, 121) + buf_set_byte(m, 1332, 111) + buf_set_byte(m, 1333, 117) + buf_set_byte(m, 1334, 116) + buf_set_byte(m, 1335, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1336, 98) + buf_set_byte(m, 1337, 121) + buf_set_byte(m, 1338, 116) + buf_set_byte(m, 1339, 101) + buf_set_byte(m, 1340, 115) + buf_set_byte(m, 1341, 61) + buf_set_byte(m, 1342, 0)) & 0 in
  m + 1320 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_gl_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 32) + buf_set_byte(m, 1345, 101) + buf_set_byte(m, 1346, 120) + buf_set_byte(m, 1347, 116) + buf_set_byte(m, 1348, 101) + buf_set_byte(m, 1349, 110) + buf_set_byte(m, 1350, 116) + buf_set_byte(m, 1351, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_gl_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 109) + buf_set_byte(m, 1362, 97) + buf_set_byte(m, 1363, 112) + buf_set_byte(m, 1364, 112) + buf_set_byte(m, 1365, 101) + buf_set_byte(m, 1366, 100) + buf_set_byte(m, 1367, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_gl_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 32) + buf_set_byte(m, 1377, 114) + buf_set_byte(m, 1378, 105) + buf_set_byte(m, 1379, 103) + buf_set_byte(m, 1380, 104) + buf_set_byte(m, 1381, 116) + buf_set_byte(m, 1382, 95) + buf_set_byte(m, 1383, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 102) + buf_set_byte(m, 1385, 102) + buf_set_byte(m, 1386, 61) + buf_set_byte(m, 1387, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_al_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 79) + buf_set_byte(m, 1393, 75) + buf_set_byte(m, 1394, 32) + buf_set_byte(m, 1395, 97) + buf_set_byte(m, 1396, 98) + buf_set_byte(m, 1397, 105) + buf_set_byte(m, 1398, 95) + buf_set_byte(m, 1399, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 97) + buf_set_byte(m, 1401, 110) + buf_set_byte(m, 1402, 101) + buf_set_byte(m, 1403, 115) + buf_set_byte(m, 1404, 32) + buf_set_byte(m, 1405, 108) + buf_set_byte(m, 1406, 97) + buf_set_byte(m, 1407, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1408, 101) + buf_set_byte(m, 1409, 115) + buf_set_byte(m, 1410, 61) + buf_set_byte(m, 1411, 0)) & 0 in
  m + 1392 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1416, 10) + buf_set_byte(m, 1417, 0)) & 0 in
  m + 1416 + ((_z0) & 0);


effect(mmap)
fn sig_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let lanes = rd64le(box, 8) in
  let add = (c == 73 || c == 84) ? 2 : (c == 105 || c == 98) ? 1 : 0 in
  add == 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let nl = lanes + add in
  nl > 6 ? (let _ = wr64le(box, 16, 3) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, nl) in box + (_ & 0));

effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let tmp = m + 128 in
  let out1 = m + 256 in
  let out2 = m + 264 in
  let argc = cli_argc() in
  let av = 0 in
  argc < 2 ? (let _ = wr_cstr(1, box, s_missing(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(av, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ? (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_gl(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let t = argv_ptr(av, 2) in
     let w = c_streq(box, t, s_ints(m)) != 0 ? 8 : (c_streq(box, t, s_text(m)) != 0 ? 2 : 0) in
     w == 0 ? (let _ = wr_cstr(1, box, s_inv_type(m)) in 1 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 3), out1) in
     let ok2 = parse_u64(box, argv_ptr(av, 4), out2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let count = rd64le(out1, 0) in
     let page = rd64le(out2, 0) in
     page == 0 ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     u_gt(count, 1000000) != 0 ? (let _ = wr_cstr(1, box, s_cnt_ovf(m)) in 1 + (_ & 0)) :
     let bytes = count * w in
     let extent = bytes == 0 ? 0 : (((bytes + page - 1) / page) * page) in
     let mapped = extent + 2 * page in
     let right_off = extent - bytes in
     let _0 = wr_cstr(1, box, s_gl_a(m)) + wr_u64(1, box, tmp, bytes) + wr_cstr(1, box, s_gl_b(m)) + wr_u64(1, box, tmp, extent) in
     let _1 = wr_cstr(1, box, s_gl_c(m)) + wr_u64(1, box, tmp, mapped) + wr_cstr(1, box, s_gl_d(m)) + wr_u64(1, box, tmp, right_off) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  c_streq(box, cmd, s_al(m)) != 0 ?
    (argc != 3 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(box, 0, argv_ptr(av, 2)) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
     let _1 = iterate(sig_step, 256, box + (_0 & 0)) in
     let st = rd64le(box + (_1 & 0), 16) in
     let lanes = rd64le(box + (_1 & 0), 8) in
     st == 2 ? (let _ = wr_cstr(1, box, s_inv_sig(m)) in 1 + (_ & 0)) :
     st == 3 ? (let _ = wr_cstr(1, box, s_lane_ovf(m)) in 1 + (_ & 0)) :
     (let _2 = wr_cstr(1, box, s_al_a(m)) + wr_u64(1, box, tmp, lanes) + wr_cstr(1, box, s_nl(m)) in 0 + (_2 & 0))) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
