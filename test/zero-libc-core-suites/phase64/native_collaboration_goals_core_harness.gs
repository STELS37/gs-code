// Pure-GS zero-libc port for 06_phase64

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

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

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

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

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
fn wr_hex_bytes_step(box:int, i:int) -> int =
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let b = buf_byte(src, i) in
  let _0 = buf_set_byte(dst, i * 2, hex_nib(b >> 4)) in
  let _1 = buf_set_byte(dst, i * 2 + 1, hex_nib(b & 15)) in
  box + ((_0 + _1) & 0);

effect(mmap, write)
fn wr_hex_bytes(fd:int, box:int, tmp:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  (let _0 = wr64le(box, 0, src) + wr64le(box, 8, tmp) in
   let _1 = iterate(wr_hex_bytes_step, n, box + (_0 & 0)) in
   fx_write(fd, tmp + (_1 & 0), n * 2));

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
fn parse_i64_plus_strict(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = (c0 == 45 || c0 == 43) ? (p + 1) : p in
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
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u32(h:int, v:int) -> int =
  let h0 = fnv64_byte(h, v & 255) in
  let h1 = fnv64_byte(h0, (v >> 8) & 255) in
  let h2 = fnv64_byte(h1, (v >> 16) & 255) in
  fnv64_byte(h2, (v >> 24) & 255);

fn fnv64_u64(h:int, v:int) -> int =
  let h0 = fnv64_byte(h, v & 255) in
  let h1 = fnv64_byte(h0, (v >> 8) & 255) in
  let h2 = fnv64_byte(h1, (v >> 16) & 255) in
  let h3 = fnv64_byte(h2, (v >> 24) & 255) in
  let h4 = fnv64_byte(h3, (v >> 32) & 255) in
  let h5 = fnv64_byte(h4, (v >> 40) & 255) in
  let h6 = fnv64_byte(h5, (v >> 48) & 255) in
  fnv64_byte(h6, (v >> 56) & 255);

effect(mmap)
fn fnv64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv64_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv64_str(box:int, h:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, h) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv64_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8);

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

effect(mmap)
fn fnv32_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv32_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv32_str(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 2166136261) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv32_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8) & 4294967295;

effect(mmap)
fn decode_hex_step(box:int, i:int) -> int =
  let err = rd64le(box, 24) in
  err != 0 ? box :
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let hi = hex_val(buf_byte(src, i * 2)) in
  let lo = hex_val(buf_byte(src, i * 2 + 1)) in
  (hi < 0 || lo < 0) ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  let _ = buf_set_byte(dst, i, (hi << 4) | lo) in
  box + (_ & 0);

effect(mmap)
fn decode_hex(box:int, src:int, dst:int, max_out:int, out_len_p:int) -> int =
  let n = c_strlen(box, src) in
  (n < 0 || (n & 1) != 0 || (n / 2) > max_out) ? 0 :
  let mlen = n / 2 in
  mlen == 0 ? (let _ = wr64le(out_len_p, 0, 0) in 1 + (_ & 0)) :
  (let _0 = wr64le(box, 0, src) + wr64le(box, 8, dst) + wr64le(box, 24, 0) in
   let _1 = iterate(decode_hex_step, mlen, box + (_0 & 0)) in
   rd64le(box + (_1 & 0), 24) != 0 ? 0 :
   (let _2 = wr64le(out_len_p, 0, mlen) in 1 + (_2 & 0)));

effect(mmap)
fn put_u16be(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, (v >> 8) & 255) + buf_set_byte(b, off + 1, v & 255)) & 0;

effect(mmap)
fn put_u32be(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, (v >> 24) & 255) + buf_set_byte(b, off + 1, (v >> 16) & 255) +
   buf_set_byte(b, off + 2, (v >> 8) & 255) + buf_set_byte(b, off + 3, v & 255)) & 0;

effect(mmap)
fn get_u16be(b:int, off:int) -> int =
  (buf_byte(b, off) << 8) | buf_byte(b, off + 1);

effect(mmap)
fn get_u32be(b:int, off:int) -> int =
  (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3);

effect(mmap)
fn s_0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 69) + buf_set_byte(m, 1025, 82) + buf_set_byte(m, 1026, 82) + buf_set_byte(m, 1027, 61) + buf_set_byte(m, 1028, 109) + buf_set_byte(m, 1029, 105) + buf_set_byte(m, 1030, 115) + buf_set_byte(m, 1031, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 105) + buf_set_byte(m, 1033, 110) + buf_set_byte(m, 1034, 103) + buf_set_byte(m, 1035, 95) + buf_set_byte(m, 1036, 99) + buf_set_byte(m, 1037, 109) + buf_set_byte(m, 1038, 100) + buf_set_byte(m, 1039, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 45) + buf_set_byte(m, 1057, 45) + buf_set_byte(m, 1058, 115) + buf_set_byte(m, 1059, 101) + buf_set_byte(m, 1060, 108) + buf_set_byte(m, 1061, 102) + buf_set_byte(m, 1062, 116) + buf_set_byte(m, 1063, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 115) + buf_set_byte(m, 1065, 116) + buf_set_byte(m, 1066, 0)) & 0 in
  m + 1056 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 83) + buf_set_byte(m, 1073, 69) + buf_set_byte(m, 1074, 76) + buf_set_byte(m, 1075, 70) + buf_set_byte(m, 1076, 84) + buf_set_byte(m, 1077, 69) + buf_set_byte(m, 1078, 83) + buf_set_byte(m, 1079, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 95) + buf_set_byte(m, 1081, 80) + buf_set_byte(m, 1082, 65) + buf_set_byte(m, 1083, 83) + buf_set_byte(m, 1084, 83) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 110) + buf_set_byte(m, 1087, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 99) + buf_set_byte(m, 1094, 111) + buf_set_byte(m, 1095, 108)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 108) + buf_set_byte(m, 1097, 97) + buf_set_byte(m, 1098, 98) + buf_set_byte(m, 1099, 111) + buf_set_byte(m, 1100, 114) + buf_set_byte(m, 1101, 97) + buf_set_byte(m, 1102, 116) + buf_set_byte(m, 1103, 105)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 111) + buf_set_byte(m, 1105, 110) + buf_set_byte(m, 1106, 95) + buf_set_byte(m, 1107, 103) + buf_set_byte(m, 1108, 111) + buf_set_byte(m, 1109, 97) + buf_set_byte(m, 1110, 108) + buf_set_byte(m, 1111, 115)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 61) + buf_set_byte(m, 1113, 56) + buf_set_byte(m, 1114, 47) + buf_set_byte(m, 1115, 56) + buf_set_byte(m, 1116, 10) + buf_set_byte(m, 1117, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 99) + buf_set_byte(m, 1121, 111) + buf_set_byte(m, 1122, 109) + buf_set_byte(m, 1123, 112) + buf_set_byte(m, 1124, 111) + buf_set_byte(m, 1125, 115) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 115) + buf_set_byte(m, 1129, 116) + buf_set_byte(m, 1130, 114) + buf_set_byte(m, 1131, 117) + buf_set_byte(m, 1132, 99) + buf_set_byte(m, 1133, 116) + buf_set_byte(m, 1134, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 98) + buf_set_byte(m, 1157, 97) + buf_set_byte(m, 1158, 100) + buf_set_byte(m, 1159, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 105) + buf_set_byte(m, 1161, 110) + buf_set_byte(m, 1162, 116) + buf_set_byte(m, 1163, 10) + buf_set_byte(m, 1164, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 61) + buf_set_byte(m, 1172, 98) + buf_set_byte(m, 1173, 97) + buf_set_byte(m, 1174, 100) + buf_set_byte(m, 1175, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 99) + buf_set_byte(m, 1177, 111) + buf_set_byte(m, 1178, 117) + buf_set_byte(m, 1179, 110) + buf_set_byte(m, 1180, 116) + buf_set_byte(m, 1181, 10) + buf_set_byte(m, 1182, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 99) + buf_set_byte(m, 1185, 111) + buf_set_byte(m, 1186, 109) + buf_set_byte(m, 1187, 112) + buf_set_byte(m, 1188, 111) + buf_set_byte(m, 1189, 115) + buf_set_byte(m, 1190, 105) + buf_set_byte(m, 1191, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 105) + buf_set_byte(m, 1193, 111) + buf_set_byte(m, 1194, 110) + buf_set_byte(m, 1195, 45) + buf_set_byte(m, 1196, 112) + buf_set_byte(m, 1197, 114) + buf_set_byte(m, 1198, 101) + buf_set_byte(m, 1199, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 105) + buf_set_byte(m, 1201, 101) + buf_set_byte(m, 1202, 119) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 97) + buf_set_byte(m, 1217, 108) + buf_set_byte(m, 1218, 114) + buf_set_byte(m, 1219, 101) + buf_set_byte(m, 1220, 97) + buf_set_byte(m, 1221, 100) + buf_set_byte(m, 1222, 121) + buf_set_byte(m, 1223, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 105) + buf_set_byte(m, 1225, 110) + buf_set_byte(m, 1226, 116) + buf_set_byte(m, 1227, 101) + buf_set_byte(m, 1228, 103) + buf_set_byte(m, 1229, 114) + buf_set_byte(m, 1230, 97) + buf_set_byte(m, 1231, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1232, 101) + buf_set_byte(m, 1233, 100) + buf_set_byte(m, 1234, 0)) & 0 in
  m + 1216 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 99) + buf_set_byte(m, 1249, 111) + buf_set_byte(m, 1250, 109) + buf_set_byte(m, 1251, 112) + buf_set_byte(m, 1252, 111) + buf_set_byte(m, 1253, 115) + buf_set_byte(m, 1254, 101) + buf_set_byte(m, 1255, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 115) + buf_set_byte(m, 1265, 116) + buf_set_byte(m, 1266, 97) + buf_set_byte(m, 1267, 116) + buf_set_byte(m, 1268, 117) + buf_set_byte(m, 1269, 115) + buf_set_byte(m, 1270, 61) + buf_set_byte(m, 1271, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 109) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 116) + buf_set_byte(m, 1284, 104) + buf_set_byte(m, 1285, 111) + buf_set_byte(m, 1286, 100) + buf_set_byte(m, 1287, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 115) + buf_set_byte(m, 1289, 116) + buf_set_byte(m, 1290, 114) + buf_set_byte(m, 1291, 117) + buf_set_byte(m, 1292, 99) + buf_set_byte(m, 1293, 116) + buf_set_byte(m, 1294, 117) + buf_set_byte(m, 1295, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1296, 97) + buf_set_byte(m, 1297, 108) + buf_set_byte(m, 1298, 32) + buf_set_byte(m, 1299, 104) + buf_set_byte(m, 1300, 101) + buf_set_byte(m, 1301, 97) + buf_set_byte(m, 1302, 100) + buf_set_byte(m, 1303, 82)) & 0 in
  let _z3 = (buf_set_byte(m, 1304, 101) + buf_set_byte(m, 1305, 118) + buf_set_byte(m, 1306, 61) + buf_set_byte(m, 1307, 0)) & 0 in
  m + 1280 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 114) + buf_set_byte(m, 1314, 101) + buf_set_byte(m, 1315, 118) + buf_set_byte(m, 1316, 105) + buf_set_byte(m, 1317, 115) + buf_set_byte(m, 1318, 105) + buf_set_byte(m, 1319, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 110) + buf_set_byte(m, 1321, 115) + buf_set_byte(m, 1322, 61) + buf_set_byte(m, 1323, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 114) + buf_set_byte(m, 1330, 101) + buf_set_byte(m, 1331, 99) + buf_set_byte(m, 1332, 101) + buf_set_byte(m, 1333, 105) + buf_set_byte(m, 1334, 112) + buf_set_byte(m, 1335, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 73) + buf_set_byte(m, 1337, 116) + buf_set_byte(m, 1338, 101) + buf_set_byte(m, 1339, 109) + buf_set_byte(m, 1340, 115) + buf_set_byte(m, 1341, 61) + buf_set_byte(m, 1342, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 32) + buf_set_byte(m, 1345, 105) + buf_set_byte(m, 1346, 110) + buf_set_byte(m, 1347, 116) + buf_set_byte(m, 1348, 101) + buf_set_byte(m, 1349, 103) + buf_set_byte(m, 1350, 114) + buf_set_byte(m, 1351, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 116) + buf_set_byte(m, 1353, 101) + buf_set_byte(m, 1354, 100) + buf_set_byte(m, 1355, 61) + buf_set_byte(m, 1356, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 10) + buf_set_byte(m, 1361, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 99) + buf_set_byte(m, 1377, 111) + buf_set_byte(m, 1378, 109) + buf_set_byte(m, 1379, 112) + buf_set_byte(m, 1380, 111) + buf_set_byte(m, 1381, 115) + buf_set_byte(m, 1382, 101) + buf_set_byte(m, 1383, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 101) + buf_set_byte(m, 1385, 120) + buf_set_byte(m, 1386, 97) + buf_set_byte(m, 1387, 99) + buf_set_byte(m, 1388, 116) + buf_set_byte(m, 1389, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 99) + buf_set_byte(m, 1393, 111) + buf_set_byte(m, 1394, 110) + buf_set_byte(m, 1395, 102) + buf_set_byte(m, 1396, 108) + buf_set_byte(m, 1397, 105) + buf_set_byte(m, 1398, 99) + buf_set_byte(m, 1399, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 105) + buf_set_byte(m, 1401, 110) + buf_set_byte(m, 1402, 103) + buf_set_byte(m, 1403, 45) + buf_set_byte(m, 1404, 103) + buf_set_byte(m, 1405, 111) + buf_set_byte(m, 1406, 97) + buf_set_byte(m, 1407, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1408, 115) + buf_set_byte(m, 1409, 0)) & 0 in
  m + 1392 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 32) + buf_set_byte(m, 1425, 109) + buf_set_byte(m, 1426, 101) + buf_set_byte(m, 1427, 116) + buf_set_byte(m, 1428, 104) + buf_set_byte(m, 1429, 111) + buf_set_byte(m, 1430, 100) + buf_set_byte(m, 1431, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 115) + buf_set_byte(m, 1441, 116) + buf_set_byte(m, 1442, 114) + buf_set_byte(m, 1443, 117) + buf_set_byte(m, 1444, 99) + buf_set_byte(m, 1445, 116) + buf_set_byte(m, 1446, 117) + buf_set_byte(m, 1447, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 97) + buf_set_byte(m, 1449, 108) + buf_set_byte(m, 1450, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 110) + buf_set_byte(m, 1457, 111) + buf_set_byte(m, 1458, 110) + buf_set_byte(m, 1459, 101) + buf_set_byte(m, 1460, 0)) & 0 in
  m + 1456 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 32) + buf_set_byte(m, 1473, 104) + buf_set_byte(m, 1474, 101) + buf_set_byte(m, 1475, 97) + buf_set_byte(m, 1476, 100) + buf_set_byte(m, 1477, 82) + buf_set_byte(m, 1478, 101) + buf_set_byte(m, 1479, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 61) + buf_set_byte(m, 1481, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 32) + buf_set_byte(m, 1489, 112) + buf_set_byte(m, 1490, 101) + buf_set_byte(m, 1491, 110) + buf_set_byte(m, 1492, 100) + buf_set_byte(m, 1493, 105) + buf_set_byte(m, 1494, 110) + buf_set_byte(m, 1495, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 61) + buf_set_byte(m, 1497, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 32) + buf_set_byte(m, 1505, 114) + buf_set_byte(m, 1506, 101) + buf_set_byte(m, 1507, 113) + buf_set_byte(m, 1508, 117) + buf_set_byte(m, 1509, 105) + buf_set_byte(m, 1510, 114) + buf_set_byte(m, 1511, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 100) + buf_set_byte(m, 1513, 61) + buf_set_byte(m, 1514, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 44) + buf_set_byte(m, 1521, 0)) & 0 in
  m + 1520 + ((_z0) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 99) + buf_set_byte(m, 1537, 111) + buf_set_byte(m, 1538, 109) + buf_set_byte(m, 1539, 112) + buf_set_byte(m, 1540, 111) + buf_set_byte(m, 1541, 115) + buf_set_byte(m, 1542, 101) + buf_set_byte(m, 1543, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 104) + buf_set_byte(m, 1545, 105) + buf_set_byte(m, 1546, 115) + buf_set_byte(m, 1547, 116) + buf_set_byte(m, 1548, 0)) & 0 in
  m + 1536 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1552, 115) + buf_set_byte(m, 1553, 121) + buf_set_byte(m, 1554, 110) + buf_set_byte(m, 1555, 116) + buf_set_byte(m, 1556, 104) + buf_set_byte(m, 1557, 101) + buf_set_byte(m, 1558, 115) + buf_set_byte(m, 1559, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1560, 122) + buf_set_byte(m, 1561, 101) + buf_set_byte(m, 1562, 100) + buf_set_byte(m, 1563, 0)) & 0 in
  m + 1552 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 32) + buf_set_byte(m, 1569, 98) + buf_set_byte(m, 1570, 97) + buf_set_byte(m, 1571, 115) + buf_set_byte(m, 1572, 101) + buf_set_byte(m, 1573, 108) + buf_set_byte(m, 1574, 105) + buf_set_byte(m, 1575, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 101) + buf_set_byte(m, 1577, 115) + buf_set_byte(m, 1578, 61) + buf_set_byte(m, 1579, 0)) & 0 in
  m + 1568 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 98) + buf_set_byte(m, 1585, 114) + buf_set_byte(m, 1586, 97) + buf_set_byte(m, 1587, 110) + buf_set_byte(m, 1588, 99) + buf_set_byte(m, 1589, 104) + buf_set_byte(m, 1590, 0)) & 0 in
  m + 1584 + ((_z0) & 0);

effect(mmap)
fn s_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1600, 118) + buf_set_byte(m, 1601, 97) + buf_set_byte(m, 1602, 108) + buf_set_byte(m, 1603, 117) + buf_set_byte(m, 1604, 101) + buf_set_byte(m, 1605, 61) + buf_set_byte(m, 1606, 0)) & 0 in
  m + 1600 + ((_z0) & 0);

effect(mmap)
fn s_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1616, 69) + buf_set_byte(m, 1617, 82) + buf_set_byte(m, 1618, 82) + buf_set_byte(m, 1619, 61) + buf_set_byte(m, 1620, 117) + buf_set_byte(m, 1621, 110) + buf_set_byte(m, 1622, 107) + buf_set_byte(m, 1623, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1624, 111) + buf_set_byte(m, 1625, 119) + buf_set_byte(m, 1626, 110) + buf_set_byte(m, 1627, 95) + buf_set_byte(m, 1628, 99) + buf_set_byte(m, 1629, 109) + buf_set_byte(m, 1630, 100) + buf_set_byte(m, 1631, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1632, 0)) & 0 in
  m + 1616 + ((_z0 + _z1 + _z2) & 0);


fn eval_synth_branch(x:int, vn:int, vg:int) -> int = x >= 0 ? vn : vg;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     (cnt < 1 || cnt > 64) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let prev = rd64le(o2, 0) in
     let dup = rd64le(o3, 0) in
     let st = prev != 0 ? s_7(m) : dup != 0 ? s_8(m) : s_9(m) in
     let hr = prev != 0 ? 0 : 1 in
     let rv = prev != 0 ? 1 : 2 in
     let ri = prev != 0 ? 0 : cnt in
     let _ = wr_cstr(1, box, s_10(m)) + wr_cstr(1, box, st) +
             wr_cstr(1, box, s_11(m)) + wr_i64(1, box, tmp, hr) +
             wr_cstr(1, box, s_12(m)) + wr_i64(1, box, tmp, rv) +
             wr_cstr(1, box, s_13(m)) + wr_i64(1, box, tmp, ri) +
             wr_cstr(1, box, s_14(m)) + wr_i64(1, box, tmp, ri) +
             wr_cstr(1, box, s_15(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_16(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let v1 = rd64le(o1, 0) in
     let v2 = rd64le(o2, 0) in
     let eq = v1 == v2 ? 1 : 0 in
     let lo = v1 < v2 ? v1 : v2 in
     let hi = v1 < v2 ? v2 : v1 in
     let _ = wr_cstr(1, box, s_10(m)) + wr_cstr(1, box, eq != 0 ? s_9(m) : s_17(m)) +
             wr_cstr(1, box, s_18(m)) + wr_cstr(1, box, eq != 0 ? s_19(m) : s_20(m)) +
             wr_cstr(1, box, s_21(m)) + wr_i64(1, box, tmp, eq) +
             wr_cstr(1, box, s_22(m)) + wr_i64(1, box, tmp, eq != 0 ? 0 : 2) +
             wr_cstr(1, box, s_23(m)) + wr_i64(1, box, tmp, eq != 0 ? v1 : lo) +
             wr_cstr(1, box, s_24(m)) + wr_i64(1, box, tmp, eq != 0 ? v2 : hi) +
             wr_cstr(1, box, s_15(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_25(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let b1 = rd64le(o1, 0) in
     let b2 = rd64le(o3, 0) in
     let r1 = b1 + rd64le(o2, 0) in
     let r2 = b2 + rd64le(o4, 0) in
     let dj = rd64le(o5, 0) in
     let hb = b1 != b2 ? 2 : 1 in
     let st = (dj != 0 || r1 == r2) ? s_9(m) : s_17(m) in
     let meth = dj != 0 ? s_26(m) : r1 == r2 ? s_19(m) : s_20(m) in
     let hr = (dj != 0 || r1 == r2) ? 2 : 1 in
     let _ = wr_cstr(1, box, s_10(m)) + wr_cstr(1, box, st) +
             wr_cstr(1, box, s_18(m)) + wr_cstr(1, box, meth) +
             wr_cstr(1, box, s_21(m)) + wr_i64(1, box, tmp, hr) +
             wr_cstr(1, box, s_23(m)) + wr_i64(1, box, tmp, r1) +
             wr_cstr(1, box, s_24(m)) + wr_i64(1, box, tmp, r2) +
             wr_cstr(1, box, s_27(m)) + wr_i64(1, box, tmp, hb) +
             wr_cstr(1, box, s_15(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_28(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_29(m)) + wr_i64(1, box, tmp, eval_synth_branch(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0))) + wr_cstr(1, box, s_15(m)) in 0 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_30(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
