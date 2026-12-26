// Pure-GS zero-libc port of phase81_native_context_membership_core_harness.c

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
fn s_depth(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 100) + buf_set_byte(m, 1041, 101) + buf_set_byte(m, 1042, 112) + buf_set_byte(m, 1043, 116) + buf_set_byte(m, 1044, 104) + buf_set_byte(m, 1045, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_path(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 112) + buf_set_byte(m, 1049, 97) + buf_set_byte(m, 1050, 116) + buf_set_byte(m, 1051, 104) + buf_set_byte(m, 1052, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_mode(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 109) + buf_set_byte(m, 1057, 111) + buf_set_byte(m, 1058, 100) + buf_set_byte(m, 1059, 101) + buf_set_byte(m, 1060, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_source(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 115) + buf_set_byte(m, 1065, 111) + buf_set_byte(m, 1066, 117) + buf_set_byte(m, 1067, 114) + buf_set_byte(m, 1068, 99) + buf_set_byte(m, 1069, 101) + buf_set_byte(m, 1070, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_signatures(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 115) + buf_set_byte(m, 1073, 105) + buf_set_byte(m, 1074, 103) + buf_set_byte(m, 1075, 110) + buf_set_byte(m, 1076, 97) + buf_set_byte(m, 1077, 116) + buf_set_byte(m, 1078, 117) + buf_set_byte(m, 1079, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 101) + buf_set_byte(m, 1081, 115) + buf_set_byte(m, 1082, 0)) & 0 in
  m + 1072 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_contracts(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 99) + buf_set_byte(m, 1089, 111) + buf_set_byte(m, 1090, 110) + buf_set_byte(m, 1091, 116) + buf_set_byte(m, 1092, 114) + buf_set_byte(m, 1093, 97) + buf_set_byte(m, 1094, 99) + buf_set_byte(m, 1095, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 115) + buf_set_byte(m, 1097, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_impl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 105) + buf_set_byte(m, 1105, 109) + buf_set_byte(m, 1106, 112) + buf_set_byte(m, 1107, 108) + buf_set_byte(m, 1108, 101) + buf_set_byte(m, 1109, 109) + buf_set_byte(m, 1110, 101) + buf_set_byte(m, 1111, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 116) + buf_set_byte(m, 1113, 97) + buf_set_byte(m, 1114, 116) + buf_set_byte(m, 1115, 105) + buf_set_byte(m, 1116, 111) + buf_set_byte(m, 1117, 110) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1104 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 69) + buf_set_byte(m, 1121, 82) + buf_set_byte(m, 1122, 82) + buf_set_byte(m, 1123, 10) + buf_set_byte(m, 1124, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 83) + buf_set_byte(m, 1129, 69) + buf_set_byte(m, 1130, 76) + buf_set_byte(m, 1131, 70) + buf_set_byte(m, 1132, 84) + buf_set_byte(m, 1133, 69) + buf_set_byte(m, 1134, 83) + buf_set_byte(m, 1135, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 95) + buf_set_byte(m, 1137, 80) + buf_set_byte(m, 1138, 65) + buf_set_byte(m, 1139, 83) + buf_set_byte(m, 1140, 83) + buf_set_byte(m, 1141, 32) + buf_set_byte(m, 1142, 56) + buf_set_byte(m, 1143, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1144, 56) + buf_set_byte(m, 1145, 10) + buf_set_byte(m, 1146, 0)) & 0 in
  m + 1128 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_depth(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 100) + buf_set_byte(m, 1153, 101) + buf_set_byte(m, 1154, 112) + buf_set_byte(m, 1155, 116) + buf_set_byte(m, 1156, 104) + buf_set_byte(m, 1157, 61) + buf_set_byte(m, 1158, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_k_slots(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 32) + buf_set_byte(m, 1161, 115) + buf_set_byte(m, 1162, 108) + buf_set_byte(m, 1163, 111) + buf_set_byte(m, 1164, 116) + buf_set_byte(m, 1165, 115) + buf_set_byte(m, 1166, 61) + buf_set_byte(m, 1167, 0)) & 0 in
  m + 1160 + ((_z0) & 0);

effect(mmap)
fn s_k_root(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 32) + buf_set_byte(m, 1169, 114) + buf_set_byte(m, 1170, 111) + buf_set_byte(m, 1171, 111) + buf_set_byte(m, 1172, 116) + buf_set_byte(m, 1173, 61) + buf_set_byte(m, 1174, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_k_have(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 104) + buf_set_byte(m, 1177, 97) + buf_set_byte(m, 1178, 118) + buf_set_byte(m, 1179, 101) + buf_set_byte(m, 1180, 61) + buf_set_byte(m, 1181, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_k_need(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 110) + buf_set_byte(m, 1186, 101) + buf_set_byte(m, 1187, 101) + buf_set_byte(m, 1188, 100) + buf_set_byte(m, 1189, 61) + buf_set_byte(m, 1190, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_k_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 111) + buf_set_byte(m, 1194, 107) + buf_set_byte(m, 1195, 61) + buf_set_byte(m, 1196, 0)) & 0 in
  m + 1192 + ((_z0) & 0);

effect(mmap)
fn s_k_count(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 99) + buf_set_byte(m, 1201, 111) + buf_set_byte(m, 1202, 117) + buf_set_byte(m, 1203, 110) + buf_set_byte(m, 1204, 116) + buf_set_byte(m, 1205, 61) + buf_set_byte(m, 1206, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_k_depth_sp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 32) + buf_set_byte(m, 1209, 100) + buf_set_byte(m, 1210, 101) + buf_set_byte(m, 1211, 112) + buf_set_byte(m, 1212, 116) + buf_set_byte(m, 1213, 104) + buf_set_byte(m, 1214, 61) + buf_set_byte(m, 1215, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_comma(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 44) + buf_set_byte(m, 1217, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 10) + buf_set_byte(m, 1225, 0)) & 0 in
  m + 1224 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 85) + buf_set_byte(m, 1233, 83) + buf_set_byte(m, 1234, 65) + buf_set_byte(m, 1235, 71) + buf_set_byte(m, 1236, 69) + buf_set_byte(m, 1237, 58) + buf_set_byte(m, 1238, 32) + buf_set_byte(m, 1239, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 45) + buf_set_byte(m, 1241, 115) + buf_set_byte(m, 1242, 101) + buf_set_byte(m, 1243, 108) + buf_set_byte(m, 1244, 102) + buf_set_byte(m, 1245, 116) + buf_set_byte(m, 1246, 101) + buf_set_byte(m, 1247, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 116) + buf_set_byte(m, 1249, 32) + buf_set_byte(m, 1250, 124) + buf_set_byte(m, 1251, 32) + buf_set_byte(m, 1252, 100) + buf_set_byte(m, 1253, 101) + buf_set_byte(m, 1254, 112) + buf_set_byte(m, 1255, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 1256, 104) + buf_set_byte(m, 1257, 32) + buf_set_byte(m, 1258, 60) + buf_set_byte(m, 1259, 99) + buf_set_byte(m, 1260, 111) + buf_set_byte(m, 1261, 117) + buf_set_byte(m, 1262, 110) + buf_set_byte(m, 1263, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1264, 62) + buf_set_byte(m, 1265, 32) + buf_set_byte(m, 1266, 124) + buf_set_byte(m, 1267, 32) + buf_set_byte(m, 1268, 112) + buf_set_byte(m, 1269, 97) + buf_set_byte(m, 1270, 116) + buf_set_byte(m, 1271, 104)) & 0 in
  let _z5 = (buf_set_byte(m, 1272, 32) + buf_set_byte(m, 1273, 60) + buf_set_byte(m, 1274, 99) + buf_set_byte(m, 1275, 111) + buf_set_byte(m, 1276, 117) + buf_set_byte(m, 1277, 110) + buf_set_byte(m, 1278, 116) + buf_set_byte(m, 1279, 62)) & 0 in
  let _z6 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 60) + buf_set_byte(m, 1282, 111) + buf_set_byte(m, 1283, 114) + buf_set_byte(m, 1284, 100) + buf_set_byte(m, 1285, 105) + buf_set_byte(m, 1286, 110) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z7 = (buf_set_byte(m, 1288, 108) + buf_set_byte(m, 1289, 62) + buf_set_byte(m, 1290, 32) + buf_set_byte(m, 1291, 124) + buf_set_byte(m, 1292, 32) + buf_set_byte(m, 1293, 109) + buf_set_byte(m, 1294, 111) + buf_set_byte(m, 1295, 100)) & 0 in
  let _z8 = (buf_set_byte(m, 1296, 101) + buf_set_byte(m, 1297, 32) + buf_set_byte(m, 1298, 60) + buf_set_byte(m, 1299, 104) + buf_set_byte(m, 1300, 97) + buf_set_byte(m, 1301, 118) + buf_set_byte(m, 1302, 101) + buf_set_byte(m, 1303, 62)) & 0 in
  let _z9 = (buf_set_byte(m, 1304, 32) + buf_set_byte(m, 1305, 60) + buf_set_byte(m, 1306, 110) + buf_set_byte(m, 1307, 101) + buf_set_byte(m, 1308, 101) + buf_set_byte(m, 1309, 100) + buf_set_byte(m, 1310, 62) + buf_set_byte(m, 1311, 10)) & 0 in
  let _z10 = (buf_set_byte(m, 1312, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10) & 0);

fn fnv_byte(h:int, v:int, shift:int) -> int =
  let b = (v >> shift) & 255 in
  (h ^ b) * 1099511628211;

fn fnv_word(h:int, v:int) -> int =
  let h0 = fnv_byte(h, v, 0) in
  let h1 = fnv_byte(h0, v, 8) in
  let h2 = fnv_byte(h1, v, 16) in
  let h3 = fnv_byte(h2, v, 24) in
  let h4 = fnv_byte(h3, v, 32) in
  let h5 = fnv_byte(h4, v, 40) in
  let h6 = fnv_byte(h5, v, 48) in
  fnv_byte(h6, v, 56);

fn fnv1a_u64(a:int, b:int) -> int =
  let h0 = -3750763034362895579 in
  let h1 = fnv_word(h0, a) in
  fnv_word(h1, b);

effect(mmap)
fn td_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let count = rd64le(box, 0) in
  let cap = rd64le(box, 8) in
  let depth = rd64le(box, 24) in
  u_lt(cap, count) == 0 ?
    (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let nd = depth + 1 in
  let lim = 576460752303423487 in
  u_gt(cap, lim) != 0 ?
    (let _ = wr64le(box, 24, nd) + wr64le(box, 16, 1) in box + (_ & 0)) :
  (let _ = wr64le(box, 24, nd) + wr64le(box, 8, cap * 32) in box + (_ & 0));

effect(mmap)
fn tree_depth(box:int, count:int) -> int =
  let _0 = wr64le(box, 0, count) + wr64le(box, 8, 32) + wr64le(box, 16, 0) + wr64le(box, 24, 1) in
  let _1 = iterate(td_step, 16, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap)
fn mode_rank(m:int, box:int, p:int) -> int =
  c_streq(box, p, s_source(m)) != 0 ? 0 :
  c_streq(box, p, s_signatures(m)) != 0 ? 1 :
  c_streq(box, p, s_contracts(m)) != 0 ? 2 :
  c_streq(box, p, s_impl(m)) != 0 ? 3 : -1;

effect(mmap, write)
fn slot_step(box:int, i:int) -> int =
  let d = rd64le(box, 0) - 1 - i in
  let ord = rd64le(box, 8) in
  let m = rd64le(box, 16) in
  let tmp = rd64le(box, 24) in
  let slot = u_ge(d, 12) != 0 ? 0 : ((ord >> (d * 5)) & 31) in
  let _0 = i > 0 ? wr_cstr(1, box + 32, s_comma(m)) : 0 in
  let _1 = wr_u64(1, box + 32, tmp, slot) in
  box + ((_0 + _1) & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let ac = count_argc(m) in
  ac >= 2 && c_streq(box, argv_ptr(m, 1), s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_path(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     let ord = rd64le(o2, 0) in
     ((u_gt(cnt, 0) != 0 && u_ge(ord, cnt) != 0) || (cnt == 0 && ord != 0)) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let depth = tree_depth(box, cnt) in
     let _0 = wr_cstr(1, box, s_k_depth(m)) + wr_u64(1, box, tmp, depth) + wr_cstr(1, box, s_k_slots(m)) in
     let sb = m + 640 in
     let _1 = wr64le(sb, 0, depth) + wr64le(sb, 8, ord) + wr64le(sb, 16, m) + wr64le(sb, 24, tmp) in
     let _2 = iterate(slot_step, depth, sb + (_1 & 0)) in
     let _3 = wr_cstr(1, box, s_k_root(m)) + wr_u64(1, box, tmp, fnv1a_u64(cnt, ord)) + wr_cstr(1, box, s_nl(m)) in
     0 + ((_0 + _2 + _3) & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_mode(m)) != 0 ?
    (let have = mode_rank(m, box, argv_ptr(m, 2)) in
     let need = mode_rank(m, box, argv_ptr(m, 3)) in
     (have < 0 || need < 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let ok = (have >= need && (have == 0 && need > 0) == false) ? 1 : 0 in
     let _0 = wr_cstr(1, box, s_k_have(m)) + wr_u64(1, box, tmp, have) + wr_cstr(1, box, s_k_need(m)) + wr_u64(1, box, tmp, need) + wr_cstr(1, box, s_k_ok(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + (_0 & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_depth(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     let _0 = wr_cstr(1, box, s_k_count(m)) + wr_u64(1, box, tmp, cnt) + wr_cstr(1, box, s_k_depth_sp(m)) + wr_u64(1, box, tmp, tree_depth(box, cnt)) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
