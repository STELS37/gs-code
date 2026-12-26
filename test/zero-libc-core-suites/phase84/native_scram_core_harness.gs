// Pure-GS zero-libc port of phase84_native_scram_core_harness.c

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
fn s_step(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 115) + buf_set_byte(m, 1041, 116) + buf_set_byte(m, 1042, 101) + buf_set_byte(m, 1043, 112) + buf_set_byte(m, 1044, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_window(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 119) + buf_set_byte(m, 1049, 105) + buf_set_byte(m, 1050, 110) + buf_set_byte(m, 1051, 100) + buf_set_byte(m, 1052, 111) + buf_set_byte(m, 1053, 119) + buf_set_byte(m, 1054, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_escape(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 101) + buf_set_byte(m, 1057, 115) + buf_set_byte(m, 1058, 99) + buf_set_byte(m, 1059, 97) + buf_set_byte(m, 1060, 112) + buf_set_byte(m, 1061, 101) + buf_set_byte(m, 1062, 0)) & 0 in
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
fn s_k_code(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 99) + buf_set_byte(m, 1097, 111) + buf_set_byte(m, 1098, 100) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 61) + buf_set_byte(m, 1101, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_k_state(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 32) + buf_set_byte(m, 1105, 115) + buf_set_byte(m, 1106, 116) + buf_set_byte(m, 1107, 97) + buf_set_byte(m, 1108, 116) + buf_set_byte(m, 1109, 101) + buf_set_byte(m, 1110, 61) + buf_set_byte(m, 1111, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_k_scrub(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 115) + buf_set_byte(m, 1114, 99) + buf_set_byte(m, 1115, 114) + buf_set_byte(m, 1116, 117) + buf_set_byte(m, 1117, 98) + buf_set_byte(m, 1118, 61) + buf_set_byte(m, 1119, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_k_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 111) + buf_set_byte(m, 1121, 107) + buf_set_byte(m, 1122, 61) + buf_set_byte(m, 1123, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_k_code_sp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 32) + buf_set_byte(m, 1129, 99) + buf_set_byte(m, 1130, 111) + buf_set_byte(m, 1131, 100) + buf_set_byte(m, 1132, 101) + buf_set_byte(m, 1133, 61) + buf_set_byte(m, 1134, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_k_len(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 108) + buf_set_byte(m, 1137, 101) + buf_set_byte(m, 1138, 110) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_k_user(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 32) + buf_set_byte(m, 1145, 117) + buf_set_byte(m, 1146, 115) + buf_set_byte(m, 1147, 101) + buf_set_byte(m, 1148, 114) + buf_set_byte(m, 1149, 61) + buf_set_byte(m, 1150, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 10) + buf_set_byte(m, 1153, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 85) + buf_set_byte(m, 1161, 83) + buf_set_byte(m, 1162, 65) + buf_set_byte(m, 1163, 71) + buf_set_byte(m, 1164, 69) + buf_set_byte(m, 1165, 58) + buf_set_byte(m, 1166, 32) + buf_set_byte(m, 1167, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 45) + buf_set_byte(m, 1169, 115) + buf_set_byte(m, 1170, 101) + buf_set_byte(m, 1171, 108) + buf_set_byte(m, 1172, 102) + buf_set_byte(m, 1173, 116) + buf_set_byte(m, 1174, 101) + buf_set_byte(m, 1175, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 116) + buf_set_byte(m, 1177, 32) + buf_set_byte(m, 1178, 124) + buf_set_byte(m, 1179, 32) + buf_set_byte(m, 1180, 115) + buf_set_byte(m, 1181, 116) + buf_set_byte(m, 1182, 101) + buf_set_byte(m, 1183, 112)) & 0 in
  let _z3 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 60) + buf_set_byte(m, 1186, 115) + buf_set_byte(m, 1187, 116) + buf_set_byte(m, 1188, 97) + buf_set_byte(m, 1189, 116) + buf_set_byte(m, 1190, 101) + buf_set_byte(m, 1191, 62)) & 0 in
  let _z4 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 60) + buf_set_byte(m, 1194, 111) + buf_set_byte(m, 1195, 112) + buf_set_byte(m, 1196, 62) + buf_set_byte(m, 1197, 32) + buf_set_byte(m, 1198, 60) + buf_set_byte(m, 1199, 99)) & 0 in
  let _z5 = (buf_set_byte(m, 1200, 97) + buf_set_byte(m, 1201, 112) + buf_set_byte(m, 1202, 62) + buf_set_byte(m, 1203, 32) + buf_set_byte(m, 1204, 124) + buf_set_byte(m, 1205, 32) + buf_set_byte(m, 1206, 119) + buf_set_byte(m, 1207, 105)) & 0 in
  let _z6 = (buf_set_byte(m, 1208, 110) + buf_set_byte(m, 1209, 100) + buf_set_byte(m, 1210, 111) + buf_set_byte(m, 1211, 119) + buf_set_byte(m, 1212, 32) + buf_set_byte(m, 1213, 60) + buf_set_byte(m, 1214, 98) + buf_set_byte(m, 1215, 117)) & 0 in
  let _z7 = (buf_set_byte(m, 1216, 102) + buf_set_byte(m, 1217, 95) + buf_set_byte(m, 1218, 108) + buf_set_byte(m, 1219, 101) + buf_set_byte(m, 1220, 110) + buf_set_byte(m, 1221, 62) + buf_set_byte(m, 1222, 32) + buf_set_byte(m, 1223, 60)) & 0 in
  let _z8 = (buf_set_byte(m, 1224, 98) + buf_set_byte(m, 1225, 97) + buf_set_byte(m, 1226, 115) + buf_set_byte(m, 1227, 101) + buf_set_byte(m, 1228, 62) + buf_set_byte(m, 1229, 32) + buf_set_byte(m, 1230, 60) + buf_set_byte(m, 1231, 110)) & 0 in
  let _z9 = (buf_set_byte(m, 1232, 62) + buf_set_byte(m, 1233, 32) + buf_set_byte(m, 1234, 124) + buf_set_byte(m, 1235, 32) + buf_set_byte(m, 1236, 101) + buf_set_byte(m, 1237, 115) + buf_set_byte(m, 1238, 99) + buf_set_byte(m, 1239, 97)) & 0 in
  let _z10 = (buf_set_byte(m, 1240, 112) + buf_set_byte(m, 1241, 101) + buf_set_byte(m, 1242, 32) + buf_set_byte(m, 1243, 60) + buf_set_byte(m, 1244, 117) + buf_set_byte(m, 1245, 115) + buf_set_byte(m, 1246, 101) + buf_set_byte(m, 1247, 114)) & 0 in
  let _z11 = (buf_set_byte(m, 1248, 62) + buf_set_byte(m, 1249, 10) + buf_set_byte(m, 1250, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11) & 0);

fn scram_code(st:int, op:int, cap:int) -> int =
  op == 0 ? (st != 0 ? 4 : u_le(cap, 288) != 0 ? 3 : 1) :
  op == 1 ? (st != 1 ? 4 : u_le(cap, 310) != 0 ? 3 : 1) :
  op == 2 ? (st != 2 ? 4 : u_le(cap, 288) != 0 ? 3 : 1) : 4;

fn scram_next(st:int, op:int, cap:int) -> int =
  op == 0 ? (st != 0 ? 4 : u_le(cap, 288) != 0 ? 4 : 1) :
  op == 1 ? (st != 1 ? 4 : u_le(cap, 310) != 0 ? 4 : 2) :
  op == 2 ? (st != 2 ? 4 : u_le(cap, 288) != 0 ? 4 : 3) : 4;

fn window_ok(blen:int, base:int, n:int) -> int =
  (u_le(base, blen) != 0 && u_le(n, blen - base) != 0) ? 1 : 0;

effect(mmap)
fn esc_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let out = rd64le(box, 16) in
  let c = buf_byte(src, i) in
  c == 0 ? (let _ = wr64le(box, 24, 1) + buf_set_byte(dst, out, 0) in box + (_ & 0)) :
  c == 61 ?
    (out + 3 >= 512 ? (let _ = wr64le(box, 24, 2) in box + (_ & 0)) :
     (let _ = buf_set_byte(dst, out, 61) + buf_set_byte(dst, out + 1, 51) + buf_set_byte(dst, out + 2, 68) + wr64le(box, 16, out + 3) in box + (_ & 0))) :
  c == 44 ?
    (out + 3 >= 512 ? (let _ = wr64le(box, 24, 2) in box + (_ & 0)) :
     (let _ = buf_set_byte(dst, out, 61) + buf_set_byte(dst, out + 1, 50) + buf_set_byte(dst, out + 2, 67) + wr64le(box, 16, out + 3) in box + (_ & 0))) :
  (out + 1 >= 512 ? (let _ = wr64le(box, 24, 2) in box + (_ & 0)) :
   (let _ = buf_set_byte(dst, out, c) + wr64le(box, 16, out + 1) in box + (_ & 0)));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let ac = count_argc(m) in
  ac >= 2 && c_streq(box, argv_ptr(m, 1), s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 5 && c_streq(box, argv_ptr(m, 1), s_step(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let st = rd64le(o1, 0) in
     let op = rd64le(o2, 0) in
     let cap = rd64le(o3, 0) in
     let code = scram_code(st, op, cap) in
     let ns = scram_next(st, op, cap) in
     let scrub = code == 1 ? 0 : 1 in
     let _0 = wr_cstr(1, box, s_k_code(m)) + wr_u64(1, box, tmp, code) + wr_cstr(1, box, s_k_state(m)) + wr_u64(1, box, tmp, ns) + wr_cstr(1, box, s_k_scrub(m)) + wr_u64(1, box, tmp, scrub) + wr_cstr(1, box, s_nl(m)) in
     (code == 1 ? 0 : 2) + (_0 & 0)) :
  ac == 5 && c_streq(box, argv_ptr(m, 1), s_window(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let blen = rd64le(o1, 0) in
     let base = rd64le(o2, 0) in
     let n = rd64le(o3, 0) in
     let ok = window_ok(blen, base, n) in
     let code = ok != 0 ? 1 : 2 in
     let _0 = wr_cstr(1, box, s_k_ok(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, s_k_code_sp(m)) + wr_u64(1, box, tmp, code) + wr_cstr(1, box, s_nl(m)) in
     (ok != 0 ? 0 : 2) + (_0 & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_escape(m)) != 0 ?
    (let src = argv_ptr(m, 2) in
     let dst = m + 4096 in
     let eb = m + 640 in
     let _0 = wr64le(eb, 0, src) + wr64le(eb, 8, dst) + wr64le(eb, 16, 0) + wr64le(eb, 24, 0) in
     let _1 = iterate(esc_step, 520, eb + (_0 & 0)) in
     let st = rd64le(eb + (_1 & 0), 24) in
     let elen = rd64le(eb + (_1 & 0), 16) in
     (st != 1) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     (let _2 = wr_cstr(1, box, s_k_len(m)) + wr_u64(1, box, tmp, elen) + wr_cstr(1, box, s_k_user(m)) + (elen > 0 ? fx_write(1, dst, elen) : 0) + wr_cstr(1, box, s_nl(m)) in
      0 + (_2 & 0))) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
