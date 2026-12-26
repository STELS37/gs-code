// Pure-GS zero-libc port of phase69_evolution_chain_core_harness.c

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
fn s_match(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 109) + buf_set_byte(m, 1041, 97) + buf_set_byte(m, 1042, 116) + buf_set_byte(m, 1043, 99) + buf_set_byte(m, 1044, 104) + buf_set_byte(m, 1045, 95) + buf_set_byte(m, 1046, 116) + buf_set_byte(m, 1047, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 97) + buf_set_byte(m, 1049, 110) + buf_set_byte(m, 1050, 115) + buf_set_byte(m, 1051, 105) + buf_set_byte(m, 1052, 116) + buf_set_byte(m, 1053, 105) + buf_set_byte(m, 1054, 111) + buf_set_byte(m, 1055, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1056, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_factor(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 102) + buf_set_byte(m, 1065, 97) + buf_set_byte(m, 1066, 99) + buf_set_byte(m, 1067, 116) + buf_set_byte(m, 1068, 111) + buf_set_byte(m, 1069, 114) + buf_set_byte(m, 1070, 95) + buf_set_byte(m, 1071, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 117) + buf_set_byte(m, 1073, 100) + buf_set_byte(m, 1074, 103) + buf_set_byte(m, 1075, 101) + buf_set_byte(m, 1076, 116) + buf_set_byte(m, 1077, 0)) & 0 in
  m + 1064 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_aff(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 97) + buf_set_byte(m, 1081, 102) + buf_set_byte(m, 1082, 102) + buf_set_byte(m, 1083, 105) + buf_set_byte(m, 1084, 110) + buf_set_byte(m, 1085, 101) + buf_set_byte(m, 1086, 95) + buf_set_byte(m, 1087, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 1088, 111) + buf_set_byte(m, 1089, 109) + buf_set_byte(m, 1090, 112) + buf_set_byte(m, 1091, 111) + buf_set_byte(m, 1092, 115) + buf_set_byte(m, 1093, 101) + buf_set_byte(m, 1094, 0)) & 0 in
  m + 1080 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_reval(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 114) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 99) + buf_set_byte(m, 1099, 105) + buf_set_byte(m, 1100, 112) + buf_set_byte(m, 1101, 101) + buf_set_byte(m, 1102, 95) + buf_set_byte(m, 1103, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1104, 118) + buf_set_byte(m, 1105, 97) + buf_set_byte(m, 1106, 108) + buf_set_byte(m, 1107, 0)) & 0 in
  m + 1096 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_rdedup(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 114) + buf_set_byte(m, 1113, 101) + buf_set_byte(m, 1114, 99) + buf_set_byte(m, 1115, 105) + buf_set_byte(m, 1116, 112) + buf_set_byte(m, 1117, 101) + buf_set_byte(m, 1118, 95) + buf_set_byte(m, 1119, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 101) + buf_set_byte(m, 1121, 100) + buf_set_byte(m, 1122, 117) + buf_set_byte(m, 1123, 112) + buf_set_byte(m, 1124, 0)) & 0 in
  m + 1112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_miss(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 69) + buf_set_byte(m, 1129, 82) + buf_set_byte(m, 1130, 82) + buf_set_byte(m, 1131, 61) + buf_set_byte(m, 1132, 109) + buf_set_byte(m, 1133, 105) + buf_set_byte(m, 1134, 115) + buf_set_byte(m, 1135, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 105) + buf_set_byte(m, 1137, 110) + buf_set_byte(m, 1138, 103) + buf_set_byte(m, 1139, 95) + buf_set_byte(m, 1140, 99) + buf_set_byte(m, 1141, 109) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1144, 0)) & 0 in
  m + 1128 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bad(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 98) + buf_set_byte(m, 1157, 97) + buf_set_byte(m, 1158, 100) + buf_set_byte(m, 1159, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 97) + buf_set_byte(m, 1161, 114) + buf_set_byte(m, 1162, 103) + buf_set_byte(m, 1163, 115) + buf_set_byte(m, 1164, 10) + buf_set_byte(m, 1165, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 61) + buf_set_byte(m, 1172, 117) + buf_set_byte(m, 1173, 110) + buf_set_byte(m, 1174, 107) + buf_set_byte(m, 1175, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 111) + buf_set_byte(m, 1177, 119) + buf_set_byte(m, 1178, 110) + buf_set_byte(m, 1179, 95) + buf_set_byte(m, 1180, 99) + buf_set_byte(m, 1181, 109) + buf_set_byte(m, 1182, 100) + buf_set_byte(m, 1183, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1184, 0)) & 0 in
  m + 1168 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 83) + buf_set_byte(m, 1193, 69) + buf_set_byte(m, 1194, 76) + buf_set_byte(m, 1195, 70) + buf_set_byte(m, 1196, 84) + buf_set_byte(m, 1197, 69) + buf_set_byte(m, 1198, 83) + buf_set_byte(m, 1199, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 95) + buf_set_byte(m, 1201, 80) + buf_set_byte(m, 1202, 65) + buf_set_byte(m, 1203, 83) + buf_set_byte(m, 1204, 83) + buf_set_byte(m, 1205, 32) + buf_set_byte(m, 1206, 101) + buf_set_byte(m, 1207, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 1208, 111) + buf_set_byte(m, 1209, 108) + buf_set_byte(m, 1210, 117) + buf_set_byte(m, 1211, 116) + buf_set_byte(m, 1212, 105) + buf_set_byte(m, 1213, 111) + buf_set_byte(m, 1214, 110) + buf_set_byte(m, 1215, 95)) & 0 in
  let _z3 = (buf_set_byte(m, 1216, 99) + buf_set_byte(m, 1217, 104) + buf_set_byte(m, 1218, 97) + buf_set_byte(m, 1219, 105) + buf_set_byte(m, 1220, 110) + buf_set_byte(m, 1221, 61) + buf_set_byte(m, 1222, 56) + buf_set_byte(m, 1223, 47)) & 0 in
  let _z4 = (buf_set_byte(m, 1224, 56) + buf_set_byte(m, 1225, 10) + buf_set_byte(m, 1226, 0)) & 0 in
  m + 1192 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_m_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 80) + buf_set_byte(m, 1233, 65) + buf_set_byte(m, 1234, 83) + buf_set_byte(m, 1235, 83) + buf_set_byte(m, 1236, 32) + buf_set_byte(m, 1237, 109) + buf_set_byte(m, 1238, 97) + buf_set_byte(m, 1239, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 99) + buf_set_byte(m, 1241, 104) + buf_set_byte(m, 1242, 61) + buf_set_byte(m, 1243, 49) + buf_set_byte(m, 1244, 32) + buf_set_byte(m, 1245, 100) + buf_set_byte(m, 1246, 101) + buf_set_byte(m, 1247, 112)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 116) + buf_set_byte(m, 1249, 104) + buf_set_byte(m, 1250, 61) + buf_set_byte(m, 1251, 51) + buf_set_byte(m, 1252, 10) + buf_set_byte(m, 1253, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_m_hole(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 69) + buf_set_byte(m, 1257, 82) + buf_set_byte(m, 1258, 82) + buf_set_byte(m, 1259, 61) + buf_set_byte(m, 1260, 104) + buf_set_byte(m, 1261, 111) + buf_set_byte(m, 1262, 108) + buf_set_byte(m, 1263, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1264, 95) + buf_set_byte(m, 1265, 109) + buf_set_byte(m, 1266, 105) + buf_set_byte(m, 1267, 115) + buf_set_byte(m, 1268, 109) + buf_set_byte(m, 1269, 97) + buf_set_byte(m, 1270, 116) + buf_set_byte(m, 1271, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 1272, 104) + buf_set_byte(m, 1273, 10) + buf_set_byte(m, 1274, 0)) & 0 in
  m + 1256 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_m_param(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 69) + buf_set_byte(m, 1281, 82) + buf_set_byte(m, 1282, 82) + buf_set_byte(m, 1283, 61) + buf_set_byte(m, 1284, 112) + buf_set_byte(m, 1285, 97) + buf_set_byte(m, 1286, 114) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 109) + buf_set_byte(m, 1289, 95) + buf_set_byte(m, 1290, 109) + buf_set_byte(m, 1291, 105) + buf_set_byte(m, 1292, 115) + buf_set_byte(m, 1293, 109) + buf_set_byte(m, 1294, 97) + buf_set_byte(m, 1295, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1296, 99) + buf_set_byte(m, 1297, 104) + buf_set_byte(m, 1298, 10) + buf_set_byte(m, 1299, 0)) & 0 in
  m + 1280 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_f_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1304, 80) + buf_set_byte(m, 1305, 65) + buf_set_byte(m, 1306, 83) + buf_set_byte(m, 1307, 83) + buf_set_byte(m, 1308, 32) + buf_set_byte(m, 1309, 109) + buf_set_byte(m, 1310, 97) + buf_set_byte(m, 1311, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1312, 99) + buf_set_byte(m, 1313, 104) + buf_set_byte(m, 1314, 101) + buf_set_byte(m, 1315, 100) + buf_set_byte(m, 1316, 61) + buf_set_byte(m, 1317, 49) + buf_set_byte(m, 1318, 32) + buf_set_byte(m, 1319, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1320, 101) + buf_set_byte(m, 1321, 110) + buf_set_byte(m, 1322, 103) + buf_set_byte(m, 1323, 116) + buf_set_byte(m, 1324, 104) + buf_set_byte(m, 1325, 61) + buf_set_byte(m, 1326, 0)) & 0 in
  m + 1304 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_f_nodes(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 110) + buf_set_byte(m, 1330, 111) + buf_set_byte(m, 1331, 100) + buf_set_byte(m, 1332, 101) + buf_set_byte(m, 1333, 115) + buf_set_byte(m, 1334, 61) + buf_set_byte(m, 1335, 0)) & 0 in
  m + 1328 + ((_z0) & 0);

effect(mmap)
fn s_f_mi(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1336, 80) + buf_set_byte(m, 1337, 65) + buf_set_byte(m, 1338, 83) + buf_set_byte(m, 1339, 83) + buf_set_byte(m, 1340, 32) + buf_set_byte(m, 1341, 109) + buf_set_byte(m, 1342, 97) + buf_set_byte(m, 1343, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1344, 99) + buf_set_byte(m, 1345, 104) + buf_set_byte(m, 1346, 101) + buf_set_byte(m, 1347, 100) + buf_set_byte(m, 1348, 61) + buf_set_byte(m, 1349, 48) + buf_set_byte(m, 1350, 32) + buf_set_byte(m, 1351, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1352, 101) + buf_set_byte(m, 1353, 97) + buf_set_byte(m, 1354, 115) + buf_set_byte(m, 1355, 111) + buf_set_byte(m, 1356, 110) + buf_set_byte(m, 1357, 61) + buf_set_byte(m, 1358, 109) + buf_set_byte(m, 1359, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1360, 120) + buf_set_byte(m, 1361, 95) + buf_set_byte(m, 1362, 105) + buf_set_byte(m, 1363, 116) + buf_set_byte(m, 1364, 101) + buf_set_byte(m, 1365, 114) + buf_set_byte(m, 1366, 97) + buf_set_byte(m, 1367, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1368, 105) + buf_set_byte(m, 1369, 111) + buf_set_byte(m, 1370, 110) + buf_set_byte(m, 1371, 115) + buf_set_byte(m, 1372, 32) + buf_set_byte(m, 1373, 110) + buf_set_byte(m, 1374, 111) + buf_set_byte(m, 1375, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 1376, 101) + buf_set_byte(m, 1377, 115) + buf_set_byte(m, 1378, 61) + buf_set_byte(m, 1379, 0)) & 0 in
  m + 1336 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_f_wb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1384, 80) + buf_set_byte(m, 1385, 65) + buf_set_byte(m, 1386, 83) + buf_set_byte(m, 1387, 83) + buf_set_byte(m, 1388, 32) + buf_set_byte(m, 1389, 109) + buf_set_byte(m, 1390, 97) + buf_set_byte(m, 1391, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1392, 99) + buf_set_byte(m, 1393, 104) + buf_set_byte(m, 1394, 101) + buf_set_byte(m, 1395, 100) + buf_set_byte(m, 1396, 61) + buf_set_byte(m, 1397, 48) + buf_set_byte(m, 1398, 32) + buf_set_byte(m, 1399, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1400, 101) + buf_set_byte(m, 1401, 97) + buf_set_byte(m, 1402, 115) + buf_set_byte(m, 1403, 111) + buf_set_byte(m, 1404, 110) + buf_set_byte(m, 1405, 61) + buf_set_byte(m, 1406, 119) + buf_set_byte(m, 1407, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 1408, 114) + buf_set_byte(m, 1409, 107) + buf_set_byte(m, 1410, 95) + buf_set_byte(m, 1411, 98) + buf_set_byte(m, 1412, 117) + buf_set_byte(m, 1413, 100) + buf_set_byte(m, 1414, 103) + buf_set_byte(m, 1415, 101)) & 0 in
  let _z4 = (buf_set_byte(m, 1416, 116) + buf_set_byte(m, 1417, 32) + buf_set_byte(m, 1418, 110) + buf_set_byte(m, 1419, 111) + buf_set_byte(m, 1420, 100) + buf_set_byte(m, 1421, 101) + buf_set_byte(m, 1422, 115) + buf_set_byte(m, 1423, 61)) & 0 in
  let _z5 = (buf_set_byte(m, 1424, 0)) & 0 in
  m + 1384 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_aff_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1432, 80) + buf_set_byte(m, 1433, 65) + buf_set_byte(m, 1434, 83) + buf_set_byte(m, 1435, 83) + buf_set_byte(m, 1436, 32) + buf_set_byte(m, 1437, 109) + buf_set_byte(m, 1438, 101) + buf_set_byte(m, 1439, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1440, 104) + buf_set_byte(m, 1441, 111) + buf_set_byte(m, 1442, 100) + buf_set_byte(m, 1443, 61) + buf_set_byte(m, 1444, 105) + buf_set_byte(m, 1445, 110) + buf_set_byte(m, 1446, 116) + buf_set_byte(m, 1447, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1448, 103) + buf_set_byte(m, 1449, 101) + buf_set_byte(m, 1450, 114) + buf_set_byte(m, 1451, 45) + buf_set_byte(m, 1452, 97) + buf_set_byte(m, 1453, 102) + buf_set_byte(m, 1454, 102) + buf_set_byte(m, 1455, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 1456, 110) + buf_set_byte(m, 1457, 101) + buf_set_byte(m, 1458, 32) + buf_set_byte(m, 1459, 97) + buf_set_byte(m, 1460, 61) + buf_set_byte(m, 1461, 0)) & 0 in
  m + 1432 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1464, 32) + buf_set_byte(m, 1465, 98) + buf_set_byte(m, 1466, 61) + buf_set_byte(m, 1467, 0)) & 0 in
  m + 1464 + ((_z0) & 0);

effect(mmap)
fn s_val(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 80) + buf_set_byte(m, 1473, 65) + buf_set_byte(m, 1474, 83) + buf_set_byte(m, 1475, 83) + buf_set_byte(m, 1476, 32) + buf_set_byte(m, 1477, 118) + buf_set_byte(m, 1478, 97) + buf_set_byte(m, 1479, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 61) + buf_set_byte(m, 1481, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_dedup(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 80) + buf_set_byte(m, 1489, 65) + buf_set_byte(m, 1490, 83) + buf_set_byte(m, 1491, 83) + buf_set_byte(m, 1492, 32) + buf_set_byte(m, 1493, 114) + buf_set_byte(m, 1494, 101) + buf_set_byte(m, 1495, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 105) + buf_set_byte(m, 1497, 112) + buf_set_byte(m, 1498, 101) + buf_set_byte(m, 1499, 115) + buf_set_byte(m, 1500, 68) + buf_set_byte(m, 1501, 101) + buf_set_byte(m, 1502, 114) + buf_set_byte(m, 1503, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 1504, 118) + buf_set_byte(m, 1505, 101) + buf_set_byte(m, 1506, 100) + buf_set_byte(m, 1507, 61) + buf_set_byte(m, 1508, 49) + buf_set_byte(m, 1509, 32) + buf_set_byte(m, 1510, 99) + buf_set_byte(m, 1511, 104)) & 0 in
  let _z3 = (buf_set_byte(m, 1512, 97) + buf_set_byte(m, 1513, 105) + buf_set_byte(m, 1514, 110) + buf_set_byte(m, 1515, 115) + buf_set_byte(m, 1516, 61) + buf_set_byte(m, 1517, 50) + buf_set_byte(m, 1518, 32) + buf_set_byte(m, 1519, 109)) & 0 in
  let _z4 = (buf_set_byte(m, 1520, 101) + buf_set_byte(m, 1521, 116) + buf_set_byte(m, 1522, 104) + buf_set_byte(m, 1523, 111) + buf_set_byte(m, 1524, 100) + buf_set_byte(m, 1525, 61) + buf_set_byte(m, 1526, 105) + buf_set_byte(m, 1527, 110)) & 0 in
  let _z5 = (buf_set_byte(m, 1528, 116) + buf_set_byte(m, 1529, 101) + buf_set_byte(m, 1530, 103) + buf_set_byte(m, 1531, 101) + buf_set_byte(m, 1532, 114) + buf_set_byte(m, 1533, 45) + buf_set_byte(m, 1534, 97) + buf_set_byte(m, 1535, 102)) & 0 in
  let _z6 = (buf_set_byte(m, 1536, 102) + buf_set_byte(m, 1537, 105) + buf_set_byte(m, 1538, 110) + buf_set_byte(m, 1539, 101) + buf_set_byte(m, 1540, 32) + buf_set_byte(m, 1541, 97) + buf_set_byte(m, 1542, 61) + buf_set_byte(m, 1543, 0)) & 0 in
  m + 1488 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1544, 10) + buf_set_byte(m, 1545, 0)) & 0 in
  m + 1544 + ((_z0) & 0);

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
  ac < 2 ? (let _ = wr_cstr(1, box, s_miss(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_match(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let md = rd64le(o1, 0) in
     md == 0 ? (let _ = wr_cstr(1, box, s_m_ok(m)) in 0 + (_ & 0)) :
     md == 1 ? (let _ = wr_cstr(1, box, s_m_hole(m)) in 2 + (_ & 0)) :
     md == 2 ? (let _ = wr_cstr(1, box, s_m_param(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0))) :
  c_streq(box, cmd, s_factor(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let depth = rd64le(o1, 0) in
     let mi = rd64le(o2, 0) in
     let wb = rd64le(o3, 0) in
     (depth < 1 || depth > 1024 || mi < 0 || wb < 0) ?
       (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let nodes = depth + 1 in
     depth > mi ? (let _ = wr_cstr(1, box, s_f_mi(m)) + wr_i64(1, box, tmp, nodes) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
     depth > wb ? (let _ = wr_cstr(1, box, s_f_wb(m)) + wr_i64(1, box, tmp, nodes) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_f_ok(m)) + wr_i64(1, box, tmp, depth) + wr_cstr(1, box, s_f_nodes(m)) + wr_i64(1, box, tmp, nodes) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_aff(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let a1 = rd64le(o1, 0) in
     let b1 = rd64le(o2, 0) in
     let a2 = rd64le(o3, 0) in
     let b2 = rd64le(o4, 0) in
     let oa = a2 * a1 in
     let ob = a2 * b1 + b2 in
     let _ = wr_cstr(1, box, s_aff_a(m)) + wr_i64(1, box, tmp, oa) + wr_cstr(1, box, s_b(m)) + wr_i64(1, box, tmp, ob) + wr_cstr(1, box, s_nl(m)) in
     0 + (_ & 0)) :
  c_streq(box, cmd, s_reval(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let a1 = rd64le(o1, 0) in
     let b1 = rd64le(o2, 0) in
     let a2 = rd64le(o3, 0) in
     let b2 = rd64le(o4, 0) in
     let x = rd64le(o5, 0) in
     let oa = a2 * a1 in
     let ob = a2 * b1 + b2 in
     let _ = wr_cstr(1, box, s_val(m)) + wr_i64(1, box, tmp, oa * x + ob) + wr_cstr(1, box, s_nl(m)) in
     0 + (_ & 0)) :
  c_streq(box, cmd, s_rdedup(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(1, box, s_bad(m)) in 2 + (_ & 0)) :
     let a1 = rd64le(o1, 0) in
     let b1 = rd64le(o2, 0) in
     let a2 = rd64le(o3, 0) in
     let b2 = rd64le(o4, 0) in
     let oa = a2 * a1 in
     let ob = a2 * b1 + b2 in
     let _ = wr_cstr(1, box, s_dedup(m)) + wr_i64(1, box, tmp, oa) + wr_cstr(1, box, s_b(m)) + wr_i64(1, box, tmp, ob) + wr_cstr(1, box, s_nl(m)) in
     0 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
