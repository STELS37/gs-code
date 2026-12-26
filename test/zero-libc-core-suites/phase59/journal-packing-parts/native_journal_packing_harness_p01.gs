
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
effect(mmap) fn str_layout_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 108) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 121) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 117) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_hdr_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 104) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 100) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_offset_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 111) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 102) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 102) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_gap_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 103) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_recover_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 114) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_race_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_fault_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 102) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 117) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 108) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
effect(mmap) fn str_retire_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_fpcache_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 102) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 112) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 99) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 104) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_proof_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 0) in
  _s5 & 0;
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
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 111) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 117) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 114) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 110) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 97) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 108) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 95) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 112) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 97) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 99) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 107) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 105) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 110) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 103) in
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
effect(mmap) fn str_err_brev_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 118) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 10) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_err_bhdr_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 112) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 97) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 99) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 107) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 95) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 104) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 101) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 97) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 100) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 101) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 114) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 10) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 0) in
  _s24 & 0;
effect(mmap) fn str_err_bidx_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 112) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 97) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 99) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 107) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 95) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 105) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 110) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 100) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 101) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 120) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 10) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 0) in
  _s23 & 0;
effect(mmap) fn str_err_gap_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 104) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 115) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 114) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 121) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 103) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 97) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 112) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_err_brec_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 99) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 111) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 118) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 101) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 114) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_err_brace_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 99) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_err_bret_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 116) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 114) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 101) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 10) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_err_bcache_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 98) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 99) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 99) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 104) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 10) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_err_bproof_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 61) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 110) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 118) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 105) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 100) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 95) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 112) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 114) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 111) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 111) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 102) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 95) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 115) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 108) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 111) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 116) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 95) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 114) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 97) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 110) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 103) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 101) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 10) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 0) in
  _s29 & 0;
effect(mmap) fn str_err_unk_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
