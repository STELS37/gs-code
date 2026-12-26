// Pure-GS zero-libc port of phase111_native_crypto_harness.c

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
fn s_op(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 111) + buf_set_byte(m, 1041, 112) + buf_set_byte(m, 1042, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_pair(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 112) + buf_set_byte(m, 1049, 97) + buf_set_byte(m, 1050, 105) + buf_set_byte(m, 1051, 114) + buf_set_byte(m, 1052, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_err_args(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 69) + buf_set_byte(m, 1057, 82) + buf_set_byte(m, 1058, 82) + buf_set_byte(m, 1059, 95) + buf_set_byte(m, 1060, 65) + buf_set_byte(m, 1061, 82) + buf_set_byte(m, 1062, 71) + buf_set_byte(m, 1063, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 10) + buf_set_byte(m, 1065, 0)) & 0 in
  m + 1056 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_parse(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 69) + buf_set_byte(m, 1073, 82) + buf_set_byte(m, 1074, 82) + buf_set_byte(m, 1075, 95) + buf_set_byte(m, 1076, 80) + buf_set_byte(m, 1077, 65) + buf_set_byte(m, 1078, 82) + buf_set_byte(m, 1079, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 69) + buf_set_byte(m, 1081, 10) + buf_set_byte(m, 1082, 0)) & 0 in
  m + 1072 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_cmd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 69) + buf_set_byte(m, 1089, 82) + buf_set_byte(m, 1090, 82) + buf_set_byte(m, 1091, 95) + buf_set_byte(m, 1092, 67) + buf_set_byte(m, 1093, 77) + buf_set_byte(m, 1094, 68) + buf_set_byte(m, 1095, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_bad_op(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 66) + buf_set_byte(m, 1105, 65) + buf_set_byte(m, 1106, 68) + buf_set_byte(m, 1107, 95) + buf_set_byte(m, 1108, 79) + buf_set_byte(m, 1109, 80) + buf_set_byte(m, 1110, 10) + buf_set_byte(m, 1111, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 83) + buf_set_byte(m, 1113, 69) + buf_set_byte(m, 1114, 76) + buf_set_byte(m, 1115, 70) + buf_set_byte(m, 1116, 84) + buf_set_byte(m, 1117, 69) + buf_set_byte(m, 1118, 83) + buf_set_byte(m, 1119, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 61) + buf_set_byte(m, 1121, 80) + buf_set_byte(m, 1122, 65) + buf_set_byte(m, 1123, 83) + buf_set_byte(m, 1124, 83) + buf_set_byte(m, 1125, 32) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 115) + buf_set_byte(m, 1129, 116) + buf_set_byte(m, 1130, 115) + buf_set_byte(m, 1131, 61) + buf_set_byte(m, 1132, 49) + buf_set_byte(m, 1133, 48) + buf_set_byte(m, 1134, 47) + buf_set_byte(m, 1135, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1136, 48) + buf_set_byte(m, 1137, 32) + buf_set_byte(m, 1138, 115) + buf_set_byte(m, 1139, 117) + buf_set_byte(m, 1140, 105) + buf_set_byte(m, 1141, 116) + buf_set_byte(m, 1142, 101) + buf_set_byte(m, 1143, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1144, 110) + buf_set_byte(m, 1145, 97) + buf_set_byte(m, 1146, 116) + buf_set_byte(m, 1147, 105) + buf_set_byte(m, 1148, 118) + buf_set_byte(m, 1149, 101) + buf_set_byte(m, 1150, 45) + buf_set_byte(m, 1151, 99)) & 0 in
  let _z5 = (buf_set_byte(m, 1152, 114) + buf_set_byte(m, 1153, 121) + buf_set_byte(m, 1154, 112) + buf_set_byte(m, 1155, 116) + buf_set_byte(m, 1156, 111) + buf_set_byte(m, 1157, 32) + buf_set_byte(m, 1158, 112) + buf_set_byte(m, 1159, 104)) & 0 in
  let _z6 = (buf_set_byte(m, 1160, 97) + buf_set_byte(m, 1161, 115) + buf_set_byte(m, 1162, 101) + buf_set_byte(m, 1163, 61) + buf_set_byte(m, 1164, 49) + buf_set_byte(m, 1165, 49) + buf_set_byte(m, 1166, 49) + buf_set_byte(m, 1167, 10)) & 0 in
  let _z7 = (buf_set_byte(m, 1168, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7) & 0);

effect(mmap)
fn s_u32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 117) + buf_set_byte(m, 1177, 51) + buf_set_byte(m, 1178, 50) + buf_set_byte(m, 1179, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_and(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 117) + buf_set_byte(m, 1185, 51) + buf_set_byte(m, 1186, 50) + buf_set_byte(m, 1187, 95) + buf_set_byte(m, 1188, 97) + buf_set_byte(m, 1189, 110) + buf_set_byte(m, 1190, 100) + buf_set_byte(m, 1191, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_or(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 117) + buf_set_byte(m, 1193, 51) + buf_set_byte(m, 1194, 50) + buf_set_byte(m, 1195, 95) + buf_set_byte(m, 1196, 111) + buf_set_byte(m, 1197, 114) + buf_set_byte(m, 1198, 0)) & 0 in
  m + 1192 + ((_z0) & 0);

effect(mmap)
fn s_xor(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 117) + buf_set_byte(m, 1201, 51) + buf_set_byte(m, 1202, 50) + buf_set_byte(m, 1203, 95) + buf_set_byte(m, 1204, 120) + buf_set_byte(m, 1205, 111) + buf_set_byte(m, 1206, 114) + buf_set_byte(m, 1207, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_shl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 117) + buf_set_byte(m, 1209, 51) + buf_set_byte(m, 1210, 50) + buf_set_byte(m, 1211, 95) + buf_set_byte(m, 1212, 115) + buf_set_byte(m, 1213, 104) + buf_set_byte(m, 1214, 108) + buf_set_byte(m, 1215, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_shr(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 117) + buf_set_byte(m, 1217, 51) + buf_set_byte(m, 1218, 50) + buf_set_byte(m, 1219, 95) + buf_set_byte(m, 1220, 115) + buf_set_byte(m, 1221, 104) + buf_set_byte(m, 1222, 114) + buf_set_byte(m, 1223, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_rotl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 117) + buf_set_byte(m, 1225, 51) + buf_set_byte(m, 1226, 50) + buf_set_byte(m, 1227, 95) + buf_set_byte(m, 1228, 114) + buf_set_byte(m, 1229, 111) + buf_set_byte(m, 1230, 116) + buf_set_byte(m, 1231, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1232, 0)) & 0 in
  m + 1224 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_rotr(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 117) + buf_set_byte(m, 1241, 51) + buf_set_byte(m, 1242, 50) + buf_set_byte(m, 1243, 95) + buf_set_byte(m, 1244, 114) + buf_set_byte(m, 1245, 111) + buf_set_byte(m, 1246, 116) + buf_set_byte(m, 1247, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1248, 0)) & 0 in
  m + 1240 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_add(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 117) + buf_set_byte(m, 1257, 51) + buf_set_byte(m, 1258, 50) + buf_set_byte(m, 1259, 95) + buf_set_byte(m, 1260, 97) + buf_set_byte(m, 1261, 100) + buf_set_byte(m, 1262, 100) + buf_set_byte(m, 1263, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_sub(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 117) + buf_set_byte(m, 1265, 51) + buf_set_byte(m, 1266, 50) + buf_set_byte(m, 1267, 95) + buf_set_byte(m, 1268, 115) + buf_set_byte(m, 1269, 117) + buf_set_byte(m, 1270, 98) + buf_set_byte(m, 1271, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_mul(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 117) + buf_set_byte(m, 1273, 51) + buf_set_byte(m, 1274, 50) + buf_set_byte(m, 1275, 95) + buf_set_byte(m, 1276, 109) + buf_set_byte(m, 1277, 117) + buf_set_byte(m, 1278, 108) + buf_set_byte(m, 1279, 0)) & 0 in
  m + 1272 + ((_z0) & 0);

effect(mmap)
fn s_mulhi(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 117) + buf_set_byte(m, 1281, 51) + buf_set_byte(m, 1282, 50) + buf_set_byte(m, 1283, 95) + buf_set_byte(m, 1284, 109) + buf_set_byte(m, 1285, 117) + buf_set_byte(m, 1286, 108) + buf_set_byte(m, 1287, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 104) + buf_set_byte(m, 1289, 105) + buf_set_byte(m, 1290, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

fn m32(x:int) -> int = x & 4294967295;

fn u32_rotl_fn(x:int, n0:int) -> int =
  let n = n0 & 31 in
  n == 0 ? m32(x) : m32((m32(x) << n) | (m32(x) >> (32 - n)));

fn u32_rotr_fn(x:int, n0:int) -> int =
  let n = n0 & 31 in
  n == 0 ? m32(x) : m32((m32(x) >> n) | (m32(x) << (32 - n)));

fn u32_rotl_pair_fn(a:int, b:int, c:int) -> int =
  let x = m32(a) | (m32(b) << 32) in
  let k = c & 63 in
  let r = k == 0 ? x : ((x << k) | ((x >> (64 - k)) & ((1 << k) - 1))) in
  m32(r);

effect(mmap)
fn eval_op(m:int, box:int, op:int, a:int, b:int, out:int) -> int =
  let x = m32(a) in
  let y = m32(b) in
  let n = y & 31 in
  c_streq(box, op, s_u32(m)) != 0 ? (let _ = wr64le(out, 0, x) in 0 + (_ & 0)) :
  c_streq(box, op, s_and(m)) != 0 ? (let _ = wr64le(out, 0, m32(x & y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_or(m)) != 0 ? (let _ = wr64le(out, 0, m32(x | y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_xor(m)) != 0 ? (let _ = wr64le(out, 0, m32(x ^ y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_shl(m)) != 0 ? (let _ = wr64le(out, 0, m32(x << n)) in 0 + (_ & 0)) :
  c_streq(box, op, s_shr(m)) != 0 ? (let _ = wr64le(out, 0, m32(x >> n)) in 0 + (_ & 0)) :
  c_streq(box, op, s_rotl(m)) != 0 ? (let _ = wr64le(out, 0, u32_rotl_fn(x, n)) in 0 + (_ & 0)) :
  c_streq(box, op, s_rotr(m)) != 0 ? (let _ = wr64le(out, 0, u32_rotr_fn(x, n)) in 0 + (_ & 0)) :
  c_streq(box, op, s_add(m)) != 0 ? (let _ = wr64le(out, 0, m32(x + y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_sub(m)) != 0 ? (let _ = wr64le(out, 0, m32(x - y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_mul(m)) != 0 ? (let _ = wr64le(out, 0, m32(x * y)) in 0 + (_ & 0)) :
  c_streq(box, op, s_mulhi(m)) != 0 ? (let _ = wr64le(out, 0, m32((x * y) >> 32)) in 0 + (_ & 0)) :
  3;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let res = m + 560 in
  let ac = count_argc(m) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_op(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 3), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 4), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let a = rd64le(o1, 0) in
     let b = rd64le(o2, 0) in
     let rc = eval_op(m, box, argv_ptr(m, 2), a, b, res) in
     rc != 0 ? (let _ = wr_cstr(1, box, s_bad_op(m)) in 3 + (_ & 0)) :
     (let _ = wr_u64(1, box, tmp, rd64le(res, 0)) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_pair(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let a = rd64le(o1, 0) in
     let b = rd64le(o2, 0) in
     let c = rd64le(o3, 0) in
     let _ = wr_u64(1, box, tmp, u32_rotl_pair_fn(a, b, c)) + wr_cstr(1, box, s_nl(m)) in
     0 + (_ & 0)) :
  (let _ = wr_cstr(2, box, s_err_cmd(m)) in 1 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
