// Pure-GS zero-libc port of phase92_native_visual_composition_core_harness.c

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
fn s_split3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 115) + buf_set_byte(m, 1041, 112) + buf_set_byte(m, 1042, 108) + buf_set_byte(m, 1043, 105) + buf_set_byte(m, 1044, 116) + buf_set_byte(m, 1045, 51) + buf_set_byte(m, 1046, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_coupled(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 99) + buf_set_byte(m, 1049, 111) + buf_set_byte(m, 1050, 117) + buf_set_byte(m, 1051, 112) + buf_set_byte(m, 1052, 108) + buf_set_byte(m, 1053, 101) + buf_set_byte(m, 1054, 100) + buf_set_byte(m, 1055, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_center(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 99) + buf_set_byte(m, 1057, 101) + buf_set_byte(m, 1058, 110) + buf_set_byte(m, 1059, 116) + buf_set_byte(m, 1060, 101) + buf_set_byte(m, 1061, 114) + buf_set_byte(m, 1062, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_fixed(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 102) + buf_set_byte(m, 1065, 105) + buf_set_byte(m, 1066, 120) + buf_set_byte(m, 1067, 101) + buf_set_byte(m, 1068, 100) + buf_set_byte(m, 1069, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_clip(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 99) + buf_set_byte(m, 1073, 108) + buf_set_byte(m, 1074, 105) + buf_set_byte(m, 1075, 112) + buf_set_byte(m, 1076, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_interval(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 105) + buf_set_byte(m, 1081, 110) + buf_set_byte(m, 1082, 116) + buf_set_byte(m, 1083, 101) + buf_set_byte(m, 1084, 114) + buf_set_byte(m, 1085, 118) + buf_set_byte(m, 1086, 97) + buf_set_byte(m, 1087, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1088, 0)) & 0 in
  m + 1080 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 83) + buf_set_byte(m, 1097, 69) + buf_set_byte(m, 1098, 76) + buf_set_byte(m, 1099, 70) + buf_set_byte(m, 1100, 84) + buf_set_byte(m, 1101, 69) + buf_set_byte(m, 1102, 83) + buf_set_byte(m, 1103, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1104, 95) + buf_set_byte(m, 1105, 80) + buf_set_byte(m, 1106, 65) + buf_set_byte(m, 1107, 83) + buf_set_byte(m, 1108, 83) + buf_set_byte(m, 1109, 32) + buf_set_byte(m, 1110, 56) + buf_set_byte(m, 1111, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1112, 56) + buf_set_byte(m, 1113, 10) + buf_set_byte(m, 1114, 0)) & 0 in
  m + 1096 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_unres(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 115) + buf_set_byte(m, 1121, 116) + buf_set_byte(m, 1122, 97) + buf_set_byte(m, 1123, 116) + buf_set_byte(m, 1124, 117) + buf_set_byte(m, 1125, 115) + buf_set_byte(m, 1126, 61) + buf_set_byte(m, 1127, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 110) + buf_set_byte(m, 1129, 114) + buf_set_byte(m, 1130, 101) + buf_set_byte(m, 1131, 115) + buf_set_byte(m, 1132, 111) + buf_set_byte(m, 1133, 108) + buf_set_byte(m, 1134, 118) + buf_set_byte(m, 1135, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1136, 100) + buf_set_byte(m, 1137, 10) + buf_set_byte(m, 1138, 0)) & 0 in
  m + 1120 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_placed(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 115) + buf_set_byte(m, 1145, 116) + buf_set_byte(m, 1146, 97) + buf_set_byte(m, 1147, 116) + buf_set_byte(m, 1148, 117) + buf_set_byte(m, 1149, 115) + buf_set_byte(m, 1150, 61) + buf_set_byte(m, 1151, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1152, 108) + buf_set_byte(m, 1153, 97) + buf_set_byte(m, 1154, 99) + buf_set_byte(m, 1155, 101) + buf_set_byte(m, 1156, 100) + buf_set_byte(m, 1157, 10) + buf_set_byte(m, 1158, 0)) & 0 in
  m + 1144 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_fixed_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 115) + buf_set_byte(m, 1161, 116) + buf_set_byte(m, 1162, 97) + buf_set_byte(m, 1163, 116) + buf_set_byte(m, 1164, 117) + buf_set_byte(m, 1165, 115) + buf_set_byte(m, 1166, 61) + buf_set_byte(m, 1167, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 108) + buf_set_byte(m, 1169, 97) + buf_set_byte(m, 1170, 99) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 100) + buf_set_byte(m, 1173, 32) + buf_set_byte(m, 1174, 97) + buf_set_byte(m, 1175, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 120) + buf_set_byte(m, 1177, 61) + buf_set_byte(m, 1178, 48) + buf_set_byte(m, 1179, 32) + buf_set_byte(m, 1180, 97) + buf_set_byte(m, 1181, 95) + buf_set_byte(m, 1182, 119) + buf_set_byte(m, 1183, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1184, 49) + buf_set_byte(m, 1185, 48) + buf_set_byte(m, 1186, 48) + buf_set_byte(m, 1187, 10) + buf_set_byte(m, 1188, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_m1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 109) + buf_set_byte(m, 1193, 97) + buf_set_byte(m, 1194, 116) + buf_set_byte(m, 1195, 99) + buf_set_byte(m, 1196, 104) + buf_set_byte(m, 1197, 61) + buf_set_byte(m, 1198, 49) + buf_set_byte(m, 1199, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 0)) & 0 in
  m + 1192 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_m0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 109) + buf_set_byte(m, 1209, 97) + buf_set_byte(m, 1210, 116) + buf_set_byte(m, 1211, 99) + buf_set_byte(m, 1212, 104) + buf_set_byte(m, 1213, 61) + buf_set_byte(m, 1214, 48) + buf_set_byte(m, 1215, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1216, 0)) & 0 in
  m + 1208 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_sp_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 115) + buf_set_byte(m, 1225, 116) + buf_set_byte(m, 1226, 97) + buf_set_byte(m, 1227, 116) + buf_set_byte(m, 1228, 117) + buf_set_byte(m, 1229, 115) + buf_set_byte(m, 1230, 61) + buf_set_byte(m, 1231, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1232, 108) + buf_set_byte(m, 1233, 97) + buf_set_byte(m, 1234, 99) + buf_set_byte(m, 1235, 101) + buf_set_byte(m, 1236, 100) + buf_set_byte(m, 1237, 32) + buf_set_byte(m, 1238, 97) + buf_set_byte(m, 1239, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1240, 120) + buf_set_byte(m, 1241, 61) + buf_set_byte(m, 1242, 48) + buf_set_byte(m, 1243, 32) + buf_set_byte(m, 1244, 97) + buf_set_byte(m, 1245, 95) + buf_set_byte(m, 1246, 119) + buf_set_byte(m, 1247, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1248, 0)) & 0 in
  m + 1224 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_sp_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 32) + buf_set_byte(m, 1257, 98) + buf_set_byte(m, 1258, 95) + buf_set_byte(m, 1259, 120) + buf_set_byte(m, 1260, 61) + buf_set_byte(m, 1261, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_sp_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 32) + buf_set_byte(m, 1265, 98) + buf_set_byte(m, 1266, 95) + buf_set_byte(m, 1267, 119) + buf_set_byte(m, 1268, 61) + buf_set_byte(m, 1269, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_cp_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 115) + buf_set_byte(m, 1273, 116) + buf_set_byte(m, 1274, 97) + buf_set_byte(m, 1275, 116) + buf_set_byte(m, 1276, 117) + buf_set_byte(m, 1277, 115) + buf_set_byte(m, 1278, 61) + buf_set_byte(m, 1279, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 108) + buf_set_byte(m, 1281, 97) + buf_set_byte(m, 1282, 99) + buf_set_byte(m, 1283, 101) + buf_set_byte(m, 1284, 100) + buf_set_byte(m, 1285, 32) + buf_set_byte(m, 1286, 97) + buf_set_byte(m, 1287, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1288, 120) + buf_set_byte(m, 1289, 61) + buf_set_byte(m, 1290, 52) + buf_set_byte(m, 1291, 48) + buf_set_byte(m, 1292, 32) + buf_set_byte(m, 1293, 97) + buf_set_byte(m, 1294, 95) + buf_set_byte(m, 1295, 121)) & 0 in
  let _z3 = (buf_set_byte(m, 1296, 61) + buf_set_byte(m, 1297, 49) + buf_set_byte(m, 1298, 52) + buf_set_byte(m, 1299, 32) + buf_set_byte(m, 1300, 97) + buf_set_byte(m, 1301, 95) + buf_set_byte(m, 1302, 119) + buf_set_byte(m, 1303, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1304, 54) + buf_set_byte(m, 1305, 48) + buf_set_byte(m, 1306, 32) + buf_set_byte(m, 1307, 97) + buf_set_byte(m, 1308, 95) + buf_set_byte(m, 1309, 104) + buf_set_byte(m, 1310, 61) + buf_set_byte(m, 1311, 0)) & 0 in
  m + 1272 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_cp_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 98) + buf_set_byte(m, 1314, 95) + buf_set_byte(m, 1315, 120) + buf_set_byte(m, 1316, 61) + buf_set_byte(m, 1317, 56) + buf_set_byte(m, 1318, 48) + buf_set_byte(m, 1319, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 98) + buf_set_byte(m, 1321, 95) + buf_set_byte(m, 1322, 121) + buf_set_byte(m, 1323, 61) + buf_set_byte(m, 1324, 49) + buf_set_byte(m, 1325, 48) + buf_set_byte(m, 1326, 32) + buf_set_byte(m, 1327, 98)) & 0 in
  let _z2 = (buf_set_byte(m, 1328, 95) + buf_set_byte(m, 1329, 119) + buf_set_byte(m, 1330, 61) + buf_set_byte(m, 1331, 0)) & 0 in
  m + 1312 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_cp_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1336, 32) + buf_set_byte(m, 1337, 98) + buf_set_byte(m, 1338, 95) + buf_set_byte(m, 1339, 104) + buf_set_byte(m, 1340, 61) + buf_set_byte(m, 1341, 0)) & 0 in
  m + 1336 + ((_z0) & 0);

effect(mmap)
fn s_ct_a(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 115) + buf_set_byte(m, 1345, 116) + buf_set_byte(m, 1346, 97) + buf_set_byte(m, 1347, 116) + buf_set_byte(m, 1348, 117) + buf_set_byte(m, 1349, 115) + buf_set_byte(m, 1350, 61) + buf_set_byte(m, 1351, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 108) + buf_set_byte(m, 1353, 97) + buf_set_byte(m, 1354, 99) + buf_set_byte(m, 1355, 101) + buf_set_byte(m, 1356, 100) + buf_set_byte(m, 1357, 32) + buf_set_byte(m, 1358, 97) + buf_set_byte(m, 1359, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1360, 120) + buf_set_byte(m, 1361, 61) + buf_set_byte(m, 1362, 0)) & 0 in
  m + 1344 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_ct_b(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1368, 32) + buf_set_byte(m, 1369, 97) + buf_set_byte(m, 1370, 95) + buf_set_byte(m, 1371, 119) + buf_set_byte(m, 1372, 61) + buf_set_byte(m, 1373, 56) + buf_set_byte(m, 1374, 48) + buf_set_byte(m, 1375, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1376, 98) + buf_set_byte(m, 1377, 95) + buf_set_byte(m, 1378, 120) + buf_set_byte(m, 1379, 61) + buf_set_byte(m, 1380, 0)) & 0 in
  m + 1368 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ct_c(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1384, 32) + buf_set_byte(m, 1385, 98) + buf_set_byte(m, 1386, 95) + buf_set_byte(m, 1387, 119) + buf_set_byte(m, 1388, 61) + buf_set_byte(m, 1389, 56) + buf_set_byte(m, 1390, 48) + buf_set_byte(m, 1391, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1392, 0)) & 0 in
  m + 1384 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1400, 10) + buf_set_byte(m, 1401, 0)) & 0 in
  m + 1400 + ((_z0) & 0);

fn u_div3(v:int) -> int =
  v >= 0 ? (v / 3) :
  let q = (((v >> 1) & 9223372036854775807) / 3) * 2 in
  let r = v - q * 3 in
  r < 0 ? q - 1 :
  r >= 3 ? q + 1 : q;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let ac = count_argc(m) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 3 && c_streq(box, cmd, s_split3(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? 2 :
     let w = rd64le(o1, 0) in
     let a = u_div3(w + 1) in
     let b = w - a in
     let _0 = wr_cstr(1, box, s_sp_a(m)) + wr_u64(1, box, tmp, a) + wr_cstr(1, box, s_sp_b(m)) + wr_u64(1, box, tmp, a) + wr_cstr(1, box, s_sp_c(m)) + wr_u64(1, box, tmp, b) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 4 && c_streq(box, cmd, s_coupled(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let w = rd64le(o1, 0) in
     let h = rd64le(o2, 0) in
     u_le(w, 80) != 0 ? (let _ = wr_cstr(1, box, s_unres(m)) in 0 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, s_cp_a(m)) + wr_u64(1, box, tmp, h) + wr_cstr(1, box, s_cp_b(m)) + wr_u64(1, box, tmp, w - 80) + wr_cstr(1, box, s_cp_c(m)) + wr_u64(1, box, tmp, h) + wr_cstr(1, box, s_nl(m)) in
      0 + (_0 & 0))) :
  ac == 3 && c_streq(box, cmd, s_center(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? 2 :
     let w = rd64le(o1, 0) in
     (u_lt(w, 180) != 0 || (w & 1) != 0) ? (let _ = wr_cstr(1, box, s_unres(m)) in 0 + (_ & 0)) :
     let hw = (w >> 1) & 9223372036854775807 in
     let c1 = hw - 50 in
     let c2 = hw + 50 in
     let _0 = wr_cstr(1, box, s_ct_a(m)) + wr_u64(1, box, tmp, c1 - 40) + wr_cstr(1, box, s_ct_b(m)) + wr_u64(1, box, tmp, c2 - 40) + wr_cstr(1, box, s_ct_c(m)) in
     0 + (_0 & 0)) :
  ac == 3 && c_streq(box, cmd, s_fixed(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? 2 :
     let w = rd64le(o1, 0) in
     w == 100 ? (let _ = wr_cstr(1, box, s_fixed_ok(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_unres(m)) in 0 + (_ & 0))) :
  ac == 4 && c_streq(box, cmd, s_clip(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let nh = rd64le(o1, 0) in
     let th = rd64le(o2, 0) in
     u_le(nh, th) != 0 ? (let _ = wr_cstr(1, box, s_placed(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_unres(m)) in 0 + (_ & 0))) :
  ac == 5 && c_streq(box, cmd, s_interval(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let mn = rd64le(o1, 0) in
     let mx = rd64le(o2, 0) in
     let w = rd64le(o3, 0) in
     u_gt(mn, mx) != 0 ? 2 :
     (u_ge(w, mn) != 0 && u_le(w, mx) != 0) ?
       (let _ = wr_cstr(1, box, s_m1(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_m0(m)) in 0 + (_ & 0))) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
