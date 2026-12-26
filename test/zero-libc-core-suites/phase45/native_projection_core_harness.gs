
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
effect(mmap) fn str_step_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 115) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 116) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 112) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
effect(mmap) fn str_check_decl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 99) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 104) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 101) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 99) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 107) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 45) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 100) in
  let _s7 = buf_set_byte(p + (_s6 & 0), 7, 101) in
  let _s8 = buf_set_byte(p + (_s7 & 0), 8, 99) in
  let _s9 = buf_set_byte(p + (_s8 & 0), 9, 108) in
  let _s10 = buf_set_byte(p + (_s9 & 0), 10, 0) in
  _s10 & 0;
effect(mmap) fn str_topo_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 116) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 111) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 112) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 111) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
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
  let _s21 = buf_set_byte(p + (_s20 & 0), 21, 112) in
  let _s22 = buf_set_byte(p + (_s21 & 0), 22, 114) in
  let _s23 = buf_set_byte(p + (_s22 & 0), 23, 111) in
  let _s24 = buf_set_byte(p + (_s23 & 0), 24, 106) in
  let _s25 = buf_set_byte(p + (_s24 & 0), 25, 101) in
  let _s26 = buf_set_byte(p + (_s25 & 0), 26, 99) in
  let _s27 = buf_set_byte(p + (_s26 & 0), 27, 116) in
  let _s28 = buf_set_byte(p + (_s27 & 0), 28, 105) in
  let _s29 = buf_set_byte(p + (_s28 & 0), 29, 111) in
  let _s30 = buf_set_byte(p + (_s29 & 0), 30, 110) in
  let _s31 = buf_set_byte(p + (_s30 & 0), 31, 61) in
  let _s32 = buf_set_byte(p + (_s31 & 0), 32, 56) in
  let _s33 = buf_set_byte(p + (_s32 & 0), 33, 47) in
  let _s34 = buf_set_byte(p + (_s33 & 0), 34, 56) in
  let _s35 = buf_set_byte(p + (_s34 & 0), 35, 10) in
  let _s36 = buf_set_byte(p + (_s35 & 0), 36, 0) in
  _s36 & 0;
effect(mmap) fn str_usage_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 85) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 83) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 65) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 71) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 69) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 10) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_err_8_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 32) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 56) in
  let _s5 = buf_set_byte(p + (_s4 & 0), 5, 10) in
  let _s6 = buf_set_byte(p + (_s5 & 0), 6, 0) in
  _s6 & 0;
effect(mmap) fn str_err_sp_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 69) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 82) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 82) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 32) in
  let _s4 = buf_set_byte(p + (_s3 & 0), 4, 0) in
  _s4 & 0;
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
effect(mmap) fn str_ok_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 79) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 75) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 10) in
  let _s3 = buf_set_byte(p + (_s2 & 0), 3, 0) in
  _s3 & 0;
effect(mmap) fn str_ok_no_nl_init(p:int) -> int =
  let _s0 = buf_set_byte(p, 0, 79) in
  let _s1 = buf_set_byte(p + (_s0 & 0), 1, 75) in
  let _s2 = buf_set_byte(p + (_s1 & 0), 2, 0) in
  _s2 & 0;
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
  let _i1 = str_step_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_check_decl_init(base + 24 + (_i1 & 0)) in
  let _i3 = str_topo_init(base + 40 + (_i2 & 0)) in
  let _i4 = str_pass_msg_init(base + 48 + (_i3 & 0)) in
  let _i5 = str_usage_init(base + 88 + (_i4 & 0)) in
  let _i6 = str_err_8_init(base + 96 + (_i5 & 0)) in
  let _i7 = str_err_sp_init(base + 104 + (_i6 & 0)) in
  let _i8 = str_err_args_init(base + 112 + (_i7 & 0)) in
  let _i9 = str_ok_init(base + 128 + (_i8 & 0)) in
  let _i10 = str_ok_no_nl_init(base + 136 + (_i9 & 0)) in
  let _i11 = str_unk_init(base + 144 + (_i10 & 0)) in
  let _i12 = str_sp_init(base + 160 + (_i11 & 0)) in
  let _i13 = str_nl_init(base + 168 + (_i12 & 0)) in
  _i13 & 0;

// ProjState @ 4400: 0:x, 8:y, 16:f, 24..80: v[0..7]
effect(mmap)
fn eval_view(ps:int, id:int) -> int =
  id == 0 ? 42 :
  id == 1 ? (rd64le(ps, 0) + 1) :
  id == 2 ? (rd64le(ps, 0) > 0 ? 1 : 0) :
  id == 3 ? (rd64le(ps, 0) * 2) :
  id == 4 ? (rd64le(ps, 8) * 3) :
  id == 5 ? rd64le(ps, 24 + 2 * 8) :
  id == 6 ? (rd64le(ps, 24 + 1 * 8) + rd64le(ps, 24 + 3 * 8)) :
  id == 7 ? (rd64le(ps, 24 + 6 * 8) * 2) : 0;

// step ctx @ 4500: 0:dirty, 8:changed, 16:ev, 24:re
effect(mmap)
fn pstep_i(ps:int, i:int) -> int =
  let sc = ps + 100 in
  let dirty = rd64le(sc, 0) in
  ((dirty >> i) & 1) == 0 ? (let _0 = wr64le(sc, 24, rd64le(sc, 24) + 1) in ps + (_0 & 0)) :
  let oldv = rd64le(ps, 24 + i * 8) in
  let newv = eval_view(ps, i) in
  let _0 = wr64le(sc, 16, rd64le(sc, 16) + 1) in
  newv == oldv ? (ps + (_0 & 0)) :
  let _1 = wr64le(ps + (_0 & 0), 24 + i * 8, newv) in
  let _2 = wr64le(sc + (_1 & 0), 8, rd64le(sc, 8) | (1 << i)) in
  let prop = (i == 1 || i == 3) ? 64 : (i == 2 ? 32 : (i == 6 ? 128 : 0)) in
  let _3 = wr64le(sc + (_2 & 0), 0, dirty | prop) in
  ps + (_3 & 0);

// topo ctx @ 4600: 0:n, 8:deps(16*8), 136:indeg(16*8), 264:used(16*8), 392:order(16*8), 520:pick, 528:rc
effect(mmap)
fn topo_init_j(tc:int, j:int) -> int =
  let n = rd64le(tc, 0) in
  j >= n ? tc :
  let i = rd64le(tc, 536) in
  let d = rd64le(tc, 8 + i * 8) in
  ((d >> j) & 1) != 0 ? (let _0 = wr64le(tc, 136 + i * 8, rd64le(tc, 136 + i * 8) + 1) in tc + (_0 & 0)) : tc;

effect(mmap)
fn topo_init_i(tc:int, i:int) -> int =
  let _0 = wr64le(tc, 136 + i * 8, 0) in
  let _1 = wr64le(tc + (_0 & 0), 264 + i * 8, 0) in
  let _2 = wr64le(tc + (_1 & 0), 536, i) in
  iterate(topo_init_j, rd64le(tc, 0), tc + (_2 & 0));

effect(mmap)
fn topo_pick_j(tc:int, j:int) -> int =
  rd64le(tc, 520) >= 0 ? tc :
  (rd64le(tc, 264 + j * 8) == 0 && rd64le(tc, 136 + j * 8) == 0) ? (let _0 = wr64le(tc, 520, j) in tc + (_0 & 0)) : tc;

effect(mmap)
fn topo_dec_j(tc:int, j:int) -> int =
  let pick = rd64le(tc, 520) in
  (rd64le(tc, 264 + j * 8) == 0 && ((rd64le(tc, 8 + j * 8) >> pick) & 1) != 0) ?
    (let _0 = wr64le(tc, 136 + j * 8, rd64le(tc, 136 + j * 8) - 1) in tc + (_0 & 0)) : tc;

effect(mmap)
fn topo_step(tc:int, step:int) -> int =
  rd64le(tc, 528) != 0 ? tc :
  let n = rd64le(tc, 0) in
  let _0 = wr64le(tc, 520, 0 - 1) in
  let _1 = iterate(topo_pick_j, n, tc + (_0 & 0)) in
  let pick = rd64le(tc + (_1 & 0), 520) in
  pick < 0 ? (let _e = wr64le(tc, 528, 3) in tc + (_e & 0)) :
  let _2 = wr64le(tc, 264 + pick * 8, 1) in
  let _3 = wr64le(tc + (_2 & 0), 392 + step * 8, pick) in
  iterate(topo_dec_j, n, tc + (_3 & 0));

effect(mmap)
fn parse_deps_step(ctx:int, i:int) -> int =
  rd64le(ctx, 24) == 0 ? ctx :
  let box = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let deps = rd64le(ctx, 16) in
  let r = parse_i64_box(box, out, argv_ptr(box, 3 + i)) in
  r == 0 ? (let _0 = wr64le(ctx, 24, 0) in ctx + (_0 & 0)) :
  (let _0 = wr64le(deps, i * 8, rd64le(out, 0) & 4294967295) in ctx + (_0 & 0));

effect(mmap, write)
fn print_v_step(pv:int, i:int) -> int =
  let _0 = fx_write(1, rd64le(pv, 24), 1) in
  let _1 = write_i64(1, rd64le(pv, 8) + (_0 & 0), rd64le(pv, 16), rd64le(rd64le(pv, 0), i * 8)) in
  pv + (_1 & 0);

effect(mmap, write)
fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 4096 in
  let tmp = sbase + 4160 in
  let out = sbase + 4224 in
  let ctx = sbase + 4300 in
  let ps = sbase + 4400 in
  let tc = sbase + 4600 in
  let pv = sbase + 5200 in
  let argc = count_argc(box) in
  argc < 2 ? (let _w = fx_write(1, (sbase + 88), 6) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, (sbase + 0)) != 0 ? (let _w = fx_write(1, (sbase + 48), 36) in _w & 0) :
  (c_streq(box, cmd, (sbase + 16)) != 0 && argc == 11) ? (
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in let x = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in let y = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in let f = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in let hx = rd64le(out + (ok4 & 0), 0) in
    let ok5 = parse_i64_box(box + (ok4 & 0), out, argv_ptr(box, 6)) in let nx = rd64le(out + (ok5 & 0), 0) in
    let ok6 = parse_i64_box(box + (ok5 & 0), out, argv_ptr(box, 7)) in let hy = rd64le(out + (ok6 & 0), 0) in
    let ok7 = parse_i64_box(box + (ok6 & 0), out, argv_ptr(box, 8)) in let ny = rd64le(out + (ok7 & 0), 0) in
    let ok8 = parse_i64_box(box + (ok7 & 0), out, argv_ptr(box, 9)) in let hf = rd64le(out + (ok8 & 0), 0) in
    let ok9 = parse_i64_box(box + (ok8 & 0), out, argv_ptr(box, 10)) in let nf = rd64le(out + (ok9 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0 || ok5 == 0 || ok6 == 0 || ok7 == 0 || ok8 == 0 || ok9 == 0) ? (let _w = fx_write(1, (sbase + 96), 6) in 1 + (_w & 0)) :
    let _p0 = wr64le(ps, 0, x) in
    let _p1 = wr64le(ps + (_p0 & 0), 8, y) in
    let _p2 = wr64le(ps + (_p1 & 0), 16, f) in
    let _v0 = wr64le(ps + (_p2 & 0), 24, 42) in
    let _v1 = wr64le(ps + (_v0 & 0), 32, x + 1) in
    let _v2 = wr64le(ps + (_v1 & 0), 40, x > 0 ? 1 : 0) in
    let _v3 = wr64le(ps + (_v2 & 0), 48, x * 2) in
    let _v4 = wr64le(ps + (_v3 & 0), 56, y * 3) in
    let _v5 = wr64le(ps + (_v4 & 0), 64, x > 0 ? 1 : 0) in
    let _v6 = wr64le(ps + (_v5 & 0), 72, (x + 1) + (x * 2)) in
    let _v7 = wr64le(ps + (_v6 & 0), 80, ((x + 1) + (x * 2)) * 2) in
    let dx = (hx != 0 && nx != x) ? 1 : 0 in
    let dy = (hy != 0 && ny != y) ? 1 : 0 in
    let _u0 = hx != 0 ? wr64le(ps + (_v7 & 0), 0, nx) : (_v7 & 0) in
    let _u1 = hy != 0 ? wr64le(ps + (_u0 & 0), 8, ny) : (_u0 & 0) in
    let _u2 = hf != 0 ? wr64le(ps + (_u1 & 0), 16, nf) : (_u1 & 0) in
    let sc = ps + 100 in
    let _s0 = wr64le(sc + (_u2 & 0), 0, (dx != 0 ? 14 : 0) | (dy != 0 ? 16 : 0)) in
    let _s1 = wr64le(sc + (_s0 & 0), 8, 0) in
    let _s2 = wr64le(sc + (_s1 & 0), 16, 0) in
    let _s3 = wr64le(sc + (_s2 & 0), 24, 0) in
    let _si2 = iterate(pstep_i, 8, ps + (_s3 & 0)) in
    let _w0 = write_u64(1, box + (_si2 & 0), tmp, rd64le(sc, 16)) in
    let _w1 = fx_write(1, (sbase + 160) + (_w0 & 0), 1) in
    let _w2 = write_u64(1, box + (_w1 & 0), tmp, rd64le(sc, 24)) in
    let _w3 = fx_write(1, (sbase + 160) + (_w2 & 0), 1) in
    let _w4 = write_u64(1, box + (_w3 & 0), tmp, rd64le(sc, 8)) in
    let _pv0 = wr64le(pv + (_w4 & 0), 0, ps + 24) in
    let _pv1 = wr64le(pv + (_pv0 & 0), 8, box) in
    let _pv2 = wr64le(pv + (_pv1 & 0), 16, tmp) in
    let _pv3 = wr64le(pv + (_pv2 & 0), 24, (sbase + 160)) in
    let _pvi = iterate(print_v_step, 8, pv + (_pv3 & 0)) in
    let _wn = fx_write(1, (sbase + 168) + (_pvi & 0), 1) in
    _wn & 0
  ) :
  (c_streq(box, cmd, (sbase + 24)) != 0 && argc == 8) ? (
    let ok1 = parse_i64_box(box, out, argv_ptr(box, 2)) in let dt = rd64le(out + (ok1 & 0), 0) in
    let ok2 = parse_i64_box(box + (ok1 & 0), out, argv_ptr(box, 3)) in let et = rd64le(out + (ok2 & 0), 0) in
    let ok3 = parse_i64_box(box + (ok2 & 0), out, argv_ptr(box, 4)) in let ref = rd64le(out + (ok3 & 0), 0) in
    let ok4 = parse_i64_box(box + (ok3 & 0), out, argv_ptr(box, 5)) in let dup = rd64le(out + (ok4 & 0), 0) in
    let ok5 = parse_i64_box(box + (ok4 & 0), out, argv_ptr(box, 6)) in let ann = rd64le(out + (ok5 & 0), 0) in
    let ok6 = parse_i64_box(box + (ok5 & 0), out, argv_ptr(box, 7)) in let own = rd64le(out + (ok6 & 0), 0) in
    (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0 || ok5 == 0 || ok6 == 0) ? 1 :
    let rc = own == 0 ? 9 : dup != 0 ? 4 : ref == 0 ? 2 : ann == 0 ? 6 : et < 0 ? 5 : dt != et ? 1 : 0 in
    rc == 0 ? (let _w = fx_write(1, (sbase + 128), 3) in _w & 0) :
    (let _0 = fx_write(1, (sbase + 104), 4) in let _1 = write_u64(1, box + (_0 & 0), tmp, rc) in let _2 = fx_write(1, (sbase + 168) + (_1 & 0), 1) in 1 + (_2 & 0))
  ) :
  (c_streq(box, cmd, (sbase + 40)) != 0 && argc >= 3) ? (
    let ok0 = parse_i64_box(box, out, argv_ptr(box, 2)) in
    let n = rd64le(out + (ok0 & 0), 0) in
    (ok0 == 0 || n < 1 || n > 16 || argc != 3 + n) ? (let _w = fx_write(1, (sbase + 112), 9) in 1 + (_w & 0)) :
    let _c0 = wr64le(ctx, 0, box) in
    let _c1 = wr64le(ctx + (_c0 & 0), 8, out) in
    let _c2 = wr64le(ctx + (_c1 & 0), 16, tc + 8) in
    let _c3 = wr64le(ctx + (_c2 & 0), 24, 1) in
    let _ci = iterate(parse_deps_step, n, ctx + (_c3 & 0)) in
    rd64le(ctx + (_ci & 0), 24) == 0 ? 1 :
    let _t0 = wr64le(tc, 0, n) in
    let _t1 = wr64le(tc + (_t0 & 0), 528, 0) in
    let _t2 = iterate(topo_init_i, n, tc + (_t1 & 0)) in
    let _t3 = iterate(topo_step, n, tc + (_t2 & 0)) in
    let rc = rd64le(tc + (_t3 & 0), 528) in
    rc != 0 ? (let _0 = fx_write(1, (sbase + 104), 4) in let _1 = write_u64(1, box + (_0 & 0), tmp, rc) in let _2 = fx_write(1, (sbase + 168) + (_1 & 0), 1) in 1 + (_2 & 0)) :
    let _0 = fx_write(1, (sbase + 136), 2) in
    let _pv0 = wr64le(pv + (_0 & 0), 0, tc + 392) in
    let _pv1 = wr64le(pv + (_pv0 & 0), 8, box) in
    let _pv2 = wr64le(pv + (_pv1 & 0), 16, tmp) in
    let _pv3 = wr64le(pv + (_pv2 & 0), 24, (sbase + 160)) in
    let _pvi = iterate(print_v_step, n, pv + (_pv3 & 0)) in
    let _wn = fx_write(1, (sbase + 168) + (_pvi & 0), 1) in
    _wn & 0
  ) :
  (let _w = fx_write(1, (sbase + 144), 12) in 2 + (_w & 0));
