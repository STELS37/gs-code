// Pure-GS zero-libc port of wave-76-80/native_machine_thumb/native_machine_thumb_core_harness.c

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
fn s_inv_int(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 69) + buf_set_byte(m, 1089, 82) + buf_set_byte(m, 1090, 82) + buf_set_byte(m, 1091, 61) + buf_set_byte(m, 1092, 105) + buf_set_byte(m, 1093, 110) + buf_set_byte(m, 1094, 118) + buf_set_byte(m, 1095, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 108) + buf_set_byte(m, 1097, 105) + buf_set_byte(m, 1098, 100) + buf_set_byte(m, 1099, 95) + buf_set_byte(m, 1100, 105) + buf_set_byte(m, 1101, 110) + buf_set_byte(m, 1102, 116) + buf_set_byte(m, 1103, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unsup_p(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 69) + buf_set_byte(m, 1113, 82) + buf_set_byte(m, 1114, 82) + buf_set_byte(m, 1115, 61) + buf_set_byte(m, 1116, 117) + buf_set_byte(m, 1117, 110) + buf_set_byte(m, 1118, 115) + buf_set_byte(m, 1119, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 112) + buf_set_byte(m, 1121, 112) + buf_set_byte(m, 1122, 111) + buf_set_byte(m, 1123, 114) + buf_set_byte(m, 1124, 116) + buf_set_byte(m, 1125, 101) + buf_set_byte(m, 1126, 100) + buf_set_byte(m, 1127, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 112) + buf_set_byte(m, 1129, 97) + buf_set_byte(m, 1130, 114) + buf_set_byte(m, 1131, 97) + buf_set_byte(m, 1132, 109) + buf_set_byte(m, 1133, 115) + buf_set_byte(m, 1134, 10) + buf_set_byte(m, 1135, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unsup_w(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 117) + buf_set_byte(m, 1141, 110) + buf_set_byte(m, 1142, 115) + buf_set_byte(m, 1143, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 112) + buf_set_byte(m, 1145, 112) + buf_set_byte(m, 1146, 111) + buf_set_byte(m, 1147, 114) + buf_set_byte(m, 1148, 116) + buf_set_byte(m, 1149, 101) + buf_set_byte(m, 1150, 100) + buf_set_byte(m, 1151, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 119) + buf_set_byte(m, 1153, 111) + buf_set_byte(m, 1154, 114) + buf_set_byte(m, 1155, 100) + buf_set_byte(m, 1156, 95) + buf_set_byte(m, 1157, 119) + buf_set_byte(m, 1158, 105) + buf_set_byte(m, 1159, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 1160, 116) + buf_set_byte(m, 1161, 104) + buf_set_byte(m, 1162, 10) + buf_set_byte(m, 1163, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_unsup(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 61) + buf_set_byte(m, 1172, 117) + buf_set_byte(m, 1173, 110) + buf_set_byte(m, 1174, 115) + buf_set_byte(m, 1175, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 112) + buf_set_byte(m, 1177, 112) + buf_set_byte(m, 1178, 111) + buf_set_byte(m, 1179, 114) + buf_set_byte(m, 1180, 116) + buf_set_byte(m, 1181, 101) + buf_set_byte(m, 1182, 100) + buf_set_byte(m, 1183, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1184, 0)) & 0 in
  m + 1168 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unk_t(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 69) + buf_set_byte(m, 1193, 82) + buf_set_byte(m, 1194, 82) + buf_set_byte(m, 1195, 61) + buf_set_byte(m, 1196, 117) + buf_set_byte(m, 1197, 110) + buf_set_byte(m, 1198, 107) + buf_set_byte(m, 1199, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 111) + buf_set_byte(m, 1201, 119) + buf_set_byte(m, 1202, 110) + buf_set_byte(m, 1203, 95) + buf_set_byte(m, 1204, 116) + buf_set_byte(m, 1205, 97) + buf_set_byte(m, 1206, 114) + buf_set_byte(m, 1207, 103)) & 0 in
  let _z2 = (buf_set_byte(m, 1208, 101) + buf_set_byte(m, 1209, 116) + buf_set_byte(m, 1210, 10) + buf_set_byte(m, 1211, 0)) & 0 in
  m + 1192 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_not32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 69) + buf_set_byte(m, 1217, 82) + buf_set_byte(m, 1218, 82) + buf_set_byte(m, 1219, 61) + buf_set_byte(m, 1220, 110) + buf_set_byte(m, 1221, 111) + buf_set_byte(m, 1222, 116) + buf_set_byte(m, 1223, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 51) + buf_set_byte(m, 1225, 50) + buf_set_byte(m, 1226, 98) + buf_set_byte(m, 1227, 105) + buf_set_byte(m, 1228, 116) + buf_set_byte(m, 1229, 10) + buf_set_byte(m, 1230, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_bad_acc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 69) + buf_set_byte(m, 1233, 82) + buf_set_byte(m, 1234, 82) + buf_set_byte(m, 1235, 61) + buf_set_byte(m, 1236, 98) + buf_set_byte(m, 1237, 97) + buf_set_byte(m, 1238, 100) + buf_set_byte(m, 1239, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 97) + buf_set_byte(m, 1241, 99) + buf_set_byte(m, 1242, 99) + buf_set_byte(m, 1243, 101) + buf_set_byte(m, 1244, 115) + buf_set_byte(m, 1245, 115) + buf_set_byte(m, 1246, 10) + buf_set_byte(m, 1247, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_bad_aln(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 69) + buf_set_byte(m, 1249, 82) + buf_set_byte(m, 1250, 82) + buf_set_byte(m, 1251, 61) + buf_set_byte(m, 1252, 98) + buf_set_byte(m, 1253, 97) + buf_set_byte(m, 1254, 100) + buf_set_byte(m, 1255, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 114) + buf_set_byte(m, 1257, 97) + buf_set_byte(m, 1258, 110) + buf_set_byte(m, 1259, 103) + buf_set_byte(m, 1260, 101) + buf_set_byte(m, 1261, 95) + buf_set_byte(m, 1262, 97) + buf_set_byte(m, 1263, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1264, 105) + buf_set_byte(m, 1265, 103) + buf_set_byte(m, 1266, 110) + buf_set_byte(m, 1267, 10) + buf_set_byte(m, 1268, 0)) & 0 in
  m + 1248 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bad_reg(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 69) + buf_set_byte(m, 1273, 82) + buf_set_byte(m, 1274, 82) + buf_set_byte(m, 1275, 61) + buf_set_byte(m, 1276, 98) + buf_set_byte(m, 1277, 97) + buf_set_byte(m, 1278, 100) + buf_set_byte(m, 1279, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 114) + buf_set_byte(m, 1281, 101) + buf_set_byte(m, 1282, 103) + buf_set_byte(m, 1283, 105) + buf_set_byte(m, 1284, 115) + buf_set_byte(m, 1285, 116) + buf_set_byte(m, 1286, 101) + buf_set_byte(m, 1287, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1288, 10) + buf_set_byte(m, 1289, 0)) & 0 in
  m + 1272 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bad_rst(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 69) + buf_set_byte(m, 1297, 82) + buf_set_byte(m, 1298, 82) + buf_set_byte(m, 1299, 61) + buf_set_byte(m, 1300, 98) + buf_set_byte(m, 1301, 97) + buf_set_byte(m, 1302, 100) + buf_set_byte(m, 1303, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 114) + buf_set_byte(m, 1305, 101) + buf_set_byte(m, 1306, 115) + buf_set_byte(m, 1307, 101) + buf_set_byte(m, 1308, 116) + buf_set_byte(m, 1309, 95) + buf_set_byte(m, 1310, 118) + buf_set_byte(m, 1311, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 99) + buf_set_byte(m, 1313, 116) + buf_set_byte(m, 1314, 111) + buf_set_byte(m, 1315, 114) + buf_set_byte(m, 1316, 10) + buf_set_byte(m, 1317, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_trl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1320, 69) + buf_set_byte(m, 1321, 82) + buf_set_byte(m, 1322, 82) + buf_set_byte(m, 1323, 61) + buf_set_byte(m, 1324, 116) + buf_set_byte(m, 1325, 114) + buf_set_byte(m, 1326, 97) + buf_set_byte(m, 1327, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1328, 108) + buf_set_byte(m, 1329, 105) + buf_set_byte(m, 1330, 110) + buf_set_byte(m, 1331, 103) + buf_set_byte(m, 1332, 95) + buf_set_byte(m, 1333, 98) + buf_set_byte(m, 1334, 121) + buf_set_byte(m, 1335, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1336, 101) + buf_set_byte(m, 1337, 115) + buf_set_byte(m, 1338, 10) + buf_set_byte(m, 1339, 0)) & 0 in
  m + 1320 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bad_ex(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 69) + buf_set_byte(m, 1345, 82) + buf_set_byte(m, 1346, 82) + buf_set_byte(m, 1347, 61) + buf_set_byte(m, 1348, 116) + buf_set_byte(m, 1349, 101) + buf_set_byte(m, 1350, 115) + buf_set_byte(m, 1351, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 95) + buf_set_byte(m, 1353, 101) + buf_set_byte(m, 1354, 120) + buf_set_byte(m, 1355, 105) + buf_set_byte(m, 1356, 116) + buf_set_byte(m, 1357, 95) + buf_set_byte(m, 1358, 109) + buf_set_byte(m, 1359, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 1360, 115) + buf_set_byte(m, 1361, 109) + buf_set_byte(m, 1362, 97) + buf_set_byte(m, 1363, 116) + buf_set_byte(m, 1364, 99) + buf_set_byte(m, 1365, 104) + buf_set_byte(m, 1366, 10) + buf_set_byte(m, 1367, 0)) & 0 in
  m + 1344 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1368, 69) + buf_set_byte(m, 1369, 82) + buf_set_byte(m, 1370, 82) + buf_set_byte(m, 1371, 61) + buf_set_byte(m, 1372, 117) + buf_set_byte(m, 1373, 110) + buf_set_byte(m, 1374, 107) + buf_set_byte(m, 1375, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1376, 111) + buf_set_byte(m, 1377, 119) + buf_set_byte(m, 1378, 110) + buf_set_byte(m, 1379, 95) + buf_set_byte(m, 1380, 99) + buf_set_byte(m, 1381, 109) + buf_set_byte(m, 1382, 100) + buf_set_byte(m, 1383, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1384, 0)) & 0 in
  m + 1368 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 45) + buf_set_byte(m, 1393, 45) + buf_set_byte(m, 1394, 115) + buf_set_byte(m, 1395, 101) + buf_set_byte(m, 1396, 108) + buf_set_byte(m, 1397, 102) + buf_set_byte(m, 1398, 116) + buf_set_byte(m, 1399, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 115) + buf_set_byte(m, 1401, 116) + buf_set_byte(m, 1402, 0)) & 0 in
  m + 1392 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_at(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 97) + buf_set_byte(m, 1409, 100) + buf_set_byte(m, 1410, 109) + buf_set_byte(m, 1411, 105) + buf_set_byte(m, 1412, 116) + buf_set_byte(m, 1413, 95) + buf_set_byte(m, 1414, 116) + buf_set_byte(m, 1415, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 114) + buf_set_byte(m, 1417, 103) + buf_set_byte(m, 1418, 101) + buf_set_byte(m, 1419, 116) + buf_set_byte(m, 1420, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_aa(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 97) + buf_set_byte(m, 1425, 100) + buf_set_byte(m, 1426, 109) + buf_set_byte(m, 1427, 105) + buf_set_byte(m, 1428, 116) + buf_set_byte(m, 1429, 95) + buf_set_byte(m, 1430, 97) + buf_set_byte(m, 1431, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 103) + buf_set_byte(m, 1433, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ma(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 109) + buf_set_byte(m, 1441, 101) + buf_set_byte(m, 1442, 109) + buf_set_byte(m, 1443, 95) + buf_set_byte(m, 1444, 97) + buf_set_byte(m, 1445, 99) + buf_set_byte(m, 1446, 99) + buf_set_byte(m, 1447, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 115) + buf_set_byte(m, 1449, 115) + buf_set_byte(m, 1450, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_vf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 118) + buf_set_byte(m, 1457, 101) + buf_set_byte(m, 1458, 114) + buf_set_byte(m, 1459, 105) + buf_set_byte(m, 1460, 102) + buf_set_byte(m, 1461, 121) + buf_set_byte(m, 1462, 95) + buf_set_byte(m, 1463, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 119) + buf_set_byte(m, 1465, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_arm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 97) + buf_set_byte(m, 1473, 114) + buf_set_byte(m, 1474, 109) + buf_set_byte(m, 1475, 118) + buf_set_byte(m, 1476, 55) + buf_set_byte(m, 1477, 109) + buf_set_byte(m, 1478, 45) + buf_set_byte(m, 1479, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 104) + buf_set_byte(m, 1481, 117) + buf_set_byte(m, 1482, 109) + buf_set_byte(m, 1483, 98) + buf_set_byte(m, 1484, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_x64(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 120) + buf_set_byte(m, 1489, 56) + buf_set_byte(m, 1490, 54) + buf_set_byte(m, 1491, 95) + buf_set_byte(m, 1492, 54) + buf_set_byte(m, 1493, 52) + buf_set_byte(m, 1494, 45) + buf_set_byte(m, 1495, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 121) + buf_set_byte(m, 1497, 115) + buf_set_byte(m, 1498, 118) + buf_set_byte(m, 1499, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_px(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 120) + buf_set_byte(m, 1505, 0)) & 0 in
  m + 1504 + ((_z0) & 0);

effect(mmap)
fn s_pw(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1512, 119) + buf_set_byte(m, 1513, 0)) & 0 in
  m + 1512 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 83) + buf_set_byte(m, 1521, 69) + buf_set_byte(m, 1522, 76) + buf_set_byte(m, 1523, 70) + buf_set_byte(m, 1524, 84) + buf_set_byte(m, 1525, 69) + buf_set_byte(m, 1526, 83) + buf_set_byte(m, 1527, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 95) + buf_set_byte(m, 1529, 80) + buf_set_byte(m, 1530, 65) + buf_set_byte(m, 1531, 83) + buf_set_byte(m, 1532, 83) + buf_set_byte(m, 1533, 32) + buf_set_byte(m, 1534, 110) + buf_set_byte(m, 1535, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1536, 116) + buf_set_byte(m, 1537, 105) + buf_set_byte(m, 1538, 118) + buf_set_byte(m, 1539, 101) + buf_set_byte(m, 1540, 95) + buf_set_byte(m, 1541, 109) + buf_set_byte(m, 1542, 97) + buf_set_byte(m, 1543, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1544, 104) + buf_set_byte(m, 1545, 105) + buf_set_byte(m, 1546, 110) + buf_set_byte(m, 1547, 101) + buf_set_byte(m, 1548, 95) + buf_set_byte(m, 1549, 116) + buf_set_byte(m, 1550, 104) + buf_set_byte(m, 1551, 117)) & 0 in
  let _z4 = (buf_set_byte(m, 1552, 109) + buf_set_byte(m, 1553, 98) + buf_set_byte(m, 1554, 61) + buf_set_byte(m, 1555, 56) + buf_set_byte(m, 1556, 47) + buf_set_byte(m, 1557, 56) + buf_set_byte(m, 1558, 10) + buf_set_byte(m, 1559, 0)) & 0 in
  m + 1520 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_at_arm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1560, 79) + buf_set_byte(m, 1561, 75) + buf_set_byte(m, 1562, 32) + buf_set_byte(m, 1563, 97) + buf_set_byte(m, 1564, 100) + buf_set_byte(m, 1565, 109) + buf_set_byte(m, 1566, 105) + buf_set_byte(m, 1567, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1568, 95) + buf_set_byte(m, 1569, 116) + buf_set_byte(m, 1570, 97) + buf_set_byte(m, 1571, 114) + buf_set_byte(m, 1572, 103) + buf_set_byte(m, 1573, 101) + buf_set_byte(m, 1574, 116) + buf_set_byte(m, 1575, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1576, 116) + buf_set_byte(m, 1577, 97) + buf_set_byte(m, 1578, 114) + buf_set_byte(m, 1579, 103) + buf_set_byte(m, 1580, 101) + buf_set_byte(m, 1581, 116) + buf_set_byte(m, 1582, 61) + buf_set_byte(m, 1583, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1584, 114) + buf_set_byte(m, 1585, 109) + buf_set_byte(m, 1586, 118) + buf_set_byte(m, 1587, 55) + buf_set_byte(m, 1588, 109) + buf_set_byte(m, 1589, 45) + buf_set_byte(m, 1590, 116) + buf_set_byte(m, 1591, 104)) & 0 in
  let _z4 = (buf_set_byte(m, 1592, 117) + buf_set_byte(m, 1593, 109) + buf_set_byte(m, 1594, 98) + buf_set_byte(m, 1595, 32) + buf_set_byte(m, 1596, 119) + buf_set_byte(m, 1597, 111) + buf_set_byte(m, 1598, 114) + buf_set_byte(m, 1599, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 1600, 61) + buf_set_byte(m, 1601, 51) + buf_set_byte(m, 1602, 50) + buf_set_byte(m, 1603, 10) + buf_set_byte(m, 1604, 0)) & 0 in
  m + 1560 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_at_x64(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1608, 79) + buf_set_byte(m, 1609, 75) + buf_set_byte(m, 1610, 32) + buf_set_byte(m, 1611, 97) + buf_set_byte(m, 1612, 100) + buf_set_byte(m, 1613, 109) + buf_set_byte(m, 1614, 105) + buf_set_byte(m, 1615, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1616, 95) + buf_set_byte(m, 1617, 116) + buf_set_byte(m, 1618, 97) + buf_set_byte(m, 1619, 114) + buf_set_byte(m, 1620, 103) + buf_set_byte(m, 1621, 101) + buf_set_byte(m, 1622, 116) + buf_set_byte(m, 1623, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1624, 116) + buf_set_byte(m, 1625, 97) + buf_set_byte(m, 1626, 114) + buf_set_byte(m, 1627, 103) + buf_set_byte(m, 1628, 101) + buf_set_byte(m, 1629, 116) + buf_set_byte(m, 1630, 61) + buf_set_byte(m, 1631, 120)) & 0 in
  let _z3 = (buf_set_byte(m, 1632, 56) + buf_set_byte(m, 1633, 54) + buf_set_byte(m, 1634, 95) + buf_set_byte(m, 1635, 54) + buf_set_byte(m, 1636, 52) + buf_set_byte(m, 1637, 45) + buf_set_byte(m, 1638, 115) + buf_set_byte(m, 1639, 121)) & 0 in
  let _z4 = (buf_set_byte(m, 1640, 115) + buf_set_byte(m, 1641, 118) + buf_set_byte(m, 1642, 32) + buf_set_byte(m, 1643, 119) + buf_set_byte(m, 1644, 111) + buf_set_byte(m, 1645, 114) + buf_set_byte(m, 1646, 100) + buf_set_byte(m, 1647, 61)) & 0 in
  let _z5 = (buf_set_byte(m, 1648, 54) + buf_set_byte(m, 1649, 52) + buf_set_byte(m, 1650, 10) + buf_set_byte(m, 1651, 0)) & 0 in
  m + 1608 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_aa_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1656, 79) + buf_set_byte(m, 1657, 75) + buf_set_byte(m, 1658, 32) + buf_set_byte(m, 1659, 97) + buf_set_byte(m, 1660, 100) + buf_set_byte(m, 1661, 109) + buf_set_byte(m, 1662, 105) + buf_set_byte(m, 1663, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1664, 95) + buf_set_byte(m, 1665, 97) + buf_set_byte(m, 1666, 114) + buf_set_byte(m, 1667, 103) + buf_set_byte(m, 1668, 32) + buf_set_byte(m, 1669, 118) + buf_set_byte(m, 1670, 97) + buf_set_byte(m, 1671, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1672, 105) + buf_set_byte(m, 1673, 100) + buf_set_byte(m, 1674, 61) + buf_set_byte(m, 1675, 49) + buf_set_byte(m, 1676, 10) + buf_set_byte(m, 1677, 0)) & 0 in
  m + 1656 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_ma_ram(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1680, 79) + buf_set_byte(m, 1681, 75) + buf_set_byte(m, 1682, 32) + buf_set_byte(m, 1683, 109) + buf_set_byte(m, 1684, 101) + buf_set_byte(m, 1685, 109) + buf_set_byte(m, 1686, 95) + buf_set_byte(m, 1687, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1688, 99) + buf_set_byte(m, 1689, 99) + buf_set_byte(m, 1690, 101) + buf_set_byte(m, 1691, 115) + buf_set_byte(m, 1692, 115) + buf_set_byte(m, 1693, 32) + buf_set_byte(m, 1694, 114) + buf_set_byte(m, 1695, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1696, 103) + buf_set_byte(m, 1697, 105) + buf_set_byte(m, 1698, 111) + buf_set_byte(m, 1699, 110) + buf_set_byte(m, 1700, 61) + buf_set_byte(m, 1701, 114) + buf_set_byte(m, 1702, 97) + buf_set_byte(m, 1703, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 1704, 32) + buf_set_byte(m, 1705, 118) + buf_set_byte(m, 1706, 111) + buf_set_byte(m, 1707, 108) + buf_set_byte(m, 1708, 97) + buf_set_byte(m, 1709, 116) + buf_set_byte(m, 1710, 105) + buf_set_byte(m, 1711, 108)) & 0 in
  let _z4 = (buf_set_byte(m, 1712, 101) + buf_set_byte(m, 1713, 61) + buf_set_byte(m, 1714, 48) + buf_set_byte(m, 1715, 10) + buf_set_byte(m, 1716, 0)) & 0 in
  m + 1680 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_ma_uart(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1720, 79) + buf_set_byte(m, 1721, 75) + buf_set_byte(m, 1722, 32) + buf_set_byte(m, 1723, 109) + buf_set_byte(m, 1724, 101) + buf_set_byte(m, 1725, 109) + buf_set_byte(m, 1726, 95) + buf_set_byte(m, 1727, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1728, 99) + buf_set_byte(m, 1729, 99) + buf_set_byte(m, 1730, 101) + buf_set_byte(m, 1731, 115) + buf_set_byte(m, 1732, 115) + buf_set_byte(m, 1733, 32) + buf_set_byte(m, 1734, 114) + buf_set_byte(m, 1735, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1736, 103) + buf_set_byte(m, 1737, 105) + buf_set_byte(m, 1738, 111) + buf_set_byte(m, 1739, 110) + buf_set_byte(m, 1740, 61) + buf_set_byte(m, 1741, 117) + buf_set_byte(m, 1742, 97) + buf_set_byte(m, 1743, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 1744, 116) + buf_set_byte(m, 1745, 48) + buf_set_byte(m, 1746, 46) + buf_set_byte(m, 1747, 100) + buf_set_byte(m, 1748, 97) + buf_set_byte(m, 1749, 116) + buf_set_byte(m, 1750, 97) + buf_set_byte(m, 1751, 32)) & 0 in
  let _z4 = (buf_set_byte(m, 1752, 118) + buf_set_byte(m, 1753, 111) + buf_set_byte(m, 1754, 108) + buf_set_byte(m, 1755, 97) + buf_set_byte(m, 1756, 116) + buf_set_byte(m, 1757, 105) + buf_set_byte(m, 1758, 108) + buf_set_byte(m, 1759, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 1760, 61) + buf_set_byte(m, 1761, 49) + buf_set_byte(m, 1762, 10) + buf_set_byte(m, 1763, 0)) & 0 in
  m + 1720 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_vf_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1768, 79) + buf_set_byte(m, 1769, 75) + buf_set_byte(m, 1770, 32) + buf_set_byte(m, 1771, 118) + buf_set_byte(m, 1772, 101) + buf_set_byte(m, 1773, 114) + buf_set_byte(m, 1774, 105) + buf_set_byte(m, 1775, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1776, 121) + buf_set_byte(m, 1777, 95) + buf_set_byte(m, 1778, 102) + buf_set_byte(m, 1779, 119) + buf_set_byte(m, 1780, 32) + buf_set_byte(m, 1781, 115) + buf_set_byte(m, 1782, 116) + buf_set_byte(m, 1783, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1784, 116) + buf_set_byte(m, 1785, 117) + buf_set_byte(m, 1786, 115) + buf_set_byte(m, 1787, 61) + buf_set_byte(m, 1788, 118) + buf_set_byte(m, 1789, 101) + buf_set_byte(m, 1790, 114) + buf_set_byte(m, 1791, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 1792, 102) + buf_set_byte(m, 1793, 105) + buf_set_byte(m, 1794, 101) + buf_set_byte(m, 1795, 100) + buf_set_byte(m, 1796, 10) + buf_set_byte(m, 1797, 0)) & 0 in
  m + 1768 + ((_z0 + _z1 + _z2 + _z3) & 0);


effect(mmap, write, exit_group)
fn main_impl(m:int) -> int =
  let box = m + 64 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let argc = cli_argc() in
  let av = 0 in
  argc < 2 ? (let _ = wr_cstr(1, box, s_missing(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(av, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ? (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_at(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 3), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 4), o2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let p = rd64le(o1, 0) in
     let w = rd64le(o2, 0) in
     c_streq(box, argv_ptr(av, 2), s_arm(m)) != 0 ?
       (u_gt(p, 4) != 0 ? (let _ = wr_cstr(1, box, s_unsup_p(m)) in 1 + (_ & 0)) :
        w != 32 ? (let _ = wr_cstr(1, box, s_unsup_w(m)) in 1 + (_ & 0)) :
        (let _ = wr_cstr(1, box, s_at_arm(m)) in 0 + (_ & 0))) :
     c_streq(box, argv_ptr(av, 2), s_x64(m)) != 0 ?
       ((u_gt(p, 6) != 0 || w != 64) ? (let _ = wr_cstr(1, box, s_unsup(m)) in 1 + (_ & 0)) :
        (let _ = wr_cstr(1, box, s_at_x64(m)) in 0 + (_ & 0))) :
     (let _ = wr_cstr(1, box, s_unk_t(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_aa(m)) != 0 ?
    (argc != 3 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok = parse_i64(box, argv_ptr(av, 2), o1) in
     ok == 0 ? (let _ = wr_cstr(1, box, s_inv_int(m)) in 1 + (_ & 0)) :
     let v = rd64le(o1, 0) in
     (v < (0 - 2147483648) || v > 2147483647) ? (let _ = wr_cstr(1, box, s_not32(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_aa_ok(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_ma(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     (ok1 == 0 || ok2 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     let addr = rd64le(o1, 0) in
     let bytes = rd64le(o2, 0) in
     let perm = argv_ptr(av, 4) in
     (u_ge(addr, 536870912) != 0 && u_lt(addr, 541065216) != 0) ?
       (c_streq(box, perm, s_px(m)) != 0 ? (let _ = wr_cstr(1, box, s_bad_acc(m)) in 1 + (_ & 0)) :
        (bytes == 0 || (addr % bytes) != 0) ? (let _ = wr_cstr(1, box, s_bad_aln(m)) in 1 + (_ & 0)) :
        (let _ = wr_cstr(1, box, s_ma_ram(m)) in 0 + (_ & 0))) :
     (addr == 1073758208 && bytes == 4 && c_streq(box, perm, s_pw(m)) != 0) ?
       (let _ = wr_cstr(1, box, s_ma_uart(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_bad_reg(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_vf(m)) != 0 ?
    (argc != 5 ? (let _ = wr_cstr(1, box, s_bad_argc(m)) in 2 + (_ & 0)) :
     let ok1 = parse_u64(box, argv_ptr(av, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(av, 3), o2) in
     let ok3 = parse_u64(box, argv_ptr(av, 4), o3) in
     (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _ = wr_cstr(1, box, s_inv_arg(m)) in 1 + (_ & 0)) :
     (rd64le(o1, 0) & 1) == 0 ? (let _ = wr_cstr(1, box, s_bad_rst(m)) in 1 + (_ & 0)) :
     rd64le(o2, 0) != 0 ? (let _ = wr_cstr(1, box, s_trl(m)) in 1 + (_ & 0)) :
     rd64le(o3, 0) != 0 ? (let _ = wr_cstr(1, box, s_bad_ex(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_vf_ok(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(16384) in
  sys_exit(main_impl(m + (x & 0)));
