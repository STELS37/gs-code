// Pure-GS zero-libc port of phase103_native_tensor_portfolio_harness.c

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
  let _z4 = (buf_set_byte(m, 1072, 110) + buf_set_byte(m, 1073, 97) + buf_set_byte(m, 1074, 116) + buf_set_byte(m, 1075, 105) + buf_set_byte(m, 1076, 118) + buf_set_byte(m, 1077, 101) + buf_set_byte(m, 1078, 45) + buf_set_byte(m, 1079, 116)) & 0 in
  let _z5 = (buf_set_byte(m, 1080, 101) + buf_set_byte(m, 1081, 110) + buf_set_byte(m, 1082, 115) + buf_set_byte(m, 1083, 111) + buf_set_byte(m, 1084, 114) + buf_set_byte(m, 1085, 45) + buf_set_byte(m, 1086, 112) + buf_set_byte(m, 1087, 111)) & 0 in
  let _z6 = (buf_set_byte(m, 1088, 114) + buf_set_byte(m, 1089, 116) + buf_set_byte(m, 1090, 102) + buf_set_byte(m, 1091, 111) + buf_set_byte(m, 1092, 108) + buf_set_byte(m, 1093, 105) + buf_set_byte(m, 1094, 111) + buf_set_byte(m, 1095, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 1096, 112) + buf_set_byte(m, 1097, 104) + buf_set_byte(m, 1098, 97) + buf_set_byte(m, 1099, 115) + buf_set_byte(m, 1100, 101) + buf_set_byte(m, 1101, 61) + buf_set_byte(m, 1102, 49) + buf_set_byte(m, 1103, 48)) & 0 in
  let _z8 = (buf_set_byte(m, 1104, 51) + buf_set_byte(m, 1105, 10) + buf_set_byte(m, 1106, 0)) & 0 in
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
fn s_dedup(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 100) + buf_set_byte(m, 1161, 101) + buf_set_byte(m, 1162, 100) + buf_set_byte(m, 1163, 117) + buf_set_byte(m, 1164, 112) + buf_set_byte(m, 1165, 0)) & 0 in
  m + 1160 + ((_z0) & 0);

effect(mmap)
fn s_lease(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 108) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 97) + buf_set_byte(m, 1171, 115) + buf_set_byte(m, 1172, 101) + buf_set_byte(m, 1173, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_route(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 114) + buf_set_byte(m, 1177, 111) + buf_set_byte(m, 1178, 117) + buf_set_byte(m, 1179, 116) + buf_set_byte(m, 1180, 101) + buf_set_byte(m, 1181, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_uniq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 117) + buf_set_byte(m, 1185, 110) + buf_set_byte(m, 1186, 105) + buf_set_byte(m, 1187, 113) + buf_set_byte(m, 1188, 117) + buf_set_byte(m, 1189, 101) + buf_set_byte(m, 1190, 61) + buf_set_byte(m, 1191, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_reus(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 32) + buf_set_byte(m, 1193, 114) + buf_set_byte(m, 1194, 101) + buf_set_byte(m, 1195, 117) + buf_set_byte(m, 1196, 115) + buf_set_byte(m, 1197, 101) + buf_set_byte(m, 1198, 115) + buf_set_byte(m, 1199, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 0)) & 0 in
  m + 1192 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_elim(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1208, 32) + buf_set_byte(m, 1209, 101) + buf_set_byte(m, 1210, 108) + buf_set_byte(m, 1211, 105) + buf_set_byte(m, 1212, 109) + buf_set_byte(m, 1213, 61) + buf_set_byte(m, 1214, 0)) & 0 in
  m + 1208 + ((_z0) & 0);

effect(mmap)
fn s_over(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 79) + buf_set_byte(m, 1217, 86) + buf_set_byte(m, 1218, 69) + buf_set_byte(m, 1219, 82) + buf_set_byte(m, 1220, 95) + buf_set_byte(m, 1221, 67) + buf_set_byte(m, 1222, 65) + buf_set_byte(m, 1223, 80)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 65) + buf_set_byte(m, 1225, 67) + buf_set_byte(m, 1226, 73) + buf_set_byte(m, 1227, 84) + buf_set_byte(m, 1228, 89) + buf_set_byte(m, 1229, 10) + buf_set_byte(m, 1230, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_und(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 85) + buf_set_byte(m, 1233, 78) + buf_set_byte(m, 1234, 68) + buf_set_byte(m, 1235, 69) + buf_set_byte(m, 1236, 82) + buf_set_byte(m, 1237, 70) + buf_set_byte(m, 1238, 76) + buf_set_byte(m, 1239, 79)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 87) + buf_set_byte(m, 1241, 10) + buf_set_byte(m, 1242, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_okp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 79) + buf_set_byte(m, 1249, 75) + buf_set_byte(m, 1250, 32) + buf_set_byte(m, 1251, 112) + buf_set_byte(m, 1252, 105) + buf_set_byte(m, 1253, 110) + buf_set_byte(m, 1254, 110) + buf_set_byte(m, 1255, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 100) + buf_set_byte(m, 1257, 61) + buf_set_byte(m, 1258, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_memo(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 77) + buf_set_byte(m, 1265, 69) + buf_set_byte(m, 1266, 77) + buf_set_byte(m, 1267, 79) + buf_set_byte(m, 1268, 10) + buf_set_byte(m, 1269, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_base(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1272, 66) + buf_set_byte(m, 1273, 65) + buf_set_byte(m, 1274, 83) + buf_set_byte(m, 1275, 69) + buf_set_byte(m, 1276, 76) + buf_set_byte(m, 1277, 73) + buf_set_byte(m, 1278, 78) + buf_set_byte(m, 1279, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1280, 10) + buf_set_byte(m, 1281, 0)) & 0 in
  m + 1272 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_defer(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1288, 68) + buf_set_byte(m, 1289, 69) + buf_set_byte(m, 1290, 70) + buf_set_byte(m, 1291, 69) + buf_set_byte(m, 1292, 82) + buf_set_byte(m, 1293, 10) + buf_set_byte(m, 1294, 0)) & 0 in
  m + 1288 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);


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
fn seen_step(sctx:int, j:int) -> int =
  let arr = rd64le(sctx, 0) in
  let key = rd64le(sctx, 8) in
  rd64le(arr, j * 8) == key ? (let _ = wr64le(sctx, 16, 1) in sctx + (_ & 0)) : sctx;

effect(mmap)
fn dedup_step(ctx:int, i:int) -> int =
  let arr = rd64le(ctx, 0) in
  let sctx = rd64le(ctx, 8) in
  let key = rd64le(arr, i * 8) in
  let _0 = wr64le(sctx, 0, arr) + wr64le(sctx, 8, key) + wr64le(sctx, 16, 0) in
  let _1 = i == 0 ? sctx : iterate(seen_step, i, sctx + (_0 & 0)) in
  let seen = rd64le(sctx + (_1 & 0), 16) in
  let _2 = seen != 0 ? wr64le(ctx, 24, rd64le(ctx, 24) + 1) : wr64le(ctx, 16, rd64le(ctx, 16) + 1) in
  ctx + (_2 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let ctx = m + 4096 in
  let sctx = m + 4352 in
  let arr = m + 4608 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_dedup(m)) != 0 ?
    ((ac < 6 || ac > 69) ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let n = ac - 5 in
     let _0 = wr64le(ctx, 0, box) + wr64le(ctx, 8, 5) + wr64le(ctx, 16, arr) + wr64le(ctx, 24, 0) in
     let _1 = iterate(parse_arr_step, n, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 24) != 0 ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let _2 = wr64le(ctx, 0, arr) + wr64le(ctx, 8, sctx) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) in
     let _3 = iterate(dedup_step, n, ctx + (_2 & 0)) in
     let u = rd64le(ctx + (_3 & 0), 16) in
     let r = rd64le(ctx + (_3 & 0), 24) in
     let elim = r * rd64le(o1, 0) * rd64le(o2, 0) * rd64le(o3, 0) in
     let _4 = wr_cstr(1, box, s_uniq(m)) + wr_u64(1, box, tmp, u) + wr_cstr(1, box, s_reus(m)) + wr_u64(1, box, tmp, r) + wr_cstr(1, box, s_elim(m)) + wr_u64(1, box, tmp, elim) + wr_cstr(1, box, s_nl(m)) in 0 + (_4 & 0)) :
  c_streq(box, cmd, s_lease(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let mx = rd64le(o1, 0) in
     let pin = rd64le(o2, 0) in
     let add = rd64le(o3, 0) in
     let sub = rd64le(o4, 0) in
     (u_gt(pin, mx) != 0 || u_gt(add, mx - pin) != 0) ? (let _ = wr_cstr(1, box, s_over(m)) in 3 + (_ & 0)) :
     let mid = pin + add in
     u_gt(sub, mid) != 0 ? (let _ = wr_cstr(1, box, s_und(m)) in 4 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_okp(m)) + wr_u64(1, box, tmp, mid - sub) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_route(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(2, box, s_err_args(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     let k5 = parse_u64_hex(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(2, box, s_err_parse(m)) in 2 + (_ & 0)) :
     let mb = rd64le(o1, 0) in
     let fb = rd64le(o2, 0) in
     let cpu = rd64le(o3, 0) in
     let mm = rd64le(o4, 0) in
     let bm = rd64le(o5, 0) in
     let _ = u_gt(cpu, 89) != 0 ? wr_cstr(1, box, s_defer(m)) :
             u_gt(mb, fb) != 0 ? wr_cstr(1, box, s_base(m)) :
             u_gt(bm, mm) != 0 ? wr_cstr(1, box, s_memo(m)) :
             wr_cstr(1, box, s_base(m)) in
     0 + (_ & 0)) :
  (let _ = wr_cstr(2, box, s_err_cmd(m)) in 1 + (_ & 0));

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

