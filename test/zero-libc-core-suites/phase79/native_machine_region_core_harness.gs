// Pure-GS zero-libc port of phase79_native_machine_region_core_harness.c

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
fn s_layout(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 108) + buf_set_byte(m, 1041, 97) + buf_set_byte(m, 1042, 121) + buf_set_byte(m, 1043, 111) + buf_set_byte(m, 1044, 117) + buf_set_byte(m, 1045, 116) + buf_set_byte(m, 1046, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_abi(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 97) + buf_set_byte(m, 1049, 98) + buf_set_byte(m, 1050, 105) + buf_set_byte(m, 1051, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_bounds(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 98) + buf_set_byte(m, 1057, 111) + buf_set_byte(m, 1058, 117) + buf_set_byte(m, 1059, 110) + buf_set_byte(m, 1060, 100) + buf_set_byte(m, 1061, 115) + buf_set_byte(m, 1062, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_eq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 101) + buf_set_byte(m, 1065, 113) + buf_set_byte(m, 1066, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 69) + buf_set_byte(m, 1073, 82) + buf_set_byte(m, 1074, 82) + buf_set_byte(m, 1075, 10) + buf_set_byte(m, 1076, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 83) + buf_set_byte(m, 1081, 69) + buf_set_byte(m, 1082, 76) + buf_set_byte(m, 1083, 70) + buf_set_byte(m, 1084, 84) + buf_set_byte(m, 1085, 69) + buf_set_byte(m, 1086, 83) + buf_set_byte(m, 1087, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1088, 95) + buf_set_byte(m, 1089, 80) + buf_set_byte(m, 1090, 65) + buf_set_byte(m, 1091, 83) + buf_set_byte(m, 1092, 83) + buf_set_byte(m, 1093, 32) + buf_set_byte(m, 1094, 56) + buf_set_byte(m, 1095, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1096, 56) + buf_set_byte(m, 1097, 10) + buf_set_byte(m, 1098, 0)) & 0 in
  m + 1080 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_width(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 119) + buf_set_byte(m, 1105, 105) + buf_set_byte(m, 1106, 100) + buf_set_byte(m, 1107, 116) + buf_set_byte(m, 1108, 104) + buf_set_byte(m, 1109, 61) + buf_set_byte(m, 1110, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_k_bytes(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 32) + buf_set_byte(m, 1113, 98) + buf_set_byte(m, 1114, 121) + buf_set_byte(m, 1115, 116) + buf_set_byte(m, 1116, 101) + buf_set_byte(m, 1117, 115) + buf_set_byte(m, 1118, 61) + buf_set_byte(m, 1119, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_k_extent(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 32) + buf_set_byte(m, 1121, 101) + buf_set_byte(m, 1122, 120) + buf_set_byte(m, 1123, 116) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 110) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_right(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 32) + buf_set_byte(m, 1137, 114) + buf_set_byte(m, 1138, 105) + buf_set_byte(m, 1139, 103) + buf_set_byte(m, 1140, 104) + buf_set_byte(m, 1141, 116) + buf_set_byte(m, 1142, 95) + buf_set_byte(m, 1143, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 102) + buf_set_byte(m, 1145, 102) + buf_set_byte(m, 1146, 61) + buf_set_byte(m, 1147, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_total(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 32) + buf_set_byte(m, 1153, 116) + buf_set_byte(m, 1154, 111) + buf_set_byte(m, 1155, 116) + buf_set_byte(m, 1156, 97) + buf_set_byte(m, 1157, 108) + buf_set_byte(m, 1158, 61) + buf_set_byte(m, 1159, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_abi_bad(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 118) + buf_set_byte(m, 1161, 97) + buf_set_byte(m, 1162, 108) + buf_set_byte(m, 1163, 105) + buf_set_byte(m, 1164, 100) + buf_set_byte(m, 1165, 61) + buf_set_byte(m, 1166, 48) + buf_set_byte(m, 1167, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 108) + buf_set_byte(m, 1169, 97) + buf_set_byte(m, 1170, 110) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 115) + buf_set_byte(m, 1173, 61) + buf_set_byte(m, 1174, 48) + buf_set_byte(m, 1175, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_abi_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 118) + buf_set_byte(m, 1185, 97) + buf_set_byte(m, 1186, 108) + buf_set_byte(m, 1187, 105) + buf_set_byte(m, 1188, 100) + buf_set_byte(m, 1189, 61) + buf_set_byte(m, 1190, 49) + buf_set_byte(m, 1191, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 108) + buf_set_byte(m, 1193, 97) + buf_set_byte(m, 1194, 110) + buf_set_byte(m, 1195, 101) + buf_set_byte(m, 1196, 115) + buf_set_byte(m, 1197, 61) + buf_set_byte(m, 1198, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_inb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 105) + buf_set_byte(m, 1201, 110) + buf_set_byte(m, 1202, 95) + buf_set_byte(m, 1203, 98) + buf_set_byte(m, 1204, 111) + buf_set_byte(m, 1205, 117) + buf_set_byte(m, 1206, 110) + buf_set_byte(m, 1207, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 115) + buf_set_byte(m, 1209, 61) + buf_set_byte(m, 1210, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_fb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 32) + buf_set_byte(m, 1217, 102) + buf_set_byte(m, 1218, 97) + buf_set_byte(m, 1219, 108) + buf_set_byte(m, 1220, 108) + buf_set_byte(m, 1221, 98) + buf_set_byte(m, 1222, 97) + buf_set_byte(m, 1223, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 107) + buf_set_byte(m, 1225, 61) + buf_set_byte(m, 1226, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_eq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 101) + buf_set_byte(m, 1233, 113) + buf_set_byte(m, 1234, 61) + buf_set_byte(m, 1235, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_k_lena(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 32) + buf_set_byte(m, 1241, 108) + buf_set_byte(m, 1242, 101) + buf_set_byte(m, 1243, 110) + buf_set_byte(m, 1244, 95) + buf_set_byte(m, 1245, 97) + buf_set_byte(m, 1246, 61) + buf_set_byte(m, 1247, 0)) & 0 in
  m + 1240 + ((_z0) & 0);

effect(mmap)
fn s_k_lenb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 32) + buf_set_byte(m, 1249, 108) + buf_set_byte(m, 1250, 101) + buf_set_byte(m, 1251, 110) + buf_set_byte(m, 1252, 95) + buf_set_byte(m, 1253, 98) + buf_set_byte(m, 1254, 61) + buf_set_byte(m, 1255, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 10) + buf_set_byte(m, 1257, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 85) + buf_set_byte(m, 1265, 83) + buf_set_byte(m, 1266, 65) + buf_set_byte(m, 1267, 71) + buf_set_byte(m, 1268, 69) + buf_set_byte(m, 1269, 58) + buf_set_byte(m, 1270, 32) + buf_set_byte(m, 1271, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 45) + buf_set_byte(m, 1273, 115) + buf_set_byte(m, 1274, 101) + buf_set_byte(m, 1275, 108) + buf_set_byte(m, 1276, 102) + buf_set_byte(m, 1277, 116) + buf_set_byte(m, 1278, 101) + buf_set_byte(m, 1279, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1280, 116) + buf_set_byte(m, 1281, 32) + buf_set_byte(m, 1282, 124) + buf_set_byte(m, 1283, 32) + buf_set_byte(m, 1284, 108) + buf_set_byte(m, 1285, 97) + buf_set_byte(m, 1286, 121) + buf_set_byte(m, 1287, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 1288, 117) + buf_set_byte(m, 1289, 116) + buf_set_byte(m, 1290, 32) + buf_set_byte(m, 1291, 60) + buf_set_byte(m, 1292, 73) + buf_set_byte(m, 1293, 124) + buf_set_byte(m, 1294, 84) + buf_set_byte(m, 1295, 62)) & 0 in
  let _z4 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 60) + buf_set_byte(m, 1298, 108) + buf_set_byte(m, 1299, 101) + buf_set_byte(m, 1300, 110) + buf_set_byte(m, 1301, 62) + buf_set_byte(m, 1302, 32) + buf_set_byte(m, 1303, 124)) & 0 in
  let _z5 = (buf_set_byte(m, 1304, 32) + buf_set_byte(m, 1305, 97) + buf_set_byte(m, 1306, 98) + buf_set_byte(m, 1307, 105) + buf_set_byte(m, 1308, 32) + buf_set_byte(m, 1309, 60) + buf_set_byte(m, 1310, 115) + buf_set_byte(m, 1311, 105)) & 0 in
  let _z6 = (buf_set_byte(m, 1312, 103) + buf_set_byte(m, 1313, 62) + buf_set_byte(m, 1314, 32) + buf_set_byte(m, 1315, 124) + buf_set_byte(m, 1316, 32) + buf_set_byte(m, 1317, 98) + buf_set_byte(m, 1318, 111) + buf_set_byte(m, 1319, 117)) & 0 in
  let _z7 = (buf_set_byte(m, 1320, 110) + buf_set_byte(m, 1321, 100) + buf_set_byte(m, 1322, 115) + buf_set_byte(m, 1323, 32) + buf_set_byte(m, 1324, 60) + buf_set_byte(m, 1325, 108) + buf_set_byte(m, 1326, 101) + buf_set_byte(m, 1327, 110)) & 0 in
  let _z8 = (buf_set_byte(m, 1328, 62) + buf_set_byte(m, 1329, 32) + buf_set_byte(m, 1330, 60) + buf_set_byte(m, 1331, 105) + buf_set_byte(m, 1332, 100) + buf_set_byte(m, 1333, 120) + buf_set_byte(m, 1334, 62) + buf_set_byte(m, 1335, 32)) & 0 in
  let _z9 = (buf_set_byte(m, 1336, 60) + buf_set_byte(m, 1337, 102) + buf_set_byte(m, 1338, 97) + buf_set_byte(m, 1339, 108) + buf_set_byte(m, 1340, 108) + buf_set_byte(m, 1341, 98) + buf_set_byte(m, 1342, 97) + buf_set_byte(m, 1343, 99)) & 0 in
  let _z10 = (buf_set_byte(m, 1344, 107) + buf_set_byte(m, 1345, 62) + buf_set_byte(m, 1346, 32) + buf_set_byte(m, 1347, 124) + buf_set_byte(m, 1348, 32) + buf_set_byte(m, 1349, 101) + buf_set_byte(m, 1350, 113) + buf_set_byte(m, 1351, 32)) & 0 in
  let _z11 = (buf_set_byte(m, 1352, 60) + buf_set_byte(m, 1353, 97) + buf_set_byte(m, 1354, 62) + buf_set_byte(m, 1355, 32) + buf_set_byte(m, 1356, 60) + buf_set_byte(m, 1357, 98) + buf_set_byte(m, 1358, 62) + buf_set_byte(m, 1359, 10)) & 0 in
  let _z12 = (buf_set_byte(m, 1360, 0)) & 0 in
  m + 1264 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12) & 0);

fn align_page(bytes:int) -> int =
  bytes == 0 ? 0 : ((bytes + 4095) / 4096) * 4096;

effect(mmap)
fn abi_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let lanes = rd64le(box, 8) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let add = (c == 105 || c == 98) ? 1 : (c == 73 || c == 84) ? 2 : 0 in
  add == 0 ? (let _ = wr64le(box, 8, -1) + wr64le(box, 16, 1) in box + (_ & 0)) :
  let nl = lanes + add in
  nl > 6 ? (let _ = wr64le(box, 8, -1) + wr64le(box, 16, 1) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, nl) in box + (_ & 0));

effect(mmap)
fn count_abi(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(abi_step, 32, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8);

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
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_layout(m)) != 0 ?
    (let kp = argv_ptr(m, 2) in
     let kl = c_strlen(box, kp) in
     let kc = buf_byte(kp, 0) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o1) in
     (kl != 1 || (kc != 73 && kc != 84) || k2 == 0) ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let len = rd64le(o1, 0) in
     u_gt(len, 1000000) != 0 ?
       (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let width = kc == 73 ? 8 : 2 in
     let bytes = len * width in
     let extent = align_page(bytes) in
     let right_off = extent - bytes in
     let total = extent + 8192 in
     let _0 = wr_cstr(1, box, s_k_width(m)) + wr_u64(1, box, tmp, width) + wr_cstr(1, box, s_k_bytes(m)) + wr_u64(1, box, tmp, bytes) + wr_cstr(1, box, s_k_extent(m)) + wr_u64(1, box, tmp, extent) + wr_cstr(1, box, s_k_right(m)) + wr_u64(1, box, tmp, right_off) + wr_cstr(1, box, s_k_total(m)) + wr_u64(1, box, tmp, total) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_abi(m)) != 0 ?
    (let lanes = count_abi(box, argv_ptr(m, 2)) in
     lanes < 0 ? (let _ = wr_cstr(1, box, s_abi_bad(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_abi_ok(m)) + wr_u64(1, box, tmp, lanes) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  ac == 5 && c_streq(box, argv_ptr(m, 1), s_bounds(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64(box, argv_ptr(m, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let len = rd64le(o1, 0) in
     let idx = rd64le(o2, 0) in
     let fb = rd64le(o3, 0) in
     let inb = u_lt(idx, len) in
     let _0 = wr_cstr(1, box, s_k_inb(m)) + wr_u64(1, box, tmp, inb) + wr_cstr(1, box, s_k_fb(m)) + wr_i64(1, box, tmp, inb != 0 ? 0 : fb) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_eq(m)) != 0 ?
    (let a = argv_ptr(m, 2) in
     let b = argv_ptr(m, 3) in
     let la = c_strlen(box, a) in
     let lb = c_strlen(box, b) in
     let eq = c_streq(box, a, b) in
     let _0 = wr_cstr(1, box, s_k_eq(m)) + wr_u64(1, box, tmp, eq) + wr_cstr(1, box, s_k_lena(m)) + wr_u64(1, box, tmp, la) + wr_cstr(1, box, s_k_lenb(m)) + wr_u64(1, box, tmp, lb) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
