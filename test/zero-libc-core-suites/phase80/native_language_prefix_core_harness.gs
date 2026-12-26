// Pure-GS zero-libc port of phase80_native_language_prefix_core_harness.c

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
  let _z0 = (buf_set_byte(m, 1040, 109) + buf_set_byte(m, 1041, 97) + buf_set_byte(m, 1042, 116) + buf_set_byte(m, 1043, 99) + buf_set_byte(m, 1044, 104) + buf_set_byte(m, 1045, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_pages(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 112) + buf_set_byte(m, 1049, 97) + buf_set_byte(m, 1050, 103) + buf_set_byte(m, 1051, 101) + buf_set_byte(m, 1052, 115) + buf_set_byte(m, 1053, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_budget(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 98) + buf_set_byte(m, 1057, 117) + buf_set_byte(m, 1058, 100) + buf_set_byte(m, 1059, 103) + buf_set_byte(m, 1060, 101) + buf_set_byte(m, 1061, 116) + buf_set_byte(m, 1062, 0)) & 0 in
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
fn s_k_matched(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 109) + buf_set_byte(m, 1097, 97) + buf_set_byte(m, 1098, 116) + buf_set_byte(m, 1099, 99) + buf_set_byte(m, 1100, 104) + buf_set_byte(m, 1101, 101) + buf_set_byte(m, 1102, 100) + buf_set_byte(m, 1103, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1104, 0)) & 0 in
  m + 1096 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_reused(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 114) + buf_set_byte(m, 1114, 101) + buf_set_byte(m, 1115, 117) + buf_set_byte(m, 1116, 115) + buf_set_byte(m, 1117, 101) + buf_set_byte(m, 1118, 100) + buf_set_byte(m, 1119, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 0)) & 0 in
  m + 1112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_comp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 32) + buf_set_byte(m, 1129, 99) + buf_set_byte(m, 1130, 111) + buf_set_byte(m, 1131, 109) + buf_set_byte(m, 1132, 112) + buf_set_byte(m, 1133, 117) + buf_set_byte(m, 1134, 116) + buf_set_byte(m, 1135, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 100) + buf_set_byte(m, 1137, 61) + buf_set_byte(m, 1138, 0)) & 0 in
  m + 1128 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_exact(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 32) + buf_set_byte(m, 1145, 101) + buf_set_byte(m, 1146, 120) + buf_set_byte(m, 1147, 97) + buf_set_byte(m, 1148, 99) + buf_set_byte(m, 1149, 116) + buf_set_byte(m, 1150, 61) + buf_set_byte(m, 1151, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_k_cp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 99) + buf_set_byte(m, 1153, 112) + buf_set_byte(m, 1154, 97) + buf_set_byte(m, 1155, 103) + buf_set_byte(m, 1156, 101) + buf_set_byte(m, 1157, 115) + buf_set_byte(m, 1158, 61) + buf_set_byte(m, 1159, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_k_qp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 32) + buf_set_byte(m, 1161, 113) + buf_set_byte(m, 1162, 112) + buf_set_byte(m, 1163, 97) + buf_set_byte(m, 1164, 103) + buf_set_byte(m, 1165, 101) + buf_set_byte(m, 1166, 115) + buf_set_byte(m, 1167, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 0)) & 0 in
  m + 1160 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_sh(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 32) + buf_set_byte(m, 1177, 115) + buf_set_byte(m, 1178, 104) + buf_set_byte(m, 1179, 97) + buf_set_byte(m, 1180, 114) + buf_set_byte(m, 1181, 101) + buf_set_byte(m, 1182, 100) + buf_set_byte(m, 1183, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1184, 0)) & 0 in
  m + 1176 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_un(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 117) + buf_set_byte(m, 1194, 110) + buf_set_byte(m, 1195, 105) + buf_set_byte(m, 1196, 111) + buf_set_byte(m, 1197, 110) + buf_set_byte(m, 1198, 61) + buf_set_byte(m, 1199, 0)) & 0 in
  m + 1192 + ((_z0) & 0);

effect(mmap)
fn s_ad0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 97) + buf_set_byte(m, 1201, 100) + buf_set_byte(m, 1202, 109) + buf_set_byte(m, 1203, 105) + buf_set_byte(m, 1204, 116) + buf_set_byte(m, 1205, 61) + buf_set_byte(m, 1206, 48) + buf_set_byte(m, 1207, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 101) + buf_set_byte(m, 1209, 118) + buf_set_byte(m, 1210, 105) + buf_set_byte(m, 1211, 99) + buf_set_byte(m, 1212, 116) + buf_set_byte(m, 1213, 61) + buf_set_byte(m, 1214, 48) + buf_set_byte(m, 1215, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1216, 110) + buf_set_byte(m, 1217, 101) + buf_set_byte(m, 1218, 120) + buf_set_byte(m, 1219, 116) + buf_set_byte(m, 1220, 95) + buf_set_byte(m, 1221, 117) + buf_set_byte(m, 1222, 115) + buf_set_byte(m, 1223, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 1224, 100) + buf_set_byte(m, 1225, 61) + buf_set_byte(m, 1226, 0)) & 0 in
  m + 1200 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_ad10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 97) + buf_set_byte(m, 1233, 100) + buf_set_byte(m, 1234, 109) + buf_set_byte(m, 1235, 105) + buf_set_byte(m, 1236, 116) + buf_set_byte(m, 1237, 61) + buf_set_byte(m, 1238, 49) + buf_set_byte(m, 1239, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 101) + buf_set_byte(m, 1241, 118) + buf_set_byte(m, 1242, 105) + buf_set_byte(m, 1243, 99) + buf_set_byte(m, 1244, 116) + buf_set_byte(m, 1245, 61) + buf_set_byte(m, 1246, 48) + buf_set_byte(m, 1247, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 110) + buf_set_byte(m, 1249, 101) + buf_set_byte(m, 1250, 120) + buf_set_byte(m, 1251, 116) + buf_set_byte(m, 1252, 95) + buf_set_byte(m, 1253, 117) + buf_set_byte(m, 1254, 115) + buf_set_byte(m, 1255, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 1256, 100) + buf_set_byte(m, 1257, 61) + buf_set_byte(m, 1258, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_ad1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 97) + buf_set_byte(m, 1265, 100) + buf_set_byte(m, 1266, 109) + buf_set_byte(m, 1267, 105) + buf_set_byte(m, 1268, 116) + buf_set_byte(m, 1269, 61) + buf_set_byte(m, 1270, 49) + buf_set_byte(m, 1271, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 101) + buf_set_byte(m, 1273, 118) + buf_set_byte(m, 1274, 105) + buf_set_byte(m, 1275, 99) + buf_set_byte(m, 1276, 116) + buf_set_byte(m, 1277, 61) + buf_set_byte(m, 1278, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_nu(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 110) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 120) + buf_set_byte(m, 1284, 116) + buf_set_byte(m, 1285, 95) + buf_set_byte(m, 1286, 117) + buf_set_byte(m, 1287, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 101) + buf_set_byte(m, 1289, 100) + buf_set_byte(m, 1290, 61) + buf_set_byte(m, 1291, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1304, 85) + buf_set_byte(m, 1305, 83) + buf_set_byte(m, 1306, 65) + buf_set_byte(m, 1307, 71) + buf_set_byte(m, 1308, 69) + buf_set_byte(m, 1309, 58) + buf_set_byte(m, 1310, 32) + buf_set_byte(m, 1311, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1312, 45) + buf_set_byte(m, 1313, 115) + buf_set_byte(m, 1314, 101) + buf_set_byte(m, 1315, 108) + buf_set_byte(m, 1316, 102) + buf_set_byte(m, 1317, 116) + buf_set_byte(m, 1318, 101) + buf_set_byte(m, 1319, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1320, 116) + buf_set_byte(m, 1321, 32) + buf_set_byte(m, 1322, 124) + buf_set_byte(m, 1323, 32) + buf_set_byte(m, 1324, 109) + buf_set_byte(m, 1325, 97) + buf_set_byte(m, 1326, 116) + buf_set_byte(m, 1327, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1328, 104) + buf_set_byte(m, 1329, 32) + buf_set_byte(m, 1330, 60) + buf_set_byte(m, 1331, 99) + buf_set_byte(m, 1332, 108) + buf_set_byte(m, 1333, 101) + buf_set_byte(m, 1334, 110) + buf_set_byte(m, 1335, 62)) & 0 in
  let _z4 = (buf_set_byte(m, 1336, 32) + buf_set_byte(m, 1337, 60) + buf_set_byte(m, 1338, 113) + buf_set_byte(m, 1339, 108) + buf_set_byte(m, 1340, 101) + buf_set_byte(m, 1341, 110) + buf_set_byte(m, 1342, 62) + buf_set_byte(m, 1343, 32)) & 0 in
  let _z5 = (buf_set_byte(m, 1344, 60) + buf_set_byte(m, 1345, 109) + buf_set_byte(m, 1346, 97) + buf_set_byte(m, 1347, 116) + buf_set_byte(m, 1348, 99) + buf_set_byte(m, 1349, 104) + buf_set_byte(m, 1350, 101) + buf_set_byte(m, 1351, 100)) & 0 in
  let _z6 = (buf_set_byte(m, 1352, 62) + buf_set_byte(m, 1353, 32) + buf_set_byte(m, 1354, 124) + buf_set_byte(m, 1355, 32) + buf_set_byte(m, 1356, 112) + buf_set_byte(m, 1357, 97) + buf_set_byte(m, 1358, 103) + buf_set_byte(m, 1359, 101)) & 0 in
  let _z7 = (buf_set_byte(m, 1360, 115) + buf_set_byte(m, 1361, 32) + buf_set_byte(m, 1362, 60) + buf_set_byte(m, 1363, 99) + buf_set_byte(m, 1364, 108) + buf_set_byte(m, 1365, 101) + buf_set_byte(m, 1366, 110) + buf_set_byte(m, 1367, 62)) & 0 in
  let _z8 = (buf_set_byte(m, 1368, 32) + buf_set_byte(m, 1369, 60) + buf_set_byte(m, 1370, 113) + buf_set_byte(m, 1371, 108) + buf_set_byte(m, 1372, 101) + buf_set_byte(m, 1373, 110) + buf_set_byte(m, 1374, 62) + buf_set_byte(m, 1375, 32)) & 0 in
  let _z9 = (buf_set_byte(m, 1376, 60) + buf_set_byte(m, 1377, 109) + buf_set_byte(m, 1378, 97) + buf_set_byte(m, 1379, 116) + buf_set_byte(m, 1380, 99) + buf_set_byte(m, 1381, 104) + buf_set_byte(m, 1382, 101) + buf_set_byte(m, 1383, 100)) & 0 in
  let _z10 = (buf_set_byte(m, 1384, 62) + buf_set_byte(m, 1385, 32) + buf_set_byte(m, 1386, 60) + buf_set_byte(m, 1387, 112) + buf_set_byte(m, 1388, 97) + buf_set_byte(m, 1389, 103) + buf_set_byte(m, 1390, 101) + buf_set_byte(m, 1391, 95)) & 0 in
  let _z11 = (buf_set_byte(m, 1392, 116) + buf_set_byte(m, 1393, 111) + buf_set_byte(m, 1394, 107) + buf_set_byte(m, 1395, 101) + buf_set_byte(m, 1396, 110) + buf_set_byte(m, 1397, 115) + buf_set_byte(m, 1398, 62) + buf_set_byte(m, 1399, 32)) & 0 in
  let _z12 = (buf_set_byte(m, 1400, 124) + buf_set_byte(m, 1401, 32) + buf_set_byte(m, 1402, 98) + buf_set_byte(m, 1403, 117) + buf_set_byte(m, 1404, 100) + buf_set_byte(m, 1405, 103) + buf_set_byte(m, 1406, 101) + buf_set_byte(m, 1407, 116)) & 0 in
  let _z13 = (buf_set_byte(m, 1408, 32) + buf_set_byte(m, 1409, 60) + buf_set_byte(m, 1410, 99) + buf_set_byte(m, 1411, 97) + buf_set_byte(m, 1412, 112) + buf_set_byte(m, 1413, 62) + buf_set_byte(m, 1414, 32) + buf_set_byte(m, 1415, 60)) & 0 in
  let _z14 = (buf_set_byte(m, 1416, 117) + buf_set_byte(m, 1417, 115) + buf_set_byte(m, 1418, 101) + buf_set_byte(m, 1419, 100) + buf_set_byte(m, 1420, 62) + buf_set_byte(m, 1421, 32) + buf_set_byte(m, 1422, 60) + buf_set_byte(m, 1423, 97)) & 0 in
  let _z15 = (buf_set_byte(m, 1424, 100) + buf_set_byte(m, 1425, 100) + buf_set_byte(m, 1426, 62) + buf_set_byte(m, 1427, 10) + buf_set_byte(m, 1428, 0)) & 0 in
  m + 1304 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13 + _z14 + _z15) & 0);

fn ceil_div(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 : (a + b - 1) / b;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ac = count_argc(m) in
  ac >= 2 && c_streq(box, argv_ptr(m, 1), s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 5 && c_streq(box, argv_ptr(m, 1), s_match(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let clen = rd64le(o1, 0) in
     let qlen = rd64le(o2, 0) in
     let mat = rd64le(o3, 0) in
     (u_gt(mat, clen) != 0 || u_gt(mat, qlen) != 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let is_exact = (mat == qlen && qlen == clen && u_gt(qlen, 0) != 0) ? 1 : 0 in
     let is_short = (mat == qlen && u_lt(qlen, clen) != 0 && u_gt(qlen, 0) != 0) ? 1 : 0 in
     let reused = is_exact != 0 ? qlen : is_short != 0 ? (qlen - 1) : mat in
     let comp = is_exact != 0 ? 0 : is_short != 0 ? 1 : (qlen - mat) in
     let _0 = wr_cstr(1, box, s_k_matched(m)) + wr_u64(1, box, tmp, mat) + wr_cstr(1, box, s_k_reused(m)) + wr_u64(1, box, tmp, reused) + wr_cstr(1, box, s_k_comp(m)) + wr_u64(1, box, tmp, comp) + wr_cstr(1, box, s_k_exact(m)) + wr_u64(1, box, tmp, is_exact) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 6 && c_streq(box, argv_ptr(m, 1), s_pages(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(m, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let clen = rd64le(o1, 0) in
     let qlen = rd64le(o2, 0) in
     let mat = rd64le(o3, 0) in
     let pt = rd64le(o4, 0) in
     (pt == 0 || u_gt(mat, clen) != 0 || u_gt(mat, qlen) != 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let cp = ceil_div(clen, pt) in
     let qp = ceil_div(qlen, pt) in
     let shared = mat / pt in
     let extra = u_gt(qp, shared) != 0 ? (qp - shared) : 0 in
     let un = cp + extra in
     let _0 = wr_cstr(1, box, s_k_cp(m)) + wr_u64(1, box, tmp, cp) + wr_cstr(1, box, s_k_qp(m)) + wr_u64(1, box, tmp, qp) + wr_cstr(1, box, s_k_sh(m)) + wr_u64(1, box, tmp, shared) + wr_cstr(1, box, s_k_un(m)) + wr_u64(1, box, tmp, un) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 5 && c_streq(box, argv_ptr(m, 1), s_budget(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let cap = rd64le(o1, 0) in
     let used = rd64le(o2, 0) in
     let add = rd64le(o3, 0) in
     (cap == 0 || u_gt(add, cap) != 0) ?
       (let _ = wr_cstr(1, box, s_ad0(m)) + wr_u64(1, box, tmp, used) + wr_cstr(1, box, s_nl(m)) in 2 + (_ & 0)) :
     u_le(used + add, cap) != 0 ?
       (let _ = wr_cstr(1, box, s_ad10(m)) + wr_u64(1, box, tmp, used + add) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
     (let ev = (used + add) - cap in
      let _ = wr_cstr(1, box, s_ad1(m)) + wr_u64(1, box, tmp, ev) + wr_cstr(1, box, s_k_nu(m)) + wr_u64(1, box, tmp, cap) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
