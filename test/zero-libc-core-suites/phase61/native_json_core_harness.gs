
effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn wr16le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

fn sext32(x:int) -> int =
  let v = x & 4294967295 in
  (v & 2147483648) != 0 ? (v - 4294967296) : v;

fn sext8(x:int) -> int =
  let v = x & 255 in
  (v & 128) != 0 ? (v - 256) : v;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _0 = wr64le(box, 8, 1) in let _1 = wr64le(box + (_0 & 0), 16, i) in box + (_1 & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = iterate(strlen_step, 4096, box + (_2 & 0)) in
  rd64le(box + (_3 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 0) in box + (_1 & 0)) :
  ca == 0 ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) in
  let _1 = wr64le(box + (_0 & 0), 8, b) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = iterate(streq_step, 4096, box + (_3 & 0)) in
  rd64le(box + (_4 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  (let _0 = wr64le(rctx, 16, tot + n) in rctx + (_0 & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) in
  let _1 = wr64le(rctx + (_0 & 0), 8, cap) in
  let _2 = wr64le(rctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(rctx + (_2 & 0), 24, 0) in
  let _4 = iterate(read_all_step, 128, rctx + (_3 & 0)) in
  rd64le(rctx + (_4 & 0), 16);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  fx_write(1, out + (_3 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  let _4 = wr64le(out + (_3 & 0), 32, o3) in
  fx_write(1, out + (_4 & 0), 40);

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u64(h:int, v:int) -> int =
  let h1 = fnv64_byte(h, v) in
  let h2 = fnv64_byte(h1, v >> 8) in
  let h3 = fnv64_byte(h2, v >> 16) in
  let h4 = fnv64_byte(h3, v >> 24) in
  let h5 = fnv64_byte(h4, v >> 32) in
  let h6 = fnv64_byte(h5, v >> 40) in
  let h7 = fnv64_byte(h6, v >> 48) in
  fnv64_byte(h7, v >> 56);

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);


fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap)
fn parse_i64_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _0 = wr64le(box, 24, 1) in let _1 = wr64le(box + (_0 & 0), 32, i > 0 ? 1 : 0) in box + (_1 & 0)) :
  (c < 48 || c > 57) ? (let _0 = wr64le(box, 24, 1) in let _1 = wr64le(box + (_0 & 0), 32, 0) in box + (_1 & 0)) :
  let acc = rd64le(box, 16) in
  let _0 = wr64le(box, 16, acc * 10 + (c - 48)) in
  box + (_0 & 0);

// Returns 1 on ok, writes parsed value to out_box[0]
effect(mmap)
fn parse_i64_box(box:int, out_box:int, s:int) -> int =
  let c0 = s == 0 ? 0 : buf_byte(s, 0) in
  c0 == 0 ? 0 :
  let neg = c0 == 45 ? 1 : 0 in
  let p = s + neg in
  let c1 = buf_byte(p, 0) in
  c1 == 0 ? 0 :
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, neg) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = wr64le(box + (_3 & 0), 32, 0) in
  let _5 = iterate(parse_i64_step, 32, box + (_4 & 0)) in
  let ok = rd64le(box + (_5 & 0), 32) in
  ok == 0 ? 0 :
  let u = rd64le(box, 16) in
  let v = neg != 0 ? (0 - u) : u in
  let _6 = wr64le(out_box, 0, v) in
  1 + (_6 & 0);

effect(mmap)
fn parse_hex_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _0 = wr64le(box, 24, 1) in let _1 = wr64le(box + (_0 & 0), 32, i > 0 ? 1 : 0) in box + (_1 & 0)) :
  let d = hex_val(c) in
  d < 0 ? (let _0 = wr64le(box, 24, 1) in let _1 = wr64le(box + (_0 & 0), 32, 0) in box + (_1 & 0)) :
  let acc = rd64le(box, 16) in
  let _0 = wr64le(box, 16, (acc << 4) | d) in
  box + (_0 & 0);

effect(mmap)
fn parse_i64_auto(box:int, out_box:int, s:int) -> int =
  let c0 = s == 0 ? 0 : buf_byte(s, 0) in
  c0 == 0 ? 0 :
  let neg = c0 == 45 ? 1 : 0 in
  let p = s + neg in
  let c1 = buf_byte(p, 0) in
  let c2 = c1 == 0 ? 0 : buf_byte(p, 1) in
  (c1 == 48 && (c2 == 120 || c2 == 88)) ?
    (let p2 = p + 2 in
     buf_byte(p2, 0) == 0 ? 0 :
     let _0 = wr64le(box, 0, p2) in
     let _1 = wr64le(box + (_0 & 0), 16, 0) in
     let _2 = wr64le(box + (_1 & 0), 24, 0) in
     let _3 = wr64le(box + (_2 & 0), 32, 0) in
     let _4 = iterate(parse_hex_step, 32, box + (_3 & 0)) in
     let ok = rd64le(box + (_4 & 0), 32) in
     ok == 0 ? 0 :
     let u = rd64le(box, 16) in
     let v = neg != 0 ? (0 - u) : u in
     let _5 = wr64le(out_box, 0, v) in
     1 + (_5 & 0)) :
  parse_i64_box(box, out_box, s);

effect(mmap)
fn udiv10_shift_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let v = rd64le(box, 0) in
  let pos = rd64le(box, 8) in
  let d = (v & 15) in
  let nv = (v >> 4) & 1152921504606846975 in
  nv == 0 ? (let _0 = wr64le(box, 24, 1) in box + (_0 & 0)) : box;

effect(mmap)
fn write_u64_digits_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let v = rd64le(box, 0) in
  let n = rd64le(box, 8) in
  let buf = rd64le(box, 16) in
  let d = v % 10 in
  let _0 = buf_set_byte(buf, 31 - n, 48 + d) in
  let nv = v / 10 in
  let _1 = wr64le(box + (_0 & 0), 0, nv) in
  let _2 = wr64le(box + (_1 & 0), 8, n + 1) in
  nv == 0 ? (let _3 = wr64le(box + (_2 & 0), 24, 1) in box + (_3 & 0)) : box + (_2 & 0);

effect(mmap, write)
fn write_u64(fd:int, box:int, tmp:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(tmp, 0, 48) in fx_write(fd, tmp + (_0 & 0), 1)) :
  let neg = v < 0 ? 1 : 0 in
  // Unsigned div10 for values with sign bit set
  let _0 = neg == 0 ?
    (let _a = wr64le(box, 0, v) in
     let _b = wr64le(box + (_a & 0), 8, 0) in
     let _c = wr64le(box + (_b & 0), 16, tmp) in
     let _d = wr64le(box + (_c & 0), 24, 0) in
     let _e = iterate(write_u64_digits_step, 24, box + (_d & 0)) in
     _e & 0) :
    (let hi = (v >> 1) & 9223372036854775807 in
     let q = hi / 5 in
     let r = v - q * 10 in
     let r2 = r >= 10 ? r - 10 : r in
     let q2 = r >= 10 ? q + 1 : q in
     let _x = buf_set_byte(tmp, 31, 48 + r2) in
     let _a = wr64le(box + (_x & 0), 0, q2) in
     let _b = wr64le(box + (_a & 0), 8, 1) in
     let _c = wr64le(box + (_b & 0), 16, tmp) in
     let _d = wr64le(box + (_c & 0), 24, 0) in
     let _e = iterate(write_u64_digits_step, 24, box + (_d & 0)) in
     _e & 0) in
  let n = rd64le(box + (_0 & 0), 8) in
  fx_write(fd, tmp + (32 - n), n);

effect(mmap, write)
fn write_i64(fd:int, box:int, tmp:int, v:int) -> int =
  v >= 0 ? write_u64(fd, box, tmp, v) :
  let _0 = buf_set_byte(tmp, 0, 45) in
  let _1 = fx_write(fd, tmp + (_0 & 0), 1) in
  write_u64(fd, box, tmp + (_1 & 0), 0 - v);

effect(mmap, write)
fn write_hex32(fd:int, tmp:int, v:int) -> int =
  let _0 = buf_set_byte(tmp, 0, 48) in
  let _1 = buf_set_byte(tmp + (_0 & 0), 1, 120) in
  let _2 = buf_set_byte(tmp + (_1 & 0), 2, hex_ch(v >> 28)) in
  let _3 = buf_set_byte(tmp + (_2 & 0), 3, hex_ch(v >> 24)) in
  let _4 = buf_set_byte(tmp + (_3 & 0), 4, hex_ch(v >> 20)) in
  let _5 = buf_set_byte(tmp + (_4 & 0), 5, hex_ch(v >> 16)) in
  let _6 = buf_set_byte(tmp + (_5 & 0), 6, hex_ch(v >> 12)) in
  let _7 = buf_set_byte(tmp + (_6 & 0), 7, hex_ch(v >> 8)) in
  let _8 = buf_set_byte(tmp + (_7 & 0), 8, hex_ch(v >> 4)) in
  let _9 = buf_set_byte(tmp + (_8 & 0), 9, hex_ch(v)) in
  fx_write(fd, tmp + (_9 & 0), 10);

effect(mmap)
fn wr_hex_byte_step(box:int, i:int) -> int =
  let n = rd64le(box, 16) in
  i >= n ? box :
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let b = buf_byte(src, i) in
  let _0 = buf_set_byte(dst, i * 2, hex_ch(b >> 4)) in
  let _1 = buf_set_byte(dst + (_0 & 0), i * 2 + 1, hex_ch(b)) in
  box + (_1 & 0);

effect(mmap, write)
fn write_hex_buf(fd:int, box:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? 0 :
  let _0 = wr64le(box, 0, src) in
  let _1 = wr64le(box + (_0 & 0), 8, dst) in
  let _2 = wr64le(box + (_1 & 0), 16, n) in
  let _3 = iterate(wr_hex_byte_step, n, box + (_2 & 0)) in
  fx_write(fd, dst + (_3 & 0), n * 2);

effect(mmap) fn str_selftest_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 45) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 45) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 115) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 102) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 115) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 116) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_parse_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_parse_hex_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 95) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 104) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 120) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_cap_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_pass_msg_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 83) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 69) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 76) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 70) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 84) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 69) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 83) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 84) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 80) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 65) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 83) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 83) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 32) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 110) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 97) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 116) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 105) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 118) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 101) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 95) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 106) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 115) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 111) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 110) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 61) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 56) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 47) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 56) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 10) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 0) in
  _s30 & 0;
effect(mmap) fn str_err_miss_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 109) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 115) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 115) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 109) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 100) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_err_bargs_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 97) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 114) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_err_bhex_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 104) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 120) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 10) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_err_bint_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 116) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 10) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_err_unk_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 107) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 119) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 110) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 109) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 100) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_st1_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 49) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 32) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_st1_end_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 61) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 45) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_st2_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 50) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 32) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 48) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 32) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 101) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 114) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 114) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 61) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 0) in
  _s21 & 0;
effect(mmap) fn str_st3_msg_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 51) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 32) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 100) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 48) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 10) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 0) in
  _s17 & 0;
effect(mmap) fn str_st1_cap_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 49) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 32) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 99) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 112) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_parse_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_parse_hex_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_cap_init(base + 40 + (_i2 & 0)) in
  let _i4 = str_pass_msg_init(base + 48 + (_i3 & 0)) in
  let _i5 = str_err_miss_init(base + 80 + (_i4 & 0)) in
  let _i6 = str_err_bargs_init(base + 104 + (_i5 & 0)) in
  let _i7 = str_err_bhex_init(base + 120 + (_i6 & 0)) in
  let _i8 = str_err_bint_init(base + 136 + (_i7 & 0)) in
  let _i9 = str_err_unk_init(base + 152 + (_i8 & 0)) in
  let _i10 = str_st1_pre_init(base + 176 + (_i9 & 0)) in
  let _i11 = str_st1_end_init(base + 192 + (_i10 & 0)) in
  let _i12 = str_st2_pre_init(base + 208 + (_i11 & 0)) in
  let _i13 = str_st3_msg_init(base + 232 + (_i12 & 0)) in
  let _i14 = str_st1_cap_init(base + 256 + (_i13 & 0)) in
  let _i15 = str_nl_init(base + 272 + (_i14 & 0)) in
  _i15 & 0;

effect(mmap)
fn utf8_step(u:int, iter_i:int) -> int =
  let done = rd64le(u, 24) in
  done != 0 ? u :
  let s = rd64le(u, 0) in
  let n = rd64le(u, 8) in
  let i = rd64le(u, 16) in
  i >= n ? (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 1) in u + (_1 & 0)) :
  let b0 = buf_byte(s, i) in
  b0 < 128 ? (let _0 = wr64le(u, 16, i + 1) in u + (_0 & 0)) :
  (b0 >= 194 && b0 <= 223) ? (
    (i + 1 >= n || (buf_byte(s, i + 1) & 192) != 128) ?
      (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0)) :
      (let _0 = wr64le(u, 16, i + 2) in u + (_0 & 0))
  ) :
  (b0 >= 224 && b0 <= 239) ? (
    i + 2 >= n ?
      (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0)) :
    let b1 = buf_byte(s, i + 1) in
    let b2 = buf_byte(s, i + 2) in
    ((b1 & 192) != 128 || (b2 & 192) != 128 || (b0 == 224 && b1 < 160) || (b0 == 237 && b1 >= 160)) ?
      (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0)) :
      (let _0 = wr64le(u, 16, i + 3) in u + (_0 & 0))
  ) :
  (b0 >= 240 && b0 <= 244) ? (
    i + 3 >= n ?
      (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0)) :
    let b1 = buf_byte(s, i + 1) in
    let b2 = buf_byte(s, i + 2) in
    let b3 = buf_byte(s, i + 3) in
    ((b1 & 192) != 128 || (b2 & 192) != 128 || (b3 & 192) != 128 || (b0 == 240 && b1 < 144) || (b0 == 244 && b1 >= 144)) ?
      (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0)) :
      (let _0 = wr64le(u, 16, i + 4) in u + (_0 & 0))
  ) :
  (let _0 = wr64le(u, 24, 1) in let _1 = wr64le(u + (_0 & 0), 32, 0) in let _2 = wr64le(u + (_1 & 0), 40, i) in u + (_2 & 0));

effect(mmap)
fn check_utf8(u:int, s:int, n:int) -> int =
  let _0 = wr64le(u, 0, s) in
  let _1 = wr64le(u + (_0 & 0), 8, n) in
  let _2 = wr64le(u + (_1 & 0), 16, 0) in
  let _3 = wr64le(u + (_2 & 0), 24, 0) in
  let _4 = wr64le(u + (_3 & 0), 32, 1) in
  let _5 = wr64le(u + (_4 & 0), 40, 0) in
  let _6 = iterate(utf8_step, n + 1, u + (_5 & 0)) in
  rd64le(u + (_6 & 0), 32);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn skip_ws_step(p:int, i:int) -> int =
  let pos = rd64le(p, 16) in
  let n = rd64le(p, 8) in
  pos >= n ? p :
  is_ws(buf_byte(rd64le(p, 0), pos)) != 0 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) : p;

effect(mmap)
fn skip_ws(p:int) -> int =
  let n = rd64le(p, 8) in
  let _0 = iterate(skip_ws_step, n + 1, p) in
  _0 & 0;

effect(mmap)
fn p_fail(p:int, epos:int) -> int =
  let _0 = wr64le(p, 32, epos) in
  let _1 = wr64le(p + (_0 & 0), 40, 0) in
  let _2 = wr64le(p + (_1 & 0), 56, 1) in
  0 + (_2 & 0);

effect(mmap)
fn p_str_step(p:int, k:int) -> int =
  let done = rd64le(p, 56) in
  done != 0 ? p :
  let s = rd64le(p, 0) in
  let n = rd64le(p, 8) in
  let pos = rd64le(p, 16) in
  pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
  let c = buf_byte(s, pos) in
  c == 34 ? (
    let _0 = wr64le(p, 16, pos + 1) in
    let _1 = wr64le(p + (_0 & 0), 24, rd64le(p + (_0 & 0), 24) + 1) in
    let _2 = wr64le(p + (_1 & 0), 56, 1) in
    p + (_2 & 0)
  ) :
  c < 32 ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
  c == 92 ? (
    pos + 1 >= n ? (let _f = p_fail(p, pos + 1) in p + (_f & 0)) :
    let e = buf_byte(s, pos + 1) in
    (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ?
      (let _0 = wr64le(p, 16, pos + 2) in p + (_0 & 0)) :
    e == 117 ? (
      (pos + 5 >= n ||
       hex_val(buf_byte(s, pos + 2)) < 0 ||
       hex_val(buf_byte(s, pos + 3)) < 0 ||
       hex_val(buf_byte(s, pos + 4)) < 0 ||
       hex_val(buf_byte(s, pos + 5)) < 0) ?
        (let _f = p_fail(p, pos + 2) in p + (_f & 0)) :
        (let _0 = wr64le(p, 16, pos + 6) in p + (_0 & 0))
    ) :
    (let _f = p_fail(p, pos + 1) in p + (_f & 0))
  ) :
  (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0));

effect(mmap)
fn p_string(p:int) -> int =
  let s = rd64le(p, 0) in
  let n = rd64le(p, 8) in
  let pos = rd64le(p, 16) in
  (pos >= n || buf_byte(s, pos) != 34) ? p_fail(p, pos) :
  let _0 = wr64le(p, 16, pos + 1) in
  let _1 = wr64le(p + (_0 & 0), 56, 0) in
  let _2 = iterate(p_str_step, n + 1, p + (_1 & 0)) in
  let ok = rd64le(p + (_2 & 0), 40) in
  ok != 0 ? (let _r = wr64le(p + (_2 & 0), 56, 0) in 1 + (_r & 0)) : 0;

effect(mmap)
fn p_dig_step(p:int, k:int) -> int =
  let pos = rd64le(p, 16) in
  let n = rd64le(p, 8) in
  pos >= n ? p :
  is_dig(buf_byte(rd64le(p, 0), pos)) != 0 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) : p;

effect(mmap)
fn p_number(p:int) -> int =
  let s = rd64le(p, 0) in
  let n = rd64le(p, 8) in
  let start = rd64le(p, 16) in
  let p0 = (start < n && buf_byte(s, start) == 45) ? (start + 1) : start in
  p0 >= n ? p_fail(p, p0) :
  let c0 = buf_byte(s, p0) in
  let p1 = c0 == 48 ? (p0 + 1) :
           (c0 >= 49 && c0 <= 57) ? (let _a = wr64le(p, 16, p0) in let _b = iterate(p_dig_step, n + 1, p + (_a & 0)) in rd64le(p + (_b & 0), 16)) :
           (0 - 1) in
  p1 < 0 ? p_fail(p, start) :
  let ok_frac_p2 = (p1 < n && buf_byte(s, p1) == 46) ? (
    (p1 + 1 >= n || is_dig(buf_byte(s, p1 + 1)) == 0) ? (0 - 1 - p1 - 1) :
    (let _a = wr64le(p, 16, p1 + 1) in let _b = iterate(p_dig_step, n + 1, p + (_a & 0)) in rd64le(p + (_b & 0), 16))
  ) : p1 in
  ok_frac_p2 < 0 ? p_fail(p, (0 - 1) - ok_frac_p2) :
  let p2 = ok_frac_p2 in
  let ok_exp_p3 = (p2 < n && (buf_byte(s, p2) == 101 || buf_byte(s, p2) == 69)) ? (
    let pe0 = p2 + 1 in
    let pe1 = (pe0 < n && (buf_byte(s, pe0) == 43 || buf_byte(s, pe0) == 45)) ? (pe0 + 1) : pe0 in
    (pe1 >= n || is_dig(buf_byte(s, pe1)) == 0) ? (0 - 1 - pe1) :
    (let _a = wr64le(p, 16, pe1) in let _b = iterate(p_dig_step, n + 1, p + (_a & 0)) in rd64le(p + (_b & 0), 16))
  ) : p2 in
  ok_exp_p3 < 0 ? p_fail(p, (0 - 1) - ok_exp_p3) :
  let _0 = wr64le(p, 16, ok_exp_p3) in
  let _1 = wr64le(p + (_0 & 0), 24, rd64le(p + (_0 & 0), 24) + 1) in
  1 + (_1 & 0);

effect(mmap)
fn p_lit(p:int, b0:int, b1:int, b2:int, b3:int, b4:int, litlen:int) -> int =
  let s = rd64le(p, 0) in
  let n = rd64le(p, 8) in
  let pos = rd64le(p, 16) in
  (pos >= n || buf_byte(s, pos) != b0) ? p_fail(p, pos) :
  (pos + 1 >= n || buf_byte(s, pos + 1) != b1) ? p_fail(p, pos + 1) :
  (pos + 2 >= n || buf_byte(s, pos + 2) != b2) ? p_fail(p, pos + 2) :
  (pos + 3 >= n || buf_byte(s, pos + 3) != b3) ? p_fail(p, pos + 3) :
  (litlen == 5 && (pos + 4 >= n || buf_byte(s, pos + 4) != b4)) ? p_fail(p, pos + 4) :
  let _0 = wr64le(p, 16, pos + litlen) in
  let _1 = wr64le(p + (_0 & 0), 24, rd64le(p + (_0 & 0), 24) + 1) in
  1 + (_1 & 0);

effect(mmap)
fn push_st(p:int, stk:int, st:int) -> int =
  let sp = rd64le(p, 48) in
  sp >= 128 ? p_fail(p, rd64le(p, 16)) :
  let _0 = wr64le(stk, sp * 8, st) in
  let _1 = wr64le(p + (_0 & 0), 48, sp + 1) in
  1 + (_1 & 0);

effect(mmap)
fn json_step(p:int, iter_i:int) -> int =
  let done = rd64le(p, 56) in
  done != 0 ? p :
  let _ws = skip_ws(p) in
  let stk = p + 256 in
  let sp = rd64le(p + (_ws & 0), 48) in
  sp <= 0 ? (let _0 = wr64le(p, 56, 1) in p + (_0 & 0)) :
  let top = rd64le(stk, (sp - 1) * 8) in
  let _pop = wr64le(p, 48, sp - 1) in
  let s = rd64le(p + (_pop & 0), 0) in
  let n = rd64le(p, 8) in
  let pos = rd64le(p, 16) in
  top == 2 ? (
    pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
    buf_byte(s, pos) == 93 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) :
    (let _a = push_st(p, stk, 3) in let _b = push_st(p + (_a & 0), stk, 1) in p + (_b & 0))
  ) :
  top == 3 ? (
    pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
    let c = buf_byte(s, pos) in
    c == 93 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) :
    c == 44 ? (let _0 = wr64le(p, 16, pos + 1) in let _a = push_st(p + (_0 & 0), stk, 3) in let _b = push_st(p + (_a & 0), stk, 1) in p + (_b & 0)) :
    (let _f = p_fail(p, pos) in p + (_f & 0))
  ) :
  top == 4 ? (
    pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
    buf_byte(s, pos) == 125 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) :
    (let _a = push_st(p, stk, 5) in let _b = p_string(p + (_a & 0)) in p + (_b & 0))
  ) :
  top == 7 ? (
    let _a = push_st(p, stk, 5) in
    let _b = p_string(p + (_a & 0)) in
    p + (_b & 0)
  ) :
  top == 5 ? (
    (pos >= n || buf_byte(s, pos) != 58) ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
    let _0 = wr64le(p, 16, pos + 1) in
    let _a = push_st(p + (_0 & 0), stk, 6) in
    let _b = push_st(p + (_a & 0), stk, 1) in
    p + (_b & 0)
  ) :
  top == 6 ? (
    pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
    let c = buf_byte(s, pos) in
    c == 125 ? (let _0 = wr64le(p, 16, pos + 1) in p + (_0 & 0)) :
    c == 44 ? (let _0 = wr64le(p, 16, pos + 1) in let _a = push_st(p + (_0 & 0), stk, 7) in p + (_a & 0)) :
    (let _f = p_fail(p, pos) in p + (_f & 0))
  ) :
  // top == 1: expect value
  pos >= n ? (let _f = p_fail(p, pos) in p + (_f & 0)) :
  let c = buf_byte(s, pos) in
  c == 34 ? (let _r = p_string(p) in p + (_r & 0)) :
  c == 91 ? (
    let _0 = wr64le(p, 16, pos + 1) in
    let _1 = wr64le(p + (_0 & 0), 24, rd64le(p + (_0 & 0), 24) + 1) in
    let _2 = push_st(p + (_1 & 0), stk, 2) in
    p + (_2 & 0)
  ) :
  c == 123 ? (
    let _0 = wr64le(p, 16, pos + 1) in
    let _1 = wr64le(p + (_0 & 0), 24, rd64le(p + (_0 & 0), 24) + 1) in
    let _2 = push_st(p + (_1 & 0), stk, 4) in
    p + (_2 & 0)
  ) :
  c == 110 ? (let _r = p_lit(p, 110, 117, 108, 108, 0, 4) in p + (_r & 0)) :
  c == 116 ? (let _r = p_lit(p, 116, 114, 117, 101, 0, 4) in p + (_r & 0)) :
  c == 102 ? (let _r = p_lit(p, 102, 97, 108, 115, 101, 5) in p + (_r & 0)) :
  (c == 45 || is_dig(c) != 0) ? (let _r = p_number(p) in p + (_r & 0)) :
  (let _f = p_fail(p, pos) in p + (_f & 0));

effect(mmap)
fn json_parse_buf(p:int, u:int, buf:int, len:int) -> int =
  let uok = check_utf8(u, buf, len) in
  uok == 0 ? (let _0 = wr64le(p, 24, 0) in let _1 = wr64le(p + (_0 & 0), 32, rd64le(u, 40)) in 2 + (_1 & 0)) :
  let _0 = wr64le(p, 0, buf) in
  let _1 = wr64le(p + (_0 & 0), 8, len) in
  let _2 = wr64le(p + (_1 & 0), 16, 0) in
  let _3 = wr64le(p + (_2 & 0), 24, 0) in
  let _4 = wr64le(p + (_3 & 0), 32, 0) in
  let _5 = wr64le(p + (_4 & 0), 40, 1) in
  let _6 = wr64le(p + (_5 & 0), 48, 1) in
  let _7 = wr64le(p + (_6 & 0), 56, 0) in
  let _8 = wr64le(p + 256 + (_7 & 0), 0, 1) in
  let _9 = iterate(json_step, (len + 4) * 4, p + (_8 & 0)) in
  let ok = rd64le(p + (_9 & 0), 40) in
  ok == 0 ? 2 :
  let _ws = skip_ws(p) in
  let pos = rd64le(p + (_ws & 0), 16) in
  pos != len ? (let _e = wr64le(p, 32, pos) in 2 + (_e & 0)) : 1;

effect(mmap)
fn dec_hex_step(d:int, i:int) -> int =
  let done = rd64le(d, 24) in
  done != 0 ? d :
  let s = rd64le(d, 0) in
  let dst = rd64le(d, 8) in
  let n = rd64le(d, 16) in
  let c0 = buf_byte(s, i * 2) in
  c0 == 0 ? (let _0 = wr64le(d, 24, 1) in let _1 = wr64le(d + (_0 & 0), 32, 1) in d + (_1 & 0)) :
  let c1 = buf_byte(s, i * 2 + 1) in
  c1 == 0 ? (let _0 = wr64le(d, 24, 1) in let _1 = wr64le(d + (_0 & 0), 32, 0) in d + (_1 & 0)) :
  n >= 512 ? (let _0 = wr64le(d, 24, 1) in let _1 = wr64le(d + (_0 & 0), 32, 0) in d + (_1 & 0)) :
  let hi = hex_val(c0) in
  let lo = hex_val(c1) in
  (hi < 0 || lo < 0) ? (let _0 = wr64le(d, 24, 1) in let _1 = wr64le(d + (_0 & 0), 32, 0) in d + (_1 & 0)) :
  let _0 = buf_set_byte(dst, n, (hi << 4) | lo) in
  let _1 = wr64le(d + (_0 & 0), 16, n + 1) in
  d + (_1 & 0);

effect(mmap, write)
fn emit_parse_res(box:int, tmp:int, p:int, st:int) -> int =
  st == 1 ? (
    let _0 = wr_cstr(1, box, 0) in
    _0 & 0
  ) : 0;

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let u = sbase + 4288 in
  let p = sbase + 4352 in
  let hbuf = sbase + 6000 in
  let dbox = sbase + 6600 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 80), 16) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 48), 30) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 104), 13) in 2 + (_w & 0)) :
    let arg = argv_ptr(box, 2) in
    let alen = c_strlen(box, arg) in
    let st = json_parse_buf(p, u, arg, alen) in
    st == 1 ? (
      let _0 = fx_write(1, (sbase + 176), 15) in
      let _1 = write_i64(1, box + (_0 & 0), tmp, rd64le(p, 24)) in
      let _2 = fx_write(1, (sbase + 192) + (_1 & 0), 8) in
      _2 & 0
    ) : (
      let _0 = fx_write(1, (sbase + 208), 21) in
      let _1 = write_i64(1, box + (_0 & 0), tmp, rd64le(p, 32)) in
      let _2 = fx_write(1, (sbase + 272) + (_1 & 0), 1) in
      2 + (_2 & 0)
    )
  ) :
  c_streq(box, cmd, (sbase + 24)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 104), 13) in 2 + (_w & 0)) :
    let arg = argv_ptr(box, 2) in
    let _0 = wr64le(dbox, 0, arg) in
    let _1 = wr64le(dbox + (_0 & 0), 8, hbuf) in
    let _2 = wr64le(dbox + (_1 & 0), 16, 0) in
    let _3 = wr64le(dbox + (_2 & 0), 24, 0) in
    let _4 = wr64le(dbox + (_3 & 0), 32, 0) in
    let _5 = iterate(dec_hex_step, 513, dbox + (_4 & 0)) in
    rd64le(dbox + (_5 & 0), 32) == 0 ? (let _w = fx_write(1, (sbase + 120), 12) in 2 + (_w & 0)) :
    let hlen = rd64le(dbox, 16) in
    let st = json_parse_buf(p, u, hbuf, hlen) in
    st == 1 ? (
      let _a = fx_write(1, (sbase + 176), 15) in
      let _b = write_i64(1, box + (_a & 0), tmp, rd64le(p, 24)) in
      let _c = fx_write(1, (sbase + 192) + (_b & 0), 8) in
      _c & 0
    ) : (
      let _a = fx_write(1, (sbase + 208), 21) in
      let _b = write_i64(1, box + (_a & 0), tmp, rd64le(p, 32)) in
      let _c = fx_write(1, (sbase + 272) + (_b & 0), 1) in
      2 + (_c & 0)
    )
  ) :
  c_streq(box, cmd, (sbase + 40)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 104), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 136), 12) in 2 + (_w & 0)) :
    let c = rd64le(out, 0) in
    c < 16 ? (let _w = fx_write(1, (sbase + 232), 17) in 3 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 256), 13) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, c) in
    let _2 = fx_write(1, (sbase + 272) + (_1 & 0), 1) in
    _2 & 0
  ) :
  (let _w = fx_write(1, (sbase + 152), 16) in 2 + (_w & 0));
