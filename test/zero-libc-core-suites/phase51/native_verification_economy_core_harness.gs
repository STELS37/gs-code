// Pure-GS zero-libc port of phase51_native_verification_economy_core_harness.c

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
fn s_ver(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 118) + buf_set_byte(m, 1041, 101) + buf_set_byte(m, 1042, 114) + buf_set_byte(m, 1043, 105) + buf_set_byte(m, 1044, 102) + buf_set_byte(m, 1045, 121) + buf_set_byte(m, 1046, 0)) & 0 in
  m + 1040 + ((_z0) & 0);

effect(mmap)
fn s_usage(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1048, 85) + buf_set_byte(m, 1049, 83) + buf_set_byte(m, 1050, 65) + buf_set_byte(m, 1051, 71) + buf_set_byte(m, 1052, 69) + buf_set_byte(m, 1053, 10) + buf_set_byte(m, 1054, 0)) & 0 in
  m + 1048 + ((_z0) & 0);

effect(mmap)
fn s_unk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 85) + buf_set_byte(m, 1057, 78) + buf_set_byte(m, 1058, 75) + buf_set_byte(m, 1059, 78) + buf_set_byte(m, 1060, 79) + buf_set_byte(m, 1061, 87) + buf_set_byte(m, 1062, 78) + buf_set_byte(m, 1063, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 67) + buf_set_byte(m, 1065, 77) + buf_set_byte(m, 1066, 68) + buf_set_byte(m, 1067, 10) + buf_set_byte(m, 1068, 0)) & 0 in
  m + 1056 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 83) + buf_set_byte(m, 1073, 69) + buf_set_byte(m, 1074, 76) + buf_set_byte(m, 1075, 70) + buf_set_byte(m, 1076, 84) + buf_set_byte(m, 1077, 69) + buf_set_byte(m, 1078, 83) + buf_set_byte(m, 1079, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 95) + buf_set_byte(m, 1081, 80) + buf_set_byte(m, 1082, 65) + buf_set_byte(m, 1083, 83) + buf_set_byte(m, 1084, 83) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 110) + buf_set_byte(m, 1087, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 118) + buf_set_byte(m, 1094, 101) + buf_set_byte(m, 1095, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 105) + buf_set_byte(m, 1097, 102) + buf_set_byte(m, 1098, 105) + buf_set_byte(m, 1099, 99) + buf_set_byte(m, 1100, 97) + buf_set_byte(m, 1101, 116) + buf_set_byte(m, 1102, 105) + buf_set_byte(m, 1103, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 110) + buf_set_byte(m, 1105, 95) + buf_set_byte(m, 1106, 101) + buf_set_byte(m, 1107, 99) + buf_set_byte(m, 1108, 111) + buf_set_byte(m, 1109, 110) + buf_set_byte(m, 1110, 111) + buf_set_byte(m, 1111, 109)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 121) + buf_set_byte(m, 1113, 61) + buf_set_byte(m, 1114, 56) + buf_set_byte(m, 1115, 47) + buf_set_byte(m, 1116, 56) + buf_set_byte(m, 1117, 10) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_proven(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 80) + buf_set_byte(m, 1121, 82) + buf_set_byte(m, 1122, 79) + buf_set_byte(m, 1123, 86) + buf_set_byte(m, 1124, 69) + buf_set_byte(m, 1125, 78) + buf_set_byte(m, 1126, 32) + buf_set_byte(m, 1127, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_call(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 67) + buf_set_byte(m, 1129, 65) + buf_set_byte(m, 1130, 76) + buf_set_byte(m, 1131, 76) + buf_set_byte(m, 1132, 95) + buf_set_byte(m, 1133, 80) + buf_set_byte(m, 1134, 82) + buf_set_byte(m, 1135, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 67) + buf_set_byte(m, 1137, 79) + buf_set_byte(m, 1138, 78) + buf_set_byte(m, 1139, 68) + buf_set_byte(m, 1140, 73) + buf_set_byte(m, 1141, 84) + buf_set_byte(m, 1142, 73) + buf_set_byte(m, 1143, 79)) & 0 in
  let _z2 = (buf_set_byte(m, 1144, 78) + buf_set_byte(m, 1145, 32) + buf_set_byte(m, 1146, 0)) & 0 in
  m + 1128 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_fail(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 70) + buf_set_byte(m, 1153, 65) + buf_set_byte(m, 1154, 73) + buf_set_byte(m, 1155, 76) + buf_set_byte(m, 1156, 69) + buf_set_byte(m, 1157, 68) + buf_set_byte(m, 1158, 32) + buf_set_byte(m, 1159, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_unknown(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 85) + buf_set_byte(m, 1161, 78) + buf_set_byte(m, 1162, 75) + buf_set_byte(m, 1163, 78) + buf_set_byte(m, 1164, 79) + buf_set_byte(m, 1165, 87) + buf_set_byte(m, 1166, 78) + buf_set_byte(m, 1167, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 0)) & 0 in
  m + 1160 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_sp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 32) + buf_set_byte(m, 1177, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 10) + buf_set_byte(m, 1185, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn vfy_y_step(box:int, iy:int) -> int =
  let done = rd64le(box, 56) in
  done != 0 ? box :
  let x = rd64le(box, 48) in
  let y = rd64le(box, 16) + iy in
  let mode = rd64le(box, 24) in
  let exam = rd64le(box, 32) + 1 in
  let _e = wr64le(box, 32, exam) in
  let prod = x * y in
  let gok = mode == 2 ? 1 : prod >= 0 ? 1 : 0 in
  gok == 0 ? box + (_e & 0) :
  let adm = rd64le(box, 40) + 1 in
  let _a = wr64le(box, 40, adm) in
  let res = mode == 3 ? (0 - prod) : prod in
  let ok = (mode == 0 || mode == 3) ? (res >= 0 ? 1 : 0) :
           mode == 1 ? (res > 0 ? 1 : 0) :
           mode == 2 ? (prod > 0 ? 1 : 0) : 1 in
  ok != 0 ? box + ((_e + _a) & 0) :
  (let _w = wr64le(box, 56, 1) + wr64le(box, 64, x) + wr64le(box, 72, y) + wr64le(box, 80, res) in
   box + ((_e + _a + _w) & 0));

effect(mmap)
fn vfy_x_step(box:int, ix:int) -> int =
  let done = rd64le(box, 56) in
  done != 0 ? box :
  let x = rd64le(box, 0) + ix in
  let ny = rd64le(box, 8) in
  let _0 = wr64le(box, 48, x) in
  let _1 = iterate(vfy_y_step, ny, box + (_0 & 0)) in
  box + (_1 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let o6 = m + 592 in
  let ac = count_argc(m) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_usage(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  ac == 8 && c_streq(box, cmd, s_ver(m)) != 0 ?
    (let k1 = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     let k6 = parse_i64_wrap(box, argv_ptr(m, 7), o6) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0) ? 1 :
     let b = rd64le(o1, 0) in
     let x0 = rd64le(o2, 0) in
     let x1 = rd64le(o3, 0) in
     let y0 = rd64le(o4, 0) in
     let y1 = rd64le(o5, 0) in
     let mode = rd64le(o6, 0) in
     b == 0 ? (let _ = wr_cstr(1, box, s_unknown(m)) in 2 + (_ & 0)) :
     (x1 < x0 || y1 < y0) ?
       (let _ = wr_cstr(1, box, s_proven(m)) + wr_i64(1, box, tmp, 0) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, 0) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, 0) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
     let nx = x1 - x0 + 1 in
     let ny = y1 - y0 + 1 in
     (nx > 1024 || ny > 1024 || nx * ny > 1024) ?
       (let _ = wr_cstr(1, box, s_unknown(m)) in 2 + (_ & 0)) :
     let dom = nx * ny in
     let vb = m + 640 in
     let _0 = wr64le(vb, 0, x0) + wr64le(vb, 8, ny) + wr64le(vb, 16, y0) + wr64le(vb, 24, mode) + wr64le(vb, 32, 0) + wr64le(vb, 40, 0) + wr64le(vb, 48, 0) + wr64le(vb, 56, 0) in
     let _1 = iterate(vfy_x_step, nx, vb + (_0 & 0)) in
     let vb1 = vb + (_1 & 0) in
     let failed = rd64le(vb1, 56) in
     failed != 0 ?
       (let lbl = mode == 2 ? s_call(m) : s_fail(m) in
        let _2 = wr_cstr(1, box, lbl) + wr_i64(1, box, tmp, rd64le(vb1, 64)) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, rd64le(vb1, 72)) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, rd64le(vb1, 80)) + wr_cstr(1, box, s_nl(m)) in
        1 + (_2 & 0)) :
     (let _2 = wr_cstr(1, box, s_proven(m)) + wr_i64(1, box, tmp, dom) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, rd64le(vb1, 32)) + wr_cstr(1, box, s_sp(m)) + wr_i64(1, box, tmp, rd64le(vb1, 40)) + wr_cstr(1, box, s_nl(m)) in
      0 + (_2 & 0))) :
  (let _ = wr_cstr(1, box, s_unk(m)) in 2 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
