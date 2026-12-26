// Pure-GS zero-libc port of phase90_evolution_component_core_harness.c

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
fn s_iter(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1064, 105) + buf_set_byte(m, 1065, 116) + buf_set_byte(m, 1066, 101) + buf_set_byte(m, 1067, 114) + buf_set_byte(m, 1068, 97) + buf_set_byte(m, 1069, 116) + buf_set_byte(m, 1070, 101) + buf_set_byte(m, 1071, 0)) & 0 in
  m + 1064 + ((_z0) & 0);

effect(mmap)
fn s_comp(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 99) + buf_set_byte(m, 1073, 111) + buf_set_byte(m, 1074, 109) + buf_set_byte(m, 1075, 112) + buf_set_byte(m, 1076, 111) + buf_set_byte(m, 1077, 115) + buf_set_byte(m, 1078, 101) + buf_set_byte(m, 1079, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_dedup(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1080, 100) + buf_set_byte(m, 1081, 101) + buf_set_byte(m, 1082, 100) + buf_set_byte(m, 1083, 117) + buf_set_byte(m, 1084, 112) + buf_set_byte(m, 1085, 0)) & 0 in
  m + 1080 + ((_z0) & 0);

effect(mmap)
fn s_link(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 108) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 110) + buf_set_byte(m, 1091, 107) + buf_set_byte(m, 1092, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_dom(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1096, 100) + buf_set_byte(m, 1097, 111) + buf_set_byte(m, 1098, 109) + buf_set_byte(m, 1099, 97) + buf_set_byte(m, 1100, 105) + buf_set_byte(m, 1101, 110) + buf_set_byte(m, 1102, 0)) & 0 in
  m + 1096 + ((_z0) & 0);

effect(mmap)
fn s_clean(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 99) + buf_set_byte(m, 1105, 108) + buf_set_byte(m, 1106, 101) + buf_set_byte(m, 1107, 97) + buf_set_byte(m, 1108, 110) + buf_set_byte(m, 1109, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_epre(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1112, 101) + buf_set_byte(m, 1113, 114) + buf_set_byte(m, 1114, 114) + buf_set_byte(m, 1115, 111) + buf_set_byte(m, 1116, 114) + buf_set_byte(m, 1117, 61) + buf_set_byte(m, 1118, 112) + buf_set_byte(m, 1119, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1120, 101) + buf_set_byte(m, 1121, 99) + buf_set_byte(m, 1122, 111) + buf_set_byte(m, 1123, 110) + buf_set_byte(m, 1124, 100) + buf_set_byte(m, 1125, 105) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 1128, 111) + buf_set_byte(m, 1129, 110) + buf_set_byte(m, 1130, 10) + buf_set_byte(m, 1131, 0)) & 0 in
  m + 1112 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_res(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 114) + buf_set_byte(m, 1137, 101) + buf_set_byte(m, 1138, 115) + buf_set_byte(m, 1139, 117) + buf_set_byte(m, 1140, 108) + buf_set_byte(m, 1141, 116) + buf_set_byte(m, 1142, 61) + buf_set_byte(m, 1143, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_reused(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1144, 115) + buf_set_byte(m, 1145, 116) + buf_set_byte(m, 1146, 97) + buf_set_byte(m, 1147, 116) + buf_set_byte(m, 1148, 117) + buf_set_byte(m, 1149, 115) + buf_set_byte(m, 1150, 61) + buf_set_byte(m, 1151, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1152, 101) + buf_set_byte(m, 1153, 117) + buf_set_byte(m, 1154, 115) + buf_set_byte(m, 1155, 101) + buf_set_byte(m, 1156, 100) + buf_set_byte(m, 1157, 32) + buf_set_byte(m, 1158, 105) + buf_set_byte(m, 1159, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1160, 115) + buf_set_byte(m, 1161, 101) + buf_set_byte(m, 1162, 114) + buf_set_byte(m, 1163, 116) + buf_set_byte(m, 1164, 101) + buf_set_byte(m, 1165, 100) + buf_set_byte(m, 1166, 61) + buf_set_byte(m, 1167, 48)) & 0 in
  let _z3 = (buf_set_byte(m, 1168, 32) + buf_set_byte(m, 1169, 99) + buf_set_byte(m, 1170, 104) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 99) + buf_set_byte(m, 1173, 107) + buf_set_byte(m, 1174, 115) + buf_set_byte(m, 1175, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1176, 48) + buf_set_byte(m, 1177, 32) + buf_set_byte(m, 1178, 114) + buf_set_byte(m, 1179, 101) + buf_set_byte(m, 1180, 99) + buf_set_byte(m, 1181, 111) + buf_set_byte(m, 1182, 114) + buf_set_byte(m, 1183, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 1184, 115) + buf_set_byte(m, 1185, 61) + buf_set_byte(m, 1186, 49) + buf_set_byte(m, 1187, 10) + buf_set_byte(m, 1188, 0)) & 0 in
  m + 1144 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_rec(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1192, 115) + buf_set_byte(m, 1193, 116) + buf_set_byte(m, 1194, 97) + buf_set_byte(m, 1195, 116) + buf_set_byte(m, 1196, 117) + buf_set_byte(m, 1197, 115) + buf_set_byte(m, 1198, 61) + buf_set_byte(m, 1199, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1200, 101) + buf_set_byte(m, 1201, 99) + buf_set_byte(m, 1202, 111) + buf_set_byte(m, 1203, 114) + buf_set_byte(m, 1204, 100) + buf_set_byte(m, 1205, 101) + buf_set_byte(m, 1206, 100) + buf_set_byte(m, 1207, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1208, 105) + buf_set_byte(m, 1209, 110) + buf_set_byte(m, 1210, 115) + buf_set_byte(m, 1211, 101) + buf_set_byte(m, 1212, 114) + buf_set_byte(m, 1213, 116) + buf_set_byte(m, 1214, 101) + buf_set_byte(m, 1215, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 1216, 61) + buf_set_byte(m, 1217, 49) + buf_set_byte(m, 1218, 32) + buf_set_byte(m, 1219, 99) + buf_set_byte(m, 1220, 104) + buf_set_byte(m, 1221, 101) + buf_set_byte(m, 1222, 99) + buf_set_byte(m, 1223, 107)) & 0 in
  let _z4 = (buf_set_byte(m, 1224, 115) + buf_set_byte(m, 1225, 61) + buf_set_byte(m, 1226, 49) + buf_set_byte(m, 1227, 32) + buf_set_byte(m, 1228, 114) + buf_set_byte(m, 1229, 101) + buf_set_byte(m, 1230, 99) + buf_set_byte(m, 1231, 111)) & 0 in
  let _z5 = (buf_set_byte(m, 1232, 114) + buf_set_byte(m, 1233, 100) + buf_set_byte(m, 1234, 115) + buf_set_byte(m, 1235, 61) + buf_set_byte(m, 1236, 50) + buf_set_byte(m, 1237, 10) + buf_set_byte(m, 1238, 0)) & 0 in
  m + 1192 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_naive(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1240, 110) + buf_set_byte(m, 1241, 97) + buf_set_byte(m, 1242, 105) + buf_set_byte(m, 1243, 118) + buf_set_byte(m, 1244, 101) + buf_set_byte(m, 1245, 61) + buf_set_byte(m, 1246, 0)) & 0 in
  m + 1240 + ((_z0) & 0);

effect(mmap)
fn s_lnk(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 32) + buf_set_byte(m, 1249, 108) + buf_set_byte(m, 1250, 105) + buf_set_byte(m, 1251, 110) + buf_set_byte(m, 1252, 107) + buf_set_byte(m, 1253, 101) + buf_set_byte(m, 1254, 100) + buf_set_byte(m, 1255, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_pre(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 32) + buf_set_byte(m, 1265, 112) + buf_set_byte(m, 1266, 114) + buf_set_byte(m, 1267, 101) + buf_set_byte(m, 1268, 101) + buf_set_byte(m, 1269, 120) + buf_set_byte(m, 1270, 105) + buf_set_byte(m, 1271, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 116) + buf_set_byte(m, 1273, 105) + buf_set_byte(m, 1274, 110) + buf_set_byte(m, 1275, 103) + buf_set_byte(m, 1276, 61) + buf_set_byte(m, 1277, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_svd(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 115) + buf_set_byte(m, 1282, 97) + buf_set_byte(m, 1283, 118) + buf_set_byte(m, 1284, 101) + buf_set_byte(m, 1285, 100) + buf_set_byte(m, 1286, 61) + buf_set_byte(m, 1287, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_part(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1288, 112) + buf_set_byte(m, 1289, 97) + buf_set_byte(m, 1290, 114) + buf_set_byte(m, 1291, 116) + buf_set_byte(m, 1292, 105) + buf_set_byte(m, 1293, 97) + buf_set_byte(m, 1294, 108) + buf_set_byte(m, 1295, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1296, 0)) & 0 in
  m + 1288 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_match(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1304, 32) + buf_set_byte(m, 1305, 109) + buf_set_byte(m, 1306, 97) + buf_set_byte(m, 1307, 116) + buf_set_byte(m, 1308, 99) + buf_set_byte(m, 1309, 104) + buf_set_byte(m, 1310, 61) + buf_set_byte(m, 1311, 0)) & 0 in
  m + 1304 + ((_z0) & 0);

effect(mmap)
fn s_ch(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 99) + buf_set_byte(m, 1313, 104) + buf_set_byte(m, 1314, 97) + buf_set_byte(m, 1315, 105) + buf_set_byte(m, 1316, 110) + buf_set_byte(m, 1317, 101) + buf_set_byte(m, 1318, 100) + buf_set_byte(m, 1319, 0)) & 0 in
  m + 1312 + ((_z0) & 0);

effect(mmap)
fn s_alg(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1320, 97) + buf_set_byte(m, 1321, 108) + buf_set_byte(m, 1322, 103) + buf_set_byte(m, 1323, 111) + buf_set_byte(m, 1324, 114) + buf_set_byte(m, 1325, 105) + buf_set_byte(m, 1326, 116) + buf_set_byte(m, 1327, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1328, 109) + buf_set_byte(m, 1329, 0)) & 0 in
  m + 1320 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_cln(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1336, 99) + buf_set_byte(m, 1337, 108) + buf_set_byte(m, 1338, 101) + buf_set_byte(m, 1339, 97) + buf_set_byte(m, 1340, 110) + buf_set_byte(m, 1341, 61) + buf_set_byte(m, 1342, 0)) & 0 in
  m + 1336 + ((_z0) & 0);

effect(mmap)
fn s_nl(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 10) + buf_set_byte(m, 1345, 0)) & 0 in
  m + 1344 + ((_z0) & 0);


fn fnv_mix(h:int, v:int) -> int =
  let h0 = ((h ^ (v & 255)) * 1099511628211) in
  let h1 = ((h0 ^ ((v >> 8) & 255)) * 1099511628211) in
  let h2 = ((h1 ^ ((v >> 16) & 255)) * 1099511628211) in
  let h3 = ((h2 ^ ((v >> 24) & 255)) * 1099511628211) in
  let h4 = ((h3 ^ ((v >> 32) & 255)) * 1099511628211) in
  let h5 = ((h4 ^ ((v >> 40) & 255)) * 1099511628211) in
  let h6 = ((h5 ^ ((v >> 48) & 255)) * 1099511628211) in
  ((h6 ^ ((v >> 56) & 255)) * 1099511628211);

fn recipe_key(f:int, c:int, pr:int) -> int =
  let h0 = 0 - 3750763034362895579 in
  fnv_mix(fnv_mix(fnv_mix(h0, f), c), pr);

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
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_st(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_st_ok(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_iter(m)) != 0 && ac == 4) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_strict(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let n = rd64le(o2, 0) in
     n < 0 ? (let _ = wr_cstr(1, box, s_epre(m)) in 2 + (_ & 0)) :
     let c = rd64le(o1, 0) in
     let _ = wr_cstr(1, box, s_res(m)) + wr_u64(1, box, tmp, c * n) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_comp(m)) != 0 && ac == 6) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_strict(box, argv_ptr(box, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? 2 :
     let n = rd64le(o4, 0) in
     n < 0 ? (let _ = wr_cstr(1, box, s_epre(m)) in 2 + (_ & 0)) :
     let res = rd64le(o1, 0) * (n + rd64le(o2, 0)) + rd64le(o3, 0) * n in
     let _ = wr_cstr(1, box, s_res(m)) + wr_u64(1, box, tmp, res) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_dedup(m)) != 0 && ac == 8) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(box, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(box, 6), o5) in
     let k6 = parse_u64(box, argv_ptr(box, 7), o6) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0) ? 2 :
     let r1 = recipe_key(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0)) in
     let r2 = recipe_key(rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0)) in
     let _ = wr_cstr(1, box, r1 == r2 ? s_reused(m) : s_rec(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_link(m)) != 0 && ac == 5) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let nv = rd64le(o1, 0) in
     let lk = rd64le(o2, 0) in
     let pr = rd64le(o3, 0) in
     u_gt(lk, nv) != 0 ? 2 :
     let _ = wr_cstr(1, box, s_naive(m)) + wr_u64(1, box, tmp, nv) + wr_cstr(1, box, s_lnk(m)) + wr_u64(1, box, tmp, lk) + wr_cstr(1, box, s_pre(m)) + wr_u64(1, box, tmp, pr) + wr_cstr(1, box, s_svd(m)) + wr_u64(1, box, tmp, nv - lk) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_dom(m)) != 0 && ac == 4) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? 2 :
     let rq = rd64le(o1, 0) in
     let hs = rd64le(o2, 0) in
     (u_gt(rq, 1) != 0 || u_gt(hs, 1) != 0) ? 2 :
     let pt = (rq == 1 && hs == 0) ? 1 : 0 in
     let _ = wr_cstr(1, box, s_part(m)) + wr_u64(1, box, tmp, pt) + wr_cstr(1, box, s_match(m)) + wr_cstr(1, box, pt != 0 ? s_ch(m) : s_alg(m)) + wr_cstr(1, box, s_nl(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, s_clean(m)) != 0 && ac == 5) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? 2 :
     let cl = (rd64le(o1, 0) == 0 && rd64le(o2, 0) == 0 && rd64le(o3, 0) == 0) ? 1 : 0 in
     let _ = wr_cstr(1, box, s_cln(m)) + wr_u64(1, box, tmp, cl) + wr_cstr(1, box, s_nl(m)) in (cl != 0 ? 0 : 2) + (_ & 0)) :
  2;

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));

