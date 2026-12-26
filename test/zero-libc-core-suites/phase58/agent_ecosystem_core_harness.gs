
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
effect(mmap) fn str_guide_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 103) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 100) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_start_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_portability_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 98) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 105) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 116) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 121) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_full_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 102) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 108) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_onboard_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 111) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 98) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_init_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_dup_init_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 100) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 105) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_quote_v1_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 113) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 95) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 49) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_quote_v2_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 113) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 117) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 95) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 50) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_mode_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 109) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 100) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_research_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 115) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 104) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_native_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 110) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_tensor_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 111) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_physical_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 104) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 121) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 99) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 97) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_repair_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_claim_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 108) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 109) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_kv_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 107) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 118) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 0) in
  _s2 & 0;
effect(mmap) fn str_phys_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 104) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 121) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_avail_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 118) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 98) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_deferred_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 100) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 102) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 100) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_sexhaust_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 99) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 104) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 45) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 120) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 104) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 117) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 115) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 116) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 101) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 100) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_none_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 110) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_solution_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 117) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_positive_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 115) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_verified_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 100) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_already_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 108) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 121) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 99) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 108) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 109) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 101) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 100) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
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
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 97) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 103) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 101) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 110) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 116) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 95) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 101) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 99) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 111) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 115) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 121) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 115) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 116) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 101) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 109) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 61) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 56) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 47) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 56) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 10) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 0) in
  _s34 & 0;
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
effect(mmap) fn str_err_btopic_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 112) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 10) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_err_bact_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 97) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 99) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 116) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 111) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 110) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 10) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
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
effect(mmap) fn str_err_bmode_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 109) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_err_bbudg_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 98) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 103) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 116) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 10) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_err_bclaim_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 111) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 104) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 95) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 98) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 108) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 105) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 110) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 101) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 95) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 97) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 110) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 100) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 95) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 99) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 97) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 110) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 100) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 105) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 100) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 97) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 116) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 101) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 95) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 114) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 101) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 113) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 117) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 105) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 114) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 101) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 100) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 10) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 0) in
  _s41 & 0;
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
effect(mmap) fn str_onb_init_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 118) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 48) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 32) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 102) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 117) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 110) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 99) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 116) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 105) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 111) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 110) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 67) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 111) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 117) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 110) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 116) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 61) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 48) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 32) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 105) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 110) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 105) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 116) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 105) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 97) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 108) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 105) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 122) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 101) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 100) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 61) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 49) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 10) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 0) in
  _s41 & 0;
effect(mmap) fn str_onb_dup_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 108) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 114) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 97) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 121) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 105) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 110) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 105) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 116) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 105) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 97) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 108) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 105) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 122) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 101) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 100) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 10) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 0) in
  _s24 & 0;
effect(mmap) fn str_g_wf_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 119) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 107) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 108) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 119) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 115) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 61) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 57) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 32) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 102) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 117) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 108) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 108) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 95) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 98) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 121) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 116) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 101) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 115) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 61) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 49) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 50) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 56) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 48) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 32) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 112) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 114) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 111) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 106) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 95) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 98) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 121) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 116) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 101) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 115) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 61) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 0) in
  _s39 & 0;
effect(mmap) fn str_g_le_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 108) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 110) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 120) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 95) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 120) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 99) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 61) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_g_app_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 111) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 110) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_g_dp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 100) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 108) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 112) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 116) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 114) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 49) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 10) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_q1_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 118) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 49) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 32) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 113) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 117) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 111) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 116) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 101) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 61) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 0) in
  _s17 & 0;
effect(mmap) fn str_q2_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 118) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 110) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 50) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 32) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 113) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 117) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 111) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 116) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 101) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 61) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 0) in
  _s17 & 0;
effect(mmap) fn str_m_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 118) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 98) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 61) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 49) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 32) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 111) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 109) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 109) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 117) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 110) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 105) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 116) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 121) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 61) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 0) in
  _s22 & 0;
effect(mmap) fn str_m_steps_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 112) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_r_stat_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_r_solv_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 108) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_r_verd_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 118) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_r_ext_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 95) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 99) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 104) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 99) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 107) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 115) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 61) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 48) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 32) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 99) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 111) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 110) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 115) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 116) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 114) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 117) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 99) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 116) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 105) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 118) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 101) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 95) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 115) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 105) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 116) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 101) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 115) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 61) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 51) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 10) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 0) in
  _s40 & 0;
effect(mmap) fn str_c_msg1_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 119) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 107) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 114) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 118) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 114) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 102) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 105) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 101) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 100) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 32) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 119) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 111) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 114) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 107) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 101) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 114) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 50) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 61) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 97) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 108) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 114) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 101) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 97) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 100) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 121) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 95) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 99) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 108) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 97) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 105) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 109) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 101) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 100) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 32) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 118) in
  let _s42 = buf_set_byte(p + (_s41 & 0), 42, 101) in
  let _s43 = buf_set_byte(p + (_s42 & 0), 43, 114) in
  let _s44 = buf_set_byte(p + (_s43 & 0), 44, 100) in
  let _s45 = buf_set_byte(p + (_s44 & 0), 45, 105) in
  let _s46 = buf_set_byte(p + (_s45 & 0), 46, 99) in
  let _s47 = buf_set_byte(p + (_s46 & 0), 47, 116) in
  let _s48 = buf_set_byte(p + (_s47 & 0), 48, 61) in
  let _s49 = buf_set_byte(p + (_s48 & 0), 49, 112) in
  let _s50 = buf_set_byte(p + (_s49 & 0), 50, 111) in
  let _s51 = buf_set_byte(p + (_s50 & 0), 51, 115) in
  let _s52 = buf_set_byte(p + (_s51 & 0), 52, 105) in
  let _s53 = buf_set_byte(p + (_s52 & 0), 53, 116) in
  let _s54 = buf_set_byte(p + (_s53 & 0), 54, 105) in
  let _s55 = buf_set_byte(p + (_s54 & 0), 55, 118) in
  let _s56 = buf_set_byte(p + (_s55 & 0), 56, 101) in
  let _s57 = buf_set_byte(p + (_s56 & 0), 57, 32) in
  let _s58 = buf_set_byte(p + (_s57 & 0), 58, 105) in
  let _s59 = buf_set_byte(p + (_s58 & 0), 59, 110) in
  let _s60 = buf_set_byte(p + (_s59 & 0), 60, 115) in
  let _s61 = buf_set_byte(p + (_s60 & 0), 61, 101) in
  let _s62 = buf_set_byte(p + (_s61 & 0), 62, 114) in
  let _s63 = buf_set_byte(p + (_s62 & 0), 63, 116) in
  let _s64 = buf_set_byte(p + (_s63 & 0), 64, 101) in
  let _s65 = buf_set_byte(p + (_s64 & 0), 65, 100) in
  let _s66 = buf_set_byte(p + (_s65 & 0), 66, 61) in
  let _s67 = buf_set_byte(p + (_s66 & 0), 67, 0) in
  _s67 & 0;
effect(mmap) fn str_c_msg2_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 117) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 69) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 118) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 110) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 99) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 101) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 61) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_kv_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 117) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 113) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 80) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 103) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 115) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 61) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 49) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 32) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 99) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 97) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 99) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 104) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 101) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 115) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 61) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 50) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 32) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 102) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 111) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 114) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 107) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 61) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 0) in
  _s28 & 0;
effect(mmap) fn str_comma_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 44) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn str_p_res_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 115) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 117) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_p_m0_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 109) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 48) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_p_m1_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 109) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 49) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_guide_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_start_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_portability_init(base + 32 + (_i2 & 0)) in
  let _i4 = str_full_init(base + 48 + (_i3 & 0)) in
  let _i5 = str_onboard_init(base + 56 + (_i4 & 0)) in
  let _i6 = str_init_init(base + 64 + (_i5 & 0)) in
  let _i7 = str_dup_init_init(base + 72 + (_i6 & 0)) in
  let _i8 = str_quote_v1_init(base + 88 + (_i7 & 0)) in
  let _i9 = str_quote_v2_init(base + 104 + (_i8 & 0)) in
  let _i10 = str_mode_init(base + 120 + (_i9 & 0)) in
  let _i11 = str_research_init(base + 128 + (_i10 & 0)) in
  let _i12 = str_native_init(base + 144 + (_i11 & 0)) in
  let _i13 = str_tensor_init(base + 152 + (_i12 & 0)) in
  let _i14 = str_physical_init(base + 160 + (_i13 & 0)) in
  let _i15 = str_repair_init(base + 176 + (_i14 & 0)) in
  let _i16 = str_claim_init(base + 184 + (_i15 & 0)) in
  let _i17 = str_kv_init(base + 192 + (_i16 & 0)) in
  let _i18 = str_phys_init(base + 200 + (_i17 & 0)) in
  let _i19 = str_avail_init(base + 208 + (_i18 & 0)) in
  let _i20 = str_deferred_init(base + 224 + (_i19 & 0)) in
  let _i21 = str_sexhaust_init(base + 240 + (_i20 & 0)) in
  let _i22 = str_none_init(base + 264 + (_i21 & 0)) in
  let _i23 = str_solution_init(base + 272 + (_i22 & 0)) in
  let _i24 = str_positive_init(base + 288 + (_i23 & 0)) in
  let _i25 = str_verified_init(base + 304 + (_i24 & 0)) in
  let _i26 = str_already_init(base + 320 + (_i25 & 0)) in
  let _i27 = str_pass_msg_init(base + 336 + (_i26 & 0)) in
  let _i28 = str_err_miss_init(base + 376 + (_i27 & 0)) in
  let _i29 = str_err_bargs_init(base + 400 + (_i28 & 0)) in
  let _i30 = str_err_btopic_init(base + 416 + (_i29 & 0)) in
  let _i31 = str_err_bact_init(base + 432 + (_i30 & 0)) in
  let _i32 = str_err_bint_init(base + 448 + (_i31 & 0)) in
  let _i33 = str_err_bmode_init(base + 464 + (_i32 & 0)) in
  let _i34 = str_err_bbudg_init(base + 480 + (_i33 & 0)) in
  let _i35 = str_err_bclaim_init(base + 496 + (_i34 & 0)) in
  let _i36 = str_err_unk_init(base + 544 + (_i35 & 0)) in
  let _i37 = str_onb_init_init(base + 568 + (_i36 & 0)) in
  let _i38 = str_onb_dup_init(base + 616 + (_i37 & 0)) in
  let _i39 = str_g_wf_init(base + 648 + (_i38 & 0)) in
  let _i40 = str_g_le_init(base + 688 + (_i39 & 0)) in
  let _i41 = str_g_app_init(base + 704 + (_i40 & 0)) in
  let _i42 = str_g_dp_init(base + 720 + (_i41 & 0)) in
  let _i43 = str_q1_pre_init(base + 736 + (_i42 & 0)) in
  let _i44 = str_q2_pre_init(base + 760 + (_i43 & 0)) in
  let _i45 = str_m_pre_init(base + 784 + (_i44 & 0)) in
  let _i46 = str_m_steps_init(base + 808 + (_i45 & 0)) in
  let _i47 = str_r_stat_init(base + 816 + (_i46 & 0)) in
  let _i48 = str_r_solv_init(base + 824 + (_i47 & 0)) in
  let _i49 = str_r_verd_init(base + 840 + (_i48 & 0)) in
  let _i50 = str_r_ext_init(base + 856 + (_i49 & 0)) in
  let _i51 = str_c_msg1_init(base + 904 + (_i50 & 0)) in
  let _i52 = str_c_msg2_init(base + 976 + (_i51 & 0)) in
  let _i53 = str_kv_pre_init(base + 1000 + (_i52 & 0)) in
  let _i54 = str_comma_init(base + 1032 + (_i53 & 0)) in
  let _i55 = str_p_res_init(base + 1040 + (_i54 & 0)) in
  let _i56 = str_p_m0_init(base + 1048 + (_i55 & 0)) in
  let _i57 = str_p_m1_init(base + 1056 + (_i56 & 0)) in
  let _i58 = str_nl_init(base + 1064 + (_i57 & 0)) in
  _i58 & 0;

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 376), 16) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 336), 34) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let topic = argv_ptr(box, 2) in
    let ok = c_streq(box, topic, (sbase + 24)) != 0 ? 1 :
             c_streq(box, topic, (sbase + 32)) != 0 ? 2 :
             c_streq(box, topic, (sbase + 48)) != 0 ? 3 : 0 in
    ok == 0 ? (let _w = fx_write(1, (sbase + 416), 14) in 2 + (_w & 0)) :
    let pb = ok == 1 ? 420 : ok == 2 ? 860 : 1280 in
    let le = ok == 1 ? 0 : 1 in
    let ap = ok == 1 ? 0 : 1 in
    let _0 = fx_write(1, (sbase + 648), 39) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, pb) in
    let _2 = fx_write(1, (sbase + 688) + (_1 & 0), 12) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, le) in
    let _4 = fx_write(1, (sbase + 704) + (_3 & 0), 13) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, ap) in
    let _6 = fx_write(1, (sbase + 720) + (_5 & 0), 15) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 56)) != 0 ? (
    argc < 3 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let act = argv_ptr(box, 2) in
    c_streq(box, act, (sbase + 64)) != 0 ? (let _w = fx_write(1, (sbase + 568), 41) in _w & 0) :
    c_streq(box, act, (sbase + 72)) != 0 ? (let _w = fx_write(1, (sbase + 616), 24) in 2 + (_w & 0)) :
    (c_streq(box, act, (sbase + 88)) != 0 || c_streq(box, act, (sbase + 104)) != 0) ? (
      argc != 5 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
      let ok1 = parse_i64_box(box, out, argv_ptr(box, 3)) in
      let km = rd64le(out + (ok1 & 0), 0) in
      let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 4)) in
      let rate = rd64le(out + (ok2 & 0), 0) in
      (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 448), 12) in 2 + (_w & 0)) :
      let is_v1 = c_streq(box, act, (sbase + 88)) in
      let q = is_v1 != 0 ? (km * rate) : (km * rate + 500) in
      let _0 = is_v1 != 0 ? fx_write(1, (sbase + 736), 17) : fx_write(1, (sbase + 760), 17) in
      let _1 = write_i64(1, box + (_0 & 0), tmp, q) in
      let _2 = fx_write(1, (sbase + 1064) + (_1 & 0), 1) in
      _2 & 0
    ) : (let _w = fx_write(1, (sbase + 432), 15) in 2 + (_w & 0))
  ) :
  c_streq(box, cmd, (sbase + 120)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let m = argv_ptr(box, 2) in
    let k = c_streq(box, m, (sbase + 128)) != 0 ? 1 :
            c_streq(box, m, (sbase + 144)) != 0 ? 2 :
            c_streq(box, m, (sbase + 152)) != 0 ? 3 :
            c_streq(box, m, (sbase + 160)) != 0 ? 4 : 0 in
    k == 0 ? (let _w = fx_write(1, (sbase + 464), 13) in 2 + (_w & 0)) :
    let steps = k == 1 ? 5 : k == 2 ? 4 : 3 in
    let _0 = fx_write(1, (sbase + 784), 22) in
    let _1 = k == 1 ? fx_write(1, (sbase + 208) + (_0 & 0), 9) : fx_write(1, (sbase + 224) + (_0 & 0), 8) in
    let _2 = fx_write(1, (sbase + 808) + (_1 & 0), 7) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, steps) in
    let _4 = fx_write(1, (sbase + 1064) + (_3 & 0), 1) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 176)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 448), 12) in 2 + (_w & 0)) :
    let b = rd64le(out, 0) in
    b <= 0 ? (let _w = fx_write(1, (sbase + 480), 15) in 2 + (_w & 0)) :
    let exh = b == 1 ? 1 : 0 in
    let _0 = fx_write(1, (sbase + 816), 7) in
    let _1 = exh != 0 ? fx_write(1, (sbase + 240) + (_0 & 0), 16) : fx_write(1, (sbase + 272) + (_0 & 0), 8) in
    let _2 = fx_write(1, (sbase + 824) + (_1 & 0), 8) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, exh != 0 ? 0 : 1) in
    let _4 = fx_write(1, (sbase + 840) + (_3 & 0), 9) in
    let _5 = exh != 0 ? fx_write(1, (sbase + 264) + (_4 & 0), 4) : fx_write(1, (sbase + 288) + (_4 & 0), 8) in
    let _6 = fx_write(1, (sbase + 856) + (_5 & 0), 40) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 184)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let hc = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let ru = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 448), 12) in 2 + (_w & 0)) :
    hc == 0 ? (let _w = fx_write(1, (sbase + 496), 41) in 2 + (_w & 0)) :
    let ins = ru != 0 ? 0 : 1 in
    let rev = ru != 0 ? 1 : 0 in
    let _0 = fx_write(1, (sbase + 904), 67) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, ins) in
    let _2 = fx_write(1, (sbase + 976) + (_1 & 0), 16) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, rev) in
    let _4 = fx_write(1, (sbase + 1064) + (_3 & 0), 1) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 192)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let v0 = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let v1 = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 448), 12) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 1000), 28) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, v0) in
    let _2 = fx_write(1, (sbase + 1032) + (_1 & 0), 1) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, v1) in
    let _4 = fx_write(1, (sbase + 1064) + (_3 & 0), 1) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 200)) != 0 ? (
    argc != 6 ? (let _w = fx_write(1, (sbase + 400), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let x = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let y = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let m0 = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let m1 = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 448), 12) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 1040), 7) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, x * 2 + (y - 1)) in
    let _2 = fx_write(1, (sbase + 1048) + (_1 & 0), 6) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, m0) in
    let _4 = fx_write(1, (sbase + 1056) + (_3 & 0), 6) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, m1 + 4) in
    let _6 = fx_write(1, (sbase + 1064) + (_5 & 0), 1) in
    _6 & 0
  ) :
  (let _w = fx_write(1, (sbase + 544), 16) in 2 + (_w & 0));
