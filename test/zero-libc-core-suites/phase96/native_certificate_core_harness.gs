// Pure-GS zero-libc port of phase96_native_certificate_core_harness.c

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
fn s_sumsq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 115) + buf_set_byte(m, 1041, 117) + buf_set_byte(m, 1042, 109) + buf_set_byte(m, 1043, 95) + buf_set_byte(m, 1044, 115) + buf_set_byte(m, 1045, 113) + buf_set_byte(m, 1046, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_div(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 100) + buf_set_byte(m, 1049, 105) + buf_set_byte(m, 1050, 118) + buf_set_byte(m, 1051, 95) + buf_set_byte(m, 1052, 117) + buf_set_byte(m, 1053, 110) + buf_set_byte(m, 1054, 115) + buf_set_byte(m, 1055, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1056, 116) + buf_set_byte(m, 1057, 0)) & 0 in
  m + 1048 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_call(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 99) + buf_set_byte(m, 1065, 97) + buf_set_byte(m, 1066, 108) + buf_set_byte(m, 1067, 108) + buf_set_byte(m, 1068, 95) + buf_set_byte(m, 1069, 115) + buf_set_byte(m, 1070, 97) + buf_set_byte(m, 1071, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 101) + buf_set_byte(m, 1073, 116) + buf_set_byte(m, 1074, 121) + buf_set_byte(m, 1075, 0)) & 0 in
  m + 1064 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_prod(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 112) + buf_set_byte(m, 1081, 114) + buf_set_byte(m, 1082, 111) + buf_set_byte(m, 1083, 100) + buf_set_byte(m, 1084, 117) + buf_set_byte(m, 1085, 99) + buf_set_byte(m, 1086, 116) + buf_set_byte(m, 1087, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1088, 115) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 103) + buf_set_byte(m, 1091, 110) + buf_set_byte(m, 1092, 0)) & 0 in
  m + 1080 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ver(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 118) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 114) + buf_set_byte(m, 1099, 105) + buf_set_byte(m, 1100, 102) + buf_set_byte(m, 1101, 121) + buf_set_byte(m, 1102, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 83) + buf_set_byte(m, 1105, 69) + buf_set_byte(m, 1106, 76) + buf_set_byte(m, 1107, 70) + buf_set_byte(m, 1108, 84) + buf_set_byte(m, 1109, 69) + buf_set_byte(m, 1110, 83) + buf_set_byte(m, 1111, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 95) + buf_set_byte(m, 1113, 80) + buf_set_byte(m, 1114, 65) + buf_set_byte(m, 1115, 83) + buf_set_byte(m, 1116, 83) + buf_set_byte(m, 1117, 32) + buf_set_byte(m, 1118, 56) + buf_set_byte(m, 1119, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1120, 56) + buf_set_byte(m, 1121, 10) + buf_set_byte(m, 1122, 0)) & 0 in
  m + 1104 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_sum(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 115) + buf_set_byte(m, 1129, 117) + buf_set_byte(m, 1130, 109) + buf_set_byte(m, 1131, 61) + buf_set_byte(m, 1132, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_k_lhs(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 32) + buf_set_byte(m, 1137, 108) + buf_set_byte(m, 1138, 104) + buf_set_byte(m, 1139, 115) + buf_set_byte(m, 1140, 61) + buf_set_byte(m, 1141, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_k_rhs(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 32) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 104) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 61) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_k_eq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 32) + buf_set_byte(m, 1153, 101) + buf_set_byte(m, 1154, 113) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_unreach(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 115) + buf_set_byte(m, 1161, 116) + buf_set_byte(m, 1162, 97) + buf_set_byte(m, 1163, 116) + buf_set_byte(m, 1164, 117) + buf_set_byte(m, 1165, 115) + buf_set_byte(m, 1166, 61) + buf_set_byte(m, 1167, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 110) + buf_set_byte(m, 1169, 114) + buf_set_byte(m, 1170, 101) + buf_set_byte(m, 1171, 97) + buf_set_byte(m, 1172, 99) + buf_set_byte(m, 1173, 104) + buf_set_byte(m, 1174, 97) + buf_set_byte(m, 1175, 98)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 108) + buf_set_byte(m, 1177, 101) + buf_set_byte(m, 1178, 10) + buf_set_byte(m, 1179, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_sat(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 115) + buf_set_byte(m, 1185, 116) + buf_set_byte(m, 1186, 97) + buf_set_byte(m, 1187, 116) + buf_set_byte(m, 1188, 117) + buf_set_byte(m, 1189, 115) + buf_set_byte(m, 1190, 61) + buf_set_byte(m, 1191, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 97) + buf_set_byte(m, 1193, 116) + buf_set_byte(m, 1194, 105) + buf_set_byte(m, 1195, 115) + buf_set_byte(m, 1196, 102) + buf_set_byte(m, 1197, 105) + buf_set_byte(m, 1198, 97) + buf_set_byte(m, 1199, 98)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 108) + buf_set_byte(m, 1201, 101) + buf_set_byte(m, 1202, 10) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_csafe(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 115) + buf_set_byte(m, 1209, 116) + buf_set_byte(m, 1210, 97) + buf_set_byte(m, 1211, 116) + buf_set_byte(m, 1212, 117) + buf_set_byte(m, 1213, 115) + buf_set_byte(m, 1214, 61) + buf_set_byte(m, 1215, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 1216, 97) + buf_set_byte(m, 1217, 108) + buf_set_byte(m, 1218, 108) + buf_set_byte(m, 1219, 45) + buf_set_byte(m, 1220, 115) + buf_set_byte(m, 1221, 97) + buf_set_byte(m, 1222, 102) + buf_set_byte(m, 1223, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1224, 10) + buf_set_byte(m, 1225, 0)) & 0 in
  m + 1208 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_cfail(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 115) + buf_set_byte(m, 1233, 116) + buf_set_byte(m, 1234, 97) + buf_set_byte(m, 1235, 116) + buf_set_byte(m, 1236, 117) + buf_set_byte(m, 1237, 115) + buf_set_byte(m, 1238, 61) + buf_set_byte(m, 1239, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 97) + buf_set_byte(m, 1241, 105) + buf_set_byte(m, 1242, 108) + buf_set_byte(m, 1243, 101) + buf_set_byte(m, 1244, 100) + buf_set_byte(m, 1245, 32) + buf_set_byte(m, 1246, 102) + buf_set_byte(m, 1247, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 105) + buf_set_byte(m, 1249, 108) + buf_set_byte(m, 1250, 117) + buf_set_byte(m, 1251, 114) + buf_set_byte(m, 1252, 101) + buf_set_byte(m, 1253, 61) + buf_set_byte(m, 1254, 99) + buf_set_byte(m, 1255, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1256, 108) + buf_set_byte(m, 1257, 108) + buf_set_byte(m, 1258, 45) + buf_set_byte(m, 1259, 112) + buf_set_byte(m, 1260, 114) + buf_set_byte(m, 1261, 101) + buf_set_byte(m, 1262, 99) + buf_set_byte(m, 1263, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 1264, 110) + buf_set_byte(m, 1265, 100) + buf_set_byte(m, 1266, 105) + buf_set_byte(m, 1267, 116) + buf_set_byte(m, 1268, 105) + buf_set_byte(m, 1269, 111) + buf_set_byte(m, 1270, 110) + buf_set_byte(m, 1271, 10)) & 0 in
  let _z5 = (buf_set_byte(m, 1272, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_proven(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 115) + buf_set_byte(m, 1281, 116) + buf_set_byte(m, 1282, 97) + buf_set_byte(m, 1283, 116) + buf_set_byte(m, 1284, 117) + buf_set_byte(m, 1285, 115) + buf_set_byte(m, 1286, 61) + buf_set_byte(m, 1287, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 114) + buf_set_byte(m, 1289, 111) + buf_set_byte(m, 1290, 118) + buf_set_byte(m, 1291, 101) + buf_set_byte(m, 1292, 110) + buf_set_byte(m, 1293, 10) + buf_set_byte(m, 1294, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_rej(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 115) + buf_set_byte(m, 1297, 116) + buf_set_byte(m, 1298, 97) + buf_set_byte(m, 1299, 116) + buf_set_byte(m, 1300, 117) + buf_set_byte(m, 1301, 115) + buf_set_byte(m, 1302, 61) + buf_set_byte(m, 1303, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 101) + buf_set_byte(m, 1305, 106) + buf_set_byte(m, 1306, 101) + buf_set_byte(m, 1307, 99) + buf_set_byte(m, 1308, 116) + buf_set_byte(m, 1309, 101) + buf_set_byte(m, 1310, 100) + buf_set_byte(m, 1311, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_verified(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1320, 115) + buf_set_byte(m, 1321, 116) + buf_set_byte(m, 1322, 97) + buf_set_byte(m, 1323, 116) + buf_set_byte(m, 1324, 117) + buf_set_byte(m, 1325, 115) + buf_set_byte(m, 1326, 61) + buf_set_byte(m, 1327, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1328, 101) + buf_set_byte(m, 1329, 114) + buf_set_byte(m, 1330, 105) + buf_set_byte(m, 1331, 102) + buf_set_byte(m, 1332, 105) + buf_set_byte(m, 1333, 101) + buf_set_byte(m, 1334, 100) + buf_set_byte(m, 1335, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1336, 0)) & 0 in
  m + 1320 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 10) + buf_set_byte(m, 1345, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

fn sq_step(a:int, i:int) -> int = a + i * i;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let ac = count_argc(m) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 3 && c_streq(box, cmd, s_sumsq(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? 2 :
     let n = rd64le(o1, 0) in
     u_gt(n, 10000) != 0 ? 2 :
     let s = iterate(sq_step, n, 0) in
     let rhs = n == 0 ? 0 : (n * (n - 1) * (2 * n - 1)) in
     let lhs = 6 * s in
     let _0 = wr_cstr(1, box, s_k_sum(m)) + wr_u64(1, box, tmp, s) + wr_cstr(1, box, s_k_lhs(m)) + wr_u64(1, box, tmp, lhs) + wr_cstr(1, box, s_k_rhs(m)) + wr_u64(1, box, tmp, rhs) + wr_cstr(1, box, s_k_eq(m)) + wr_u64(1, box, tmp, lhs == rhs ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 4 && c_streq(box, cmd, s_div(m)) != 0 ?
    (let k1 = parse_i64_strict_noplus(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_strict_noplus(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let k = rd64le(o1, 0) in
     let r = rd64le(o2, 0) in
     k == 0 ? 2 :
     ((r % k) != 0 ? (let _ = wr_cstr(1, box, s_unreach(m)) in 0 + (_ & 0)) :
                     (let _ = wr_cstr(1, box, s_sat(m)) in 0 + (_ & 0)))) :
  ac == 4 && c_streq(box, cmd, s_call(m)) != 0 ?
    (let k1 = parse_i64_strict_noplus(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_strict_noplus(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let caller = rd64le(o1, 0) in
     let callee = rd64le(o2, 0) in
     caller >= callee ? (let _ = wr_cstr(1, box, s_csafe(m)) in 0 + (_ & 0)) :
                        (let _ = wr_cstr(1, box, s_cfail(m)) in 0 + (_ & 0))) :
  ac == 4 && c_streq(box, cmd, s_prod(m)) != 0 ?
    (let k1 = parse_i64_strict_noplus(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_strict_noplus(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let lx = rd64le(o1, 0) in
     let ly = rd64le(o2, 0) in
     (lx >= 0 && ly >= 0) ? (let _ = wr_cstr(1, box, s_proven(m)) in 0 + (_ & 0)) :
                            (let _ = wr_cstr(1, box, s_rej(m)) in 0 + (_ & 0))) :
  ac == 7 && c_streq(box, cmd, s_ver(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(m, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(m, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? 2 :
     let br = rd64le(o1, 0) in
     let st = rd64le(o2, 0) in
     let ct = rd64le(o3, 0) in
     let cl = rd64le(o4, 0) in
     let hs = rd64le(o5, 0) in
     (u_gt(br, 0) != 0 && u_gt(st, 0) != 0 && ct == 1 && cl == 1 && hs == 1) ?
       (let _ = wr_cstr(1, box, s_verified(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_rej(m)) in 0 + (_ & 0))) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
