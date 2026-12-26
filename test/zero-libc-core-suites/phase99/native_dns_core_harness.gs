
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
effect(mmap) fn str_qname_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 113) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_query_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 113) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 121) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_expand_ptr_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 120) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 110) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 95) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 112) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 114) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_validate_resp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 114) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 101) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 112) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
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
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 56) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 47) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 56) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 10) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 0) in
  _s18 & 0;
effect(mmap) fn str_err_args_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 65) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 82) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 71) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 83) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 10) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_err_qname_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 81) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 78) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 65) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 77) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 69) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 10) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_err_int_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 73) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 78) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 84) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_err_range_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 82) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 65) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 78) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 71) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 69) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 10) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_err_ptr_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 80) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 84) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 82) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_err_resp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 82) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 69) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 83) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 80) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 10) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_err_cmd_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 67) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 77) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 68) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_invalid_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 73) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 78) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 86) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 65) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 76) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 73) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 68) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 79) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 75) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 10) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_qname_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_query_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_expand_ptr_init(base + 32 + (_i2 & 0)) in
  let _i4 = str_validate_resp_init(base + 48 + (_i3 & 0)) in
  let _i5 = str_pass_msg_init(base + 64 + (_i4 & 0)) in
  let _i6 = str_err_args_init(base + 88 + (_i5 & 0)) in
  let _i7 = str_err_qname_init(base + 104 + (_i6 & 0)) in
  let _i8 = str_err_int_init(base + 120 + (_i7 & 0)) in
  let _i9 = str_err_range_init(base + 136 + (_i8 & 0)) in
  let _i10 = str_err_ptr_init(base + 152 + (_i9 & 0)) in
  let _i11 = str_err_resp_init(base + 168 + (_i10 & 0)) in
  let _i12 = str_err_cmd_init(base + 184 + (_i11 & 0)) in
  let _i13 = str_invalid_init(base + 200 + (_i12 & 0)) in
  let _i14 = str_ok_init(base + 216 + (_i13 & 0)) in
  let _i15 = str_nl_init(base + 224 + (_i14 & 0)) in
  _i15 & 0;

fn ascii_lo(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

effect(mmap)
fn qname_find_dot(ctx:int, k:int) -> int =
  let done = rd64le(ctx, 40) in
  done != 0 ? ctx :
  let i = rd64le(ctx, 16) in
  let len = rd64le(ctx, 8) in
  let s = rd64le(ctx, 0) in
  (i >= len || buf_byte(s, i) == 46) ? (let _0 = wr64le(ctx, 40, 1) in ctx + (_0 & 0)) :
  (let _0 = wr64le(ctx, 16, i + 1) in ctx + (_0 & 0));

effect(mmap)
fn qname_copy_lbl(ctx:int, j:int) -> int =
  let llen = rd64le(ctx, 56) in
  j >= llen ? ctx :
  let s = rd64le(ctx, 0) in
  let out = rd64le(ctx, 24) in
  let start = rd64le(ctx, 48) in
  let pos = rd64le(ctx, 32) in
  let _0 = buf_set_byte(out, pos + j, ascii_lo(buf_byte(s, start + j))) in
  ctx + (_0 & 0);

// ctx @ 4300: 0:s, 8:len, 16:i, 24:out, 32:pos, 40:tmp_done, 48:start, 56:llen, 64:rc
effect(mmap)
fn qname_step(ctx:int, step:int) -> int =
  let rc = rd64le(ctx, 64) in
  rc != 0 ? ctx :
  let i = rd64le(ctx, 16) in
  let len = rd64le(ctx, 8) in
  i >= len ? ctx :
  let _0 = wr64le(ctx, 48, i) in
  let _1 = wr64le(ctx + (_0 & 0), 40, 0) in
  let _2 = iterate(qname_find_dot, 256, ctx + (_1 & 0)) in
  let end_i = rd64le(ctx + (_2 & 0), 16) in
  let llen = end_i - i in
  let pos = rd64le(ctx, 32) in
  (llen == 0 || llen > 63 || pos + 1 + llen >= 255) ? (let _e = wr64le(ctx, 64, 2) in ctx + (_e & 0)) :
  let out = rd64le(ctx, 24) in
  let _3 = buf_set_byte(out, pos, llen) in
  let _4 = wr64le(ctx + (_3 & 0), 32, pos + 1) in
  let _5 = wr64le(ctx + (_4 & 0), 56, llen) in
  let _6 = iterate(qname_copy_lbl, llen, ctx + (_5 & 0)) in
  let npos = pos + 1 + llen in
  let _7 = wr64le(ctx + (_6 & 0), 32, npos) in
  let s = rd64le(ctx, 0) in
  (end_i < len && buf_byte(s, end_i) == 46) ? (
    end_i + 1 == len ? (let _e = wr64le(ctx + (_7 & 0), 64, 2) in ctx + (_e & 0)) :
    (let _8 = wr64le(ctx + (_7 & 0), 16, end_i + 1) in ctx + (_8 & 0))
  ) : (ctx + (_7 & 0));

// Returns 0 on ok, writes olen to ctx[72]
effect(mmap)
fn encode_qname(ctx:int, box:int, s:int, out:int) -> int =
  s == 0 ? 2 :
  let len0 = c_strlen(box, s) in
  (len0 == 0 || (len0 == 1 && buf_byte(s, 0) == 46)) ? (
    let _0 = buf_set_byte(out, 0, 0) in
    let _1 = wr64le(ctx + (_0 & 0), 72, 1) in
    _1 & 0
  ) :
  buf_byte(s, 0) == 46 ? 2 :
  let len = buf_byte(s, len0 - 1) == 46 ? (len0 - 1) : len0 in
  (len == 0 || buf_byte(s, len - 1) == 46 || len > 253) ? 2 :
  let _0 = wr64le(ctx, 0, s) in
  let _1 = wr64le(ctx + (_0 & 0), 8, len) in
  let _2 = wr64le(ctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(ctx + (_2 & 0), 24, out) in
  let _4 = wr64le(ctx + (_3 & 0), 32, 0) in
  let _5 = wr64le(ctx + (_4 & 0), 64, 0) in
  let _6 = iterate(qname_step, 260, ctx + (_5 & 0)) in
  let rc = rd64le(ctx + (_6 & 0), 64) in
  rc != 0 ? rc :
  let pos = rd64le(ctx, 32) in
  pos + 1 > 255 ? 2 :
  let _7 = buf_set_byte(out, pos, 0) in
  let _8 = wr64le(ctx + (_7 & 0), 72, pos + 1) in
  _8 & 0;

effect(mmap)
fn copy_bytes_step(cp:int, i:int) -> int =
  let n = rd64le(cp, 16) in
  i >= n ? cp :
  let src = rd64le(cp, 0) in
  let dst = rd64le(cp, 8) in
  let _0 = buf_set_byte(dst, i, buf_byte(src, i)) in
  cp + (_0 & 0);

effect(mmap)
fn zero_bytes_step(z:int, i:int) -> int =
  let _0 = buf_set_byte(z, i, 0) in
  z + (_0 & 0);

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

// Expand DNS name ctx @ 4400: 0:pkt, 8:plen, 16:cur, 24:out, 32:pos, 40:jumps, 48:done, 56:rc, 64:vis(64B)
effect(mmap)
fn exp_copy_step(ec:int, j:int) -> int =
  let llen = rd64le(ec, 32) in
  j >= llen ? ec :
  let pkt = rd64le(ec, 0) in
  let cur = rd64le(ec, 8) in
  let out = rd64le(ec, 16) in
  let pos = rd64le(ec, 24) in
  let _0 = buf_set_byte(out, pos + j, buf_byte(pkt, cur + 1 + j)) in
  ec + (_0 & 0);

effect(mmap)
fn expand_step(ex:int, step:int) -> int =
  let done = rd64le(ex, 48) in
  done != 0 ? ex :
  let pkt = rd64le(ex, 0) in
  let plen = rd64le(ex, 8) in
  let cur = rd64le(ex, 16) in
  let out = rd64le(ex, 24) in
  let pos = rd64le(ex, 32) in
  let jumps = rd64le(ex, 40) in
  cur >= plen ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
  let vis = ex + 64 in
  let loop_hit = cur < 512 ? ((buf_byte(vis, cur >> 3) & (1 << (cur & 7))) != 0 ? 1 : 0) : 0 in
  loop_hit != 0 ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
  let _mv = cur < 512 ? buf_set_byte(vis, cur >> 3, buf_byte(vis, cur >> 3) | (1 << (cur & 7))) : 0 in
  let b = buf_byte(pkt, cur + (_mv & 0)) in
  b == 0 ? (
    pos + 1 > 255 ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
    (let _0 = buf_set_byte(out, pos, 0) in
     let _1 = wr64le(ex + (_0 & 0), 32, pos + 1) in
     let _2 = wr64le(ex + (_1 & 0), 48, 1) in
     ex + (_2 & 0))
  ) :
  let tag = b & 192 in
  tag == 192 ? (
    (cur + 1 >= plen || jumps + 1 > 32) ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
    let ptr = ((b & 63) << 8) | buf_byte(pkt, cur + 1) in
    ptr >= plen ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
    (let _0 = wr64le(ex, 40, jumps + 1) in
     let _1 = wr64le(ex + (_0 & 0), 16, ptr) in
     ex + (_1 & 0))
  ) :
  tag != 0 ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
  (b > 63 || cur + 1 + b > plen || pos + 1 + b >= 255) ? (let _0 = wr64le(ex, 56, 3) in let _1 = wr64le(ex + (_0 & 0), 48, 1) in ex + (_1 & 0)) :
  let ec = ex + 144 in
  let _0 = buf_set_byte(out, pos, b) in
  let _1 = wr64le(ec + (_0 & 0), 0, pkt) in
  let _2 = wr64le(ec + (_1 & 0), 8, cur) in
  let _3 = wr64le(ec + (_2 & 0), 16, out) in
  let _4 = wr64le(ec + (_3 & 0), 24, pos + 1) in
  let _5 = wr64le(ec + (_4 & 0), 32, b) in
  let _6 = iterate(exp_copy_step, b, ec + (_5 & 0)) in
  let _7 = wr64le(ex + (_6 & 0), 32, pos + 1 + b) in
  let _8 = wr64le(ex + (_7 & 0), 16, cur + 1 + b) in
  ex + (_8 & 0);

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let out = sbase + 4224 in
  let ctx = sbase + 4300 in
  let ex = sbase + 4400 in
  let qbuf = sbase + 5000 in
  let pkt = sbase + 5400 in
  let hbuf = sbase + 6000 in
  let cp = sbase + 6600 in
  let dbox = sbase + 6700 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(2, (sbase + 88), 9) in 1 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 64), 18) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    argc != 3 ? (let _w = fx_write(2, (sbase + 88), 9) in 1 + (_w & 0)) :
    let rc = encode_qname(ctx, box, argv_ptr(box, 2), qbuf) in
    rc != 0 ? (let _w = fx_write(2, (sbase + 104), 10) in rc + (_w & 0)) :
    let _0 = write_hex_buf(1, box, qbuf, hbuf, rd64le(ctx, 72)) in
    let _1 = fx_write(1, (sbase + 224) + (_0 & 0), 1) in
    _1 & 0
  ) :
  c_streq(box, cmd, (sbase + 24)) != 0 ? (
    argc != 5 ? (let _w = fx_write(2, (sbase + 88), 9) in 1 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 3)) in
    let qt = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out + 8, argv_ptr(box, 4)) in
    let id = rd64le(out + (ok2 & 0), 8) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(2, (sbase + 120), 8) in 4 + (_w & 0)) :
    (id < 0 || id > 65535 || qt < 1 || qt > 65535) ? (let _w = fx_write(2, (sbase + 136), 10) in 4 + (_w & 0)) :
    let rc = encode_qname(ctx, box, argv_ptr(box, 2), qbuf) in
    rc != 0 ? (let _w = fx_write(2, (sbase + 104), 10) in rc + (_w & 0)) :
    let qlen = rd64le(ctx, 72) in
    let _0 = buf_set_byte(pkt, 0, (id >> 8) & 255) in
    let _1 = buf_set_byte(pkt + (_0 & 0), 1, id & 255) in
    let _2 = buf_set_byte(pkt + (_1 & 0), 2, 1) in
    let _3 = buf_set_byte(pkt + (_2 & 0), 3, 0) in
    let _4 = buf_set_byte(pkt + (_3 & 0), 4, 0) in
    let _5 = buf_set_byte(pkt + (_4 & 0), 5, 1) in
    let _6 = buf_set_byte(pkt + (_5 & 0), 6, 0) in
    let _7 = buf_set_byte(pkt + (_6 & 0), 7, 0) in
    let _8 = buf_set_byte(pkt + (_7 & 0), 8, 0) in
    let _9 = buf_set_byte(pkt + (_8 & 0), 9, 0) in
    let _10 = buf_set_byte(pkt + (_9 & 0), 10, 0) in
    let _11 = buf_set_byte(pkt + (_10 & 0), 11, 0) in
    let _c0 = wr64le(cp + (_11 & 0), 0, qbuf) in
    let _c1 = wr64le(cp + (_c0 & 0), 8, pkt + 12) in
    let _c2 = wr64le(cp + (_c1 & 0), 16, qlen) in
    let _c3 = iterate(copy_bytes_step, qlen, cp + (_c2 & 0)) in
    let pos = 12 + qlen in
    let _p0 = buf_set_byte(pkt + (_c3 & 0), pos, (qt >> 8) & 255) in
    let _p1 = buf_set_byte(pkt + (_p0 & 0), pos + 1, qt & 255) in
    let _p2 = buf_set_byte(pkt + (_p1 & 0), pos + 2, 0) in
    let _p3 = buf_set_byte(pkt + (_p2 & 0), pos + 3, 1) in
    let _w0 = write_hex_buf(1, box + (_p3 & 0), pkt, hbuf, pos + 4) in
    let _w1 = fx_write(1, (sbase + 224) + (_w0 & 0), 1) in
    _w1 & 0
  ) :
  c_streq(box, cmd, (sbase + 32)) != 0 ? (
    argc != 4 ? (let _w = fx_write(2, (sbase + 88), 9) in 1 + (_w & 0)) :
    let _0 = wr64le(dbox, 0, argv_ptr(box, 2)) in
    let _1 = wr64le(dbox + (_0 & 0), 8, pkt) in
    let _2 = wr64le(dbox + (_1 & 0), 16, 0) in
    let _3 = wr64le(dbox + (_2 & 0), 24, 0) in
    let _4 = wr64le(dbox + (_3 & 0), 32, 0) in
    let _5 = iterate(dec_hex_step, 513, dbox + (_4 & 0)) in
    let okd = rd64le(dbox + (_5 & 0), 32) in
    let okoff = parse_i64_box(box, out, argv_ptr(box, 3)) in
    let off = rd64le(out + (okoff & 0), 0) in
    let plen = rd64le(dbox, 16) in
    (okd == 0 || okoff == 0 || off < 0 || off >= plen) ? (let _w = fx_write(2, (sbase + 152), 8) in 3 + (_w & 0)) :
    let _z = iterate(zero_bytes_step, 64, ex + 64) in
    let _e0 = wr64le(ex + (_z & 0), 0, pkt) in
    let _e1 = wr64le(ex + (_e0 & 0), 8, plen) in
    let _e2 = wr64le(ex + (_e1 & 0), 16, off) in
    let _e3 = wr64le(ex + (_e2 & 0), 24, qbuf) in
    let _e4 = wr64le(ex + (_e3 & 0), 32, 0) in
    let _e5 = wr64le(ex + (_e4 & 0), 40, 0) in
    let _e6 = wr64le(ex + (_e5 & 0), 48, 0) in
    let _e7 = wr64le(ex + (_e6 & 0), 56, 0) in
    let _ei = iterate(expand_step, 520, ex + (_e7 & 0)) in
    let rc = rd64le(ex + (_ei & 0), 56) in
    rc != 0 ? (let _w = fx_write(2, (sbase + 152), 8) in rc + (_w & 0)) :
    let _w0 = write_hex_buf(1, box, qbuf, hbuf, rd64le(ex, 32)) in
    let _w1 = fx_write(1, (sbase + 224) + (_w0 & 0), 1) in
    _w1 & 0
  ) :
  c_streq(box, cmd, (sbase + 48)) != 0 ? (
    argc != 6 ? (let _w = fx_write(2, (sbase + 88), 9) in 1 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let qid = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out + 8, argv_ptr(box, 3)) in
    let rid = rd64le(out + (ok2 & 0), 8) in
    let ok3 = parse_i64_auto(box + (ok2 & 0), out + 16, argv_ptr(box, 4)) in
    let fl = rd64le(out + (ok3 & 0), 16) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out + 24, argv_ptr(box, 5)) in
    let rc = rd64le(out + (ok4 & 0), 24) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(2, (sbase + 168), 9) in 5 + (_w & 0)) :
    (qid < 0 || qid > 65535 || rid < 0 || rid > 65535 || u_gt(fl, 65535) != 0 || qid != rid || (fl & 32768) == 0 || (rc != 0 && rc != 2 && rc != 3 && rc != 5)) ?
      (let _w = fx_write(1, (sbase + 200), 8) in 5 + (_w & 0)) :
      (let _w = fx_write(1, (sbase + 216), 3) in _w & 0)
  ) :
  (let _w = fx_write(2, (sbase + 184), 8) in 1 + (_w & 0));
