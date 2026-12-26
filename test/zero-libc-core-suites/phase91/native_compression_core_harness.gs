// Pure-GS zero-libc port of phase91_native_compression_core_harness.c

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
fn s_crc(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 99) + buf_set_byte(m, 1065, 114) + buf_set_byte(m, 1066, 99) + buf_set_byte(m, 1067, 51) + buf_set_byte(m, 1068, 50) + buf_set_byte(m, 1069, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_adler(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 97) + buf_set_byte(m, 1073, 100) + buf_set_byte(m, 1074, 108) + buf_set_byte(m, 1075, 101) + buf_set_byte(m, 1076, 114) + buf_set_byte(m, 1077, 51) + buf_set_byte(m, 1078, 50) + buf_set_byte(m, 1079, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_stored(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 115) + buf_set_byte(m, 1081, 116) + buf_set_byte(m, 1082, 111) + buf_set_byte(m, 1083, 114) + buf_set_byte(m, 1084, 101) + buf_set_byte(m, 1085, 100) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_gzip(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 103) + buf_set_byte(m, 1089, 122) + buf_set_byte(m, 1090, 105) + buf_set_byte(m, 1091, 112) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 116) + buf_set_byte(m, 1094, 114) + buf_set_byte(m, 1095, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 105) + buf_set_byte(m, 1097, 108) + buf_set_byte(m, 1098, 101) + buf_set_byte(m, 1099, 114) + buf_set_byte(m, 1100, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_huff(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 104) + buf_set_byte(m, 1105, 117) + buf_set_byte(m, 1106, 102) + buf_set_byte(m, 1107, 102) + buf_set_byte(m, 1108, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_bitrev(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 98) + buf_set_byte(m, 1113, 105) + buf_set_byte(m, 1114, 116) + buf_set_byte(m, 1115, 114) + buf_set_byte(m, 1116, 101) + buf_set_byte(m, 1117, 118) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1112 + ((_z0) & 0);

effect(mmap)
fn s_0x(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 48) + buf_set_byte(m, 1121, 120) + buf_set_byte(m, 1122, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1128, 10) + buf_set_byte(m, 1129, 0)) & 0 in
  m + 1128 + ((_z0) & 0);

effect(mmap)
fn s_len(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 108) + buf_set_byte(m, 1137, 101) + buf_set_byte(m, 1138, 110) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_nlen(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 32) + buf_set_byte(m, 1145, 110) + buf_set_byte(m, 1146, 108) + buf_set_byte(m, 1147, 101) + buf_set_byte(m, 1148, 110) + buf_set_byte(m, 1149, 61) + buf_set_byte(m, 1150, 0)) & 0 in
  m + 1144 + ((_z0) & 0);

effect(mmap)
fn s_valid(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 32) + buf_set_byte(m, 1153, 118) + buf_set_byte(m, 1154, 97) + buf_set_byte(m, 1155, 108) + buf_set_byte(m, 1156, 105) + buf_set_byte(m, 1157, 100) + buf_set_byte(m, 1158, 61) + buf_set_byte(m, 1159, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_crcp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1160, 99) + buf_set_byte(m, 1161, 114) + buf_set_byte(m, 1162, 99) + buf_set_byte(m, 1163, 61) + buf_set_byte(m, 1164, 48) + buf_set_byte(m, 1165, 120) + buf_set_byte(m, 1166, 0)) & 0 in
  m + 1160 + ((_z0) & 0);

effect(mmap)
fn s_isize(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 32) + buf_set_byte(m, 1169, 105) + buf_set_byte(m, 1170, 115) + buf_set_byte(m, 1171, 105) + buf_set_byte(m, 1172, 122) + buf_set_byte(m, 1173, 101) + buf_set_byte(m, 1174, 61) + buf_set_byte(m, 1175, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_code(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1176, 32) + buf_set_byte(m, 1177, 99) + buf_set_byte(m, 1178, 111) + buf_set_byte(m, 1179, 100) + buf_set_byte(m, 1180, 101) + buf_set_byte(m, 1181, 61) + buf_set_byte(m, 1182, 0)) & 0 in
  m + 1176 + ((_z0) & 0);

effect(mmap)
fn s_rev(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 114) + buf_set_byte(m, 1186, 101) + buf_set_byte(m, 1187, 118) + buf_set_byte(m, 1188, 61) + buf_set_byte(m, 1189, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_rev0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 114) + buf_set_byte(m, 1193, 101) + buf_set_byte(m, 1194, 118) + buf_set_byte(m, 1195, 61) + buf_set_byte(m, 1196, 0)) & 0 in
  m + 1192 + ((_z0) & 0);


fn crc_bit(c:int, i:int) -> int =
  let m = c & 4294967295 in
  let sh = (m >> 1) & 2147483647 in
  ((m & 1) != 0 ? (3988292384 ^ sh) : sh) & 4294967295;

effect(mmap)
fn crc_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let ptr = rd64le(box, 0) in
  let b = buf_byte(ptr, i) in
  b == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let c0 = (rd64le(box, 8) ^ (b & 255)) & 4294967295 in
  let c1 = iterate(crc_bit, 8, c0) in
  let _ = wr64le(box, 8, c1 & 4294967295) in
  box + (_ & 0);

effect(mmap)
fn crc32_str(box:int, ptr:int, prev:int) -> int =
  let init = ((prev & 4294967295) ^ 4294967295) & 4294967295 in
  let _0 = wr64le(box, 0, ptr) + wr64le(box, 8, init) + wr64le(box, 16, 0) in
  let _1 = iterate(crc_step, 1024, box + (_0 & 0)) in
  ((rd64le(box + (_1 & 0), 8) ^ 4294967295) & 4294967295);

effect(mmap)
fn adler_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let ptr = rd64le(box, 0) in
  let b = buf_byte(ptr, i) in
  b == 0 ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  let lo = (rd64le(box, 8) + (b & 255)) % 65521 in
  let hi = (rd64le(box, 16) + lo) % 65521 in
  let _ = wr64le(box, 8, lo) + wr64le(box, 16, hi) in
  box + (_ & 0);

effect(mmap)
fn adler32_str(box:int, ptr:int, prev:int) -> int =
  let p32 = prev & 4294967295 in
  let lo = p32 & 65535 in
  let hi = (p32 >> 16) & 65535 in
  let _0 = wr64le(box, 0, ptr) + wr64le(box, 8, lo) + wr64le(box, 16, hi) + wr64le(box, 24, 0) in
  let _1 = iterate(adler_step, 1024, box + (_0 & 0)) in
  let b = box + (_1 & 0) in
  (((rd64le(b, 16) & 65535) << 16) | (rd64le(b, 8) & 65535)) & 4294967295;

effect(mmap)
fn bitrev_step(box:int, i:int) -> int =
  let v = rd64le(box, 0) in
  let out = rd64le(box, 8) in
  let nv = (((out << 1) | ((v >> i) & 1)) & 4294967295) in
  let _ = wr64le(box, 8, nv) in
  box + (_ & 0);

effect(mmap)
fn bit_reverse(box:int, v:int, bits:int) -> int =
  let _0 = wr64le(box, 0, v & 4294967295) + wr64le(box, 8, 0) in
  let _1 = iterate(bitrev_step, bits, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8) & 4294967295;

fn huff_len(v:int) -> int =
  v < 144 ? 8 : v < 256 ? 9 : v < 280 ? 7 : 8;

fn huff_code(v:int) -> int =
  v < 144 ? (48 + v) : v < 256 ? (256 + v) : v < 280 ? (v - 256) : (v - 88);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_crc(m)) != 0 && (ac == 3 || ac == 4)) ?
    (let okp = ac == 4 ? parse_u64(box, argv_ptr(box, 3), o1) : (let _ = wr64le(o1, 0, 0) in 1 + (_ & 0)) in
     okp == 0 ? 2 :
     let res = crc32_str(box, argv_ptr(box, 2), rd64le(o1, 0)) in
     let _ = wr_cstr(1, box, s_0x(m)) + wr_hex32(1, tmp, res) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_adler(m)) != 0 && (ac == 3 || ac == 4)) ?
    (let okp = ac == 4 ? parse_u64(box, argv_ptr(box, 3), o1) : (let _ = wr64le(o1, 0, 1) in 1 + (_ & 0)) in
     okp == 0 ? 2 :
     let res = adler32_str(box, argv_ptr(box, 2), rd64le(o1, 0)) in
     let _ = wr_cstr(1, box, s_0x(m)) + wr_hex32(1, tmp, res) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_stored(m)) != 0 && ac == 3) ?
    (let ok1 = parse_u64(box, argv_ptr(box, 2), o1) in
     ok1 == 0 ? 2 :
     let ln = rd64le(o1, 0) in
     u_gt(ln, 65535) != 0 ? 2 :
     let nlen = 65535 - ln in
     let _ = wr_cstr(1, box, s_len(m)) + wr_u64(1, box, tmp, ln) + wr_cstr(1, box, s_nlen(m)) + wr_u64(1, box, tmp, nlen) + wr_cstr(1, box, s_valid(m)) + wr_u64(1, box, tmp, (ln ^ nlen) == 65535 ? 1 : 0) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_gzip(m)) != 0 && ac == 3) ?
    (let ln = c_strlen(box, argv_ptr(box, 2)) in
     let c = crc32_str(box, argv_ptr(box, 2), 0) in
     let _ = wr_cstr(1, box, s_crcp(m)) + wr_hex32(1, tmp, c) + wr_cstr(1, box, s_isize(m)) + wr_u64(1, box, tmp, ln & 4294967295) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_huff(m)) != 0 && ac == 3) ?
    (let ok1 = parse_u64(box, argv_ptr(box, 2), o1) in
     ok1 == 0 ? 2 :
     let sym = rd64le(o1, 0) & 4294967295 in
     sym > 287 ? 2 :
     let hl = huff_len(sym) in
     let hc = huff_code(sym) in
     let rv = bit_reverse(box, hc, hl) in
     let _ = wr_cstr(1, box, s_len(m)) + wr_u64(1, box, tmp, hl) + wr_cstr(1, box, s_code(m)) + wr_u64(1, box, tmp, hc) + wr_cstr(1, box, s_rev(m)) + wr_u64(1, box, tmp, rv) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_bitrev(m)) != 0 && ac == 4) ?
    (let ok1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let ok2 = parse_u64(box, argv_ptr(box, 3), o2) in
     (ok1 == 0 || ok2 == 0) ? 2 :
     let val = rd64le(o1, 0) in
     let bits = rd64le(o2, 0) in
     u_gt(bits, 32) != 0 ? 2 :
     let rv = bit_reverse(box, val, bits) in
     let _ = wr_cstr(1, box, s_rev0(m)) + wr_u64(1, box, tmp, rv) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

