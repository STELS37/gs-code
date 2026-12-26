// Pure-GS zero-libc port of phase86_native_parser_graph_core_harness.c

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
fn s_chain(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 99) + buf_set_byte(m, 1041, 104) + buf_set_byte(m, 1042, 97) + buf_set_byte(m, 1043, 105) + buf_set_byte(m, 1044, 110) + buf_set_byte(m, 1045, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_tokcap(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 116) + buf_set_byte(m, 1049, 111) + buf_set_byte(m, 1050, 107) + buf_set_byte(m, 1051, 99) + buf_set_byte(m, 1052, 97) + buf_set_byte(m, 1053, 112) + buf_set_byte(m, 1054, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_parens(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 112) + buf_set_byte(m, 1057, 97) + buf_set_byte(m, 1058, 114) + buf_set_byte(m, 1059, 101) + buf_set_byte(m, 1060, 110) + buf_set_byte(m, 1061, 115) + buf_set_byte(m, 1062, 0)) & 0 in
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
fn s_k_nodes(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 110) + buf_set_byte(m, 1097, 111) + buf_set_byte(m, 1098, 100) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 115) + buf_set_byte(m, 1101, 61) + buf_set_byte(m, 1102, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_k_ws(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 32) + buf_set_byte(m, 1105, 119) + buf_set_byte(m, 1106, 111) + buf_set_byte(m, 1107, 114) + buf_set_byte(m, 1108, 107) + buf_set_byte(m, 1109, 115) + buf_set_byte(m, 1110, 112) + buf_set_byte(m, 1111, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 99) + buf_set_byte(m, 1113, 101) + buf_set_byte(m, 1114, 61) + buf_set_byte(m, 1115, 0)) & 0 in
  m + 1104 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_fb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 32) + buf_set_byte(m, 1121, 102) + buf_set_byte(m, 1122, 114) + buf_set_byte(m, 1123, 111) + buf_set_byte(m, 1124, 110) + buf_set_byte(m, 1125, 116) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 100) + buf_set_byte(m, 1129, 95) + buf_set_byte(m, 1130, 98) + buf_set_byte(m, 1131, 121) + buf_set_byte(m, 1132, 116) + buf_set_byte(m, 1133, 101) + buf_set_byte(m, 1134, 115) + buf_set_byte(m, 1135, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 1136, 0)) & 0 in
  m + 1120 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_need(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 110) + buf_set_byte(m, 1145, 101) + buf_set_byte(m, 1146, 101) + buf_set_byte(m, 1147, 100) + buf_set_byte(m, 1148, 61) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_k_ok_sp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 32) + buf_set_byte(m, 1153, 111) + buf_set_byte(m, 1154, 107) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_k_status(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 32) + buf_set_byte(m, 1161, 115) + buf_set_byte(m, 1162, 116) + buf_set_byte(m, 1163, 97) + buf_set_byte(m, 1164, 116) + buf_set_byte(m, 1165, 117) + buf_set_byte(m, 1166, 115) + buf_set_byte(m, 1167, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 0)) & 0 in
  m + 1160 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 111) + buf_set_byte(m, 1177, 107) + buf_set_byte(m, 1178, 61) + buf_set_byte(m, 1179, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_k_depth(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 100) + buf_set_byte(m, 1186, 101) + buf_set_byte(m, 1187, 112) + buf_set_byte(m, 1188, 116) + buf_set_byte(m, 1189, 104) + buf_set_byte(m, 1190, 61) + buf_set_byte(m, 1191, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_k_eg(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 101) + buf_set_byte(m, 1194, 109) + buf_set_byte(m, 1195, 112) + buf_set_byte(m, 1196, 116) + buf_set_byte(m, 1197, 121) + buf_set_byte(m, 1198, 95) + buf_set_byte(m, 1199, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 114) + buf_set_byte(m, 1201, 111) + buf_set_byte(m, 1202, 117) + buf_set_byte(m, 1203, 112) + buf_set_byte(m, 1204, 61) + buf_set_byte(m, 1205, 0)) & 0 in
  m + 1192 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 10) + buf_set_byte(m, 1209, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 85) + buf_set_byte(m, 1217, 83) + buf_set_byte(m, 1218, 65) + buf_set_byte(m, 1219, 71) + buf_set_byte(m, 1220, 69) + buf_set_byte(m, 1221, 58) + buf_set_byte(m, 1222, 32) + buf_set_byte(m, 1223, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 45) + buf_set_byte(m, 1225, 115) + buf_set_byte(m, 1226, 101) + buf_set_byte(m, 1227, 108) + buf_set_byte(m, 1228, 102) + buf_set_byte(m, 1229, 116) + buf_set_byte(m, 1230, 101) + buf_set_byte(m, 1231, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1232, 116) + buf_set_byte(m, 1233, 32) + buf_set_byte(m, 1234, 124) + buf_set_byte(m, 1235, 32) + buf_set_byte(m, 1236, 99) + buf_set_byte(m, 1237, 104) + buf_set_byte(m, 1238, 97) + buf_set_byte(m, 1239, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 1240, 110) + buf_set_byte(m, 1241, 32) + buf_set_byte(m, 1242, 60) + buf_set_byte(m, 1243, 116) + buf_set_byte(m, 1244, 101) + buf_set_byte(m, 1245, 114) + buf_set_byte(m, 1246, 109) + buf_set_byte(m, 1247, 115)) & 0 in
  let _z4 = (buf_set_byte(m, 1248, 62) + buf_set_byte(m, 1249, 32) + buf_set_byte(m, 1250, 124) + buf_set_byte(m, 1251, 32) + buf_set_byte(m, 1252, 116) + buf_set_byte(m, 1253, 111) + buf_set_byte(m, 1254, 107) + buf_set_byte(m, 1255, 99)) & 0 in
  let _z5 = (buf_set_byte(m, 1256, 97) + buf_set_byte(m, 1257, 112) + buf_set_byte(m, 1258, 32) + buf_set_byte(m, 1259, 60) + buf_set_byte(m, 1260, 116) + buf_set_byte(m, 1261, 111) + buf_set_byte(m, 1262, 107) + buf_set_byte(m, 1263, 115)) & 0 in
  let _z6 = (buf_set_byte(m, 1264, 62) + buf_set_byte(m, 1265, 32) + buf_set_byte(m, 1266, 60) + buf_set_byte(m, 1267, 99) + buf_set_byte(m, 1268, 97) + buf_set_byte(m, 1269, 112) + buf_set_byte(m, 1270, 62) + buf_set_byte(m, 1271, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 1272, 124) + buf_set_byte(m, 1273, 32) + buf_set_byte(m, 1274, 112) + buf_set_byte(m, 1275, 97) + buf_set_byte(m, 1276, 114) + buf_set_byte(m, 1277, 101) + buf_set_byte(m, 1278, 110) + buf_set_byte(m, 1279, 115)) & 0 in
  let _z8 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 60) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 120) + buf_set_byte(m, 1284, 112) + buf_set_byte(m, 1285, 114) + buf_set_byte(m, 1286, 62) + buf_set_byte(m, 1287, 10)) & 0 in
  let _z9 = (buf_set_byte(m, 1288, 0)) & 0 in
  m + 1216 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9) & 0);

effect(mmap)
fn paren_step(box:int, i:int) -> int =
  let done = rd64le(box, 40) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let depth = rd64le(box, 8) in
  let md = rd64le(box, 16) in
  let eg = rd64le(box, 24) in
  let prev = rd64le(box, 32) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 40, 1) in box + (_ & 0)) :
  c == 40 ?
    (let nd = depth + 1 in
     let nmd = u_gt(nd, md) != 0 ? nd : md in
     let _ = wr64le(box, 8, nd) + wr64le(box, 16, nmd) + wr64le(box, 32, c) in box + (_ & 0)) :
  c == 41 ?
    (depth == 0 ? (let _ = wr64le(box, 40, 2) in box + (_ & 0)) :
     let neg = prev == 40 ? 1 : eg in
     let _ = wr64le(box, 8, depth - 1) + wr64le(box, 24, neg) + wr64le(box, 32, c) in box + (_ & 0)) :
  (let _ = wr64le(box, 32, c) in box + (_ & 0));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let ac = count_argc(m) in
  ac >= 2 && c_streq(box, argv_ptr(m, 1), s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_chain(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let terms = rd64le(o1, 0) in
     terms == 0 ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let nodes = 2 * terms - 1 in
     let ws = 23 + 20 * nodes in
     let fbytes = 4 * (15 + 7 * nodes + 8 + 5 * nodes) in
     let _0 = wr_cstr(1, box, s_k_nodes(m)) + wr_u64(1, box, tmp, nodes) + wr_cstr(1, box, s_k_ws(m)) + wr_u64(1, box, tmp, ws) + wr_cstr(1, box, s_k_fb(m)) + wr_u64(1, box, tmp, fbytes) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_tokcap(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let toks = rd64le(o1, 0) in
     let cap = rd64le(o2, 0) in
     let need = 8 + 7 * (toks + 1) in
     let ok = u_ge(cap, need) in
     let _0 = wr_cstr(1, box, s_k_need(m)) + wr_u64(1, box, tmp, need) + wr_cstr(1, box, s_k_ok_sp(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_k_status(m)) + wr_u64(1, box, tmp, ok != 0 ? 1 : 3) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + (_0 & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_parens(m)) != 0 ?
    (let p = argv_ptr(m, 2) in
     let pb = m + 640 in
     let _0 = wr64le(pb, 0, p) + wr64le(pb, 8, 0) + wr64le(pb, 16, 0) + wr64le(pb, 24, 0) + wr64le(pb, 32, 0) + wr64le(pb, 40, 0) in
     let _1 = iterate(paren_step, 1024, pb + (_0 & 0)) in
     let st = rd64le(pb + (_1 & 0), 40) in
     let depth = rd64le(pb + (_1 & 0), 8) in
     let md = rd64le(pb + (_1 & 0), 16) in
     let eg = rd64le(pb + (_1 & 0), 24) in
     let ok = (st == 1 && depth == 0 && eg == 0 && buf_byte(p, 0) != 0) ? 1 : 0 in
     let _2 = wr_cstr(1, box, s_k_ok(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_k_depth(m)) + wr_u64(1, box, tmp, md) + wr_cstr(1, box, s_k_eg(m)) + wr_u64(1, box, tmp, eg) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + (_2 & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
