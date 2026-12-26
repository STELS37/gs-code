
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
effect(mmap) fn str_abi_check_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 97) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 98) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 105) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 99) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 104) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 101) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 99) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 107) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 0) in
  _s9 & 0;
effect(mmap) fn str_enc_addi_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 97) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 100) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 105) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_enc_lui_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 117) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 105) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_enc_li_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 105) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_enc_sw_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 115) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 119) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_enc_lw_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 108) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 119) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_enc_jal_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 101) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 110) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 99) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 45) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 106) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 97) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 108) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 0) in
  _s7 & 0;
effect(mmap) fn str_verify_frame_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 118) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 101) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 114) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 105) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 102) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 121) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 45) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 102) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 114) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 97) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 109) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 101) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_state_proj_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 97) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 116) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 101) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 45) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 112) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 114) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 111) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 106) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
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
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 109) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 97) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 99) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 104) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 105) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 110) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 101) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 95) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 114) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 105) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 115) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 99) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 118) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 61) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 56) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 47) in
  let _s37 = buf_set_byte(p + (_s36 & 0), 37, 56) in
  let _s38 = buf_set_byte(p + (_s37 & 0), 38, 10) in
  let _s39 = buf_set_byte(p + (_s38 & 0), 39, 0) in
  _s39 & 0;
effect(mmap) fn str_usage_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 85) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 83) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 65) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 71) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 69) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 10) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 79) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 75) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 10) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_ok_sp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 79) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 75) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 32) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_err_parse_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 80) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 65) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 82) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 83) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 69) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 10) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_err_abi_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 65) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 66) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 73) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 10) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 0) in
  _s8 & 0;
effect(mmap) fn str_err_jal_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 95) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 74) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 65) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 76) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 82) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 65) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 78) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 71) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 69) in
  let _s13 = buf_set_byte(p + (_s12 & 0), 13, 10) in
  let _s14 = buf_set_byte(p + (_s13 & 0), 14, 0) in
  _s14 & 0;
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
effect(mmap) fn str_err_sp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 32) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_unk_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 85) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 78) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 75) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 78) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 79) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 87) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 78) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 95) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 67) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 77) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 68) in
  let _s11 = buf_set_byte(p + (_s10 & 0), 11, 10) in
  let _s12 = buf_set_byte(p + (_s11 & 0), 12, 0) in
  _s12 & 0;
effect(mmap) fn str_sp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 32) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn str_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 10) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 0) in
  _s1 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_abi_check_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_enc_addi_init(base + 32 + (_i1 & 0)) in
  let _i3 = str_enc_lui_init(base + 48 + (_i2 & 0)) in
  let _i4 = str_enc_li_init(base + 56 + (_i3 & 0)) in
  let _i5 = str_enc_sw_init(base + 64 + (_i4 & 0)) in
  let _i6 = str_enc_lw_init(base + 72 + (_i5 & 0)) in
  let _i7 = str_enc_jal_init(base + 80 + (_i6 & 0)) in
  let _i8 = str_verify_frame_init(base + 88 + (_i7 & 0)) in
  let _i9 = str_state_proj_init(base + 104 + (_i8 & 0)) in
  let _i10 = str_pass_msg_init(base + 120 + (_i9 & 0)) in
  let _i11 = str_usage_init(base + 160 + (_i10 & 0)) in
  let _i12 = str_ok_init(base + 168 + (_i11 & 0)) in
  let _i13 = str_ok_sp_init(base + 176 + (_i12 & 0)) in
  let _i14 = str_err_parse_init(base + 184 + (_i13 & 0)) in
  let _i15 = str_err_abi_init(base + 200 + (_i14 & 0)) in
  let _i16 = str_err_jal_init(base + 216 + (_i15 & 0)) in
  let _i17 = str_err_args_init(base + 232 + (_i16 & 0)) in
  let _i18 = str_err_sp_init(base + 248 + (_i17 & 0)) in
  let _i19 = str_unk_init(base + 256 + (_i18 & 0)) in
  let _i20 = str_sp_init(base + 272 + (_i19 & 0)) in
  let _i21 = str_nl_init(base + 280 + (_i20 & 0)) in
  _i21 & 0;

fn rv_addi(rd:int, rs1:int, imm12:int) -> int =
  (((imm12 & 4095) << 20) | ((rs1 & 31) << 15) | ((rd & 31) << 7) | 19) & 4294967295;

fn rv_lui(rd:int, imm20:int) -> int =
  (((imm20 & 1048575) << 12) | ((rd & 31) << 7) | 55) & 4294967295;

fn rv_sw(rs2:int, rs1:int, off:int) -> int =
  let imm = off & 4095 in
  ((((imm >> 5) & 127) << 25) | ((rs2 & 31) << 20) | ((rs1 & 31) << 15) | (2 << 12) | ((imm & 31) << 7) | 35) & 4294967295;

fn rv_lw(rd:int, rs1:int, off:int) -> int =
  let imm = off & 4095 in
  ((imm << 20) | ((rs1 & 31) << 15) | (2 << 12) | ((rd & 31) << 7) | 3) & 4294967295;

fn rv_jal_ok(delta:int) -> int =
  (delta >= (0 - 1048576) && delta < 1048576 && (delta & 1) == 0) ? 1 : 0;

fn rv_jal_enc(link:int, delta:int) -> int =
  let v = delta & 2097151 in
  ((((v >> 20) & 1) << 31) | (((v >> 1) & 1023) << 21) | (((v >> 11) & 1) << 20) | (((v >> 12) & 255) << 12) | ((link & 31) << 7) | 111) & 4294967295;

fn floor_div_4096(x:int) -> int =
  x >= 0 ? sext32(x / 4096) : sext32((x - 4095) / 4096);

fn is_nonvol(rd:int) -> int =
  (rd == 8 || rd == 9 || (rd >= 18 && rd <= 27)) ? 1 : 0;

fn sext12(u:int) -> int =
  let v = u & 4095 in
  (v & 2048) != 0 ? (v - 4096) : v;

effect(mmap)
fn vf_step(vf:int, i:int) -> int =
  let err = rd64le(vf, 48) in
  err != 0 ? vf :
  let n = rd64le(vf, 56) in
  i >= n ? vf :
  let w = rd64le(vf + 200, i * 8) & 4294967295 in
  let saw_ret = rd64le(vf, 24) in
  saw_ret != 0 ? (let _0 = wr64le(vf, 48, 2) in vf + (_0 & 0)) :
  let sp_delta = rd64le(vf, 0) in
  let max_frame = rd64le(vf, 8) in
  let init_mask = rd64le(vf, 16) in
  let a0_slot = rd64le(vf, 32) in
  let a0_clob = rd64le(vf, 40) in
  w == 32871 ? (
    sp_delta != 0 ? (let _0 = wr64le(vf, 48, 3) in vf + (_0 & 0)) :
    a0_clob != 0 ? (let _0 = wr64le(vf, 48, 9) in vf + (_0 & 0)) :
    (let _0 = wr64le(vf, 24, 1) in vf + (_0 & 0))
  ) :
  let op = w & 127 in
  let rd = (w >> 7) & 31 in
  let f3 = (w >> 12) & 7 in
  let rs1 = (w >> 15) & 31 in
  let rs2 = (w >> 20) & 31 in
  (op == 19 && f3 == 0) ? (
    let imm = sext12(w >> 20) in
    (rd == 2 && rs1 == 2) ? (
      (imm % 16) != 0 ? (let _0 = wr64le(vf, 48, 4) in vf + (_0 & 0)) :
      let nsp = sp_delta + imm in
      nsp > 0 ? (let _0 = wr64le(vf, 48, 3) in vf + (_0 & 0)) :
      let nm = (0 - nsp) > max_frame ? (0 - nsp) : max_frame in
      let _0 = wr64le(vf, 0, nsp) in
      let _1 = wr64le(vf + (_0 & 0), 8, nm) in
      vf + (_1 & 0)
    ) : (
      is_nonvol(rd) != 0 ? (let _0 = wr64le(vf, 48, 8) in vf + (_0 & 0)) :
      rd == 10 ? (let _0 = wr64le(vf, 40, 1) in vf + (_0 & 0)) : vf
    )
  ) :
  (op == 35 && f3 == 2) ? (
    let immu = (((w >> 25) & 127) << 5) | ((w >> 7) & 31) in
    let off = sext12(immu) in
    rs1 != 2 ? (let _0 = wr64le(vf, 48, 7) in vf + (_0 & 0)) :
    (off < 0 || off >= (0 - sp_delta) || (off & 3) != 0) ? (let _0 = wr64le(vf, 48, 5) in vf + (_0 & 0)) :
    let slot = off / 4 in
    let nm = slot < 32 ? (init_mask | (1 << slot)) : init_mask in
    let _0 = wr64le(vf, 16, nm) in
    let _1 = (rs2 == 10 && a0_clob == 0) ? wr64le(vf + (_0 & 0), 32, slot) : (_0 & 0) in
    vf + (_1 & 0)
  ) :
  (op == 3 && f3 == 2) ? (
    let off = sext12(w >> 20) in
    rs1 != 2 ? (let _0 = wr64le(vf, 48, 7) in vf + (_0 & 0)) :
    (off < 0 || off >= (0 - sp_delta) || (off & 3) != 0) ? (let _0 = wr64le(vf, 48, 5) in vf + (_0 & 0)) :
    let slot = off / 4 in
    (slot >= 32 || ((init_mask >> slot) & 1) == 0) ? (let _0 = wr64le(vf, 48, 6) in vf + (_0 & 0)) :
    is_nonvol(rd) != 0 ? (let _0 = wr64le(vf, 48, 8) in vf + (_0 & 0)) :
    rd == 10 ? (let _0 = wr64le(vf, 40, slot == a0_slot ? 0 : 1) in vf + (_0 & 0)) : vf
  ) :
  (let _0 = wr64le(vf, 48, 7) in vf + (_0 & 0));

fn s2_proj(n:int) -> int =
  n < 2 ? 0 :
  let a0 = n in
  let b0 = n - 1 in
  let c0 = 2 * n - 1 in
  let a1 = (a0 % 2) == 0 ? (a0 / 2) : a0 in
  let b1 = (a0 % 2) == 0 ? b0 : (b0 / 2) in
  let a2 = (a1 % 3) == 0 ? (a1 / 3) : a1 in
  let b2 = (a1 % 3) == 0 ? b1 : ((b1 % 3) == 0 ? (b1 / 3) : b1) in
  let c2 = ((a1 % 3) == 0 || (b1 % 3) == 0) ? c0 : (c0 / 3) in
  a2 * b2 * c2;

fn state_proj(kind:int, n:int) -> int =
  kind == 0 ? (n == 0 ? 0 : (3 * n * (n - 1)) / 2) :
  kind == 1 ? (3 * n) :
  kind == 2 ? (n == 0 ? 0 : n * (n - 1)) :
  kind == 3 ? (
    n < 3 ? 0 :
    let a0 = n in
    let b0 = n - 1 in
    let c0 = n - 2 in
    let a1 = (a0 % 2) == 0 ? (a0 / 2) : a0 in
    let b1 = (a0 % 2) == 0 ? b0 : ((b0 % 2) == 0 ? (b0 / 2) : b0) in
    let c1 = ((a0 % 2) == 0 || (b0 % 2) == 0) ? c0 : (c0 / 2) in
    let a2 = (a1 % 3) == 0 ? (a1 / 3) : a1 in
    let b2 = (a1 % 3) == 0 ? b1 : ((b1 % 3) == 0 ? (b1 / 3) : b1) in
    let c2 = ((a1 % 3) == 0 || (b1 % 3) == 0) ? c1 : (c1 / 3) in
    a2 * b2 * c2
  ) :
  kind == 4 ? s2_proj(n) :
  kind == 5 ? (6 * s2_proj(n)) :
  kind == 6 ? (2 * s2_proj(n)) : 0;

effect(mmap)
fn parse_words_step(ctx:int, i:int) -> int =
  let ok = rd64le(ctx, 24) in
  ok == 0 ? ctx :
  let n = rd64le(ctx, 16) in
  i >= n ? ctx :
  let box = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let words = rd64le(ctx, 32) in
  let r = parse_i64_auto(box, out, argv_ptr(box, 3 + i)) in
  r == 0 ? (let _0 = wr64le(ctx, 24, 0) in ctx + (_0 & 0)) :
  (let _0 = wr64le(words, i * 8, rd64le(out, 0) & 4294967295) in ctx + (_0 & 0));

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let ctx = sbase + 4300 in
  let vf = sbase + 4400 in
  let words = vf + 200 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 160), 6) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 120), 39) in _w & 0) :
  (c_streq(box, cmd, (sbase + 16)) != 0 && argc == 6) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let tid = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let na = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_auto(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let rr = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_auto(box + (ok3 & 0), out, argv_ptr(box, 5)) in
    let sa = rd64le(out + (ok4 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? (let _w = fx_write(1, (sbase + 184), 10) in 1 + (_w & 0)) :
    (tid == 1 && na == 8 && rr == 10 && sa == 16) ? (let _w = fx_write(1, (sbase + 168), 3) in _w & 0) :
    (let _w = fx_write(1, (sbase + 200), 8) in 1 + (_w & 0))
  ) :
  (c_streq(box, cmd, (sbase + 32)) != 0 && argc == 5) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let rd = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let rs1 = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_auto(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let imm = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? 1 :
    let _0 = write_hex32(1, tmp, rv_addi(rd, rs1, imm)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (c_streq(box, cmd, (sbase + 48)) != 0 && argc == 4) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let rd = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let imm = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? 1 :
    let _0 = write_hex32(1, tmp, rv_lui(rd, imm)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (c_streq(box, cmd, (sbase + 56)) != 0 && argc == 4) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let rd = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let val = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? 1 :
    let v = sext32(val) in
    let hi = floor_div_4096(v + 2048) in
    let lo = sext32(v - hi * 4096) in
    let _0 = write_i64(1, box, tmp, hi) in
    let _1 = fx_write(1, (sbase + 272) + (_0 & 0), 1) in
    let _2 = write_i64(1, box + (_1 & 0), tmp, lo) in
    let _3 = fx_write(1, (sbase + 272) + (_2 & 0), 1) in
    let _4 = hi == 0 ? write_hex32(1, tmp + (_3 & 0), rv_addi(rd, 0, lo)) : (
      let _a = write_hex32(1, tmp + (_3 & 0), rv_lui(rd, hi)) in
      lo == 0 ? (_a & 0) : (let _b = fx_write(1, (sbase + 272) + (_a & 0), 1) in write_hex32(1, tmp + (_b & 0), rv_addi(rd, rd, lo)))
    ) in
    let _5 = fx_write(1, (sbase + 280) + (_4 & 0), 1) in
    _5 & 0
  ) :
  (c_streq(box, cmd, (sbase + 64)) != 0 && argc == 5) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let rs2 = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let rs1 = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_auto(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let off = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? 1 :
    let _0 = write_hex32(1, tmp, rv_sw(rs2, rs1, off)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (c_streq(box, cmd, (sbase + 72)) != 0 && argc == 5) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let rd = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let rs1 = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_auto(box + (ok2 & 0), out, argv_ptr(box, 4)) in
    let off = rd64le(out + (ok3 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0) ? 1 :
    let _0 = write_hex32(1, tmp, rv_lw(rd, rs1, off)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (c_streq(box, cmd, (sbase + 80)) != 0 && argc == 4) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let lnk = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let delta = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0) ? 1 :
    rv_jal_ok(delta) == 0 ? (let _w = fx_write(1, (sbase + 216), 14) in 1 + (_w & 0)) :
    let _0 = write_hex32(1, tmp, rv_jal_enc(lnk, delta)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (c_streq(box, cmd, (sbase + 88)) != 0 && argc >= 3) ? (
    let ok0 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let n = rd64le(out + (ok0 & 0), 0) in
    (ok0 == 0 || n < 0 || n > 64 || argc != 3 + n) ? (let _w = fx_write(1, (sbase + 232), 9) in 1 + (_w & 0)) :
    let _c0 = wr64le(ctx, 0, box) in
    let _c1 = wr64le(ctx + (_c0 & 0), 8, out) in
    let _c2 = wr64le(ctx + (_c1 & 0), 16, n) in
    let _c3 = wr64le(ctx + (_c2 & 0), 24, 1) in
    let _c4 = wr64le(ctx + (_c3 & 0), 32, words) in
    let _ci = iterate(parse_words_step, n, ctx + (_c4 & 0)) in
    rd64le(ctx + (_ci & 0), 24) == 0 ? 1 :
    n <= 0 ? (let _0 = fx_write(1, (sbase + 248), 4) in let _1 = write_u64(1, box + (_0 & 0), tmp, 1) in let _2 = fx_write(1, (sbase + 280) + (_1 & 0), 1) in 1 + (_2 & 0)) :
    let _v0 = wr64le(vf, 0, 0) in
    let _v1 = wr64le(vf + (_v0 & 0), 8, 0) in
    let _v2 = wr64le(vf + (_v1 & 0), 16, 0) in
    let _v3 = wr64le(vf + (_v2 & 0), 24, 0) in
    let _v4 = wr64le(vf + (_v3 & 0), 32, 0 - 1) in
    let _v5 = wr64le(vf + (_v4 & 0), 40, 0) in
    let _v6 = wr64le(vf + (_v5 & 0), 48, 0) in
    let _v7 = wr64le(vf + (_v6 & 0), 56, n) in
    let _vi = iterate(vf_step, n, vf + (_v7 & 0)) in
    let rc0 = rd64le(vf + (_vi & 0), 48) in
    let rc = (rc0 == 0 && rd64le(vf, 24) == 0) ? 1 : rc0 in
    rc == 0 ? (
      let _0 = fx_write(1, (sbase + 176), 3) in
      let _1 = write_u64(1, box + (_0 & 0), tmp, rd64le(vf, 8)) in
      let _2 = fx_write(1, (sbase + 280) + (_1 & 0), 1) in
      _2 & 0
    ) : (
      let _0 = fx_write(1, (sbase + 248), 4) in
      let _1 = write_u64(1, box + (_0 & 0), tmp, rc) in
      let _2 = fx_write(1, (sbase + 280) + (_1 & 0), 1) in
      1 + (_2 & 0)
    )
  ) :
  (c_streq(box, cmd, (sbase + 104)) != 0 && argc == 4) ? (
    let ok1 = parse_i64_auto(box, out, argv_ptr(box, 2)) in
    let kind = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_auto(box + (ok1 & 0), out, argv_ptr(box, 3)) in
    let n = rd64le(out + (ok2 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || kind < 0 || kind > 6 || n < 0) ? 1 :
    let _0 = write_u64(1, box, tmp, state_proj(kind, n)) in
    let _1 = fx_write(1, (sbase + 280) + (_0 & 0), 1) in
    _1 & 0
  ) :
  (let _w = fx_write(1, (sbase + 256), 12) in 2 + (_w & 0));
