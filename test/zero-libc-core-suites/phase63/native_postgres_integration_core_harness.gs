// Pure-GS zero-libc port for 13_phase63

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
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 112) + buf_set_byte(m, 1094, 111) + buf_set_byte(m, 1095, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 116) + buf_set_byte(m, 1097, 103) + buf_set_byte(m, 1098, 114) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 115) + buf_set_byte(m, 1101, 95) + buf_set_byte(m, 1102, 105) + buf_set_byte(m, 1103, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 116) + buf_set_byte(m, 1105, 101) + buf_set_byte(m, 1106, 103) + buf_set_byte(m, 1107, 114) + buf_set_byte(m, 1108, 97) + buf_set_byte(m, 1109, 116) + buf_set_byte(m, 1110, 105) + buf_set_byte(m, 1111, 111)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 110) + buf_set_byte(m, 1113, 61) + buf_set_byte(m, 1114, 56) + buf_set_byte(m, 1115, 47) + buf_set_byte(m, 1116, 56) + buf_set_byte(m, 1117, 10) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 101) + buf_set_byte(m, 1121, 110) + buf_set_byte(m, 1122, 99) + buf_set_byte(m, 1123, 95) + buf_set_byte(m, 1124, 113) + buf_set_byte(m, 1125, 117) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 121) + buf_set_byte(m, 1129, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 111) + buf_set_byte(m, 1157, 118) + buf_set_byte(m, 1158, 101) + buf_set_byte(m, 1159, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 102) + buf_set_byte(m, 1161, 108) + buf_set_byte(m, 1162, 111) + buf_set_byte(m, 1163, 119) + buf_set_byte(m, 1164, 10) + buf_set_byte(m, 1165, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 98) + buf_set_byte(m, 1169, 121) + buf_set_byte(m, 1170, 116) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 115) + buf_set_byte(m, 1173, 61) + buf_set_byte(m, 1174, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 104) + buf_set_byte(m, 1186, 101) + buf_set_byte(m, 1187, 120) + buf_set_byte(m, 1188, 61) + buf_set_byte(m, 1189, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 10) + buf_set_byte(m, 1201, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 101) + buf_set_byte(m, 1217, 110) + buf_set_byte(m, 1218, 99) + buf_set_byte(m, 1219, 95) + buf_set_byte(m, 1220, 99) + buf_set_byte(m, 1221, 116) + buf_set_byte(m, 1222, 108) + buf_set_byte(m, 1223, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 116) + buf_set_byte(m, 1233, 101) + buf_set_byte(m, 1234, 114) + buf_set_byte(m, 1235, 109) + buf_set_byte(m, 1236, 105) + buf_set_byte(m, 1237, 110) + buf_set_byte(m, 1238, 97) + buf_set_byte(m, 1239, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 101) + buf_set_byte(m, 1241, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 115) + buf_set_byte(m, 1249, 121) + buf_set_byte(m, 1250, 110) + buf_set_byte(m, 1251, 99) + buf_set_byte(m, 1252, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 102) + buf_set_byte(m, 1265, 108) + buf_set_byte(m, 1266, 117) + buf_set_byte(m, 1267, 115) + buf_set_byte(m, 1268, 104) + buf_set_byte(m, 1269, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 69) + buf_set_byte(m, 1281, 82) + buf_set_byte(m, 1282, 82) + buf_set_byte(m, 1283, 61) + buf_set_byte(m, 1284, 98) + buf_set_byte(m, 1285, 97) + buf_set_byte(m, 1286, 100) + buf_set_byte(m, 1287, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 111) + buf_set_byte(m, 1289, 112) + buf_set_byte(m, 1290, 10) + buf_set_byte(m, 1291, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 98) + buf_set_byte(m, 1297, 121) + buf_set_byte(m, 1298, 116) + buf_set_byte(m, 1299, 101) + buf_set_byte(m, 1300, 115) + buf_set_byte(m, 1301, 61) + buf_set_byte(m, 1302, 53) + buf_set_byte(m, 1303, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 104) + buf_set_byte(m, 1305, 101) + buf_set_byte(m, 1306, 120) + buf_set_byte(m, 1307, 61) + buf_set_byte(m, 1308, 0)) & 0 in
  m + 1296 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 100) + buf_set_byte(m, 1313, 101) + buf_set_byte(m, 1314, 99) + buf_set_byte(m, 1315, 111) + buf_set_byte(m, 1316, 100) + buf_set_byte(m, 1317, 101) + buf_set_byte(m, 1318, 95) + buf_set_byte(m, 1319, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 101) + buf_set_byte(m, 1321, 120) + buf_set_byte(m, 1322, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 69) + buf_set_byte(m, 1329, 82) + buf_set_byte(m, 1330, 82) + buf_set_byte(m, 1331, 61) + buf_set_byte(m, 1332, 98) + buf_set_byte(m, 1333, 97) + buf_set_byte(m, 1334, 100) + buf_set_byte(m, 1335, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 104) + buf_set_byte(m, 1337, 101) + buf_set_byte(m, 1338, 120) + buf_set_byte(m, 1339, 10) + buf_set_byte(m, 1340, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 115) + buf_set_byte(m, 1345, 116) + buf_set_byte(m, 1346, 97) + buf_set_byte(m, 1347, 116) + buf_set_byte(m, 1348, 117) + buf_set_byte(m, 1349, 115) + buf_set_byte(m, 1350, 61) + buf_set_byte(m, 1351, 48)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 32) + buf_set_byte(m, 1353, 99) + buf_set_byte(m, 1354, 111) + buf_set_byte(m, 1355, 110) + buf_set_byte(m, 1356, 115) + buf_set_byte(m, 1357, 117) + buf_set_byte(m, 1358, 109) + buf_set_byte(m, 1359, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1360, 100) + buf_set_byte(m, 1361, 61) + buf_set_byte(m, 1362, 0)) & 0 in
  m + 1344 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 115) + buf_set_byte(m, 1377, 116) + buf_set_byte(m, 1378, 97) + buf_set_byte(m, 1379, 116) + buf_set_byte(m, 1380, 117) + buf_set_byte(m, 1381, 115) + buf_set_byte(m, 1382, 61) + buf_set_byte(m, 1383, 50)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 32) + buf_set_byte(m, 1385, 69) + buf_set_byte(m, 1386, 82) + buf_set_byte(m, 1387, 82) + buf_set_byte(m, 1388, 61) + buf_set_byte(m, 1389, 105) + buf_set_byte(m, 1390, 110) + buf_set_byte(m, 1391, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 97) + buf_set_byte(m, 1393, 108) + buf_set_byte(m, 1394, 105) + buf_set_byte(m, 1395, 100) + buf_set_byte(m, 1396, 95) + buf_set_byte(m, 1397, 102) + buf_set_byte(m, 1398, 114) + buf_set_byte(m, 1399, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1400, 109) + buf_set_byte(m, 1401, 101) + buf_set_byte(m, 1402, 95) + buf_set_byte(m, 1403, 108) + buf_set_byte(m, 1404, 101) + buf_set_byte(m, 1405, 110) + buf_set_byte(m, 1406, 103) + buf_set_byte(m, 1407, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1408, 104) + buf_set_byte(m, 1409, 10) + buf_set_byte(m, 1410, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 115) + buf_set_byte(m, 1425, 116) + buf_set_byte(m, 1426, 97) + buf_set_byte(m, 1427, 116) + buf_set_byte(m, 1428, 117) + buf_set_byte(m, 1429, 115) + buf_set_byte(m, 1430, 61) + buf_set_byte(m, 1431, 49)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 32) + buf_set_byte(m, 1433, 116) + buf_set_byte(m, 1434, 97) + buf_set_byte(m, 1435, 103) + buf_set_byte(m, 1436, 61) + buf_set_byte(m, 1437, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 32) + buf_set_byte(m, 1441, 108) + buf_set_byte(m, 1442, 101) + buf_set_byte(m, 1443, 110) + buf_set_byte(m, 1444, 61) + buf_set_byte(m, 1445, 0)) & 0 in
  m + 1440 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 32) + buf_set_byte(m, 1457, 100) + buf_set_byte(m, 1458, 101) + buf_set_byte(m, 1459, 116) + buf_set_byte(m, 1460, 97) + buf_set_byte(m, 1461, 105) + buf_set_byte(m, 1462, 108) + buf_set_byte(m, 1463, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 32) + buf_set_byte(m, 1473, 115) + buf_set_byte(m, 1474, 113) + buf_set_byte(m, 1475, 108) + buf_set_byte(m, 1476, 115) + buf_set_byte(m, 1477, 116) + buf_set_byte(m, 1478, 97) + buf_set_byte(m, 1479, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 101) + buf_set_byte(m, 1481, 61) + buf_set_byte(m, 1482, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 32) + buf_set_byte(m, 1489, 99) + buf_set_byte(m, 1490, 111) + buf_set_byte(m, 1491, 110) + buf_set_byte(m, 1492, 115) + buf_set_byte(m, 1493, 117) + buf_set_byte(m, 1494, 109) + buf_set_byte(m, 1495, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 100) + buf_set_byte(m, 1497, 61) + buf_set_byte(m, 1498, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 115) + buf_set_byte(m, 1505, 99) + buf_set_byte(m, 1506, 114) + buf_set_byte(m, 1507, 97) + buf_set_byte(m, 1508, 109) + buf_set_byte(m, 1509, 95) + buf_set_byte(m, 1510, 102) + buf_set_byte(m, 1511, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 110) + buf_set_byte(m, 1513, 105) + buf_set_byte(m, 1514, 115) + buf_set_byte(m, 1515, 104) + buf_set_byte(m, 1516, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 115) + buf_set_byte(m, 1521, 116) + buf_set_byte(m, 1522, 97) + buf_set_byte(m, 1523, 116) + buf_set_byte(m, 1524, 117) + buf_set_byte(m, 1525, 115) + buf_set_byte(m, 1526, 61) + buf_set_byte(m, 1527, 49)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 32) + buf_set_byte(m, 1529, 115) + buf_set_byte(m, 1530, 116) + buf_set_byte(m, 1531, 97) + buf_set_byte(m, 1532, 103) + buf_set_byte(m, 1533, 101) + buf_set_byte(m, 1534, 61) + buf_set_byte(m, 1535, 51)) & 0 in
  let _z2 = (buf_set_byte(m, 1536, 32) + buf_set_byte(m, 1537, 115) + buf_set_byte(m, 1538, 101) + buf_set_byte(m, 1539, 99) + buf_set_byte(m, 1540, 114) + buf_set_byte(m, 1541, 101) + buf_set_byte(m, 1542, 116) + buf_set_byte(m, 1543, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 1544, 90) + buf_set_byte(m, 1545, 101) + buf_set_byte(m, 1546, 114) + buf_set_byte(m, 1547, 111) + buf_set_byte(m, 1548, 101) + buf_set_byte(m, 1549, 100) + buf_set_byte(m, 1550, 61) + buf_set_byte(m, 1551, 49)) & 0 in
  let _z4 = (buf_set_byte(m, 1552, 10) + buf_set_byte(m, 1553, 0)) & 0 in
  m + 1520 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 115) + buf_set_byte(m, 1569, 116) + buf_set_byte(m, 1570, 97) + buf_set_byte(m, 1571, 116) + buf_set_byte(m, 1572, 117) + buf_set_byte(m, 1573, 115) + buf_set_byte(m, 1574, 61) + buf_set_byte(m, 1575, 56)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 32) + buf_set_byte(m, 1577, 115) + buf_set_byte(m, 1578, 116) + buf_set_byte(m, 1579, 97) + buf_set_byte(m, 1580, 103) + buf_set_byte(m, 1581, 101) + buf_set_byte(m, 1582, 61) + buf_set_byte(m, 1583, 50)) & 0 in
  let _z2 = (buf_set_byte(m, 1584, 32) + buf_set_byte(m, 1585, 115) + buf_set_byte(m, 1586, 101) + buf_set_byte(m, 1587, 99) + buf_set_byte(m, 1588, 114) + buf_set_byte(m, 1589, 101) + buf_set_byte(m, 1590, 116) + buf_set_byte(m, 1591, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 1592, 90) + buf_set_byte(m, 1593, 101) + buf_set_byte(m, 1594, 114) + buf_set_byte(m, 1595, 111) + buf_set_byte(m, 1596, 101) + buf_set_byte(m, 1597, 100) + buf_set_byte(m, 1598, 61) + buf_set_byte(m, 1599, 48)) & 0 in
  let _z4 = (buf_set_byte(m, 1600, 10) + buf_set_byte(m, 1601, 0)) & 0 in
  m + 1568 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1616, 69) + buf_set_byte(m, 1617, 82) + buf_set_byte(m, 1618, 82) + buf_set_byte(m, 1619, 61) + buf_set_byte(m, 1620, 117) + buf_set_byte(m, 1621, 110) + buf_set_byte(m, 1622, 107) + buf_set_byte(m, 1623, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1624, 111) + buf_set_byte(m, 1625, 119) + buf_set_byte(m, 1626, 110) + buf_set_byte(m, 1627, 95) + buf_set_byte(m, 1628, 99) + buf_set_byte(m, 1629, 109) + buf_set_byte(m, 1630, 100) + buf_set_byte(m, 1631, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1632, 0)) & 0 in
  m + 1616 + ((_z0 + _z1 + _z2) & 0);


effect(mmap)
fn copy_bytes_step(ctx:int, i:int) -> int =
  let dst = rd64le(ctx, 0) in
  let src = rd64le(ctx, 8) in
  let _ = buf_set_byte(dst, i, buf_byte(src, i)) in
  ctx + (_ & 0);

effect(mmap)
fn ct_eq_step(ctx:int, i:int) -> int =
  let a = rd64le(ctx, 0) in
  let b = rd64le(ctx, 8) in
  let d = rd64le(ctx, 16) | (buf_byte(a, i) ^ buf_byte(b, i)) in
  let _ = wr64le(ctx, 16, d) in
  ctx + (_ & 0);

effect(mmap)
fn ct_eq(ctx:int, box:int, a:int, b:int) -> int =
  let la = c_strlen(box, a) in
  let lb = c_strlen(box, b) in
  let n = la < lb ? la : lb in
  let _0 = wr64le(ctx, 0, a) + wr64le(ctx, 8, b) + wr64le(ctx, 16, la ^ lb) in
  let _1 = iterate(ct_eq_step, n, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 16) == 0 ? 1 : 0;

effect(mmap)
fn sqlstate_skip_step(ctx:int, step:int) -> int =
  let buf = rd64le(ctx, 0) in
  let tot = rd64le(ctx, 8) in
  let pos = rd64le(ctx, 16) in
  (pos >= tot || buf_byte(buf, pos) == 0) ? ctx :
  (let _ = wr64le(ctx, 16, pos + 1) in ctx + (_ & 0));

effect(mmap)
fn sqlstate_outer_step(ctx:int, step:int) -> int =
  let buf = rd64le(ctx, 0) in
  let tot = rd64le(ctx, 8) in
  let pos = rd64le(ctx, 16) in
  (pos >= tot || buf_byte(buf, pos) == 0) ? ctx :
  let fld = buf_byte(buf, pos) in
  let start = pos + 1 in
  let _0 = wr64le(ctx, 16, start) in
  let _1 = iterate(sqlstate_skip_step, 512, ctx + (_0 & 0)) in
  let ep = rd64le(ctx + (_1 & 0), 16) in
  let ss = rd64le(ctx, 24) in
  let _c = (fld == 67 && (ep - start) == 5) ?
    (buf_set_byte(ss, 0, buf_byte(buf, start)) + buf_set_byte(ss, 1, buf_byte(buf, start+1)) +
     buf_set_byte(ss, 2, buf_byte(buf, start+2)) + buf_set_byte(ss, 3, buf_byte(buf, start+3)) +
     buf_set_byte(ss, 4, buf_byte(buf, start+4)) + buf_set_byte(ss, 5, 0)) : 0 in
  let _n = wr64le(ctx, 16, ep < tot ? (ep + 1) : ep) in
  ctx + ((_c + _n) & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let ctx = m + 8192 in
  let buf = m + 8704 in
  let ss = m + 9728 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let sql = argv_ptr(box, 2) in
     let slen = c_strlen(box, sql) in
     let blen = 5 + slen in
     let tot = 1 + blen in
     tot > 512 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let _0 = buf_set_byte(buf, 0, 81) + put_u32be(buf, 1, blen) in
     let _1 = wr64le(ctx, 0, buf + 5) + wr64le(ctx, 8, sql) in
     let _2 = iterate(copy_bytes_step, slen, ctx + (_1 & 0)) in
     let _3 = buf_set_byte(buf, 5 + slen, 0) in
     let _4 = wr_cstr(1, box, s_6(m)) + wr_i64(1, box, tmp, tot) +
              wr_cstr(1, box, s_7(m)) + wr_hex_bytes(1, box, tmp, buf, tot) + wr_cstr(1, box, s_8(m)) in
     0 + ((_0 + _2 + _3 + _4) & 0)) :
  c_streq(box, cmd, s_9(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let op = argv_ptr(box, 2) in
     let tag = c_streq(box, op, s_10(m)) != 0 ? 88 :
               c_streq(box, op, s_11(m)) != 0 ? 83 :
               c_streq(box, op, s_12(m)) != 0 ? 72 : 0 in
     tag == 0 ? (let _ = wr_cstr(1, box, s_13(m)) in 2 + (_ & 0)) :
     let _0 = buf_set_byte(buf, 0, tag) + put_u32be(buf, 1, 4) in
     let _1 = wr_cstr(1, box, s_14(m)) + wr_hex_bytes(1, box, tmp, buf, 5) + wr_cstr(1, box, s_8(m)) in
     0 + ((_0 + _1) & 0)) :
  c_streq(box, cmd, s_15(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     decode_hex(box, argv_ptr(box, 2), buf, 512, o1) == 0 ?
       (let _ = wr_cstr(1, box, s_16(m)) in 2 + (_ & 0)) :
     let av = rd64le(o1, 0) in
     av < 5 ? (let _ = wr_cstr(1, box, s_17(m)) + wr_i64(1, box, tmp, av) + wr_cstr(1, box, s_8(m)) in 0 + (_ & 0)) :
     let tag = buf_byte(buf, 0) in
     let flen = get_u32be(buf, 1) in
     flen < 4 ? (let _ = wr_cstr(1, box, s_18(m)) in 2 + (_ & 0)) :
     let tot = 1 + flen in
     av < tot ? (let _ = wr_cstr(1, box, s_17(m)) + wr_i64(1, box, tmp, av) + wr_cstr(1, box, s_8(m)) in 0 + (_ & 0)) :
     let det = (tag == 82 && flen >= 8) ? get_u32be(buf, 5) : (tag == 90 && flen == 5) ? buf_byte(buf, 5) : 0 in
     let _z = buf_set_byte(ss, 0, 0) in
     let _e = tag == 69 ?
       (let _a = wr64le(ctx, 0, buf) + wr64le(ctx, 8, tot) + wr64le(ctx, 16, 5) + wr64le(ctx, 24, ss) in
        let _b = iterate(sqlstate_outer_step, 32, ctx + (_a & 0)) in _b & 0) : 0 in
     let _t = buf_set_byte(tmp + 63, 0, tag) in
     let _p0 = wr_cstr(1, box, s_19(m)) + fx_write(1, tmp + 63, 1) +
               wr_cstr(1, box, s_20(m)) + wr_u64(1, box, tmp, flen) +
               wr_cstr(1, box, s_21(m)) + wr_u64(1, box, tmp, det) in
     let _p1 = buf_byte(ss, 0) != 0 ? (wr_cstr(1, box, s_22(m)) + wr_cstr(1, box, ss)) : 0 in
     let _p2 = wr_cstr(1, box, s_23(m)) + wr_i64(1, box, tmp, tot) + wr_cstr(1, box, s_8(m)) in
     0 + ((_z + _e + _t + _p0 + _p1 + _p2) & 0)) :
  c_streq(box, cmd, s_24(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     ct_eq(ctx, box, argv_ptr(box, 2), argv_ptr(box, 3)) != 0 ?
       (let _ = wr_cstr(1, box, s_25(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_26(m)) in 8 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_27(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
