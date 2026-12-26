// Pure-GS zero-libc port of phase93_evolution_core_harness.c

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
  let _z1 = (buf_set_byte(m, 1048, 95) + buf_set_byte(m, 1049, 80) + buf_set_byte(m, 1050, 65) + buf_set_byte(m, 1051, 83) + buf_set_byte(m, 1052, 83) + buf_set_byte(m, 1053, 32) + buf_set_byte(m, 1054, 56) + buf_set_byte(m, 1055, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1056, 56) + buf_set_byte(m, 1057, 10) + buf_set_byte(m, 1058, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_equiv(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 101) + buf_set_byte(m, 1065, 113) + buf_set_byte(m, 1066, 117) + buf_set_byte(m, 1067, 105) + buf_set_byte(m, 1068, 118) + buf_set_byte(m, 1069, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_verd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 118) + buf_set_byte(m, 1073, 101) + buf_set_byte(m, 1074, 114) + buf_set_byte(m, 1075, 100) + buf_set_byte(m, 1076, 105) + buf_set_byte(m, 1077, 99) + buf_set_byte(m, 1078, 116) + buf_set_byte(m, 1079, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_par(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 112) + buf_set_byte(m, 1081, 97) + buf_set_byte(m, 1082, 114) + buf_set_byte(m, 1083, 101) + buf_set_byte(m, 1084, 116) + buf_set_byte(m, 1085, 111) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_tk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 97) + buf_set_byte(m, 1090, 115) + buf_set_byte(m, 1091, 107) + buf_set_byte(m, 1092, 107) + buf_set_byte(m, 1093, 101) + buf_set_byte(m, 1094, 121) + buf_set_byte(m, 1095, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_teq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 116) + buf_set_byte(m, 1097, 114) + buf_set_byte(m, 1098, 105) + buf_set_byte(m, 1099, 109) + buf_set_byte(m, 1100, 95) + buf_set_byte(m, 1101, 101) + buf_set_byte(m, 1102, 113) + buf_set_byte(m, 1103, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_repro(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 114) + buf_set_byte(m, 1105, 101) + buf_set_byte(m, 1106, 112) + buf_set_byte(m, 1107, 114) + buf_set_byte(m, 1108, 111) + buf_set_byte(m, 1109, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_lhs(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 108) + buf_set_byte(m, 1113, 104) + buf_set_byte(m, 1114, 115) + buf_set_byte(m, 1115, 61) + buf_set_byte(m, 1116, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_rhs(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 32) + buf_set_byte(m, 1121, 114) + buf_set_byte(m, 1122, 104) + buf_set_byte(m, 1123, 115) + buf_set_byte(m, 1124, 61) + buf_set_byte(m, 1125, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_eq(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 32) + buf_set_byte(m, 1129, 101) + buf_set_byte(m, 1130, 113) + buf_set_byte(m, 1131, 61) + buf_set_byte(m, 1132, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_vp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 118) + buf_set_byte(m, 1137, 101) + buf_set_byte(m, 1138, 114) + buf_set_byte(m, 1139, 100) + buf_set_byte(m, 1140, 105) + buf_set_byte(m, 1141, 99) + buf_set_byte(m, 1142, 116) + buf_set_byte(m, 1143, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 112) + buf_set_byte(m, 1145, 111) + buf_set_byte(m, 1146, 115) + buf_set_byte(m, 1147, 105) + buf_set_byte(m, 1148, 116) + buf_set_byte(m, 1149, 105) + buf_set_byte(m, 1150, 118) + buf_set_byte(m, 1151, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 10) + buf_set_byte(m, 1153, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_vn(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 118) + buf_set_byte(m, 1161, 101) + buf_set_byte(m, 1162, 114) + buf_set_byte(m, 1163, 100) + buf_set_byte(m, 1164, 105) + buf_set_byte(m, 1165, 99) + buf_set_byte(m, 1166, 116) + buf_set_byte(m, 1167, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1168, 110) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 103) + buf_set_byte(m, 1171, 97) + buf_set_byte(m, 1172, 116) + buf_set_byte(m, 1173, 105) + buf_set_byte(m, 1174, 118) + buf_set_byte(m, 1175, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1176, 10) + buf_set_byte(m, 1177, 0)) & 0 in
  m + 1160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_adb(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 97) + buf_set_byte(m, 1185, 95) + buf_set_byte(m, 1186, 100) + buf_set_byte(m, 1187, 111) + buf_set_byte(m, 1188, 109) + buf_set_byte(m, 1189, 95) + buf_set_byte(m, 1190, 98) + buf_set_byte(m, 1191, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_bda(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 32) + buf_set_byte(m, 1201, 98) + buf_set_byte(m, 1202, 95) + buf_set_byte(m, 1203, 100) + buf_set_byte(m, 1204, 111) + buf_set_byte(m, 1205, 109) + buf_set_byte(m, 1206, 95) + buf_set_byte(m, 1207, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 61) + buf_set_byte(m, 1209, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_same(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 115) + buf_set_byte(m, 1217, 97) + buf_set_byte(m, 1218, 109) + buf_set_byte(m, 1219, 101) + buf_set_byte(m, 1220, 61) + buf_set_byte(m, 1221, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_mat(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1224, 109) + buf_set_byte(m, 1225, 97) + buf_set_byte(m, 1226, 116) + buf_set_byte(m, 1227, 99) + buf_set_byte(m, 1228, 104) + buf_set_byte(m, 1229, 101) + buf_set_byte(m, 1230, 100) + buf_set_byte(m, 1231, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1232, 0)) & 0 in
  m + 1224 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 10) + buf_set_byte(m, 1241, 0)) & 0 in
  m + 1240 + ((_z0) & 0);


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
fn fnv_str_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv64_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv_str_ff(box:int, h:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, h) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv_str_step, 1024, box + (_0 & 0)) in
  fnv64_byte(rd64le(box + (_1 & 0), 8), 255);

fn is_sp(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn trim_start_step(ctx:int, i:int) -> int =
  let done = rd64le(ctx, 16) in
  done != 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let c = buf_byte(p, i) in
  (c == 0 || is_sp(c) == 0) ? (let _ = wr64le(ctx, 8, i) + wr64le(ctx, 16, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn trim_end_step(ctx:int, k:int) -> int =
  let done = rd64le(ctx, 16) in
  done != 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let ln = rd64le(ctx, 8) in
  let idx = ln - 1 - k in
  is_sp(buf_byte(p, idx)) == 0 ? (let _ = wr64le(ctx, 24, idx + 1) + wr64le(ctx, 16, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn hash_slice_step(ctx:int, i:int) -> int =
  let p = rd64le(ctx, 0) in
  let h = rd64le(ctx, 8) in
  let _ = wr64le(ctx, 8, fnv64_byte(h, buf_byte(p, i))) in
  ctx + (_ & 0);

effect(mmap)
fn hash_trimmed(box:int, ctx:int, p:int) -> int =
  let _0 = wr64le(ctx, 0, p) + wr64le(ctx, 8, 0) + wr64le(ctx, 16, 0) in
  let _1 = iterate(trim_start_step, 1024, ctx + (_0 & 0)) in
  let st = rd64le(ctx + (_1 & 0), 8) in
  let sp = p + st in
  let ln = c_strlen(box, sp) in
  ln == 0 ? (0 - 3750763034362895579) :
  (let _2 = wr64le(ctx, 0, sp) + wr64le(ctx, 8, ln) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) in
   let _3 = iterate(trim_end_step, ln, ctx + (_2 & 0)) in
   let elen = rd64le(ctx + (_3 & 0), 24) in
   let _4 = wr64le(ctx, 0, sp) + wr64le(ctx, 8, 0 - 3750763034362895579) in
   let _5 = elen == 0 ? ctx : iterate(hash_slice_step, elen, ctx + (_4 & 0)) in
   rd64le(ctx + (_5 & 0), 8));

effect(mmap)
fn clauses_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 8) in
  st != 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let c = buf_byte(p, i) in
  let id = rd64le(ctx, 16) in
  let dg = rd64le(ctx, 24) in
  let mask = rd64le(ctx, 32) in
  (c >= 48 && c <= 57) ?
    (let nid = id * 10 + (c - 48) in
     nid >= 64 ? (let _ = wr64le(ctx, 8, 2) in ctx + (_ & 0)) :
     (let _ = wr64le(ctx, 16, nid) + wr64le(ctx, 24, dg + 1) in ctx + (_ & 0))) :
  (c == 44 || c == 0) ?
    ((dg == 0 || (c == 44 && buf_byte(p, i + 1) == 0)) ? (let _ = wr64le(ctx, 8, 2) in ctx + (_ & 0)) :
     (let _ = wr64le(ctx, 32, mask | (1 << id)) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) + (c == 0 ? wr64le(ctx, 8, 1) : 0) in ctx + (_ & 0))) :
  (let _ = wr64le(ctx, 8, 2) in ctx + (_ & 0));

effect(mmap)
fn task_key(box:int, ctx:int, base:int, dom:int, cl:int, out:int) -> int =
  buf_byte(cl, 0) == 0 ? 0 :
  (let _0 = wr64le(ctx, 0, cl) + wr64le(ctx, 8, 0) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) in
   let _1 = iterate(clauses_step, 512, ctx + (_0 & 0)) in
   rd64le(ctx + (_1 & 0), 8) != 1 ? 0 :
   let mask = rd64le(ctx, 32) in
   let h0 = 0 - 3750763034362895579 in
   let h1 = fnv_str_ff(box, h0, base) in
   let h2 = fnv_str_ff(box, h1, dom) in
   let h3 = fnv64_u64(h2, mask) in
   let _2 = wr64le(out, 0, h3) in 1 + (_2 & 0));

fn dom_fn(a1:int, a2:int, b1:int, b2:int, dir:int) -> int =
  dir == 0 ? ((a1 <= b1 && a2 <= b2 && (a1 < b1 || a2 < b2)) ? 1 : 0) :
  ((a1 >= b1 && a2 >= b2 && (a1 > b1 || a2 > b2)) ? 1 : 0);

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
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_equiv(m)) != 0 && ac == 3) ?
    (let k1 = parse_i64_strict(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? 2 :
     let x = rd64le(o1, 0) in
     (x > 1000000000 || x < (0 - 1000000000)) ? 2 :
     let lhs = x * x + 2 * x + 1 in
     let rhs = (x + 1) * (x + 1) in
     let _ = wr_cstr(1, box, s_lhs(m)) + wr_i64(1, box, tmp, lhs) + wr_cstr(1, box, s_rhs(m)) + wr_i64(1, box, tmp, rhs) + wr_cstr(1, box, s_eq(m)) + wr_u64(1, box, tmp, lhs == rhs ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_verd(m)) != 0 && ac == 5) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let g = rd64le(o1, 0) in
     let u = rd64le(o2, 0) in
     let c = rd64le(o3, 0) in
     (u_gt(g, 1) != 0 || u_gt(c, 1) != 0) ? 2 :
     let pos = (g == 1 && u == 0 && c == 1) ? 1 : 0 in
     let _ = wr_cstr(1, box, pos != 0 ? s_vp(m) : s_vn(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_par(m)) != 0 && ac == 7) ?
    (let k1 = parse_i64_strict(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_strict(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_strict(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_strict(box, argv_ptr(box, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? 2 :
     let dir = rd64le(o5, 0) in
     u_gt(dir, 1) != 0 ? 2 :
     let a1 = rd64le(o1, 0) in
     let a2 = rd64le(o2, 0) in
     let b1 = rd64le(o3, 0) in
     let b2 = rd64le(o4, 0) in
     let _ = wr_cstr(1, box, s_adb(m)) + wr_u64(1, box, tmp, dom_fn(a1, a2, b1, b2, dir)) + wr_cstr(1, box, s_bda(m)) + wr_u64(1, box, tmp, dom_fn(b1, b2, a1, a2, dir)) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_tk(m)) != 0 && ac == 8) ?
    (let ok1 = task_key(box, ctx, argv_ptr(box, 2), argv_ptr(box, 3), argv_ptr(box, 4), o1) in
     let ok2 = task_key(box, ctx, argv_ptr(box, 5), argv_ptr(box, 6), argv_ptr(box, 7), o2) in
     (ok1 == 0 || ok2 == 0) ? 2 :
     let _ = wr_cstr(1, box, s_same(m)) + wr_u64(1, box, tmp, rd64le(o1, 0) == rd64le(o2, 0) ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_teq(m)) != 0 && ac == 4) ?
    (let h1 = hash_trimmed(box, ctx, argv_ptr(box, 2)) in
     let h2 = hash_trimmed(box, ctx, argv_ptr(box, 3)) in
     let _ = wr_cstr(1, box, s_same(m)) + wr_u64(1, box, tmp, h1 == h2 ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_repro(m)) != 0 && ac == 6) ?
    (let mt = (c_streq(box, argv_ptr(box, 2), argv_ptr(box, 3)) != 0 && c_streq(box, argv_ptr(box, 4), argv_ptr(box, 5)) != 0) ? 1 : 0 in
     let _ = wr_cstr(1, box, s_mat(m)) + wr_u64(1, box, tmp, mt) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

