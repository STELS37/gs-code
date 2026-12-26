// Pure-GS zero-libc port for 10_phase88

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
  let _z0 = (buf_set_byte(m, 1024, 45) + buf_set_byte(m, 1025, 45) + buf_set_byte(m, 1026, 115) + buf_set_byte(m, 1027, 101) + buf_set_byte(m, 1028, 108) + buf_set_byte(m, 1029, 102) + buf_set_byte(m, 1030, 116) + buf_set_byte(m, 1031, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 115) + buf_set_byte(m, 1033, 116) + buf_set_byte(m, 1034, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 83) + buf_set_byte(m, 1041, 69) + buf_set_byte(m, 1042, 76) + buf_set_byte(m, 1043, 70) + buf_set_byte(m, 1044, 84) + buf_set_byte(m, 1045, 69) + buf_set_byte(m, 1046, 83) + buf_set_byte(m, 1047, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 95) + buf_set_byte(m, 1049, 80) + buf_set_byte(m, 1050, 65) + buf_set_byte(m, 1051, 83) + buf_set_byte(m, 1052, 83) + buf_set_byte(m, 1053, 32) + buf_set_byte(m, 1054, 56) + buf_set_byte(m, 1055, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1056, 56) + buf_set_byte(m, 1057, 10) + buf_set_byte(m, 1058, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 100) + buf_set_byte(m, 1073, 101) + buf_set_byte(m, 1074, 100) + buf_set_byte(m, 1075, 117) + buf_set_byte(m, 1076, 112) + buf_set_byte(m, 1077, 0)) & 0 in
  m + 1072 + ((_z0) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 117) + buf_set_byte(m, 1089, 110) + buf_set_byte(m, 1090, 105) + buf_set_byte(m, 1091, 113) + buf_set_byte(m, 1092, 117) + buf_set_byte(m, 1093, 101) + buf_set_byte(m, 1094, 61) + buf_set_byte(m, 1095, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 32) + buf_set_byte(m, 1105, 98) + buf_set_byte(m, 1106, 121) + buf_set_byte(m, 1107, 116) + buf_set_byte(m, 1108, 101) + buf_set_byte(m, 1109, 115) + buf_set_byte(m, 1110, 61) + buf_set_byte(m, 1111, 0)) & 0 in
  m + 1104 + ((_z0) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 32) + buf_set_byte(m, 1121, 99) + buf_set_byte(m, 1122, 111) + buf_set_byte(m, 1123, 112) + buf_set_byte(m, 1124, 121) + buf_set_byte(m, 1125, 61) + buf_set_byte(m, 1126, 48) + buf_set_byte(m, 1127, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 112) + buf_set_byte(m, 1137, 108) + buf_set_byte(m, 1138, 97) + buf_set_byte(m, 1139, 110) + buf_set_byte(m, 1140, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 100) + buf_set_byte(m, 1153, 101) + buf_set_byte(m, 1154, 99) + buf_set_byte(m, 1155, 105) + buf_set_byte(m, 1156, 115) + buf_set_byte(m, 1157, 105) + buf_set_byte(m, 1158, 111) + buf_set_byte(m, 1159, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 61) + buf_set_byte(m, 1161, 114) + buf_set_byte(m, 1162, 101) + buf_set_byte(m, 1163, 112) + buf_set_byte(m, 1164, 108) + buf_set_byte(m, 1165, 105) + buf_set_byte(m, 1166, 99) + buf_set_byte(m, 1167, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 116) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 100) + buf_set_byte(m, 1171, 32) + buf_set_byte(m, 1172, 117) + buf_set_byte(m, 1173, 112) + buf_set_byte(m, 1174, 108) + buf_set_byte(m, 1175, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 1176, 97) + buf_set_byte(m, 1177, 100) + buf_set_byte(m, 1178, 61) + buf_set_byte(m, 1179, 48) + buf_set_byte(m, 1180, 32) + buf_set_byte(m, 1181, 114) + buf_set_byte(m, 1182, 101) + buf_set_byte(m, 1183, 112)) & 0 in
  let _z4 = (buf_set_byte(m, 1184, 108) + buf_set_byte(m, 1185, 105) + buf_set_byte(m, 1186, 99) + buf_set_byte(m, 1187, 97) + buf_set_byte(m, 1188, 61) + buf_set_byte(m, 1189, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 32) + buf_set_byte(m, 1201, 97) + buf_set_byte(m, 1202, 100) + buf_set_byte(m, 1203, 100) + buf_set_byte(m, 1204, 61) + buf_set_byte(m, 1205, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 10) + buf_set_byte(m, 1217, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 45) + buf_set_byte(m, 1233, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 100) + buf_set_byte(m, 1249, 101) + buf_set_byte(m, 1250, 99) + buf_set_byte(m, 1251, 105) + buf_set_byte(m, 1252, 115) + buf_set_byte(m, 1253, 105) + buf_set_byte(m, 1254, 111) + buf_set_byte(m, 1255, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 61) + buf_set_byte(m, 1257, 115) + buf_set_byte(m, 1258, 104) + buf_set_byte(m, 1259, 97) + buf_set_byte(m, 1260, 114) + buf_set_byte(m, 1261, 101) + buf_set_byte(m, 1262, 100) + buf_set_byte(m, 1263, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1264, 117) + buf_set_byte(m, 1265, 112) + buf_set_byte(m, 1266, 108) + buf_set_byte(m, 1267, 111) + buf_set_byte(m, 1268, 97) + buf_set_byte(m, 1269, 100) + buf_set_byte(m, 1270, 61) + buf_set_byte(m, 1271, 0)) & 0 in
  m + 1248 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 114) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 112) + buf_set_byte(m, 1284, 108) + buf_set_byte(m, 1285, 105) + buf_set_byte(m, 1286, 99) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 61) + buf_set_byte(m, 1289, 48) + buf_set_byte(m, 1290, 32) + buf_set_byte(m, 1291, 97) + buf_set_byte(m, 1292, 100) + buf_set_byte(m, 1293, 100) + buf_set_byte(m, 1294, 61) + buf_set_byte(m, 1295, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 100) + buf_set_byte(m, 1297, 101) + buf_set_byte(m, 1298, 99) + buf_set_byte(m, 1299, 105) + buf_set_byte(m, 1300, 115) + buf_set_byte(m, 1301, 105) + buf_set_byte(m, 1302, 111) + buf_set_byte(m, 1303, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 61) + buf_set_byte(m, 1305, 114) + buf_set_byte(m, 1306, 101) + buf_set_byte(m, 1307, 117) + buf_set_byte(m, 1308, 115) + buf_set_byte(m, 1309, 101) + buf_set_byte(m, 1310, 32) + buf_set_byte(m, 1311, 117)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 112) + buf_set_byte(m, 1313, 108) + buf_set_byte(m, 1314, 111) + buf_set_byte(m, 1315, 97) + buf_set_byte(m, 1316, 100) + buf_set_byte(m, 1317, 61) + buf_set_byte(m, 1318, 48) + buf_set_byte(m, 1319, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 1320, 114) + buf_set_byte(m, 1321, 101) + buf_set_byte(m, 1322, 112) + buf_set_byte(m, 1323, 108) + buf_set_byte(m, 1324, 105) + buf_set_byte(m, 1325, 99) + buf_set_byte(m, 1326, 97) + buf_set_byte(m, 1327, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1328, 48) + buf_set_byte(m, 1329, 32) + buf_set_byte(m, 1330, 97) + buf_set_byte(m, 1331, 100) + buf_set_byte(m, 1332, 100) + buf_set_byte(m, 1333, 61) + buf_set_byte(m, 1334, 48) + buf_set_byte(m, 1335, 10)) & 0 in
  let _z5 = (buf_set_byte(m, 1336, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 103) + buf_set_byte(m, 1345, 114) + buf_set_byte(m, 1346, 111) + buf_set_byte(m, 1347, 119) + buf_set_byte(m, 1348, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 114) + buf_set_byte(m, 1361, 101) + buf_set_byte(m, 1362, 115) + buf_set_byte(m, 1363, 101) + buf_set_byte(m, 1364, 114) + buf_set_byte(m, 1365, 118) + buf_set_byte(m, 1366, 101) + buf_set_byte(m, 1367, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 61) + buf_set_byte(m, 1369, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 32) + buf_set_byte(m, 1377, 112) + buf_set_byte(m, 1378, 97) + buf_set_byte(m, 1379, 103) + buf_set_byte(m, 1380, 101) + buf_set_byte(m, 1381, 115) + buf_set_byte(m, 1382, 61) + buf_set_byte(m, 1383, 0)) & 0 in
  m + 1376 + ((_z0) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 32) + buf_set_byte(m, 1393, 103) + buf_set_byte(m, 1394, 114) + buf_set_byte(m, 1395, 111) + buf_set_byte(m, 1396, 119) + buf_set_byte(m, 1397, 110) + buf_set_byte(m, 1398, 61) + buf_set_byte(m, 1399, 0)) & 0 in
  m + 1392 + ((_z0) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 32) + buf_set_byte(m, 1409, 97) + buf_set_byte(m, 1410, 114) + buf_set_byte(m, 1411, 101) + buf_set_byte(m, 1412, 110) + buf_set_byte(m, 1413, 97) + buf_set_byte(m, 1414, 115) + buf_set_byte(m, 1415, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 49) + buf_set_byte(m, 1417, 10) + buf_set_byte(m, 1418, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 112) + buf_set_byte(m, 1425, 97) + buf_set_byte(m, 1426, 99) + buf_set_byte(m, 1427, 107) + buf_set_byte(m, 1428, 0)) & 0 in
  m + 1424 + ((_z0) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 105) + buf_set_byte(m, 1441, 110) + buf_set_byte(m, 1442, 116) + buf_set_byte(m, 1443, 52) + buf_set_byte(m, 1444, 0)) & 0 in
  m + 1440 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 105) + buf_set_byte(m, 1457, 110) + buf_set_byte(m, 1458, 116) + buf_set_byte(m, 1459, 56) + buf_set_byte(m, 1460, 0)) & 0 in
  m + 1456 + ((_z0) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 112) + buf_set_byte(m, 1473, 97) + buf_set_byte(m, 1474, 99) + buf_set_byte(m, 1475, 107) + buf_set_byte(m, 1476, 101) + buf_set_byte(m, 1477, 100) + buf_set_byte(m, 1478, 61) + buf_set_byte(m, 1479, 0)) & 0 in
  m + 1472 + ((_z0) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 32) + buf_set_byte(m, 1489, 100) + buf_set_byte(m, 1490, 101) + buf_set_byte(m, 1491, 110) + buf_set_byte(m, 1492, 115) + buf_set_byte(m, 1493, 101) + buf_set_byte(m, 1494, 61) + buf_set_byte(m, 1495, 0)) & 0 in
  m + 1488 + ((_z0) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 32) + buf_set_byte(m, 1505, 99) + buf_set_byte(m, 1506, 111) + buf_set_byte(m, 1507, 109) + buf_set_byte(m, 1508, 112) + buf_set_byte(m, 1509, 97) + buf_set_byte(m, 1510, 99) + buf_set_byte(m, 1511, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 61) + buf_set_byte(m, 1513, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 102) + buf_set_byte(m, 1521, 111) + buf_set_byte(m, 1522, 114) + buf_set_byte(m, 1523, 107) + buf_set_byte(m, 1524, 0)) & 0 in
  m + 1520 + ((_z0) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 117) + buf_set_byte(m, 1537, 112) + buf_set_byte(m, 1538, 108) + buf_set_byte(m, 1539, 111) + buf_set_byte(m, 1540, 97) + buf_set_byte(m, 1541, 100) + buf_set_byte(m, 1542, 61) + buf_set_byte(m, 1543, 48)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 32) + buf_set_byte(m, 1545, 99) + buf_set_byte(m, 1546, 111) + buf_set_byte(m, 1547, 112) + buf_set_byte(m, 1548, 121) + buf_set_byte(m, 1549, 61) + buf_set_byte(m, 1550, 48) + buf_set_byte(m, 1551, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1552, 97) + buf_set_byte(m, 1553, 114) + buf_set_byte(m, 1554, 101) + buf_set_byte(m, 1555, 110) + buf_set_byte(m, 1556, 97) + buf_set_byte(m, 1557, 115) + buf_set_byte(m, 1558, 61) + buf_set_byte(m, 1559, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1560, 32) + buf_set_byte(m, 1561, 119) + buf_set_byte(m, 1562, 111) + buf_set_byte(m, 1563, 114) + buf_set_byte(m, 1564, 107) + buf_set_byte(m, 1565, 115) + buf_set_byte(m, 1566, 112) + buf_set_byte(m, 1567, 97)) & 0 in
  let _z4 = (buf_set_byte(m, 1568, 99) + buf_set_byte(m, 1569, 101) + buf_set_byte(m, 1570, 115) + buf_set_byte(m, 1571, 61) + buf_set_byte(m, 1572, 0)) & 0 in
  m + 1536 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 32) + buf_set_byte(m, 1585, 112) + buf_set_byte(m, 1586, 97) + buf_set_byte(m, 1587, 114) + buf_set_byte(m, 1588, 97) + buf_set_byte(m, 1589, 109) + buf_set_byte(m, 1590, 115) + buf_set_byte(m, 1591, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1592, 0)) & 0 in
  m + 1584 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1600, 32) + buf_set_byte(m, 1601, 104) + buf_set_byte(m, 1602, 97) + buf_set_byte(m, 1603, 115) + buf_set_byte(m, 1604, 104) + buf_set_byte(m, 1605, 61) + buf_set_byte(m, 1606, 0)) & 0 in
  m + 1600 + ((_z0) & 0);


effect(mmap)
fn pool_find_step(fctx:int, i:int) -> int =
  rd64le(fctx, 24) >= 0 ? fctx :
  let ids = rd64le(fctx, 0) in
  let h = rd64le(fctx, 8) in
  rd64le(ids, i * 8) == h ? (let _ = wr64le(fctx, 24, i) in fctx + (_ & 0)) : fctx;

effect(mmap)
fn pool_id_step(ctx:int, step:int) -> int =
  let spec = rd64le(ctx, 0) in
  let pos = rd64le(ctx, 8) in
  let c = buf_byte(spec, pos) in
  (c == 0 || c == 58 || c == 44) ? ctx :
  let h = fnv64_byte(rd64le(ctx, 40), c) in
  let _ = wr64le(ctx, 40, h) + wr64le(ctx, 8, pos + 1) in
  ctx + (_ & 0);

effect(mmap)
fn pool_sz_step(ctx:int, step:int) -> int =
  rd64le(ctx, 32) != 0 ? ctx :
  let spec = rd64le(ctx, 0) in
  let pos = rd64le(ctx, 8) in
  let c = buf_byte(spec, pos) in
  (c == 0 || c == 44) ? ctx :
  (c < 48 || c > 57) ? (let _ = wr64le(ctx, 32, 1) in ctx + (_ & 0)) :
  let sz = rd64le(ctx, 48) * 10 + (c - 48) in
  let _ = wr64le(ctx, 48, sz) + wr64le(ctx, 8, pos + 1) + wr64le(ctx, 56, rd64le(ctx, 56) + 1) in
  ctx + (_ & 0);

effect(mmap)
fn pool_outer_step(ctx:int, step:int) -> int =
  let err = rd64le(ctx, 32) in
  let spec = rd64le(ctx, 0) in
  let pos = rd64le(ctx, 8) in
  (err != 0 || buf_byte(spec, pos) == 0) ? ctx :
  let _0 = wr64le(ctx, 40, 0 - 3750763034362895579) + wr64le(ctx, 48, 0) + wr64le(ctx, 56, 0) in
  let _1 = iterate(pool_id_step, 128, ctx + (_0 & 0)) in
  let p1 = rd64le(ctx + (_1 & 0), 8) in
  (buf_byte(spec, p1) != 58 || p1 == pos) ? (let _ = wr64le(ctx, 32, 1) in ctx + (_ & 0)) :
  let _2 = wr64le(ctx, 8, p1 + 1) in
  let _3 = iterate(pool_sz_step, 32, ctx + (_2 & 0)) in
  (rd64le(ctx + (_3 & 0), 32) != 0 || rd64le(ctx, 56) == 0) ? (let _ = wr64le(ctx, 32, 1) in ctx + (_ & 0)) :
  let ids = rd64le(ctx, 16) in
  let szs = rd64le(ctx, 24) in
  let cnt = rd64le(ctx, 64) in
  let h = rd64le(ctx, 40) in
  let sz = rd64le(ctx, 48) in
  let fctx = ctx + 128 in
  let _f0 = wr64le(fctx, 0, ids) + wr64le(fctx, 8, h) + wr64le(fctx, 24, -1) in
  let _f1 = iterate(pool_find_step, cnt, fctx + (_f0 & 0)) in
  let found = rd64le(fctx + (_f1 & 0), 24) in
  let _ins = found >= 0 ?
    (rd64le(szs, found * 8) != sz ? wr64le(ctx, 32, 1) : 0) :
    (cnt >= 32 ? wr64le(ctx, 32, 1) :
     (wr64le(ids, cnt * 8, h) + wr64le(szs, cnt * 8, sz) + wr64le(ctx, 64, cnt + 1) + wr64le(ctx, 72, rd64le(ctx, 72) + sz))) in
  let p2 = rd64le(ctx, 8) in
  let _adv = buf_byte(spec, p2) == 44 ?
    (buf_byte(spec, p2 + 1) == 0 ? wr64le(ctx, 32, 1) : wr64le(ctx, 8, p2 + 1)) : 0 in
  ctx + ((_ins + _adv) & 0);

effect(mmap)
fn parse_pool(ctx:int, spec:int, ids:int, szs:int, out_cnt:int, out_bytes:int) -> int =
  (spec == 0 || buf_byte(spec, 0) == 0) ? 0 :
  let _0 = wr64le(ctx, 0, spec) + wr64le(ctx, 8, 0) + wr64le(ctx, 16, ids) + wr64le(ctx, 24, szs) +
           wr64le(ctx, 32, 0) + wr64le(ctx, 64, 0) + wr64le(ctx, 72, 0) in
  let _1 = iterate(pool_outer_step, 64, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 32) != 0 ? 0 :
  (let _2 = wr64le(out_cnt, 0, rd64le(ctx, 64)) + wr64le(out_bytes, 0, rd64le(ctx, 72)) in 1 + (_2 & 0));

effect(mmap)
fn ov_inner(ictx:int, j:int) -> int =
  rd64le(ictx, 24) != 0 ? ictx :
  let p_ids = rd64le(ictx, 0) in
  let cid = rd64le(ictx, 8) in
  rd64le(p_ids, j * 8) == cid ? (let _ = wr64le(ictx, 24, 1) in ictx + (_ & 0)) : ictx;

effect(mmap)
fn ov_outer(octx:int, i:int) -> int =
  let c_ids = rd64le(octx, 0) in
  let p_ids = rd64le(octx, 8) in
  let p_cnt = rd64le(octx, 16) in
  let ictx = octx + 64 in
  let _0 = wr64le(ictx, 0, p_ids) + wr64le(ictx, 8, rd64le(c_ids, i * 8)) + wr64le(ictx, 24, 0) in
  let _1 = iterate(ov_inner, p_cnt, ictx + (_0 & 0)) in
  rd64le(ictx + (_1 & 0), 24) != 0 ? (let _ = wr64le(octx, 24, rd64le(octx, 24) + 1) in octx + (_ & 0)) : octx;

fn u_div65536(v:int) -> int = (v >> 16) & 281474976710655;

fn grow_wasm_bytes(resv:int, par:int, scr:int) -> int =
  let needed = par + scr in
  u_le(needed, resv) != 0 ? resv : (u_div65536(needed + 65535) * 65536);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ctx = m + 8192 in
  let pids = m + 8704 in
  let pszs = m + 9216 in
  let cids = m + 9728 in
  let cszs = m + 10240 in
  let octx = m + 10752 in
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_0(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_1(m)) in 0 + (_ & 0)) :
  (ac == 3 && c_streq(box, cmd, s_2(m)) != 0) ?
    (parse_pool(ctx, argv_ptr(box, 2), cids, cszs, o1, o2) == 0 ? 2 :
     let _ = wr_cstr(1, box, s_3(m)) + wr_u64(1, box, tmp, rd64le(o1, 0)) +
             wr_cstr(1, box, s_4(m)) + wr_u64(1, box, tmp, rd64le(o2, 0)) +
             wr_cstr(1, box, s_5(m)) in 0 + (_ & 0)) :
  (ac == 5 && c_streq(box, cmd, s_6(m)) != 0) ?
    (let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     k3 == 0 ? 2 :
     let erep = rd64le(o3, 0) in
     u_gt(erep, 1) != 0 ? 2 :
     parse_pool(ctx, argv_ptr(box, 3), cids, cszs, o1, o2) == 0 ? 2 :
     let ccnt = rd64le(o1, 0) in
     let cbytes = rd64le(o2, 0) in
     erep == 1 ?
       (let _ = wr_cstr(1, box, s_7(m)) + wr_u64(1, box, tmp, cbytes) +
                wr_cstr(1, box, s_8(m)) + wr_u64(1, box, tmp, cbytes) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
     c_streq(box, argv_ptr(box, 2), s_10(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, cbytes) +
                wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, cbytes) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
     parse_pool(ctx, argv_ptr(box, 2), pids, pszs, o3, o4) == 0 ? 2 :
     let pcnt = rd64le(o3, 0) in
     let _o0 = wr64le(octx, 0, cids) + wr64le(octx, 8, pids) + wr64le(octx, 16, pcnt) + wr64le(octx, 24, 0) in
     let _o1 = iterate(ov_outer, ccnt, octx + (_o0 & 0)) in
     let ov = rd64le(octx + (_o1 & 0), 24) in
     ov == ccnt ?
       (let _ = wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
     ov == 0 ?
       (let _ = wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, cbytes) +
                wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, cbytes) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_7(m)) + wr_u64(1, box, tmp, cbytes) +
                wr_cstr(1, box, s_8(m)) + wr_u64(1, box, tmp, cbytes) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0))) :
  (ac == 5 && c_streq(box, cmd, s_14(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (k1==0||k2==0||k3==0) ? 2 :
     let resv = rd64le(o1, 0) in
     let par = rd64le(o2, 0) in
     let scr = rd64le(o3, 0) in
     u_gt(par, -1 - scr) != 0 ? 2 :
     let aft = grow_wasm_bytes(resv, par, scr) in
     let _ = wr_cstr(1, box, s_15(m)) + wr_u64(1, box, tmp, aft) +
             wr_cstr(1, box, s_16(m)) + wr_u64(1, box, tmp, u_div65536(aft)) +
             wr_cstr(1, box, s_17(m)) + wr_u64(1, box, tmp, u_gt(aft, resv)) +
             wr_cstr(1, box, s_18(m)) in 0 + (_ & 0)) :
  (ac == 5 && c_streq(box, cmd, s_19(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 3), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 4), o2) in
     (k1==0||k2==0) ? 2 :
     let el = rd64le(o1, 0) in
     let gs = rd64le(o2, 0) in
     (el==0||gs==0) ? 2 :
     let is4 = c_streq(box, argv_ptr(box, 2), s_20(m)) in
     let is8 = c_streq(box, argv_ptr(box, 2), s_21(m)) in
     (is4 == 0 && is8 == 0) ? 2 :
     let groups = (el + gs - 1) / gs in
     let dense = el * 4 in
     let cb = is4 != 0 ? (((el + 1) / 2) + groups * 2) : (el + groups * 2) in
     let _ = wr_cstr(1, box, s_22(m)) + wr_u64(1, box, tmp, cb) +
             wr_cstr(1, box, s_23(m)) + wr_u64(1, box, tmp, dense) +
             wr_cstr(1, box, s_24(m)) + wr_u64(1, box, tmp, u_lt(cb, dense)) +
             wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  (ac == 4 && c_streq(box, cmd, s_25(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     (k1==0||k2==0||rd64le(o2, 0)==0) ? 2 :
     let lh = fnv64_str(box, 0 - 3750763034362895579, argv_ptr(box, 2)) & 4294967295 in
     let _ = wr_cstr(1, box, s_26(m)) + wr_u64(1, box, tmp, rd64le(o2, 0)) +
             wr_cstr(1, box, s_27(m)) + wr_u64(1, box, tmp, rd64le(o1, 0)) +
             wr_cstr(1, box, s_28(m)) + wr_u64(1, box, tmp, lh) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  2;


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
