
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
effect(mmap) fn str_l_ent_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 114) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 115) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_l_anc_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 112) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 99) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 107) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 65) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 99) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 104) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 111) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 114) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_l_tail_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_l_pf_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 112) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 104) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 121) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 99) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 97) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 108) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 70) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 105) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 108) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_l_tb_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 98) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 66) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 121) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 116) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 101) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 115) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 61) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 55) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 57) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 50) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 10) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_h_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 109) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 105) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 99) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 61) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 71) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 83) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 74) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 80) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 65) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 67) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 75) in
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 0) in
  _s21 & 0;
effect(mmap) fn str_h_st_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_h_cnt_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 117) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 110) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_o_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 97) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 108) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 49) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 32) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 102) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 102) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 115) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 101) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 116) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 61) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 0) in
  _s15 & 0;
effect(mmap) fn str_g_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 105) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 103) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 117) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 111) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 117) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 115) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 49) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 10) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_rec_mix_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 109) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 105) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 120) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 100) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_rec_rec_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 99) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 111) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 118) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_rec_end_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 116) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 97) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 103) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 110) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 103) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 48) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 10) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 0) in
  _s11 & 0;
effect(mmap) fn str_race_acc_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 101) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 112) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 116) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 100) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 49) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 32) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 99) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 111) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 110) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 102) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 108) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 105) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 99) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 116) in
  let _s19 = buf_set_byte(p + (_s18 & 0), 19, 61) in
  let _s20 = buf_set_byte(p + (_s19 & 0), 20, 0) in
  _s20 & 0;
effect(mmap) fn str_race_ent_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 110) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 114) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 115) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 61) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_f_err_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 109) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 99) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 105) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 110) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 69) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 114) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 114) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 111) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 114) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 61) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 0) in
  _s16 & 0;
effect(mmap) fn str_f_rev_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 99) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 109) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 109) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 116) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 116) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 101) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 82) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 118) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 61) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
effect(mmap) fn str_ret_rem_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 109) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 118) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_ret_kf_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 107) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 70) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 114) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 111) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 109) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 61) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_ret_kt_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 107) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 116) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 84) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 104) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 117) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 103) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 104) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 61) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 0) in
  _s13 & 0;
effect(mmap) fn str_fp_r_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 114) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 117) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 61) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_fp_h_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 104) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 115) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 104) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 101) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 61) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_fp_s_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 115) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 122) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 61) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_pr_pre_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 112) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 114) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 111) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 86) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 97) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 108) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 105) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 100) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 61) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 49) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 32) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 115) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 108) in
  let _s15 = buf_set_byte(p + (_s14 & 0), 15, 111) in
  let _s16 = buf_set_byte(p + (_s15 & 0), 16, 116) in
  let _s17 = buf_set_byte(p + (_s16 & 0), 17, 61) in
  let _s18 = buf_set_byte(p + (_s17 & 0), 18, 0) in
  _s18 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_layout_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_hdr_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_offset_init(base + 32 + (_i2 & 0)) in
  let _i4 = str_gap_init(base + 40 + (_i3 & 0)) in
  let _i5 = str_recover_init(base + 48 + (_i4 & 0)) in
  let _i6 = str_race_init(base + 56 + (_i5 & 0)) in
  let _i7 = str_fault_init(base + 64 + (_i6 & 0)) in
  let _i8 = str_retire_init(base + 72 + (_i7 & 0)) in
  let _i9 = str_fpcache_init(base + 80 + (_i8 & 0)) in
  let _i10 = str_proof_init(base + 88 + (_i9 & 0)) in
  let _i11 = str_pass_msg_init(base + 96 + (_i10 & 0)) in
  let _i12 = str_err_miss_init(base + 144 + (_i11 & 0)) in
  let _i13 = str_err_bargs_init(base + 168 + (_i12 & 0)) in
  let _i14 = str_err_bint_init(base + 184 + (_i13 & 0)) in
  let _i15 = str_err_brev_init(base + 200 + (_i14 & 0)) in
  let _i16 = str_err_bhdr_init(base + 216 + (_i15 & 0)) in
  let _i17 = str_err_bidx_init(base + 248 + (_i16 & 0)) in
  let _i18 = str_err_gap_init(base + 272 + (_i17 & 0)) in
  let _i19 = str_err_brec_init(base + 296 + (_i18 & 0)) in
  let _i20 = str_err_brace_init(base + 320 + (_i19 & 0)) in
  let _i21 = str_err_bret_init(base + 336 + (_i20 & 0)) in
  let _i22 = str_err_bcache_init(base + 352 + (_i21 & 0)) in
  let _i23 = str_err_bproof_init(base + 368 + (_i22 & 0)) in
  let _i24 = str_err_unk_init(base + 400 + (_i23 & 0)) in
  let _i25 = str_l_ent_init(base + 424 + (_i24 & 0)) in
  let _i26 = str_l_anc_init(base + 440 + (_i25 & 0)) in
  let _i27 = str_l_tail_init(base + 456 + (_i26 & 0)) in
  let _i28 = str_l_pf_init(base + 464 + (_i27 & 0)) in
  let _i29 = str_l_tb_init(base + 480 + (_i28 & 0)) in
  let _i30 = str_h_pre_init(base + 504 + (_i29 & 0)) in
  let _i31 = str_h_st_init(base + 528 + (_i30 & 0)) in
  let _i32 = str_h_cnt_init(base + 536 + (_i31 & 0)) in
  let _i33 = str_o_pre_init(base + 544 + (_i32 & 0)) in
  let _i34 = str_g_ok_init(base + 560 + (_i33 & 0)) in
  let _i35 = str_rec_mix_init(base + 576 + (_i34 & 0)) in
  let _i36 = str_rec_rec_init(base + 584 + (_i35 & 0)) in
  let _i37 = str_rec_end_init(base + 600 + (_i36 & 0)) in
  let _i38 = str_race_acc_init(base + 616 + (_i37 & 0)) in
  let _i39 = str_race_ent_init(base + 640 + (_i38 & 0)) in
  let _i40 = str_f_err_init(base + 656 + (_i39 & 0)) in
  let _i41 = str_f_rev_init(base + 680 + (_i40 & 0)) in
  let _i42 = str_ret_rem_init(base + 696 + (_i41 & 0)) in
  let _i43 = str_ret_kf_init(base + 712 + (_i42 & 0)) in
  let _i44 = str_ret_kt_init(base + 728 + (_i43 & 0)) in
  let _i45 = str_fp_r_init(base + 744 + (_i44 & 0)) in
  let _i46 = str_fp_h_init(base + 752 + (_i45 & 0)) in
  let _i47 = str_fp_s_init(base + 768 + (_i46 & 0)) in
  let _i48 = str_pr_pre_init(base + 776 + (_i47 & 0)) in
  let _i49 = str_nl_init(base + 800 + (_i48 & 0)) in
  _i49 & 0;

effect(mmap, write)
fn run_main(mem:int) -> int =
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 144), 16) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 96), 41) in _w & 0) :
  c_streq(box, cmd, (sbase + 16)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    let rev = rd64le(out, 0) in
    rev < 0 ? (let _w = fx_write(1, (sbase + 200), 12) in 2 + (_w & 0)) :
    let anc = rev / 32 in
    let tail = rev % 32 in
    let _0 = fx_write(1, (sbase + 424), 8) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, rev + 1) in
    let _2 = fx_write(1, (sbase + 440) + (_1 & 0), 13) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, anc) in
    let _4 = fx_write(1, (sbase + 456) + (_3 & 0), 6) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, tail) in
    let _6 = fx_write(1, (sbase + 464) + (_5 & 0), 15) in
    let _7 = write_i64(1, box + (_6 & 0), tmp, 1 + anc + tail) in
    let _8 = fx_write(1, (sbase + 480) + (_7 & 0), 16) in
    _8 & 0
  ) :
  c_streq(box, cmd, (sbase + 24)) != 0 ? (
    argc != 6 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let mv = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let st = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let cnt = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let res = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    ((mv != 1 && mv != 2) || cnt != 32 || st < 1 || ((st - 1) % cnt) != 0 || res != 0) ? (let _w = fx_write(1, (sbase + 216), 24) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 504), 21) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, mv) in
    let _2 = fx_write(1, (sbase + 528) + (_1 & 0), 7) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, st) in
    let _4 = fx_write(1, (sbase + 536) + (_3 & 0), 7) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, cnt) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 32)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let off = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let dlen = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (off < 792 || off > dlen) ? (let _w = fx_write(1, (sbase + 248), 23) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 544), 15) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, off) in
    let _2 = fx_write(1, (sbase + 800) + (_1 & 0), 1) in
    _2 & 0
  ) :
  c_streq(box, cmd, (sbase + 40)) != 0 ? (
    argc != 3 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok = parse_i64_box(box, out, argv_ptr(box, 2)) in
    ok == 0 ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    rd64le(out, 0) != 0 ? (let _w = fx_write(1, (sbase + 272), 16) in 2 + (_w & 0)) :
    (let _w = fx_write(1, (sbase + 560), 13) in _w & 0)
  ) :
  c_streq(box, cmd, (sbase + 48)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let split = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    let anc = rev / 32 in
    let pf = 1 + anc + (rev % 32) in
    (rev < 0 || split < 0 || split > anc * 32) ? (let _w = fx_write(1, (sbase + 296), 16) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 576), 6) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, pf + split) in
    let _2 = fx_write(1, (sbase + 584) + (_1 & 0), 11) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, pf) in
    let _4 = fx_write(1, (sbase + 600) + (_3 & 0), 11) in
    _4 & 0
  ) :
  c_streq(box, cmd, (sbase + 56)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let w = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let rev = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (w < 1 || rev < 0) ? (let _w = fx_write(1, (sbase + 320), 13) in 2 + (_w & 0)) :
    let nr = rev + 1 in
    let npf = 1 + (nr / 32) + (nr % 32) in
    let _0 = fx_write(1, (sbase + 616), 20) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, w - 1) in
    let _2 = fx_write(1, (sbase + 640) + (_1 & 0), 9) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, nr + 1) in
    let _4 = fx_write(1, (sbase + 464) + (_3 & 0), 15) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, npf) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 64)) != 0 ? (
    argc != 4 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let bad = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    rev < 0 ? (let _w = fx_write(1, (sbase + 200), 12) in 2 + (_w & 0)) :
    let cerr = bad != 0 ? 1 : 0 in
    let pf = bad != 0 ? (rev + 1) : (1 + (rev / 32) + (rev % 32)) in
    let _0 = fx_write(1, (sbase + 656), 16) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, cerr) in
    let _2 = fx_write(1, (sbase + 680) + (_1 & 0), 14) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, rev) in
    let _4 = fx_write(1, (sbase + 464) + (_3 & 0), 15) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, pf) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 72)) != 0 ? (
    argc != 5 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let rev = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let anc = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let done = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (rev < 1 || anc < 1 || anc > rev) ? (let _w = fx_write(1, (sbase + 336), 15) in 2 + (_w & 0)) :
    let rem = done != 0 ? 0 : (anc - 1) in
    let _0 = fx_write(1, (sbase + 696), 8) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, rem) in
    let _2 = fx_write(1, (sbase + 712) + (_1 & 0), 10) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, anc) in
    let _4 = fx_write(1, (sbase + 728) + (_3 & 0), 13) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, rev) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 80)) != 0 ? (
    argc != 6 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let pf = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let cap = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let warm = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let mut0 = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (pf < 1 || cap < 1) ? (let _w = fx_write(1, (sbase + 352), 14) in 2 + (_w & 0)) :
    let eff_sz = pf < cap ? pf : cap in
    let mut = mut0 > pf ? pf : mut0 in
    let reused = warm == 0 ? 0 :
                 mut != 0 ? ((pf - mut) < eff_sz ? (pf - mut) : eff_sz) :
                 (pf <= cap ? pf : 0) in
    let hashed = pf - reused in
    let _0 = fx_write(1, (sbase + 744), 7) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, reused) in
    let _2 = fx_write(1, (sbase + 752) + (_1 & 0), 8) in
    let _3 = write_i64(1, box + (_2 & 0), tmp, hashed) in
    let _4 = fx_write(1, (sbase + 768) + (_3 & 0), 6) in
    let _5 = write_i64(1, box + (_4 & 0), tmp, eff_sz) in
    let _6 = fx_write(1, (sbase + 800) + (_5 & 0), 1) in
    _6 & 0
  ) :
  c_streq(box, cmd, (sbase + 88)) != 0 ? (
    argc != 5 ? (let _w = fx_write(1, (sbase + 168), 13) in 2 + (_w & 0)) :
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let fr = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let th = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let sl = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? (let _w = fx_write(1, (sbase + 184), 12) in 2 + (_w & 0)) :
    (fr < 0 || th < fr || sl <= fr || sl > th) ? (let _w = fx_write(1, (sbase + 368), 29) in 2 + (_w & 0)) :
    let _0 = fx_write(1, (sbase + 776), 18) in
    let _1 = write_i64(1, box + (_0 & 0), tmp, sl) in
    let _2 = fx_write(1, (sbase + 800) + (_1 & 0), 1) in
    _2 & 0
  ) :
  (let _w = fx_write(1, (sbase + 400), 16) in 2 + (_w & 0));


effect(mmap, write)
fn main() -> int = run_main(sys_mmap_rw(65536));
