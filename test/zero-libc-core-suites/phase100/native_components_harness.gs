// Pure-GS zero-libc port of phase100_native_components_harness.c

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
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

effect(mmap)
fn startswith_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let s = rd64le(box, 0) in
  let pre = rd64le(box, 8) in
  let cp = buf_byte(pre, i) in
  cp == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) :
  buf_byte(s, i) != cp ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) : box;

effect(mmap)
fn c_startswith(box:int, s:int, pre:int) -> int =
  let _0 = wr64le(box, 0, s) + wr64le(box, 8, pre) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(startswith_step, 1024, box + (_0 & 0)) in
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

fn hex_nib(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap, write)
fn wr_hex32(fd:int, tmp:int, v:int) -> int =
  let _0 = (buf_set_byte(tmp, 0, hex_nib(v >> 28)) + buf_set_byte(tmp, 1, hex_nib(v >> 24)) +
            buf_set_byte(tmp, 2, hex_nib(v >> 20)) + buf_set_byte(tmp, 3, hex_nib(v >> 16))) & 0 in
  let _1 = (buf_set_byte(tmp, 4, hex_nib(v >> 12)) + buf_set_byte(tmp, 5, hex_nib(v >> 8)) +
            buf_set_byte(tmp, 6, hex_nib(v >> 4)) + buf_set_byte(tmp, 7, hex_nib(v))) & 0 in
  fx_write(fd, tmp + ((_0 + _1) & 0), 8);

effect(mmap, write)
fn wr_hex64(fd:int, tmp:int, v:int) -> int =
  let _0 = (buf_set_byte(tmp, 0, hex_nib(v >> 60)) + buf_set_byte(tmp, 1, hex_nib(v >> 56)) +
            buf_set_byte(tmp, 2, hex_nib(v >> 52)) + buf_set_byte(tmp, 3, hex_nib(v >> 48))) & 0 in
  let _1 = (buf_set_byte(tmp, 4, hex_nib(v >> 44)) + buf_set_byte(tmp, 5, hex_nib(v >> 40)) +
            buf_set_byte(tmp, 6, hex_nib(v >> 36)) + buf_set_byte(tmp, 7, hex_nib(v >> 32))) & 0 in
  let _2 = (buf_set_byte(tmp, 8, hex_nib(v >> 28)) + buf_set_byte(tmp, 9, hex_nib(v >> 24)) +
            buf_set_byte(tmp, 10, hex_nib(v >> 20)) + buf_set_byte(tmp, 11, hex_nib(v >> 16))) & 0 in
  let _3 = (buf_set_byte(tmp, 12, hex_nib(v >> 12)) + buf_set_byte(tmp, 13, hex_nib(v >> 8)) +
            buf_set_byte(tmp, 14, hex_nib(v >> 4)) + buf_set_byte(tmp, 15, hex_nib(v))) & 0 in
  fx_write(fd, tmp + ((_0 + _1 + _2 + _3) & 0), 16);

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
fn pu64_hex_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let base = rd64le(box, 24) in
  let c = buf_byte(p, i) in
  c == 0 ?
    (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  let d = (c >= 48 && c <= 57) ? (c - 48) :
          (base == 16 && c >= 97 && c <= 102) ? (c - 87) :
          (base == 16 && c >= 65 && c <= 70) ? (c - 55) : -1 in
  d < 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  let _ = wr64le(box, 8, v * base + d) in
  box + (_ & 0);

effect(mmap)
fn parse_u64_hex(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let is_hex = (c0 == 48 && (c1 == 120 || c1 == 88)) ? 1 : 0 in
  let sp = is_hex != 0 ? (p + 2) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, sp) + wr64le(box, 8, 0) + wr64le(box, 16, 0) + wr64le(box, 24, is_hex != 0 ? 16 : 10) in
   let _1 = iterate(pu64_hex_step, 128, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let v = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, v) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn parse_u64_wrap_step(box:int, i:int) -> int =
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
   let _1 = iterate(parse_u64_wrap_step, 128, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let u = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, neg != 0 ? (0 - u) : u) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn parse_i64_strict(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = neg != 0 ? (p + 1) : p in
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
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 80) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 80, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

fn fnv1a32_byte(h:int, b:int) -> int =
  (((h ^ (b & 255)) * 16777619) & 4294967295);

effect(mmap)
fn fnv32_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let h = rd64le(box, 8) in
  let _ = wr64le(box, 8, fnv1a32_byte(h, c)) in
  box + (_ & 0);

effect(mmap)
fn fnv1a32_str(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 2166136261) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv32_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8);

effect(mmap)
fn s_st(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 45) + buf_set_byte(m, 1025, 45) + buf_set_byte(m, 1026, 115) + buf_set_byte(m, 1027, 101) + buf_set_byte(m, 1028, 108) + buf_set_byte(m, 1029, 102) + buf_set_byte(m, 1030, 116) + buf_set_byte(m, 1031, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 115) + buf_set_byte(m, 1033, 116) + buf_set_byte(m, 1034, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_st_ok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 83) + buf_set_byte(m, 1041, 69) + buf_set_byte(m, 1042, 76) + buf_set_byte(m, 1043, 70) + buf_set_byte(m, 1044, 84) + buf_set_byte(m, 1045, 69) + buf_set_byte(m, 1046, 83) + buf_set_byte(m, 1047, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 61) + buf_set_byte(m, 1049, 80) + buf_set_byte(m, 1050, 65) + buf_set_byte(m, 1051, 83) + buf_set_byte(m, 1052, 83) + buf_set_byte(m, 1053, 32) + buf_set_byte(m, 1054, 116) + buf_set_byte(m, 1055, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1056, 115) + buf_set_byte(m, 1057, 116) + buf_set_byte(m, 1058, 115) + buf_set_byte(m, 1059, 61) + buf_set_byte(m, 1060, 49) + buf_set_byte(m, 1061, 50) + buf_set_byte(m, 1062, 47) + buf_set_byte(m, 1063, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1064, 50) + buf_set_byte(m, 1065, 32) + buf_set_byte(m, 1066, 115) + buf_set_byte(m, 1067, 117) + buf_set_byte(m, 1068, 105) + buf_set_byte(m, 1069, 116) + buf_set_byte(m, 1070, 101) + buf_set_byte(m, 1071, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1072, 110) + buf_set_byte(m, 1073, 97) + buf_set_byte(m, 1074, 116) + buf_set_byte(m, 1075, 105) + buf_set_byte(m, 1076, 118) + buf_set_byte(m, 1077, 101) + buf_set_byte(m, 1078, 45) + buf_set_byte(m, 1079, 99)) & 0 in
  let _z5 = (buf_set_byte(m, 1080, 111) + buf_set_byte(m, 1081, 109) + buf_set_byte(m, 1082, 112) + buf_set_byte(m, 1083, 111) + buf_set_byte(m, 1084, 110) + buf_set_byte(m, 1085, 101) + buf_set_byte(m, 1086, 110) + buf_set_byte(m, 1087, 116)) & 0 in
  let _z6 = (buf_set_byte(m, 1088, 115) + buf_set_byte(m, 1089, 32) + buf_set_byte(m, 1090, 112) + buf_set_byte(m, 1091, 104) + buf_set_byte(m, 1092, 97) + buf_set_byte(m, 1093, 115) + buf_set_byte(m, 1094, 101) + buf_set_byte(m, 1095, 61)) & 0 in
  let _z7 = (buf_set_byte(m, 1096, 49) + buf_set_byte(m, 1097, 48) + buf_set_byte(m, 1098, 48) + buf_set_byte(m, 1099, 10) + buf_set_byte(m, 1100, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7) & 0);

effect(mmap)
fn s_err_args(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 69) + buf_set_byte(m, 1105, 82) + buf_set_byte(m, 1106, 82) + buf_set_byte(m, 1107, 95) + buf_set_byte(m, 1108, 65) + buf_set_byte(m, 1109, 82) + buf_set_byte(m, 1110, 71) + buf_set_byte(m, 1111, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 10) + buf_set_byte(m, 1113, 0)) & 0 in
  m + 1104 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_parse(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 69) + buf_set_byte(m, 1121, 82) + buf_set_byte(m, 1122, 82) + buf_set_byte(m, 1123, 95) + buf_set_byte(m, 1124, 80) + buf_set_byte(m, 1125, 65) + buf_set_byte(m, 1126, 82) + buf_set_byte(m, 1127, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 69) + buf_set_byte(m, 1129, 10) + buf_set_byte(m, 1130, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_cmd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 95) + buf_set_byte(m, 1140, 67) + buf_set_byte(m, 1141, 77) + buf_set_byte(m, 1142, 68) + buf_set_byte(m, 1143, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ch(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 99) + buf_set_byte(m, 1153, 97) + buf_set_byte(m, 1154, 110) + buf_set_byte(m, 1155, 111) + buf_set_byte(m, 1156, 110) + buf_set_byte(m, 1157, 95) + buf_set_byte(m, 1158, 104) + buf_set_byte(m, 1159, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 115) + buf_set_byte(m, 1161, 104) + buf_set_byte(m, 1162, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_md(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 109) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 114) + buf_set_byte(m, 1171, 103) + buf_set_byte(m, 1172, 101) + buf_set_byte(m, 1173, 95) + buf_set_byte(m, 1174, 100) + buf_set_byte(m, 1175, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 99) + buf_set_byte(m, 1177, 108) + buf_set_byte(m, 1178, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_lc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 108) + buf_set_byte(m, 1185, 105) + buf_set_byte(m, 1186, 110) + buf_set_byte(m, 1187, 107) + buf_set_byte(m, 1188, 95) + buf_set_byte(m, 1189, 99) + buf_set_byte(m, 1190, 104) + buf_set_byte(m, 1191, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 99) + buf_set_byte(m, 1193, 107) + buf_set_byte(m, 1194, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_gc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 103) + buf_set_byte(m, 1201, 114) + buf_set_byte(m, 1202, 97) + buf_set_byte(m, 1203, 112) + buf_set_byte(m, 1204, 104) + buf_set_byte(m, 1205, 95) + buf_set_byte(m, 1206, 99) + buf_set_byte(m, 1207, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 111) + buf_set_byte(m, 1209, 115) + buf_set_byte(m, 1210, 117) + buf_set_byte(m, 1211, 114) + buf_set_byte(m, 1212, 101) + buf_set_byte(m, 1213, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_pre(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 103) + buf_set_byte(m, 1217, 115) + buf_set_byte(m, 1218, 46) + buf_set_byte(m, 1219, 99) + buf_set_byte(m, 1220, 111) + buf_set_byte(m, 1221, 109) + buf_set_byte(m, 1222, 112) + buf_set_byte(m, 1223, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 110) + buf_set_byte(m, 1225, 101) + buf_set_byte(m, 1226, 110) + buf_set_byte(m, 1227, 116) + buf_set_byte(m, 1228, 46) + buf_set_byte(m, 1229, 118) + buf_set_byte(m, 1230, 49) + buf_set_byte(m, 1231, 124)) & 0 in
  let _z2 = (buf_set_byte(m, 1232, 0)) & 0 in
  m + 1216 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_bar(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 124) + buf_set_byte(m, 1241, 0)) & 0 in
  m + 1240 + ((_z0) & 0);

effect(mmap)
fn s_reuse(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 82) + buf_set_byte(m, 1249, 69) + buf_set_byte(m, 1250, 85) + buf_set_byte(m, 1251, 83) + buf_set_byte(m, 1252, 69) + buf_set_byte(m, 1253, 10) + buf_set_byte(m, 1254, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_add(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 65) + buf_set_byte(m, 1257, 68) + buf_set_byte(m, 1258, 68) + buf_set_byte(m, 1259, 10) + buf_set_byte(m, 1260, 0)) & 0 in
  m + 1256 + ((_z0) & 0);

effect(mmap)
fn s_con(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 67) + buf_set_byte(m, 1265, 79) + buf_set_byte(m, 1266, 78) + buf_set_byte(m, 1267, 70) + buf_set_byte(m, 1268, 76) + buf_set_byte(m, 1269, 73) + buf_set_byte(m, 1270, 67) + buf_set_byte(m, 1271, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 10) + buf_set_byte(m, 1273, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_lok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 76) + buf_set_byte(m, 1281, 73) + buf_set_byte(m, 1282, 78) + buf_set_byte(m, 1283, 75) + buf_set_byte(m, 1284, 95) + buf_set_byte(m, 1285, 79) + buf_set_byte(m, 1286, 75) + buf_set_byte(m, 1287, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_sd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 83) + buf_set_byte(m, 1297, 84) + buf_set_byte(m, 1298, 65) + buf_set_byte(m, 1299, 76) + buf_set_byte(m, 1300, 69) + buf_set_byte(m, 1301, 95) + buf_set_byte(m, 1302, 68) + buf_set_byte(m, 1303, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 67) + buf_set_byte(m, 1305, 76) + buf_set_byte(m, 1306, 10) + buf_set_byte(m, 1307, 0)) & 0 in
  m + 1296 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_cm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 67) + buf_set_byte(m, 1313, 79) + buf_set_byte(m, 1314, 78) + buf_set_byte(m, 1315, 84) + buf_set_byte(m, 1316, 82) + buf_set_byte(m, 1317, 65) + buf_set_byte(m, 1318, 67) + buf_set_byte(m, 1319, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 95) + buf_set_byte(m, 1321, 77) + buf_set_byte(m, 1322, 73) + buf_set_byte(m, 1323, 83) + buf_set_byte(m, 1324, 77) + buf_set_byte(m, 1325, 65) + buf_set_byte(m, 1326, 84) + buf_set_byte(m, 1327, 67)) & 0 in
  let _z2 = (buf_set_byte(m, 1328, 72) + buf_set_byte(m, 1329, 10) + buf_set_byte(m, 1330, 0)) & 0 in
  m + 1312 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1336, 10) + buf_set_byte(m, 1337, 0)) & 0 in
  m + 1336 + ((_z0) & 0);


fn fnv64_byte(h:int, b:int) -> int = ((h ^ (b & 255)) * 1099511628211);

fn fnv64_u64(h:int, v:int) -> int =
  let h0 = fnv64_byte(h, v) in
  let h1 = fnv64_byte(h0, v >> 8) in
  let h2 = fnv64_byte(h1, v >> 16) in
  let h3 = fnv64_byte(h2, v >> 24) in
  let h4 = fnv64_byte(h3, v >> 32) in
  let h5 = fnv64_byte(h4, v >> 40) in
  let h6 = fnv64_byte(h5, v >> 48) in
  fnv64_byte(h6, v >> 56);

effect(mmap)
fn fnv64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv64_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv64_str(box:int, h:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, h) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv64_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8);

effect(mmap)
fn canon_hash(m:int, box:int, contract:int, d1:int, d2:int) -> int =
  let lo = u_gt(d1, d2) != 0 ? d2 : d1 in
  let hi = u_gt(d1, d2) != 0 ? d1 : d2 in
  let h0 = 0 - 3750763034362895579 in
  let h1 = fnv64_str(box, h0, s_pre(m)) in
  let h2 = fnv64_str(box, h1, contract) in
  let h3 = fnv64_str(box, h2, s_bar(m)) in
  fnv64_u64(fnv64_u64(h3, lo), hi);

effect(mmap)
fn parse_arr_step(ctx:int, i:int) -> int =
  let err = rd64le(ctx, 24) in
  err != 0 ? ctx :
  let box = rd64le(ctx, 0) in
  let base_arg = rd64le(ctx, 8) in
  let arr = rd64le(ctx, 16) in
  let ok = parse_u64_hex(box, argv_ptr(box, base_arg + i), arr + i * 8) in
  ok == 0 ? (let _ = wr64le(ctx, 24, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn cl_inner(ictx:int, u:int) -> int =
  let vis = rd64le(ictx, 0) in
  let nxt = rd64le(ictx, 8) in
  let arr = rd64le(ictx, 16) in
  ((vis >> u) & 1) != 0 ? (let _ = wr64le(ictx, 8, nxt | rd64le(arr, u * 8)) in ictx + (_ & 0)) : ictx;

effect(mmap)
fn cl_outer(ctx:int, step:int) -> int =
  let vis = rd64le(ctx, 0) in
  let n = rd64le(ctx, 8) in
  let arr = rd64le(ctx, 16) in
  let ictx = rd64le(ctx, 24) in
  let _0 = wr64le(ictx, 0, vis) + wr64le(ictx, 8, vis) + wr64le(ictx, 16, arr) in
  let _1 = iterate(cl_inner, n, ictx + (_0 & 0)) in
  let _2 = wr64le(ctx, 0, rd64le(ictx + (_1 & 0), 8)) in
  ctx + (_2 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ctx = m + 4096 in
  let ictx = m + 4352 in
  let arr = m + 4608 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_ch(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 3), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 4), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let h = canon_hash(m, box, argv_ptr(box, 2), rd64le(o1, 0), rd64le(o2, 0)) in
     let _ = wr_hex64(1, tmp, h) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_md(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     rd64le(o2, 0) == rd64le(o4, 0) ? (let _ = wr_cstr(1, box, s_reuse(m)) in 0 + (_ & 0)) :
     rd64le(o1, 0) == rd64le(o3, 0) ? (let _ = wr_cstr(1, box, s_con(m)) in 3 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_add(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_lc(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     rd64le(o1, 0) != rd64le(o2, 0) ? (let _ = wr_cstr(1, box, s_sd(m)) in 4 + (_ & 0)) :
     rd64le(o3, 0) != rd64le(o4, 0) ? (let _ = wr_cstr(1, box, s_cm(m)) in 5 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_lok(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_gc(m)) != 0 ?
    ((ac < 4 || ac > 19) ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let n = ac - 3 in
     let _0 = wr64le(ctx, 0, box) + wr64le(ctx, 8, 3) + wr64le(ctx, 16, arr) + wr64le(ctx, 24, 0) in
     let _1 = iterate(parse_arr_step, n, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 24) != 0 ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let root = rd64le(o1, 0) in
     let mask = (u_gt(n, root) == 0 || u_gt(n, 16) != 0) ? 0 :
       (let _2 = wr64le(ctx, 0, 1 << root) + wr64le(ctx, 8, n) + wr64le(ctx, 16, arr) + wr64le(ctx, 24, ictx) in
        let _3 = iterate(cl_outer, n, ctx + (_2 & 0)) in
        rd64le(ctx + (_3 & 0), 0)) in
     let _4 = wr_hex64(1, tmp, mask) + wr_cstr(1, box, s_nl(m)) in 0 + (_4 & 0)) :
  (let _ = wr_cstr(2, box, s_err_cmd(m)) in 1 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

