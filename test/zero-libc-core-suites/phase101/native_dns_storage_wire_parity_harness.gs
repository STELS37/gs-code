// Pure-GS zero-libc port for 09_phase101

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
  let _z0 = (buf_set_byte(m, 1024, 69) + buf_set_byte(m, 1025, 82) + buf_set_byte(m, 1026, 82) + buf_set_byte(m, 1027, 95) + buf_set_byte(m, 1028, 65) + buf_set_byte(m, 1029, 82) + buf_set_byte(m, 1030, 71) + buf_set_byte(m, 1031, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 10) + buf_set_byte(m, 1033, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 45) + buf_set_byte(m, 1041, 45) + buf_set_byte(m, 1042, 115) + buf_set_byte(m, 1043, 101) + buf_set_byte(m, 1044, 108) + buf_set_byte(m, 1045, 102) + buf_set_byte(m, 1046, 116) + buf_set_byte(m, 1047, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 115) + buf_set_byte(m, 1049, 116) + buf_set_byte(m, 1050, 0)) & 0 in
  m + 1040 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 83) + buf_set_byte(m, 1057, 69) + buf_set_byte(m, 1058, 76) + buf_set_byte(m, 1059, 70) + buf_set_byte(m, 1060, 84) + buf_set_byte(m, 1061, 69) + buf_set_byte(m, 1062, 83) + buf_set_byte(m, 1063, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 61) + buf_set_byte(m, 1065, 80) + buf_set_byte(m, 1066, 65) + buf_set_byte(m, 1067, 83) + buf_set_byte(m, 1068, 83) + buf_set_byte(m, 1069, 32) + buf_set_byte(m, 1070, 116) + buf_set_byte(m, 1071, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1072, 115) + buf_set_byte(m, 1073, 116) + buf_set_byte(m, 1074, 115) + buf_set_byte(m, 1075, 61) + buf_set_byte(m, 1076, 49) + buf_set_byte(m, 1077, 48) + buf_set_byte(m, 1078, 47) + buf_set_byte(m, 1079, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1080, 48) + buf_set_byte(m, 1081, 32) + buf_set_byte(m, 1082, 115) + buf_set_byte(m, 1083, 117) + buf_set_byte(m, 1084, 105) + buf_set_byte(m, 1085, 116) + buf_set_byte(m, 1086, 101) + buf_set_byte(m, 1087, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1088, 110) + buf_set_byte(m, 1089, 97) + buf_set_byte(m, 1090, 116) + buf_set_byte(m, 1091, 105) + buf_set_byte(m, 1092, 118) + buf_set_byte(m, 1093, 101) + buf_set_byte(m, 1094, 45) + buf_set_byte(m, 1095, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 1096, 110) + buf_set_byte(m, 1097, 115) + buf_set_byte(m, 1098, 45) + buf_set_byte(m, 1099, 115) + buf_set_byte(m, 1100, 116) + buf_set_byte(m, 1101, 111) + buf_set_byte(m, 1102, 114) + buf_set_byte(m, 1103, 97)) & 0 in
  let _z6 = (buf_set_byte(m, 1104, 103) + buf_set_byte(m, 1105, 101) + buf_set_byte(m, 1106, 45) + buf_set_byte(m, 1107, 119) + buf_set_byte(m, 1108, 105) + buf_set_byte(m, 1109, 114) + buf_set_byte(m, 1110, 101) + buf_set_byte(m, 1111, 45)) & 0 in
  let _z7 = (buf_set_byte(m, 1112, 112) + buf_set_byte(m, 1113, 97) + buf_set_byte(m, 1114, 114) + buf_set_byte(m, 1115, 105) + buf_set_byte(m, 1116, 116) + buf_set_byte(m, 1117, 121) + buf_set_byte(m, 1118, 32) + buf_set_byte(m, 1119, 112)) & 0 in
  let _z8 = (buf_set_byte(m, 1120, 104) + buf_set_byte(m, 1121, 97) + buf_set_byte(m, 1122, 115) + buf_set_byte(m, 1123, 101) + buf_set_byte(m, 1124, 61) + buf_set_byte(m, 1125, 49) + buf_set_byte(m, 1126, 48) + buf_set_byte(m, 1127, 49)) & 0 in
  let _z9 = (buf_set_byte(m, 1128, 10) + buf_set_byte(m, 1129, 0)) & 0 in
  m + 1056 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 100) + buf_set_byte(m, 1137, 110) + buf_set_byte(m, 1138, 115) + buf_set_byte(m, 1139, 95) + buf_set_byte(m, 1140, 113) + buf_set_byte(m, 1141, 117) + buf_set_byte(m, 1142, 101) + buf_set_byte(m, 1143, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 121) + buf_set_byte(m, 1145, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 95) + buf_set_byte(m, 1156, 80) + buf_set_byte(m, 1157, 65) + buf_set_byte(m, 1158, 82) + buf_set_byte(m, 1159, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 69) + buf_set_byte(m, 1161, 10) + buf_set_byte(m, 1162, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 95) + buf_set_byte(m, 1172, 81) + buf_set_byte(m, 1173, 85) + buf_set_byte(m, 1174, 69) + buf_set_byte(m, 1175, 82)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 89) + buf_set_byte(m, 1177, 10) + buf_set_byte(m, 1178, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 10) + buf_set_byte(m, 1185, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 100) + buf_set_byte(m, 1201, 110) + buf_set_byte(m, 1202, 115) + buf_set_byte(m, 1203, 95) + buf_set_byte(m, 1204, 118) + buf_set_byte(m, 1205, 97) + buf_set_byte(m, 1206, 108) + buf_set_byte(m, 1207, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 100) + buf_set_byte(m, 1209, 97) + buf_set_byte(m, 1210, 116) + buf_set_byte(m, 1211, 101) + buf_set_byte(m, 1212, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 69) + buf_set_byte(m, 1217, 82) + buf_set_byte(m, 1218, 82) + buf_set_byte(m, 1219, 95) + buf_set_byte(m, 1220, 72) + buf_set_byte(m, 1221, 69) + buf_set_byte(m, 1222, 88) + buf_set_byte(m, 1223, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 73) + buf_set_byte(m, 1233, 78) + buf_set_byte(m, 1234, 86) + buf_set_byte(m, 1235, 65) + buf_set_byte(m, 1236, 76) + buf_set_byte(m, 1237, 73) + buf_set_byte(m, 1238, 68) + buf_set_byte(m, 1239, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 79) + buf_set_byte(m, 1249, 75) + buf_set_byte(m, 1250, 10) + buf_set_byte(m, 1251, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 103) + buf_set_byte(m, 1265, 115) + buf_set_byte(m, 1266, 114) + buf_set_byte(m, 1267, 112) + buf_set_byte(m, 1268, 95) + buf_set_byte(m, 1269, 103) + buf_set_byte(m, 1270, 101) + buf_set_byte(m, 1271, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 109) + buf_set_byte(m, 1273, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 79) + buf_set_byte(m, 1281, 75) + buf_set_byte(m, 1282, 32) + buf_set_byte(m, 1283, 102) + buf_set_byte(m, 1284, 114) + buf_set_byte(m, 1285, 101) + buf_set_byte(m, 1286, 101) + buf_set_byte(m, 1287, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 69) + buf_set_byte(m, 1297, 82) + buf_set_byte(m, 1298, 82) + buf_set_byte(m, 1299, 95) + buf_set_byte(m, 1300, 67) + buf_set_byte(m, 1301, 77) + buf_set_byte(m, 1302, 68) + buf_set_byte(m, 1303, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 0)) & 0 in
  m + 1296 + ((_z0 + _z1) & 0);


effect(mmap)
fn enc_lbl_copy_step(ctx:int, k:int) -> int =
  let host = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let start = rd64le(ctx, 16) in
  let pos = rd64le(ctx, 24) in
  let _ = buf_set_byte(out, pos + k, buf_byte(host, start + k)) in
  ctx + (_ & 0);

effect(mmap)
fn enc_lbl_scan_step(ctx:int, step:int) -> int =
  let host = rd64le(ctx, 0) in
  let n = rd64le(ctx, 32) in
  let i = rd64le(ctx, 40) in
  (i >= n || buf_byte(host, i) == 46) ? ctx :
  (let _ = wr64le(ctx, 40, i + 1) in ctx + (_ & 0));

effect(mmap)
fn enc_dns_outer_step(ctx:int, step:int) -> int =
  let err = rd64le(ctx, 48) in
  let n = rd64le(ctx, 32) in
  let i = rd64le(ctx, 40) in
  (err != 0 || i >= n) ? ctx :
  let _0 = wr64le(ctx, 16, i) in
  let _1 = iterate(enc_lbl_scan_step, 256, ctx + (_0 & 0)) in
  let j = rd64le(ctx + (_1 & 0), 40) in
  let llen = j - i in
  (llen == 0 || llen > 63) ? (let _ = wr64le(ctx, 48, 3) in ctx + (_ & 0)) :
  let pos = rd64le(ctx, 24) in
  let cap = rd64le(ctx, 56) in
  (pos + 1 + llen + 1 > cap || pos + 1 + llen >= 255) ? (let _ = wr64le(ctx, 48, 4) in ctx + (_ & 0)) :
  let out = rd64le(ctx, 8) in
  let _b = buf_set_byte(out, pos, llen) + wr64le(ctx, 24, pos + 1) in
  let _c = iterate(enc_lbl_copy_step, llen, ctx + (_b & 0)) in
  let host = rd64le(ctx, 0) in
  let ni = (j < n && buf_byte(host, j) == 46) ? (j + 1) : j in
  let _d = wr64le(ctx, 24, pos + 1 + llen) + wr64le(ctx, 40, ni) in
  ctx + ((_c + _d) & 0);

effect(mmap)
fn build_dns_query(ctx:int, box:int, id:int, host:int, qtype:int, out:int, cap:int, out_len:int) -> int =
  cap < 16 ? 2 :
  let _h = put_u16be(out, 0, id & 65535) + put_u16be(out, 2, 256) + put_u16be(out, 4, 1) +
           put_u16be(out, 6, 0) + put_u16be(out, 8, 0) + put_u16be(out, 10, 0) in
  let n = c_strlen(box, host) in
  let rc = (n == 0 || (n == 1 && buf_byte(host, 0) == 46)) ?
    (let _ = buf_set_byte(out, 12, 0) + wr64le(ctx, 24, 1) in 0 + (_ & 0)) :
    (let _0 = wr64le(ctx, 0, host) + wr64le(ctx, 8, out + 12) + wr64le(ctx, 24, 0) +
              wr64le(ctx, 32, n) + wr64le(ctx, 40, 0) + wr64le(ctx, 48, 0) + wr64le(ctx, 56, cap - 16) in
     let _1 = iterate(enc_dns_outer_step, 128, ctx + (_0 & 0)) in
     let e = rd64le(ctx + (_1 & 0), 48) in
     e != 0 ? e :
     let pos = rd64le(ctx, 24) in
     (pos + 1 > cap - 16) ? 4 :
     (let _ = buf_set_byte(out + 12, pos, 0) + wr64le(ctx, 24, pos + 1) in 0 + (_ & 0))) in
  rc != 0 ? rc :
  let nlen = rd64le(ctx, 24) in
  let _t = put_u16be(out, 12 + nlen, qtype & 65535) + put_u16be(out, 14 + nlen, 1) + wr64le(out_len, 0, 16 + nlen) in
  0 + ((_h + _t) & 0);

effect(mmap)
fn val_dns_step(ctx:int, step:int) -> int =
  let st = rd64le(ctx, 32) in
  st != 0 ? ctx :
  let pkt = rd64le(ctx, 0) in
  let plen = rd64le(ctx, 8) in
  let off = rd64le(ctx, 16) in
  off >= plen ? (let _ = wr64le(ctx, 32, 5) in ctx + (_ & 0)) :
  let b = buf_byte(pkt, off) in
  b == 0 ? (let _ = wr64le(ctx, 16, off + 1) + wr64le(ctx, 32, 1) in ctx + (_ & 0)) :
  (b & 192) == 192 ?
    (off + 1 >= plen ? (let _ = wr64le(ctx, 32, 6) in ctx + (_ & 0)) :
     let tgt = ((b & 63) << 8) | buf_byte(pkt, off + 1) in
     (tgt >= off || tgt < 12) ? (let _ = wr64le(ctx, 32, 7) in ctx + (_ & 0)) :
     let hops = rd64le(ctx, 24) + 1 in
     hops > 8 ? (let _ = wr64le(ctx, 32, 8) in ctx + (_ & 0)) :
     (let _ = wr64le(ctx, 24, hops) + wr64le(ctx, 16, tgt) in ctx + (_ & 0))) :
  (b & 192) != 0 ? (let _ = wr64le(ctx, 32, 9) in ctx + (_ & 0)) :
  b > 63 ? (let _ = wr64le(ctx, 32, 10) in ctx + (_ & 0)) :
  (off + 1 + b > plen) ? (let _ = wr64le(ctx, 32, 5) in ctx + (_ & 0)) :
  let tot = rd64le(ctx, 40) + b + 1 in
  tot > 255 ? (let _ = wr64le(ctx, 32, 11) in ctx + (_ & 0)) :
  (let _ = wr64le(ctx, 40, tot) + wr64le(ctx, 16, off + 1 + b) in ctx + (_ & 0));

effect(mmap)
fn validate_dns_pkt(ctx:int, pkt:int, plen:int) -> int =
  plen < 12 ? 3 :
  get_u16be(pkt, 4) == 0 ? 4 :
  let _0 = wr64le(ctx, 0, pkt) + wr64le(ctx, 8, plen) + wr64le(ctx, 16, 12) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) + wr64le(ctx, 40, 0) in
  let _1 = iterate(val_dns_step, 300, ctx + (_0 & 0)) in
  let st = rd64le(ctx + (_1 & 0), 32) in
  st != 1 ? (st == 0 ? 5 : st) :
  (rd64le(ctx, 16) + 4 > plen) ? 12 : 0;

effect(mmap)
fn check_gsrp(pg:int, hdr:int, slot:int, rows:int, out_rem:int) -> int =
  (u_lt(pg, 512) != 0 || (pg & 511) != 0) ? 3 :
  (u_lt(hdr, 16) != 0 || u_ge(hdr, pg) != 0) ? 4 :
  let usable = pg - hdr in
  (slot == 0 || u_gt(slot, usable) != 0) ? 5 :
  let need = rows * slot in
  (rows != 0 && (need / rows) != slot) ? 6 :
  u_gt(need, usable) != 0 ? 7 :
  (let _ = wr64le(out_rem, 0, usable - need) in 0 + (_ & 0));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let ctx = m + 8192 in
  let buf = m + 8704 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 4), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_4(m)) in 2 + (_ & 0)) :
     let rc = build_dns_query(ctx, box, rd64le(o1, 0), argv_ptr(box, 3), rd64le(o2, 0), buf, 512, o3) in
     rc != 0 ? (let _ = wr_cstr(2, box, s_5(m)) in rc + (_ & 0)) :
     (let _ = wr_hex_bytes(1, box, tmp, buf, rd64le(o3, 0)) + wr_cstr(1, box, s_6(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_7(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let dk = decode_hex(box, argv_ptr(box, 2), buf, 512, o1) in
     dk == 0 ? (let _ = wr_cstr(2, box, s_8(m)) in 2 + (_ & 0)) :
     let rc = validate_dns_pkt(ctx, buf, rd64le(o1, 0)) in
     rc != 0 ? (let _ = wr_cstr(1, box, s_9(m)) in rc + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_10(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_11(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     (k1==0||k2==0||k3==0||k4==0) ? (let _ = wr_cstr(2, box, s_4(m)) in 2 + (_ & 0)) :
     let rc = check_gsrp(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), o5) in
     rc != 0 ? (let _ = wr_cstr(1, box, s_9(m)) in rc + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, rd64le(o5, 0)) + wr_cstr(1, box, s_6(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(2, box, s_13(m)) in 1 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
