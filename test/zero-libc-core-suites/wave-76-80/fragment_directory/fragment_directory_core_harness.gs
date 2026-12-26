// Pure-GS zero-libc port of wave-76-80/fragment_directory/fragment_directory_core_harness.c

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
fn s_dirty_ovf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 69) + buf_set_byte(m, 1089, 82) + buf_set_byte(m, 1090, 82) + buf_set_byte(m, 1091, 61) + buf_set_byte(m, 1092, 100) + buf_set_byte(m, 1093, 105) + buf_set_byte(m, 1094, 114) + buf_set_byte(m, 1095, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 121) + buf_set_byte(m, 1097, 95) + buf_set_byte(m, 1098, 111) + buf_set_byte(m, 1099, 118) + buf_set_byte(m, 1100, 101) + buf_set_byte(m, 1101, 114) + buf_set_byte(m, 1102, 102) + buf_set_byte(m, 1103, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 111) + buf_set_byte(m, 1105, 119) + buf_set_byte(m, 1106, 10) + buf_set_byte(m, 1107, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_src_mm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 69) + buf_set_byte(m, 1113, 82) + buf_set_byte(m, 1114, 82) + buf_set_byte(m, 1115, 61) + buf_set_byte(m, 1116, 99) + buf_set_byte(m, 1117, 97) + buf_set_byte(m, 1118, 112) + buf_set_byte(m, 1119, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 117) + buf_set_byte(m, 1121, 114) + buf_set_byte(m, 1122, 101) + buf_set_byte(m, 1123, 100) + buf_set_byte(m, 1124, 95) + buf_set_byte(m, 1125, 115) + buf_set_byte(m, 1126, 111) + buf_set_byte(m, 1127, 117)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 114) + buf_set_byte(m, 1129, 99) + buf_set_byte(m, 1130, 101) + buf_set_byte(m, 1131, 95) + buf_set_byte(m, 1132, 109) + buf_set_byte(m, 1133, 105) + buf_set_byte(m, 1134, 115) + buf_set_byte(m, 1135, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 1136, 97) + buf_set_byte(m, 1137, 116) + buf_set_byte(m, 1138, 99) + buf_set_byte(m, 1139, 104) + buf_set_byte(m, 1140, 10) + buf_set_byte(m, 1141, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_dec_fail(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 69) + buf_set_byte(m, 1145, 82) + buf_set_byte(m, 1146, 82) + buf_set_byte(m, 1147, 61) + buf_set_byte(m, 1148, 100) + buf_set_byte(m, 1149, 101) + buf_set_byte(m, 1150, 99) + buf_set_byte(m, 1151, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1152, 109) + buf_set_byte(m, 1153, 112) + buf_set_byte(m, 1154, 114) + buf_set_byte(m, 1155, 101) + buf_set_byte(m, 1156, 115) + buf_set_byte(m, 1157, 115) + buf_set_byte(m, 1158, 105) + buf_set_byte(m, 1159, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 1160, 110) + buf_set_byte(m, 1161, 95) + buf_set_byte(m, 1162, 102) + buf_set_byte(m, 1163, 97) + buf_set_byte(m, 1164, 105) + buf_set_byte(m, 1165, 108) + buf_set_byte(m, 1166, 101) + buf_set_byte(m, 1167, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 1168, 10) + buf_set_byte(m, 1169, 0)) & 0 in
  m + 1144 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_fp_mm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 69) + buf_set_byte(m, 1177, 82) + buf_set_byte(m, 1178, 82) + buf_set_byte(m, 1179, 61) + buf_set_byte(m, 1180, 102) + buf_set_byte(m, 1181, 105) + buf_set_byte(m, 1182, 110) + buf_set_byte(m, 1183, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1184, 101) + buf_set_byte(m, 1185, 114) + buf_set_byte(m, 1186, 112) + buf_set_byte(m, 1187, 114) + buf_set_byte(m, 1188, 105) + buf_set_byte(m, 1189, 110) + buf_set_byte(m, 1190, 116) + buf_set_byte(m, 1191, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1192, 109) + buf_set_byte(m, 1193, 105) + buf_set_byte(m, 1194, 115) + buf_set_byte(m, 1195, 109) + buf_set_byte(m, 1196, 97) + buf_set_byte(m, 1197, 116) + buf_set_byte(m, 1198, 99) + buf_set_byte(m, 1199, 104)) & 0 in
  let _z3 = (buf_set_byte(m, 1200, 10) + buf_set_byte(m, 1201, 0)) & 0 in
  m + 1176 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 69) + buf_set_byte(m, 1209, 82) + buf_set_byte(m, 1210, 82) + buf_set_byte(m, 1211, 61) + buf_set_byte(m, 1212, 117) + buf_set_byte(m, 1213, 110) + buf_set_byte(m, 1214, 107) + buf_set_byte(m, 1215, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1216, 111) + buf_set_byte(m, 1217, 119) + buf_set_byte(m, 1218, 110) + buf_set_byte(m, 1219, 95) + buf_set_byte(m, 1220, 99) + buf_set_byte(m, 1221, 109) + buf_set_byte(m, 1222, 100) + buf_set_byte(m, 1223, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1224, 0)) & 0 in
  m + 1208 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 45) + buf_set_byte(m, 1233, 45) + buf_set_byte(m, 1234, 115) + buf_set_byte(m, 1235, 101) + buf_set_byte(m, 1236, 108) + buf_set_byte(m, 1237, 102) + buf_set_byte(m, 1238, 116) + buf_set_byte(m, 1239, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 115) + buf_set_byte(m, 1241, 116) + buf_set_byte(m, 1242, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ps(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 112) + buf_set_byte(m, 1249, 97) + buf_set_byte(m, 1250, 103) + buf_set_byte(m, 1251, 101) + buf_set_byte(m, 1252, 95) + buf_set_byte(m, 1253, 115) + buf_set_byte(m, 1254, 116) + buf_set_byte(m, 1255, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 116) + buf_set_byte(m, 1257, 115) + buf_set_byte(m, 1258, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_er(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 101) + buf_set_byte(m, 1265, 100) + buf_set_byte(m, 1266, 105) + buf_set_byte(m, 1267, 116) + buf_set_byte(m, 1268, 95) + buf_set_byte(m, 1269, 114) + buf_set_byte(m, 1270, 101) + buf_set_byte(m, 1271, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 115) + buf_set_byte(m, 1273, 101) + buf_set_byte(m, 1274, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_vs(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 118) + buf_set_byte(m, 1281, 101) + buf_set_byte(m, 1282, 114) + buf_set_byte(m, 1283, 105) + buf_set_byte(m, 1284, 102) + buf_set_byte(m, 1285, 121) + buf_set_byte(m, 1286, 95) + buf_set_byte(m, 1287, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 111) + buf_set_byte(m, 1289, 117) + buf_set_byte(m, 1290, 114) + buf_set_byte(m, 1291, 99) + buf_set_byte(m, 1292, 101) + buf_set_byte(m, 1293, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_vp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 118) + buf_set_byte(m, 1297, 101) + buf_set_byte(m, 1298, 114) + buf_set_byte(m, 1299, 105) + buf_set_byte(m, 1300, 102) + buf_set_byte(m, 1301, 121) + buf_set_byte(m, 1302, 95) + buf_set_byte(m, 1303, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 97) + buf_set_byte(m, 1305, 103) + buf_set_byte(m, 1306, 101) + buf_set_byte(m, 1307, 0)) & 0 in
  m + 1296 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 83) + buf_set_byte(m, 1313, 69) + buf_set_byte(m, 1314, 76) + buf_set_byte(m, 1315, 70) + buf_set_byte(m, 1316, 84) + buf_set_byte(m, 1317, 69) + buf_set_byte(m, 1318, 83) + buf_set_byte(m, 1319, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 95) + buf_set_byte(m, 1321, 80) + buf_set_byte(m, 1322, 65) + buf_set_byte(m, 1323, 83) + buf_set_byte(m, 1324, 83) + buf_set_byte(m, 1325, 32) + buf_set_byte(m, 1326, 102) + buf_set_byte(m, 1327, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1328, 97) + buf_set_byte(m, 1329, 103) + buf_set_byte(m, 1330, 109) + buf_set_byte(m, 1331, 101) + buf_set_byte(m, 1332, 110) + buf_set_byte(m, 1333, 116) + buf_set_byte(m, 1334, 95) + buf_set_byte(m, 1335, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 1336, 105) + buf_set_byte(m, 1337, 114) + buf_set_byte(m, 1338, 101) + buf_set_byte(m, 1339, 99) + buf_set_byte(m, 1340, 116) + buf_set_byte(m, 1341, 111) + buf_set_byte(m, 1342, 114) + buf_set_byte(m, 1343, 121)) & 0 in
  let _z4 = (buf_set_byte(m, 1344, 61) + buf_set_byte(m, 1345, 56) + buf_set_byte(m, 1346, 47) + buf_set_byte(m, 1347, 56) + buf_set_byte(m, 1348, 10) + buf_set_byte(m, 1349, 0)) & 0 in
  m + 1312 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_ps_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1352, 79) + buf_set_byte(m, 1353, 75) + buf_set_byte(m, 1354, 32) + buf_set_byte(m, 1355, 112) + buf_set_byte(m, 1356, 97) + buf_set_byte(m, 1357, 103) + buf_set_byte(m, 1358, 101) + buf_set_byte(m, 1359, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1360, 115) + buf_set_byte(m, 1361, 116) + buf_set_byte(m, 1362, 97) + buf_set_byte(m, 1363, 116) + buf_set_byte(m, 1364, 115) + buf_set_byte(m, 1365, 32) + buf_set_byte(m, 1366, 112) + buf_set_byte(m, 1367, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1368, 103) + buf_set_byte(m, 1369, 101) + buf_set_byte(m, 1370, 115) + buf_set_byte(m, 1371, 61) + buf_set_byte(m, 1372, 0)) & 0 in
  m + 1352 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_ps_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 32) + buf_set_byte(m, 1377, 114) + buf_set_byte(m, 1378, 101) + buf_set_byte(m, 1379, 117) + buf_set_byte(m, 1380, 115) + buf_set_byte(m, 1381, 101) + buf_set_byte(m, 1382, 100) + buf_set_byte(m, 1383, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ps_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 32) + buf_set_byte(m, 1393, 101) + buf_set_byte(m, 1394, 110) + buf_set_byte(m, 1395, 99) + buf_set_byte(m, 1396, 111) + buf_set_byte(m, 1397, 100) + buf_set_byte(m, 1398, 101) + buf_set_byte(m, 1399, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 61) + buf_set_byte(m, 1401, 0)) & 0 in
  m + 1392 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ps_d(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 32) + buf_set_byte(m, 1409, 114) + buf_set_byte(m, 1410, 111) + buf_set_byte(m, 1411, 117) + buf_set_byte(m, 1412, 116) + buf_set_byte(m, 1413, 101) + buf_set_byte(m, 1414, 95) + buf_set_byte(m, 1415, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 105) + buf_set_byte(m, 1417, 116) + buf_set_byte(m, 1418, 115) + buf_set_byte(m, 1419, 61) + buf_set_byte(m, 1420, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_er_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 79) + buf_set_byte(m, 1425, 75) + buf_set_byte(m, 1426, 32) + buf_set_byte(m, 1427, 101) + buf_set_byte(m, 1428, 100) + buf_set_byte(m, 1429, 105) + buf_set_byte(m, 1430, 116) + buf_set_byte(m, 1431, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 114) + buf_set_byte(m, 1433, 101) + buf_set_byte(m, 1434, 117) + buf_set_byte(m, 1435, 115) + buf_set_byte(m, 1436, 101) + buf_set_byte(m, 1437, 32) + buf_set_byte(m, 1438, 114) + buf_set_byte(m, 1439, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1440, 117) + buf_set_byte(m, 1441, 115) + buf_set_byte(m, 1442, 101) + buf_set_byte(m, 1443, 100) + buf_set_byte(m, 1444, 61) + buf_set_byte(m, 1445, 0)) & 0 in
  m + 1424 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_vs_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1448, 79) + buf_set_byte(m, 1449, 75) + buf_set_byte(m, 1450, 32) + buf_set_byte(m, 1451, 118) + buf_set_byte(m, 1452, 101) + buf_set_byte(m, 1453, 114) + buf_set_byte(m, 1454, 105) + buf_set_byte(m, 1455, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1456, 121) + buf_set_byte(m, 1457, 95) + buf_set_byte(m, 1458, 115) + buf_set_byte(m, 1459, 111) + buf_set_byte(m, 1460, 117) + buf_set_byte(m, 1461, 114) + buf_set_byte(m, 1462, 99) + buf_set_byte(m, 1463, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1464, 32) + buf_set_byte(m, 1465, 115) + buf_set_byte(m, 1466, 116) + buf_set_byte(m, 1467, 97) + buf_set_byte(m, 1468, 116) + buf_set_byte(m, 1469, 117) + buf_set_byte(m, 1470, 115) + buf_set_byte(m, 1471, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1472, 118) + buf_set_byte(m, 1473, 101) + buf_set_byte(m, 1474, 114) + buf_set_byte(m, 1475, 105) + buf_set_byte(m, 1476, 102) + buf_set_byte(m, 1477, 105) + buf_set_byte(m, 1478, 101) + buf_set_byte(m, 1479, 100)) & 0 in
  let _z4 = (buf_set_byte(m, 1480, 10) + buf_set_byte(m, 1481, 0)) & 0 in
  m + 1448 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_vp_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 79) + buf_set_byte(m, 1489, 75) + buf_set_byte(m, 1490, 32) + buf_set_byte(m, 1491, 118) + buf_set_byte(m, 1492, 101) + buf_set_byte(m, 1493, 114) + buf_set_byte(m, 1494, 105) + buf_set_byte(m, 1495, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 121) + buf_set_byte(m, 1497, 95) + buf_set_byte(m, 1498, 112) + buf_set_byte(m, 1499, 97) + buf_set_byte(m, 1500, 103) + buf_set_byte(m, 1501, 101) + buf_set_byte(m, 1502, 32) + buf_set_byte(m, 1503, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1504, 116) + buf_set_byte(m, 1505, 97) + buf_set_byte(m, 1506, 116) + buf_set_byte(m, 1507, 117) + buf_set_byte(m, 1508, 115) + buf_set_byte(m, 1509, 61) + buf_set_byte(m, 1510, 97) + buf_set_byte(m, 1511, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 1512, 109) + buf_set_byte(m, 1513, 105) + buf_set_byte(m, 1514, 116) + buf_set_byte(m, 1515, 116) + buf_set_byte(m, 1516, 101) + buf_set_byte(m, 1517, 100) + buf_set_byte(m, 1518, 10) + buf_set_byte(m, 1519, 0)) & 0 in
  m + 1488 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 10) + buf_set_byte(m, 1521, 0)) & 0 in
  m + 1520 + ((_z0) & 0);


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
  c_streq(box, cmd, s_ps(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let total = rd64le(o1, 0) in
     let pp = rd64le(o2, 0) in
     let dp = rd64le(o3, 0) in
     (pp == 0 || total == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let pages = 1 + (total - 1) / pp in
     u_gt(dp, pages) != 0 ? (let _ = wr_cstr(1, box, s_dirty_ovf(m)) in 1 + (_ & 0)) :
     let reused = pages - dp in
     let hits = reused * pp in
     let _0 = wr_cstr(1, box, s_ps_a(m)) + wr_u64(1, box, tmp, pages) + wr_cstr(1, box, s_ps_b(m)) + wr_u64(1, box, tmp, reused) in
     let _1 = wr_cstr(1, box, s_ps_c(m)) + wr_u64(1, box, tmp, dp) + wr_cstr(1, box, s_ps_d(m)) + wr_u64(1, box, tmp, hits) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _1) & 0)) :
  c_streq(box, cmd, s_er(m)) != 0 ?
    (argc != 4 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let total = rd64le(o1, 0) in
     let chg = rd64le(o2, 0) in
     u_gt(chg, total) != 0 ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, s_er_a(m)) + wr_u64(1, box, tmp, total - chg) + wr_cstr(1, box, s_ps_c(m)) + wr_u64(1, box, tmp, chg) + wr_cstr(1, box, s_nl(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, s_vs(m)) != 0 ?
    (argc != 4 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     rd64le(o1, 0) != rd64le(o2, 0) ? (let _ = wr_cstr(1, box, s_src_mm(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_vs_ok(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_vp(m)) != 0 ?
    (argc != 4 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     rd64le(o1, 0) == 0 ? (let _ = wr_cstr(1, box, s_dec_fail(m)) in 1 + (_ & 0)) :
     rd64le(o2, 0) == 0 ? (let _ = wr_cstr(1, box, s_fp_mm(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_vp_ok(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
