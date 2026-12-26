// Pure-GS zero-libc port of phase115_native_zero_dependency_audit_harness.c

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
  let _z2 = (buf_set_byte(m, 1056, 115) + buf_set_byte(m, 1057, 116) + buf_set_byte(m, 1058, 115) + buf_set_byte(m, 1059, 61) + buf_set_byte(m, 1060, 49) + buf_set_byte(m, 1061, 48) + buf_set_byte(m, 1062, 47) + buf_set_byte(m, 1063, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1064, 48) + buf_set_byte(m, 1065, 32) + buf_set_byte(m, 1066, 115) + buf_set_byte(m, 1067, 117) + buf_set_byte(m, 1068, 105) + buf_set_byte(m, 1069, 116) + buf_set_byte(m, 1070, 101) + buf_set_byte(m, 1071, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1072, 110) + buf_set_byte(m, 1073, 97) + buf_set_byte(m, 1074, 116) + buf_set_byte(m, 1075, 105) + buf_set_byte(m, 1076, 118) + buf_set_byte(m, 1077, 101) + buf_set_byte(m, 1078, 45) + buf_set_byte(m, 1079, 122)) & 0 in
  let _z5 = (buf_set_byte(m, 1080, 101) + buf_set_byte(m, 1081, 114) + buf_set_byte(m, 1082, 111) + buf_set_byte(m, 1083, 45) + buf_set_byte(m, 1084, 100) + buf_set_byte(m, 1085, 101) + buf_set_byte(m, 1086, 112) + buf_set_byte(m, 1087, 101)) & 0 in
  let _z6 = (buf_set_byte(m, 1088, 110) + buf_set_byte(m, 1089, 100) + buf_set_byte(m, 1090, 101) + buf_set_byte(m, 1091, 110) + buf_set_byte(m, 1092, 99) + buf_set_byte(m, 1093, 121) + buf_set_byte(m, 1094, 45) + buf_set_byte(m, 1095, 97)) & 0 in
  let _z7 = (buf_set_byte(m, 1096, 117) + buf_set_byte(m, 1097, 100) + buf_set_byte(m, 1098, 105) + buf_set_byte(m, 1099, 116) + buf_set_byte(m, 1100, 32) + buf_set_byte(m, 1101, 112) + buf_set_byte(m, 1102, 104) + buf_set_byte(m, 1103, 97)) & 0 in
  let _z8 = (buf_set_byte(m, 1104, 115) + buf_set_byte(m, 1105, 101) + buf_set_byte(m, 1106, 61) + buf_set_byte(m, 1107, 49) + buf_set_byte(m, 1108, 49) + buf_set_byte(m, 1109, 53) + buf_set_byte(m, 1110, 10) + buf_set_byte(m, 1111, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_err_args(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 69) + buf_set_byte(m, 1113, 82) + buf_set_byte(m, 1114, 82) + buf_set_byte(m, 1115, 95) + buf_set_byte(m, 1116, 65) + buf_set_byte(m, 1117, 82) + buf_set_byte(m, 1118, 71) + buf_set_byte(m, 1119, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 10) + buf_set_byte(m, 1121, 0)) & 0 in
  m + 1112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_parse(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 69) + buf_set_byte(m, 1129, 82) + buf_set_byte(m, 1130, 82) + buf_set_byte(m, 1131, 95) + buf_set_byte(m, 1132, 80) + buf_set_byte(m, 1133, 65) + buf_set_byte(m, 1134, 82) + buf_set_byte(m, 1135, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 10) + buf_set_byte(m, 1138, 0)) & 0 in
  m + 1128 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_err_cmd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 69) + buf_set_byte(m, 1145, 82) + buf_set_byte(m, 1146, 82) + buf_set_byte(m, 1147, 95) + buf_set_byte(m, 1148, 67) + buf_set_byte(m, 1149, 77) + buf_set_byte(m, 1150, 68) + buf_set_byte(m, 1151, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1152, 0)) & 0 in
  m + 1144 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_dep(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 100) + buf_set_byte(m, 1161, 101) + buf_set_byte(m, 1162, 112) + buf_set_byte(m, 1163, 0)) & 0 in
  m + 1160 + ((_z0) & 0);

effect(mmap)
fn s_elf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 101) + buf_set_byte(m, 1169, 108) + buf_set_byte(m, 1170, 102) + buf_set_byte(m, 1171, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_fp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 102) + buf_set_byte(m, 1177, 105) + buf_set_byte(m, 1178, 120) + buf_set_byte(m, 1179, 101) + buf_set_byte(m, 1180, 100) + buf_set_byte(m, 1181, 112) + buf_set_byte(m, 1182, 111) + buf_set_byte(m, 1183, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1184, 110) + buf_set_byte(m, 1185, 116) + buf_set_byte(m, 1186, 0)) & 0 in
  m + 1176 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_ver(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 118) + buf_set_byte(m, 1193, 101) + buf_set_byte(m, 1194, 114) + buf_set_byte(m, 1195, 100) + buf_set_byte(m, 1196, 105) + buf_set_byte(m, 1197, 99) + buf_set_byte(m, 1198, 116) + buf_set_byte(m, 1199, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 0)) & 0 in
  m + 1192 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_p_node(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 110) + buf_set_byte(m, 1209, 111) + buf_set_byte(m, 1210, 100) + buf_set_byte(m, 1211, 101) + buf_set_byte(m, 1212, 58) + buf_set_byte(m, 1213, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_p_dot(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 46) + buf_set_byte(m, 1217, 47) + buf_set_byte(m, 1218, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_p_dotdot(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 46) + buf_set_byte(m, 1225, 46) + buf_set_byte(m, 1226, 47) + buf_set_byte(m, 1227, 0)) & 0 in
  m + 1224 + ((_z0) & 0);

effect(mmap)
fn s_builtin(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 66) + buf_set_byte(m, 1233, 85) + buf_set_byte(m, 1234, 73) + buf_set_byte(m, 1235, 76) + buf_set_byte(m, 1236, 84) + buf_set_byte(m, 1237, 73) + buf_set_byte(m, 1238, 78) + buf_set_byte(m, 1239, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_local(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 76) + buf_set_byte(m, 1249, 79) + buf_set_byte(m, 1250, 67) + buf_set_byte(m, 1251, 65) + buf_set_byte(m, 1252, 76) + buf_set_byte(m, 1253, 10) + buf_set_byte(m, 1254, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_ext(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1256, 69) + buf_set_byte(m, 1257, 88) + buf_set_byte(m, 1258, 84) + buf_set_byte(m, 1259, 69) + buf_set_byte(m, 1260, 82) + buf_set_byte(m, 1261, 78) + buf_set_byte(m, 1262, 65) + buf_set_byte(m, 1263, 76)) & 0 in
  let _z1 = (buf_set_byte(m, 1264, 10) + buf_set_byte(m, 1265, 0)) & 0 in
  m + 1256 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_velf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 86) + buf_set_byte(m, 1273, 65) + buf_set_byte(m, 1274, 76) + buf_set_byte(m, 1275, 73) + buf_set_byte(m, 1276, 68) + buf_set_byte(m, 1277, 95) + buf_set_byte(m, 1278, 69) + buf_set_byte(m, 1279, 76)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 70) + buf_set_byte(m, 1281, 10) + buf_set_byte(m, 1282, 0)) & 0 in
  m + 1272 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_tsm(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1288, 84) + buf_set_byte(m, 1289, 79) + buf_set_byte(m, 1290, 79) + buf_set_byte(m, 1291, 95) + buf_set_byte(m, 1292, 83) + buf_set_byte(m, 1293, 77) + buf_set_byte(m, 1294, 65) + buf_set_byte(m, 1295, 76)) & 0 in
  let _z1 = (buf_set_byte(m, 1296, 76) + buf_set_byte(m, 1297, 10) + buf_set_byte(m, 1298, 0)) & 0 in
  m + 1288 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_belf(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1304, 66) + buf_set_byte(m, 1305, 65) + buf_set_byte(m, 1306, 68) + buf_set_byte(m, 1307, 95) + buf_set_byte(m, 1308, 69) + buf_set_byte(m, 1309, 76) + buf_set_byte(m, 1310, 70) + buf_set_byte(m, 1311, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1312, 0)) & 0 in
  m + 1304 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_fpok(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1320, 70) + buf_set_byte(m, 1321, 73) + buf_set_byte(m, 1322, 88) + buf_set_byte(m, 1323, 69) + buf_set_byte(m, 1324, 68) + buf_set_byte(m, 1325, 95) + buf_set_byte(m, 1326, 80) + buf_set_byte(m, 1327, 79)) & 0 in
  let _z1 = (buf_set_byte(m, 1328, 73) + buf_set_byte(m, 1329, 78) + buf_set_byte(m, 1330, 84) + buf_set_byte(m, 1331, 95) + buf_set_byte(m, 1332, 79) + buf_set_byte(m, 1333, 75) + buf_set_byte(m, 1334, 10) + buf_set_byte(m, 1335, 0)) & 0 in
  m + 1320 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_drift(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1336, 68) + buf_set_byte(m, 1337, 82) + buf_set_byte(m, 1338, 73) + buf_set_byte(m, 1339, 70) + buf_set_byte(m, 1340, 84) + buf_set_byte(m, 1341, 10) + buf_set_byte(m, 1342, 0)) & 0 in
  m + 1336 + ((_z0) & 0);

effect(mmap)
fn s_comp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 67) + buf_set_byte(m, 1345, 79) + buf_set_byte(m, 1346, 77) + buf_set_byte(m, 1347, 80) + buf_set_byte(m, 1348, 76) + buf_set_byte(m, 1349, 69) + buf_set_byte(m, 1350, 84) + buf_set_byte(m, 1351, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 32) + buf_set_byte(m, 1353, 49) + buf_set_byte(m, 1354, 48) + buf_set_byte(m, 1355, 47) + buf_set_byte(m, 1356, 49) + buf_set_byte(m, 1357, 48) + buf_set_byte(m, 1358, 10) + buf_set_byte(m, 1359, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_incomp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 73) + buf_set_byte(m, 1361, 78) + buf_set_byte(m, 1362, 67) + buf_set_byte(m, 1363, 79) + buf_set_byte(m, 1364, 77) + buf_set_byte(m, 1365, 80) + buf_set_byte(m, 1366, 76) + buf_set_byte(m, 1367, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 84) + buf_set_byte(m, 1369, 69) + buf_set_byte(m, 1370, 32) + buf_set_byte(m, 1371, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_sl10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 47) + buf_set_byte(m, 1377, 49) + buf_set_byte(m, 1378, 48) + buf_set_byte(m, 1379, 10) + buf_set_byte(m, 1380, 0)) & 0 in
  m + 1376 + ((_z0) & 0);


fn pop10(mask:int) -> int =
  (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + ((mask >> 3) & 1) + ((mask >> 4) & 1) +
  ((mask >> 5) & 1) + ((mask >> 6) & 1) + ((mask >> 7) & 1) + ((mask >> 8) & 1) + ((mask >> 9) & 1);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_dep(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let sp = argv_ptr(box, 2) in
     c_startswith(box, sp, s_p_node(m)) != 0 ? (let _ = wr_cstr(1, box, s_builtin(m)) in 0 + (_ & 0)) :
     (c_startswith(box, sp, s_p_dot(m)) != 0 || c_startswith(box, sp, s_p_dotdot(m)) != 0 || buf_byte(sp, 0) == 47) ?
       (let _ = wr_cstr(1, box, s_local(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_ext(m)) in 3 + (_ & 0))) :
  c_streq(box, cmd, s_elf(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let mg = rd64le(o1, 0) in
     let sz = rd64le(o2, 0) in
     mg != 2135247942 ? (let _ = wr_cstr(1, box, s_belf(m)) in 5 + (_ & 0)) :
     u_gt(sz, 176) == 0 ? (let _ = wr_cstr(1, box, s_tsm(m)) in 4 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_velf(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_fp(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     rd64le(o1, 0) == rd64le(o2, 0) ?
       (let _ = wr_cstr(1, box, s_fpok(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_drift(m)) in 6 + (_ & 0))) :
  c_streq(box, cmd, s_ver(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let c = pop10(rd64le(o1, 0)) in
     c == 10 ? (let _ = wr_cstr(1, box, s_comp(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_incomp(m)) + wr_u64(1, box, tmp, c) + wr_cstr(1, box, s_sl10(m)) in 7 + (_ & 0))) :
  (let _ = wr_cstr(2, box, s_err_cmd(m)) in 1 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

