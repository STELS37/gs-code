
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
effect(mmap) fn str_plan_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 108) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 110) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_verify_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 121) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_mem_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 109) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 109) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_idx_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 105) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 100) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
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
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 101) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 102) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 102) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 101) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 99) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 116) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 95) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 115) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 99) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 104) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 101) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 100) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 117) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 108) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 101) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 61) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 56) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 47) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 56) in
  let _s40 = buf_set_byte(p + (_s39 & 0), 40, 10) in
  let _s41 = buf_set_byte(p + (_s40 & 0), 41, 0) in
  _s41 & 0;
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
effect(mmap) fn str_err_beff_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 102) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 102) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 116) in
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
effect(mmap) fn str_err_unord_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 111) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 100) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 114) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 100) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 10) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_err_cov_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 99) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 111) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_err_phys_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 112) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 104) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 121) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 115) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 99) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 108) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 95) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 97) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 99) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 99) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 101) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 115) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 115) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 95) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 114) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 97) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 110) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 103) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 101) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 10) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 0) in
  _s26 & 0;
effect(mmap) fn str_err_idx_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 120) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 95) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 97) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 114) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 103) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 117) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 109) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 101) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 110) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 116) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 10) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 0) in
  _s19 & 0;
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
effect(mmap) fn str_ver_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 100) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 49) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 10) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_pl_w_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 119) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 118) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_pl_c_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 112) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 115) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_pl_m_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 109) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 61) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_mem_p_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 98) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 115) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_mem_s_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 122) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_idx_p_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 120) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 61) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_comma_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 44) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_plan_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_verify_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_mem_init(base + 32 + (_i2 & 0)) in
  let _i4 = str_idx_init(base + 40 + (_i3 & 0)) in
  let _i5 = str_pass_msg_init(base + 48 + (_i4 & 0)) in
  let _i6 = str_err_miss_init(base + 96 + (_i5 & 0)) in
  let _i7 = str_err_bargs_init(base + 120 + (_i6 & 0)) in
  let _i8 = str_err_beff_init(base + 136 + (_i7 & 0)) in
  let _i9 = str_err_bint_init(base + 152 + (_i8 & 0)) in
  let _i10 = str_err_unord_init(base + 168 + (_i9 & 0)) in
  let _i11 = str_err_cov_init(base + 184 + (_i10 & 0)) in
  let _i12 = str_err_phys_init(base + 200 + (_i11 & 0)) in
  let _i13 = str_err_idx_init(base + 232 + (_i12 & 0)) in
  let _i14 = str_err_unk_init(base + 256 + (_i13 & 0)) in
  let _i15 = str_ver_ok_init(base + 280 + (_i14 & 0)) in
  let _i16 = str_pl_w_init(base + 296 + (_i15 & 0)) in
  let _i17 = str_pl_c_init(base + 304 + (_i16 & 0)) in
  let _i18 = str_pl_m_init(base + 312 + (_i17 & 0)) in
  let _i19 = str_mem_p_init(base + 320 + (_i18 & 0)) in
  let _i20 = str_mem_s_init(base + 336 + (_i19 & 0)) in
  let _i21 = str_idx_p_init(base + 344 + (_i20 & 0)) in
  let _i22 = str_comma_init(base + 360 + (_i21 & 0)) in
  let _i23 = str_nl_init(base + 368 + (_i22 & 0)) in
  _i23 & 0;

// parse "r:w" into pe_ctx[8]=r, pe_ctx[16]=w, pe_ctx[24]=ok, pe_ctx[32]=saw_colon, pe_ctx[40]=done
effect(mmap)
fn pe_step(pe:int, i:int) -> int =
  rd64le(pe, 40) != 0 ? pe :
  let s = rd64le(pe, 0) in
  let c = buf_byte(s, i) in
  let col = rd64le(pe, 32) in
  c == 0 ? (
    let _0 = wr64le(pe, 40, 1) in
    let ok = (col != 0 && rd64le(pe, 48) > 0) ? 1 : 0 in
    let _1 = wr64le(pe + (_0 & 0), 24, ok) in
    pe + (_1 & 0)
  ) :
  (col == 0 && c == 58) ? (let _0 = wr64le(pe, 32, 1) in let _1 = wr64le(pe + (_0 & 0), 48, 0) in pe + (_1 & 0)) :
  (c < 48 || c > 57) ? (let _0 = wr64le(pe, 40, 1) in let _1 = wr64le(pe + (_0 & 0), 24, 0) in pe + (_1 & 0)) :
  col == 0 ? (let _0 = wr64le(pe, 8, rd64le(pe, 8) * 10 + (c - 48)) in pe + (_0 & 0)) :
  (let _0 = wr64le(pe, 16, rd64le(pe, 16) * 10 + (c - 48)) in let _1 = wr64le(pe + (_0 & 0), 48, rd64le(pe, 48) + 1) in pe + (_1 & 0));

effect(mmap)
fn parse_eff(pe:int, s:int) -> int =
  let _0 = wr64le(pe, 0, s) in
  let _1 = wr64le(pe + (_0 & 0), 8, 0) in
  let _2 = wr64le(pe + (_1 & 0), 16, 0) in
  let _3 = wr64le(pe + (_2 & 0), 24, 0) in
  let _4 = wr64le(pe + (_3 & 0), 32, 0) in
  let _5 = wr64le(pe + (_4 & 0), 40, 0) in
  let _6 = wr64le(pe + (_5 & 0), 48, 0) in
  let _7 = iterate(pe_step, 64, pe + (_6 & 0)) in
  rd64le(pe + (_7 & 0), 24);

fn pair_conflict(ra:int, wa:int, rb:int, wb:int) -> int =
  (((wa & (wb | rb)) | (wb & ra)) & 4294967295) != 0 ? 1 : 0;

// parse_eff_arr ctx @ 6000: 0:pe, 8:er, 16:ew, 24:ab, 32:ok, 40:box
effect(mmap)
fn parse_ea_step(ctx:int, i:int) -> int =
  rd64le(ctx, 32) == 0 ? ctx :
  let pe = rd64le(ctx, 0) in
  let ab = rd64le(ctx, 24) in
  let box = rd64le(ctx, 40) in
  parse_eff(pe, argv_ptr(box, ab + i)) == 0 ? (let _0 = wr64le(ctx, 32, 0) in ctx + (_0 & 0)) :
  let _0 = wr64le(rd64le(ctx, 8), i * 8, rd64le(pe, 8) & 4294967295) in
  let _1 = wr64le(rd64le(ctx, 16), i * 8, rd64le(pe, 16) & 4294967295) in
  ctx + (_0 & 0) + (_1 & 0);

// uf_find iterative
effect(mmap)
fn uf_find_step(uf:int, k:int) -> int =
  let par = rd64le(uf, 0) in
  let x = rd64le(uf, 8) in
  let px = rd64le(par, x * 8) in
  px == x ? uf :
  let _0 = wr64le(par, x * 8, rd64le(par, px * 8)) in
  let _1 = wr64le(uf + (_0 & 0), 8, px) in
  uf + (_1 & 0);

effect(mmap)
fn uf_find(uf:int, par:int, x:int) -> int =
  let _0 = wr64le(uf, 0, par) in
  let _1 = wr64le(uf + (_0 & 0), 8, x) in
  let _2 = iterate(uf_find_step, 16, uf + (_1 & 0)) in
  rd64le(uf + (_2 & 0), 8);

// plan_waves inner: sc @ 6200: 0:er, 8:ew, 16:waves, 24:i, 32:w, 40:max_w, 48:par, 56:uf, 64:comps
effect(mmap)
fn pw_j(sc:int, j:int) -> int =
  let i = rd64le(sc, 24) in
  j >= i ? sc :
  let er = rd64le(sc, 0) in
  let ew = rd64le(sc, 8) in
  let waves = rd64le(sc, 16) in
  pair_conflict(rd64le(er, j * 8), rd64le(ew, j * 8), rd64le(er, i * 8), rd64le(ew, i * 8)) != 0 ? (
    let cw = rd64le(sc, 32) in
    let nw = rd64le(waves, j * 8) + 1 in
    let _0 = nw > cw ? wr64le(sc, 32, nw) : 0 in
    let par = rd64le(sc, 48) in
    let uf = rd64le(sc, 56) in
    let ra = uf_find(uf, par, j) in
    let rb = uf_find(uf, par, i) in
    let _1 = ra != rb ? (ra < rb ? wr64le(par + (_0 & 0), rb * 8, ra) : wr64le(par + (_0 & 0), ra * 8, rb)) : (_0 & 0) in
    sc + (_1 & 0)
  ) : sc;

effect(mmap)
fn pw_i(sc:int, i:int) -> int =
  let _0 = wr64le(sc, 24, i) in
  let _1 = wr64le(sc + (_0 & 0), 32, 0) in
  let _2 = iterate(pw_j, i, sc + (_1 & 0)) in
  let w = rd64le(sc + (_2 & 0), 32) in
  let _3 = wr64le(rd64le(sc, 16), i * 8, w) in
  let mw = rd64le(sc, 40) in
  w > mw ? (let _4 = wr64le(sc + (_3 & 0), 40, w) in sc + (_4 & 0)) : (sc + (_3 & 0));

effect(mmap)
fn uf_init_step(par:int, i:int) -> int =
  let _0 = wr64le(par, i * 8, i) in
  par + (_0 & 0);

effect(mmap)
fn count_comps_step(sc:int, i:int) -> int =
  let r = uf_find(rd64le(sc, 56), rd64le(sc, 48), i) in
  r == i ? (let _0 = wr64le(sc, 64, rd64le(sc, 64) + 1) in sc + (_0 & 0)) : sc;

// print_waves: pc @ 6300: 0:waves, 8:box, 16:tmp, 24:comma
effect(mmap, write)
fn pr_w_step(pc:int, i:int) -> int =
  let _0 = i > 0 ? fx_write(1, rd64le(pc, 24), 1) : 0 in
  let _1 = write_i64(1, rd64le(pc, 8) + (_0 & 0), rd64le(pc, 16), rd64le(rd64le(pc, 0), i * 8)) in
  pc + (_1 & 0);

// verify_waves inner
effect(mmap)
fn vw_j(vc:int, j:int) -> int =
  let i = rd64le(vc, 24) in
  j >= i ? vc :
  let er = rd64le(vc, 0) in
  let ew = rd64le(vc, 8) in
  let asg = rd64le(vc, 16) in
  (pair_conflict(rd64le(er, j * 8), rd64le(ew, j * 8), rd64le(er, i * 8), rd64le(ew, i * 8)) != 0 &&
   rd64le(asg, j * 8) >= rd64le(asg, i * 8)) ?
    (let _0 = wr64le(vc, 32, 1) in vc + (_0 & 0)) : vc;

effect(mmap)
fn vw_i(vc:int, i:int) -> int =
  rd64le(vc, 32) != 0 ? vc :
  let _0 = wr64le(vc, 24, i) in
  iterate(vw_j, i, vc + (_0 & 0));

effect(mmap)
fn parse_asg_step(ctx:int, i:int) -> int =
  rd64le(ctx, 32) == 0 ? ctx :
  let box = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let asg = rd64le(ctx, 16) in
  let ab = rd64le(ctx, 24) in
  parse_i64_box(box, out, argv_ptr(box, ab + i)) == 0 ? (let _0 = wr64le(ctx, 32, 0) in ctx + (_0 & 0)) :
  (let _0 = wr64le(asg, i * 8, rd64le(out, 0)) in ctx + (_0 & 0));

effect(mmap)
fn check_neg_step(vc:int, i:int) -> int =
  rd64le(rd64le(vc, 16), i * 8) < 0 ? (let _0 = wr64le(vc, 32, 2) in vc + (_0 & 0)) : vc;

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let pe = sbase + 4300 in
  let er = sbase + 4400 in
  let ew = sbase + 4700 in
  let waves = sbase + 5000 in
  let par = sbase + 5300 in
  let asg = sbase + 5600 in
  let ctx = sbase + 6000 in
  let uf = sbase + 6100 in
  let sc = sbase + 6200 in
  let pc = sbase + 6300 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 96), 16) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 48), 41) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    let n = argc - 2 in
    (n <= 0 || n > 32) ? (let _w = fx_write(1, (sbase + 120), 13) in 2 + (_w & 0)) :
    let _c0 = wr64le(ctx, 0, pe) in
    let _c1 = wr64le(ctx + (_c0 & 0), 8, er) in
    let _c2 = wr64le(ctx + (_c1 & 0), 16, ew) in
    let _c3 = wr64le(ctx + (_c2 & 0), 24, 2) in
    let _c4 = wr64le(ctx + (_c3 & 0), 32, 1) in
    let _c5 = wr64le(ctx + (_c4 & 0), 40, box) in
    let _ci = iterate(parse_ea_step, n, ctx + (_c5 & 0)) in
    rd64le(ctx + (_ci & 0), 32) == 0 ? (let _w = fx_write(1, (sbase + 136), 15) in 2 + (_w & 0)) :
    let _u0 = iterate(uf_init_step, n, par) in
    let _s0 = wr64le(sc + (_u0 & 0), 0, er) in
    let _s1 = wr64le(sc + (_s0 & 0), 8, ew) in
    let _s2 = wr64le(sc + (_s1 & 0), 16, waves) in
    let _s3 = wr64le(sc + (_s2 & 0), 40, 0 - 1) in
    let _s4 = wr64le(sc + (_s3 & 0), 48, par) in
    let _s5 = wr64le(sc + (_s4 & 0), 56, uf) in
    let _s6 = wr64le(sc + (_s5 & 0), 64, 0) in
    let _si2 = iterate(pw_i, n, sc + (_s6 & 0)) in
    let _si3 = iterate(count_comps_step, n, sc + (_si2 & 0)) in
    let _w0 = fx_write(1, (sbase + 296), 6) in
    let _w1 = write_i64(1, box + (_w0 & 0), tmp, rd64le(sc + (_si3 & 0), 40) + 1) in
    let _w2 = fx_write(1, (sbase + 304) + (_w1 & 0), 7) in
    let _w3 = write_i64(1, box + (_w2 & 0), tmp, rd64le(sc, 64)) in
    let _w4 = fx_write(1, (sbase + 312) + (_w3 & 0), 5) in
    let _p0 = wr64le(pc + (_w4 & 0), 0, waves) in
    let _p1 = wr64le(pc + (_p0 & 0), 8, box) in
    let _p2 = wr64le(pc + (_p1 & 0), 16, tmp) in
    let _p3 = wr64le(pc + (_p2 & 0), 24, (sbase + 360)) in
    let _pi = iterate(pr_w_step, n, pc + (_p3 & 0)) in
    let _wn = fx_write(1, (sbase + 368) + (_pi & 0), 1) in
    _wn & 0
  ) :
  c_streq(box, cmd, (sbase + 24)) != 0 ? (
    argc < 4 ? (let _w = fx_write(1, (sbase + 120), 13) in 2 + (_w & 0)) :
    let ok0 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let n = rd64le(out + (ok0 & 0), 0) in
    (ok0 == 0 || n <= 0 || n > 32 || argc < 3 + n) ? (let _w = fx_write(1, (sbase + 120), 13) in 2 + (_w & 0)) :
    let _c0 = wr64le(ctx, 0, pe) in
    let _c1 = wr64le(ctx + (_c0 & 0), 8, er) in
    let _c2 = wr64le(ctx + (_c1 & 0), 16, ew) in
    let _c3 = wr64le(ctx + (_c2 & 0), 24, 3) in
    let _c4 = wr64le(ctx + (_c3 & 0), 32, 1) in
    let _c5 = wr64le(ctx + (_c4 & 0), 40, box) in
    let _ci = iterate(parse_ea_step, n, ctx + (_c5 & 0)) in
    rd64le(ctx + (_ci & 0), 32) == 0 ? (let _w = fx_write(1, (sbase + 136), 15) in 2 + (_w & 0)) :
    let m = argc - (3 + n) in
    let mc = m < 32 ? m : 32 in
    let _a0 = wr64le(ctx, 0, box) in
    let _a1 = wr64le(ctx + (_a0 & 0), 8, out) in
    let _a2 = wr64le(ctx + (_a1 & 0), 16, asg) in
    let _a3 = wr64le(ctx + (_a2 & 0), 24, 3 + n) in
    let _a4 = wr64le(ctx + (_a3 & 0), 32, 1) in
    let _ai = iterate(parse_asg_step, mc, ctx + (_a4 & 0)) in
    rd64le(ctx + (_ai & 0), 32) == 0 ? (let _w = fx_write(1, (sbase + 152), 12) in 2 + (_w & 0)) :
    m != n ? (let _w = fx_write(1, (sbase + 184), 13) in 2 + (_w & 0)) :
    let _v0 = wr64le(sc, 0, er) in
    let _v1 = wr64le(sc + (_v0 & 0), 8, ew) in
    let _v2 = wr64le(sc + (_v1 & 0), 16, asg) in
    let _v3 = wr64le(sc + (_v2 & 0), 32, 0) in
    let _vn = iterate(check_neg_step, n, sc + (_v3 & 0)) in
    let _vi = rd64le(sc + (_vn & 0), 32) != 0 ? 0 : iterate(vw_i, n, sc + (_vn & 0)) in
    let rc = rd64le(sc + (_vi & 0), 32) in
    rc == 1 ? (let _w = fx_write(1, (sbase + 168), 14) in 2 + (_w & 0)) :
    rc == 2 ? (let _w = fx_write(1, (sbase + 184), 13) in 2 + (_w & 0)) :
    (let _w = fx_write(1, (sbase + 280), 11) in _w & 0)
  ) :
  c_streq(box, cmd, (sbase + 32)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 120), 13) in 2 + (_w & 0)) :
    let s1 = argv_ptr(box, 2) in
    let s2 = argv_ptr(box, 3) in
    (buf_byte(s1, 0) == 45 || buf_byte(s2, 0) == 45) ? (let _w = fx_write(1, (sbase + 152), 12) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, s1) in
    let base = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, s2) in
    let sz = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 152), 12) in 2 + (_w & 0)) :
    (sz == 0 || u_gt(base, 9007199254740991) != 0 || u_gt(sz - 1, 9007199254740991 - base) != 0) ? (let _w = fx_write(1, (sbase + 200), 26) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 320), 13) in
    let _1 = write_u64(1, box + (_0 & 0), tmp, base) in
    let _2 = fx_write(1, (sbase + 336) + (_1 & 0), 6) in
    let _3 = write_u64(1, box + (_2 & 0), tmp, sz) in
    let _4 = fx_write(1, (sbase + 368) + (_3 & 0), 1) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 40)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 120), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let ix = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let lim = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 152), 12) in 2 + (_w & 0)) :
    (ix < 0 || ix >= lim) ? (let _w = fx_write(1, (sbase + 232), 19) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 344), 12) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, ix) in
    let _2 = fx_write(1, (sbase + 368) + (_1 & 0), 1) in
    _2 & 0
  ) :
  (let _w = fx_write(1, (sbase + 256), 16) in 2 + (_w & 0));
