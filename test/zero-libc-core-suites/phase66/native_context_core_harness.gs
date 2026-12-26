// Pure-GS zero-libc port for 07_phase66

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
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 99) + buf_set_byte(m, 1094, 111) + buf_set_byte(m, 1095, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 116) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 120) + buf_set_byte(m, 1099, 116) + buf_set_byte(m, 1100, 61) + buf_set_byte(m, 1101, 56) + buf_set_byte(m, 1102, 47) + buf_set_byte(m, 1103, 56)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 10) + buf_set_byte(m, 1105, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 112) + buf_set_byte(m, 1121, 114) + buf_set_byte(m, 1122, 111) + buf_set_byte(m, 1123, 106) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 99) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 80) + buf_set_byte(m, 1153, 65) + buf_set_byte(m, 1154, 83) + buf_set_byte(m, 1155, 83) + buf_set_byte(m, 1156, 32) + buf_set_byte(m, 1157, 116) + buf_set_byte(m, 1158, 114) + buf_set_byte(m, 1159, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 110) + buf_set_byte(m, 1161, 115) + buf_set_byte(m, 1162, 112) + buf_set_byte(m, 1163, 111) + buf_set_byte(m, 1164, 114) + buf_set_byte(m, 1165, 116) + buf_set_byte(m, 1166, 61) + buf_set_byte(m, 1167, 100)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 97) + buf_set_byte(m, 1169, 103) + buf_set_byte(m, 1170, 32) + buf_set_byte(m, 1171, 102) + buf_set_byte(m, 1172, 110) + buf_set_byte(m, 1173, 67) + buf_set_byte(m, 1174, 111) + buf_set_byte(m, 1175, 117)) & 0 in
  let _z3 = (buf_set_byte(m, 1176, 110) + buf_set_byte(m, 1177, 116) + buf_set_byte(m, 1178, 61) + buf_set_byte(m, 1179, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 32) + buf_set_byte(m, 1185, 101) + buf_set_byte(m, 1186, 110) + buf_set_byte(m, 1187, 116) + buf_set_byte(m, 1188, 114) + buf_set_byte(m, 1189, 121) + buf_set_byte(m, 1190, 61) + buf_set_byte(m, 1191, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 105) + buf_set_byte(m, 1201, 109) + buf_set_byte(m, 1202, 112) + buf_set_byte(m, 1203, 108) + buf_set_byte(m, 1204, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 99) + buf_set_byte(m, 1217, 111) + buf_set_byte(m, 1218, 110) + buf_set_byte(m, 1219, 116) + buf_set_byte(m, 1220, 114) + buf_set_byte(m, 1221, 97) + buf_set_byte(m, 1222, 99) + buf_set_byte(m, 1223, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 115) + buf_set_byte(m, 1225, 0)) & 0 in
  m + 1216 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 32) + buf_set_byte(m, 1233, 98) + buf_set_byte(m, 1234, 114) + buf_set_byte(m, 1235, 105) + buf_set_byte(m, 1236, 100) + buf_set_byte(m, 1237, 103) + buf_set_byte(m, 1238, 101) + buf_set_byte(m, 1239, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 110) + buf_set_byte(m, 1249, 111) + buf_set_byte(m, 1250, 110) + buf_set_byte(m, 1251, 101) + buf_set_byte(m, 1252, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 32) + buf_set_byte(m, 1265, 108) + buf_set_byte(m, 1266, 101) + buf_set_byte(m, 1267, 97) + buf_set_byte(m, 1268, 102) + buf_set_byte(m, 1269, 61) + buf_set_byte(m, 1270, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 117) + buf_set_byte(m, 1282, 110) + buf_set_byte(m, 1283, 101) + buf_set_byte(m, 1284, 120) + buf_set_byte(m, 1285, 112) + buf_set_byte(m, 1286, 97) + buf_set_byte(m, 1287, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 100) + buf_set_byte(m, 1289, 101) + buf_set_byte(m, 1290, 100) + buf_set_byte(m, 1291, 61) + buf_set_byte(m, 1292, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 100) + buf_set_byte(m, 1313, 101) + buf_set_byte(m, 1314, 108) + buf_set_byte(m, 1315, 116) + buf_set_byte(m, 1316, 97) + buf_set_byte(m, 1317, 95) + buf_set_byte(m, 1318, 111) + buf_set_byte(m, 1319, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 106) + buf_set_byte(m, 1321, 101) + buf_set_byte(m, 1322, 99) + buf_set_byte(m, 1323, 116) + buf_set_byte(m, 1324, 115) + buf_set_byte(m, 1325, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 80) + buf_set_byte(m, 1329, 65) + buf_set_byte(m, 1330, 83) + buf_set_byte(m, 1331, 83) + buf_set_byte(m, 1332, 32) + buf_set_byte(m, 1333, 116) + buf_set_byte(m, 1334, 114) + buf_set_byte(m, 1335, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 110) + buf_set_byte(m, 1337, 115) + buf_set_byte(m, 1338, 112) + buf_set_byte(m, 1339, 111) + buf_set_byte(m, 1340, 114) + buf_set_byte(m, 1341, 116) + buf_set_byte(m, 1342, 61) + buf_set_byte(m, 1343, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 1344, 98) + buf_set_byte(m, 1345, 106) + buf_set_byte(m, 1346, 101) + buf_set_byte(m, 1347, 99) + buf_set_byte(m, 1348, 116) + buf_set_byte(m, 1349, 115) + buf_set_byte(m, 1350, 32) + buf_set_byte(m, 1351, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 1352, 109) + buf_set_byte(m, 1353, 105) + buf_set_byte(m, 1354, 116) + buf_set_byte(m, 1355, 116) + buf_set_byte(m, 1356, 101) + buf_set_byte(m, 1357, 100) + buf_set_byte(m, 1358, 61) + buf_set_byte(m, 1359, 0)) & 0 in
  m + 1328 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 114) + buf_set_byte(m, 1362, 101) + buf_set_byte(m, 1363, 117) + buf_set_byte(m, 1364, 115) + buf_set_byte(m, 1365, 101) + buf_set_byte(m, 1366, 100) + buf_set_byte(m, 1367, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 115) + buf_set_byte(m, 1377, 104) + buf_set_byte(m, 1378, 97) + buf_set_byte(m, 1379, 114) + buf_set_byte(m, 1380, 101) + buf_set_byte(m, 1381, 100) + buf_set_byte(m, 1382, 95) + buf_set_byte(m, 1383, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 99) + buf_set_byte(m, 1385, 97) + buf_set_byte(m, 1386, 110) + buf_set_byte(m, 1387, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 80) + buf_set_byte(m, 1393, 65) + buf_set_byte(m, 1394, 83) + buf_set_byte(m, 1395, 83) + buf_set_byte(m, 1396, 32) + buf_set_byte(m, 1397, 115) + buf_set_byte(m, 1398, 99) + buf_set_byte(m, 1399, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 110) + buf_set_byte(m, 1401, 115) + buf_set_byte(m, 1402, 80) + buf_set_byte(m, 1403, 101) + buf_set_byte(m, 1404, 114) + buf_set_byte(m, 1405, 102) + buf_set_byte(m, 1406, 111) + buf_set_byte(m, 1407, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1408, 109) + buf_set_byte(m, 1409, 101) + buf_set_byte(m, 1410, 100) + buf_set_byte(m, 1411, 61) + buf_set_byte(m, 1412, 49) + buf_set_byte(m, 1413, 32) + buf_set_byte(m, 1414, 115) + buf_set_byte(m, 1415, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1416, 97) + buf_set_byte(m, 1417, 110) + buf_set_byte(m, 1418, 115) + buf_set_byte(m, 1419, 82) + buf_set_byte(m, 1420, 101) + buf_set_byte(m, 1421, 117) + buf_set_byte(m, 1422, 115) + buf_set_byte(m, 1423, 101)) & 0 in
  let _z4 = (buf_set_byte(m, 1424, 100) + buf_set_byte(m, 1425, 61) + buf_set_byte(m, 1426, 0)) & 0 in
  m + 1392 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 32) + buf_set_byte(m, 1441, 117) + buf_set_byte(m, 1442, 110) + buf_set_byte(m, 1443, 105) + buf_set_byte(m, 1444, 113) + buf_set_byte(m, 1445, 117) + buf_set_byte(m, 1446, 101) + buf_set_byte(m, 1447, 78)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 111) + buf_set_byte(m, 1449, 100) + buf_set_byte(m, 1450, 101) + buf_set_byte(m, 1451, 115) + buf_set_byte(m, 1452, 61) + buf_set_byte(m, 1453, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 118) + buf_set_byte(m, 1457, 101) + buf_set_byte(m, 1458, 114) + buf_set_byte(m, 1459, 105) + buf_set_byte(m, 1460, 102) + buf_set_byte(m, 1461, 121) + buf_set_byte(m, 1462, 95) + buf_set_byte(m, 1463, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 98) + buf_set_byte(m, 1465, 106) + buf_set_byte(m, 1466, 101) + buf_set_byte(m, 1467, 99) + buf_set_byte(m, 1468, 116) + buf_set_byte(m, 1469, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 69) + buf_set_byte(m, 1473, 82) + buf_set_byte(m, 1474, 82) + buf_set_byte(m, 1475, 61) + buf_set_byte(m, 1476, 102) + buf_set_byte(m, 1477, 105) + buf_set_byte(m, 1478, 110) + buf_set_byte(m, 1479, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 101) + buf_set_byte(m, 1481, 114) + buf_set_byte(m, 1482, 112) + buf_set_byte(m, 1483, 114) + buf_set_byte(m, 1484, 105) + buf_set_byte(m, 1485, 110) + buf_set_byte(m, 1486, 116) + buf_set_byte(m, 1487, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1488, 109) + buf_set_byte(m, 1489, 105) + buf_set_byte(m, 1490, 115) + buf_set_byte(m, 1491, 109) + buf_set_byte(m, 1492, 97) + buf_set_byte(m, 1493, 116) + buf_set_byte(m, 1494, 99) + buf_set_byte(m, 1495, 104)) & 0 in
  let _z3 = (buf_set_byte(m, 1496, 10) + buf_set_byte(m, 1497, 0)) & 0 in
  m + 1472 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 80) + buf_set_byte(m, 1505, 65) + buf_set_byte(m, 1506, 83) + buf_set_byte(m, 1507, 83) + buf_set_byte(m, 1508, 32) + buf_set_byte(m, 1509, 115) + buf_set_byte(m, 1510, 116) + buf_set_byte(m, 1511, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 116) + buf_set_byte(m, 1513, 117) + buf_set_byte(m, 1514, 115) + buf_set_byte(m, 1515, 61) + buf_set_byte(m, 1516, 111) + buf_set_byte(m, 1517, 107) + buf_set_byte(m, 1518, 10) + buf_set_byte(m, 1519, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 115) + buf_set_byte(m, 1521, 111) + buf_set_byte(m, 1522, 117) + buf_set_byte(m, 1523, 114) + buf_set_byte(m, 1524, 99) + buf_set_byte(m, 1525, 101) + buf_set_byte(m, 1526, 95) + buf_set_byte(m, 1527, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 105) + buf_set_byte(m, 1529, 101) + buf_set_byte(m, 1530, 119) + buf_set_byte(m, 1531, 0)) & 0 in
  m + 1520 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 69) + buf_set_byte(m, 1537, 82) + buf_set_byte(m, 1538, 82) + buf_set_byte(m, 1539, 61) + buf_set_byte(m, 1540, 115) + buf_set_byte(m, 1541, 111) + buf_set_byte(m, 1542, 117) + buf_set_byte(m, 1543, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 99) + buf_set_byte(m, 1545, 101) + buf_set_byte(m, 1546, 95) + buf_set_byte(m, 1547, 101) + buf_set_byte(m, 1548, 120) + buf_set_byte(m, 1549, 112) + buf_set_byte(m, 1550, 97) + buf_set_byte(m, 1551, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1552, 115) + buf_set_byte(m, 1553, 105) + buf_set_byte(m, 1554, 111) + buf_set_byte(m, 1555, 110) + buf_set_byte(m, 1556, 95) + buf_set_byte(m, 1557, 108) + buf_set_byte(m, 1558, 105) + buf_set_byte(m, 1559, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 1560, 105) + buf_set_byte(m, 1561, 116) + buf_set_byte(m, 1562, 10) + buf_set_byte(m, 1563, 0)) & 0 in
  m + 1536 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 80) + buf_set_byte(m, 1569, 65) + buf_set_byte(m, 1570, 83) + buf_set_byte(m, 1571, 83) + buf_set_byte(m, 1572, 32) + buf_set_byte(m, 1573, 116) + buf_set_byte(m, 1574, 114) + buf_set_byte(m, 1575, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 110) + buf_set_byte(m, 1577, 115) + buf_set_byte(m, 1578, 112) + buf_set_byte(m, 1579, 111) + buf_set_byte(m, 1580, 114) + buf_set_byte(m, 1581, 116) + buf_set_byte(m, 1582, 61) + buf_set_byte(m, 1583, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1584, 111) + buf_set_byte(m, 1585, 117) + buf_set_byte(m, 1586, 114) + buf_set_byte(m, 1587, 99) + buf_set_byte(m, 1588, 101) + buf_set_byte(m, 1589, 32) + buf_set_byte(m, 1590, 101) + buf_set_byte(m, 1591, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 1592, 105) + buf_set_byte(m, 1593, 116) + buf_set_byte(m, 1594, 116) + buf_set_byte(m, 1595, 101) + buf_set_byte(m, 1596, 100) + buf_set_byte(m, 1597, 79) + buf_set_byte(m, 1598, 98) + buf_set_byte(m, 1599, 106)) & 0 in
  let _z4 = (buf_set_byte(m, 1600, 101) + buf_set_byte(m, 1601, 99) + buf_set_byte(m, 1602, 116) + buf_set_byte(m, 1603, 115) + buf_set_byte(m, 1604, 61) + buf_set_byte(m, 1605, 48) + buf_set_byte(m, 1606, 32) + buf_set_byte(m, 1607, 105)) & 0 in
  let _z5 = (buf_set_byte(m, 1608, 110) + buf_set_byte(m, 1609, 99) + buf_set_byte(m, 1610, 108) + buf_set_byte(m, 1611, 117) + buf_set_byte(m, 1612, 100) + buf_set_byte(m, 1613, 101) + buf_set_byte(m, 1614, 115) + buf_set_byte(m, 1615, 85)) & 0 in
  let _z6 = (buf_set_byte(m, 1616, 110) + buf_set_byte(m, 1617, 114) + buf_set_byte(m, 1618, 101) + buf_set_byte(m, 1619, 108) + buf_set_byte(m, 1620, 97) + buf_set_byte(m, 1621, 116) + buf_set_byte(m, 1622, 101) + buf_set_byte(m, 1623, 100)) & 0 in
  let _z7 = (buf_set_byte(m, 1624, 61) + buf_set_byte(m, 1625, 48) + buf_set_byte(m, 1626, 32) + buf_set_byte(m, 1627, 105) + buf_set_byte(m, 1628, 110) + buf_set_byte(m, 1629, 99) + buf_set_byte(m, 1630, 108) + buf_set_byte(m, 1631, 117)) & 0 in
  let _z8 = (buf_set_byte(m, 1632, 100) + buf_set_byte(m, 1633, 101) + buf_set_byte(m, 1634, 115) + buf_set_byte(m, 1635, 73) + buf_set_byte(m, 1636, 109) + buf_set_byte(m, 1637, 112) + buf_set_byte(m, 1638, 108) + buf_set_byte(m, 1639, 61)) & 0 in
  let _z9 = (buf_set_byte(m, 1640, 0)) & 0 in
  m + 1568 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1648, 69) + buf_set_byte(m, 1649, 82) + buf_set_byte(m, 1650, 82) + buf_set_byte(m, 1651, 61) + buf_set_byte(m, 1652, 117) + buf_set_byte(m, 1653, 110) + buf_set_byte(m, 1654, 107) + buf_set_byte(m, 1655, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1656, 111) + buf_set_byte(m, 1657, 119) + buf_set_byte(m, 1658, 110) + buf_set_byte(m, 1659, 95) + buf_set_byte(m, 1660, 99) + buf_set_byte(m, 1661, 109) + buf_set_byte(m, 1662, 100) + buf_set_byte(m, 1663, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1664, 0)) & 0 in
  m + 1648 + ((_z0 + _z1 + _z2) & 0);


effect(mmap)
fn pop_step(ctx:int, i:int) -> int =
  let x = rd64le(ctx, 0) in
  let c = rd64le(ctx, 8) in
  let _ = wr64le(ctx, 8, c + ((x >> i) & 1)) in
  ctx + (_ & 0);

effect(mmap)
fn popcount32(ctx:int, x:int) -> int =
  let _0 = wr64le(ctx, 0, x & 4294967295) + wr64le(ctx, 8, 0) in
  let _1 = iterate(pop_step, 32, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 8);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let ctx = m + 640 in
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
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let mode = rd64le(o1, 0) in
     let depth = rd64le(o2, 0) in
     let dep = rd64le(o3, 0) in
     ((mode != 0 && mode != 1) || (dep != 0 && dep != 1) || depth < 0 || depth > 8) ?
       (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let fnc = mode == 1 ? 1 : depth == 0 ? 1 : dep == 1 ? 2 : depth == 1 ? 2 : 3 in
     let bm = (mode == 1 || depth == 0) ? -1 : dep in
     let lm = (mode == 1 || depth == 0 || dep == 1 || depth == 1) ? -1 : dep in
     let unex = (mode == 0 && (depth == 0 || (dep == 0 && depth == 1))) ? 1 : 0 in
     let _ = wr_cstr(1, box, s_5(m)) + wr_i64(1, box, tmp, fnc) +
             wr_cstr(1, box, s_6(m)) + wr_cstr(1, box, mode == 0 ? s_7(m) : s_8(m)) +
             wr_cstr(1, box, s_9(m)) + wr_cstr(1, box, bm < 0 ? s_10(m) : bm == 0 ? s_7(m) : s_8(m)) +
             wr_cstr(1, box, s_11(m)) + wr_cstr(1, box, lm < 0 ? s_10(m) : lm == 0 ? s_7(m) : s_8(m)) +
             wr_cstr(1, box, s_12(m)) + wr_i64(1, box, tmp, unex) + wr_cstr(1, box, s_13(m)) in
     0 + (_ & 0)) :
  c_streq(box, cmd, s_14(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let kn = rd64le(o1, 0) in
     let rq = rd64le(o2, 0) in
     (kn < 0 || kn > 65535 || rq < 0 || rq > 65535) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let em = popcount32(ctx, rq & (kn ^ -1)) in
     let re = popcount32(ctx, rq & kn) in
     let _ = wr_cstr(1, box, s_15(m)) + wr_i64(1, box, tmp, em) +
             wr_cstr(1, box, s_16(m)) + wr_i64(1, box, tmp, re) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_17(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     let dp = rd64le(o2, 0) in
     (cnt < 1 || cnt > 10000 || dp < 1 || dp > 1024) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_18(m)) + wr_i64(1, box, tmp, cnt - 1) +
             wr_cstr(1, box, s_19(m)) + wr_i64(1, box, tmp, dp + 1) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_20(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let t = rd64le(o1, 0) in
     (k1 == 0 || (t != 0 && t != 1)) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     t == 1 ? (let _ = wr_cstr(1, box, s_21(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_22(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_23(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let mode = rd64le(o1, 0) in
     let dd = rd64le(o2, 0) in
     let lim = rd64le(o3, 0) in
     ((mode != 0 && mode != 1) || dd < 0 || lim < 1 || lim > 256) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     dd > lim ? (let _ = wr_cstr(1, box, s_24(m)) in 2 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_25(m)) +
             wr_i64(1, box, tmp, mode == 0 ? 1 : 0) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_26(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
