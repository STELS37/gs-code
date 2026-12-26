// Pure-GS zero-libc port of phase87_native_diagnostics_core_harness.c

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
fn s_loc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 108) + buf_set_byte(m, 1041, 111) + buf_set_byte(m, 1042, 99) + buf_set_byte(m, 1043, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_dist(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 100) + buf_set_byte(m, 1049, 105) + buf_set_byte(m, 1050, 115) + buf_set_byte(m, 1051, 116) + buf_set_byte(m, 1052, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_alias(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 97) + buf_set_byte(m, 1057, 108) + buf_set_byte(m, 1058, 105) + buf_set_byte(m, 1059, 97) + buf_set_byte(m, 1060, 115) + buf_set_byte(m, 1061, 0)) & 0 in
  m + 1056 + ((_z0) & 0);

effect(mmap)
fn s_compress(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 99) + buf_set_byte(m, 1065, 111) + buf_set_byte(m, 1066, 109) + buf_set_byte(m, 1067, 112) + buf_set_byte(m, 1068, 114) + buf_set_byte(m, 1069, 101) + buf_set_byte(m, 1070, 115) + buf_set_byte(m, 1071, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1072, 0)) & 0 in
  m + 1064 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_string(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 115) + buf_set_byte(m, 1081, 116) + buf_set_byte(m, 1082, 114) + buf_set_byte(m, 1083, 105) + buf_set_byte(m, 1084, 110) + buf_set_byte(m, 1085, 103) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_str(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 115) + buf_set_byte(m, 1089, 116) + buf_set_byte(m, 1090, 114) + buf_set_byte(m, 1091, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_text(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 116) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 120) + buf_set_byte(m, 1099, 116) + buf_set_byte(m, 1100, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_number(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 110) + buf_set_byte(m, 1105, 117) + buf_set_byte(m, 1106, 109) + buf_set_byte(m, 1107, 98) + buf_set_byte(m, 1108, 101) + buf_set_byte(m, 1109, 114) + buf_set_byte(m, 1110, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_integer(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 105) + buf_set_byte(m, 1113, 110) + buf_set_byte(m, 1114, 116) + buf_set_byte(m, 1115, 101) + buf_set_byte(m, 1116, 103) + buf_set_byte(m, 1117, 101) + buf_set_byte(m, 1118, 114) + buf_set_byte(m, 1119, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_int(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 105) + buf_set_byte(m, 1121, 110) + buf_set_byte(m, 1122, 116) + buf_set_byte(m, 1123, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_boolean(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 98) + buf_set_byte(m, 1129, 111) + buf_set_byte(m, 1130, 111) + buf_set_byte(m, 1131, 108) + buf_set_byte(m, 1132, 101) + buf_set_byte(m, 1133, 97) + buf_set_byte(m, 1134, 110) + buf_set_byte(m, 1135, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_bool(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 98) + buf_set_byte(m, 1137, 111) + buf_set_byte(m, 1138, 111) + buf_set_byte(m, 1139, 108) + buf_set_byte(m, 1140, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_err(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 69) + buf_set_byte(m, 1145, 82) + buf_set_byte(m, 1146, 82) + buf_set_byte(m, 1147, 10) + buf_set_byte(m, 1148, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 83) + buf_set_byte(m, 1153, 69) + buf_set_byte(m, 1154, 76) + buf_set_byte(m, 1155, 70) + buf_set_byte(m, 1156, 84) + buf_set_byte(m, 1157, 69) + buf_set_byte(m, 1158, 83) + buf_set_byte(m, 1159, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 95) + buf_set_byte(m, 1161, 80) + buf_set_byte(m, 1162, 65) + buf_set_byte(m, 1163, 83) + buf_set_byte(m, 1164, 83) + buf_set_byte(m, 1165, 32) + buf_set_byte(m, 1166, 56) + buf_set_byte(m, 1167, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 56) + buf_set_byte(m, 1169, 10) + buf_set_byte(m, 1170, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_k_line(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 108) + buf_set_byte(m, 1177, 105) + buf_set_byte(m, 1178, 110) + buf_set_byte(m, 1179, 101) + buf_set_byte(m, 1180, 61) + buf_set_byte(m, 1181, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_k_col(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 99) + buf_set_byte(m, 1186, 111) + buf_set_byte(m, 1187, 108) + buf_set_byte(m, 1188, 61) + buf_set_byte(m, 1189, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_k_caret(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 99) + buf_set_byte(m, 1194, 97) + buf_set_byte(m, 1195, 114) + buf_set_byte(m, 1196, 101) + buf_set_byte(m, 1197, 116) + buf_set_byte(m, 1198, 95) + buf_set_byte(m, 1199, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 112) + buf_set_byte(m, 1201, 97) + buf_set_byte(m, 1202, 99) + buf_set_byte(m, 1203, 101) + buf_set_byte(m, 1204, 115) + buf_set_byte(m, 1205, 61) + buf_set_byte(m, 1206, 0)) & 0 in
  m + 1192 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_dist(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 100) + buf_set_byte(m, 1209, 105) + buf_set_byte(m, 1210, 115) + buf_set_byte(m, 1211, 116) + buf_set_byte(m, 1212, 61) + buf_set_byte(m, 1213, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 117) + buf_set_byte(m, 1217, 110) + buf_set_byte(m, 1218, 107) + buf_set_byte(m, 1219, 110) + buf_set_byte(m, 1220, 111) + buf_set_byte(m, 1221, 119) + buf_set_byte(m, 1222, 110) + buf_set_byte(m, 1223, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 49) + buf_set_byte(m, 1225, 10) + buf_set_byte(m, 1226, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_canon(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 99) + buf_set_byte(m, 1233, 97) + buf_set_byte(m, 1234, 110) + buf_set_byte(m, 1235, 111) + buf_set_byte(m, 1236, 110) + buf_set_byte(m, 1237, 105) + buf_set_byte(m, 1238, 99) + buf_set_byte(m, 1239, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 108) + buf_set_byte(m, 1241, 61) + buf_set_byte(m, 1242, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_k_pct(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 112) + buf_set_byte(m, 1249, 99) + buf_set_byte(m, 1250, 116) + buf_set_byte(m, 1251, 61) + buf_set_byte(m, 1252, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_k_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 32) + buf_set_byte(m, 1257, 111) + buf_set_byte(m, 1258, 107) + buf_set_byte(m, 1259, 61) + buf_set_byte(m, 1260, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 10) + buf_set_byte(m, 1265, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 85) + buf_set_byte(m, 1273, 83) + buf_set_byte(m, 1274, 65) + buf_set_byte(m, 1275, 71) + buf_set_byte(m, 1276, 69) + buf_set_byte(m, 1277, 58) + buf_set_byte(m, 1278, 32) + buf_set_byte(m, 1279, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 45) + buf_set_byte(m, 1281, 115) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 108) + buf_set_byte(m, 1284, 102) + buf_set_byte(m, 1285, 116) + buf_set_byte(m, 1286, 101) + buf_set_byte(m, 1287, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1288, 116) + buf_set_byte(m, 1289, 32) + buf_set_byte(m, 1290, 124) + buf_set_byte(m, 1291, 32) + buf_set_byte(m, 1292, 108) + buf_set_byte(m, 1293, 111) + buf_set_byte(m, 1294, 99) + buf_set_byte(m, 1295, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 1296, 60) + buf_set_byte(m, 1297, 115) + buf_set_byte(m, 1298, 114) + buf_set_byte(m, 1299, 99) + buf_set_byte(m, 1300, 62) + buf_set_byte(m, 1301, 32) + buf_set_byte(m, 1302, 60) + buf_set_byte(m, 1303, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 1304, 102) + buf_set_byte(m, 1305, 102) + buf_set_byte(m, 1306, 115) + buf_set_byte(m, 1307, 101) + buf_set_byte(m, 1308, 116) + buf_set_byte(m, 1309, 62) + buf_set_byte(m, 1310, 32) + buf_set_byte(m, 1311, 124)) & 0 in
  let _z5 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 100) + buf_set_byte(m, 1314, 105) + buf_set_byte(m, 1315, 115) + buf_set_byte(m, 1316, 116) + buf_set_byte(m, 1317, 32) + buf_set_byte(m, 1318, 60) + buf_set_byte(m, 1319, 97)) & 0 in
  let _z6 = (buf_set_byte(m, 1320, 62) + buf_set_byte(m, 1321, 32) + buf_set_byte(m, 1322, 60) + buf_set_byte(m, 1323, 98) + buf_set_byte(m, 1324, 62) + buf_set_byte(m, 1325, 32) + buf_set_byte(m, 1326, 124) + buf_set_byte(m, 1327, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 1328, 97) + buf_set_byte(m, 1329, 108) + buf_set_byte(m, 1330, 105) + buf_set_byte(m, 1331, 97) + buf_set_byte(m, 1332, 115) + buf_set_byte(m, 1333, 32) + buf_set_byte(m, 1334, 60) + buf_set_byte(m, 1335, 116)) & 0 in
  let _z8 = (buf_set_byte(m, 1336, 121) + buf_set_byte(m, 1337, 112) + buf_set_byte(m, 1338, 101) + buf_set_byte(m, 1339, 62) + buf_set_byte(m, 1340, 32) + buf_set_byte(m, 1341, 124) + buf_set_byte(m, 1342, 32) + buf_set_byte(m, 1343, 99)) & 0 in
  let _z9 = (buf_set_byte(m, 1344, 111) + buf_set_byte(m, 1345, 109) + buf_set_byte(m, 1346, 112) + buf_set_byte(m, 1347, 114) + buf_set_byte(m, 1348, 101) + buf_set_byte(m, 1349, 115) + buf_set_byte(m, 1350, 115) + buf_set_byte(m, 1351, 32)) & 0 in
  let _z10 = (buf_set_byte(m, 1352, 60) + buf_set_byte(m, 1353, 115) + buf_set_byte(m, 1354, 114) + buf_set_byte(m, 1355, 99) + buf_set_byte(m, 1356, 95) + buf_set_byte(m, 1357, 98) + buf_set_byte(m, 1358, 121) + buf_set_byte(m, 1359, 116)) & 0 in
  let _z11 = (buf_set_byte(m, 1360, 101) + buf_set_byte(m, 1361, 115) + buf_set_byte(m, 1362, 62) + buf_set_byte(m, 1363, 32) + buf_set_byte(m, 1364, 60) + buf_set_byte(m, 1365, 111) + buf_set_byte(m, 1366, 117) + buf_set_byte(m, 1367, 116)) & 0 in
  let _z12 = (buf_set_byte(m, 1368, 108) + buf_set_byte(m, 1369, 105) + buf_set_byte(m, 1370, 110) + buf_set_byte(m, 1371, 101) + buf_set_byte(m, 1372, 95) + buf_set_byte(m, 1373, 98) + buf_set_byte(m, 1374, 121) + buf_set_byte(m, 1375, 116)) & 0 in
  let _z13 = (buf_set_byte(m, 1376, 101) + buf_set_byte(m, 1377, 115) + buf_set_byte(m, 1378, 62) + buf_set_byte(m, 1379, 10) + buf_set_byte(m, 1380, 0)) & 0 in
  m + 1272 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13) & 0);

effect(mmap)
fn loc_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let src = rd64le(box, 0) in
  let off = rd64le(box, 8) in
  u_ge(i, off) != 0 ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  let c = buf_byte(src, i) in
  c == 0 ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  c == 10 ?
    (let l = rd64le(box, 16) in
     let _ = wr64le(box, 16, l + 1) + wr64le(box, 32, 1) in box + (_ & 0)) :
  (let col = rd64le(box, 32) in
   let _ = wr64le(box, 32, col + 1) in box + (_ & 0));

effect(mmap)
fn init_prev_step(prev:int, j:int) -> int =
  let _ = wr64le(prev, j * 8, j) in
  prev + (_ & 0);

effect(mmap)
fn copy_row_step(box:int, j:int) -> int =
  let prev = rd64le(box, 24) in
  let curr = rd64le(box, 32) in
  let _ = wr64le(prev, j * 8, rd64le(curr, j * 8)) in
  box + (_ & 0);

effect(mmap)
fn lev_inner_step(box:int, j0:int) -> int =
  let j = j0 + 1 in
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let i = rd64le(box, 40) in
  let prev = rd64le(box, 24) in
  let curr = rd64le(box, 32) in
  let cost = buf_byte(a, i - 1) == buf_byte(b, j - 1) ? 0 : 1 in
  let del = rd64le(prev, j * 8) + 1 in
  let ins = rd64le(curr, (j - 1) * 8) + 1 in
  let sub = rd64le(prev, (j - 1) * 8) + cost in
  let m0 = del < ins ? del : ins in
  let mv = sub < m0 ? sub : m0 in
  let _ = wr64le(curr, j * 8, mv) in
  box + (_ & 0);

effect(mmap)
fn lev_outer_step(box:int, i0:int) -> int =
  let i = i0 + 1 in
  let lb = rd64le(box, 16) in
  let curr = rd64le(box, 32) in
  let _0 = wr64le(box, 40, i) + wr64le(curr, 0, i) in
  let _1 = iterate(lev_inner_step, lb, box + (_0 & 0)) in
  let _2 = iterate(copy_row_step, lb + 1, box + (_1 & 0)) in
  box + (_2 & 0);

effect(mmap)
fn levenshtein(box:int, a:int, b:int, prev:int, curr:int) -> int =
  let la0 = c_strlen(box, a) in
  let lb0 = c_strlen(box, b) in
  let la = la0 > 64 ? 64 : la0 in
  let lb = lb0 > 64 ? 64 : lb0 in
  let _0 = iterate(init_prev_step, lb + 1, prev) in
  let _1 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, lb) + wr64le(box, 24, prev + (_0 & 0)) + wr64le(box, 32, curr) + wr64le(box, 40, 0) in
  let _2 = iterate(lev_outer_step, la, box + (_1 & 0)) in
  rd64le(prev + (_2 & 0), lb * 8);

effect(mmap)
fn resolve_alias(m:int, box:int, p:int) -> int =
  (c_streq(box, p, s_string(m)) != 0 || c_streq(box, p, s_str(m)) != 0 || c_streq(box, p, s_text(m)) != 0) ? s_text(m) :
  (c_streq(box, p, s_number(m)) != 0 || c_streq(box, p, s_integer(m)) != 0 || c_streq(box, p, s_int(m)) != 0) ? s_int(m) :
  (c_streq(box, p, s_boolean(m)) != 0 || c_streq(box, p, s_bool(m)) != 0) ? s_bool(m) : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let ac = count_argc(m) in
  ac >= 2 && c_streq(box, argv_ptr(m, 1), s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_loc(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 3), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let off = rd64le(o1, 0) in
     let lb = m + 640 in
     let _0 = wr64le(lb, 0, argv_ptr(m, 2)) + wr64le(lb, 8, off) + wr64le(lb, 16, 1) + wr64le(lb, 24, 0) + wr64le(lb, 32, 1) in
     let _1 = iterate(loc_step, 1024, lb + (_0 & 0)) in
     let line = rd64le(lb + (_1 & 0), 16) in
     let col = rd64le(lb + (_1 & 0), 32) in
     let _2 = wr_cstr(1, box, s_k_line(m)) + wr_u64(1, box, tmp, line) + wr_cstr(1, box, s_k_col(m)) + wr_u64(1, box, tmp, col) + wr_cstr(1, box, s_k_caret(m)) + wr_u64(1, box, tmp, col - 1) + wr_cstr(1, box, s_nl(m)) in
     0 + (_2 & 0)) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_dist(m)) != 0 ?
    (let d = levenshtein(m + 640, argv_ptr(m, 2), argv_ptr(m, 3), m + 16384, m + 17408) in
     let _0 = wr_cstr(1, box, s_k_dist(m)) + wr_u64(1, box, tmp, d) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  ac == 3 && c_streq(box, argv_ptr(m, 1), s_alias(m)) != 0 ?
    (let res = resolve_alias(m, box, argv_ptr(m, 2)) in
     res == 0 ? (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_k_canon(m)) + wr_cstr(1, box, res) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  ac == 4 && c_streq(box, argv_ptr(m, 1), s_compress(m)) != 0 ?
    (let k1 = parse_u64(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(m, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let sb = rd64le(o1, 0) in
     let ob = rd64le(o2, 0) in
     (sb == 0 || u_gt(ob, sb) != 0) ? (let _ = wr_cstr(1, box, s_err(m)) in 2 + (_ & 0)) :
     let pct = ((sb - ob) * 100) / sb in
     let _0 = wr_cstr(1, box, s_k_pct(m)) + wr_u64(1, box, tmp, pct) + wr_cstr(1, box, s_k_ok(m)) + wr_u64(1, box, tmp, u_gt(pct, 20) != 0 ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in
     0 + (_0 & 0)) :
  (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
