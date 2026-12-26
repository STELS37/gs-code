// Pure-GS zero-libc port for 12_phase72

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
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 109) + buf_set_byte(m, 1094, 97) + buf_set_byte(m, 1095, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 104) + buf_set_byte(m, 1097, 105) + buf_set_byte(m, 1098, 110) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 95) + buf_set_byte(m, 1101, 108) + buf_set_byte(m, 1102, 105) + buf_set_byte(m, 1103, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 117) + buf_set_byte(m, 1105, 120) + buf_set_byte(m, 1106, 95) + buf_set_byte(m, 1107, 115) + buf_set_byte(m, 1108, 116) + buf_set_byte(m, 1109, 114) + buf_set_byte(m, 1110, 101) + buf_set_byte(m, 1111, 97)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 109) + buf_set_byte(m, 1113, 61) + buf_set_byte(m, 1114, 56) + buf_set_byte(m, 1115, 47) + buf_set_byte(m, 1116, 56) + buf_set_byte(m, 1117, 10) + buf_set_byte(m, 1118, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 102) + buf_set_byte(m, 1121, 114) + buf_set_byte(m, 1122, 97) + buf_set_byte(m, 1123, 109) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 95) + buf_set_byte(m, 1126, 115) + buf_set_byte(m, 1127, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 122) + buf_set_byte(m, 1129, 101) + buf_set_byte(m, 1130, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 99) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 105) + buf_set_byte(m, 1153, 110) + buf_set_byte(m, 1154, 116) + buf_set_byte(m, 1155, 115) + buf_set_byte(m, 1156, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 116) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 120) + buf_set_byte(m, 1171, 116) + buf_set_byte(m, 1172, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 69) + buf_set_byte(m, 1185, 82) + buf_set_byte(m, 1186, 82) + buf_set_byte(m, 1187, 61) + buf_set_byte(m, 1188, 105) + buf_set_byte(m, 1189, 110) + buf_set_byte(m, 1190, 118) + buf_set_byte(m, 1191, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 108) + buf_set_byte(m, 1193, 105) + buf_set_byte(m, 1194, 100) + buf_set_byte(m, 1195, 95) + buf_set_byte(m, 1196, 116) + buf_set_byte(m, 1197, 121) + buf_set_byte(m, 1198, 112) + buf_set_byte(m, 1199, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 10) + buf_set_byte(m, 1201, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 69) + buf_set_byte(m, 1217, 82) + buf_set_byte(m, 1218, 82) + buf_set_byte(m, 1219, 61) + buf_set_byte(m, 1220, 105) + buf_set_byte(m, 1221, 110) + buf_set_byte(m, 1222, 118) + buf_set_byte(m, 1223, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 108) + buf_set_byte(m, 1225, 105) + buf_set_byte(m, 1226, 100) + buf_set_byte(m, 1227, 95) + buf_set_byte(m, 1228, 99) + buf_set_byte(m, 1229, 111) + buf_set_byte(m, 1230, 117) + buf_set_byte(m, 1231, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1232, 116) + buf_set_byte(m, 1233, 10) + buf_set_byte(m, 1234, 0)) & 0 in
  m + 1216 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 69) + buf_set_byte(m, 1249, 82) + buf_set_byte(m, 1250, 82) + buf_set_byte(m, 1251, 61) + buf_set_byte(m, 1252, 111) + buf_set_byte(m, 1253, 118) + buf_set_byte(m, 1254, 101) + buf_set_byte(m, 1255, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 102) + buf_set_byte(m, 1257, 108) + buf_set_byte(m, 1258, 111) + buf_set_byte(m, 1259, 119) + buf_set_byte(m, 1260, 10) + buf_set_byte(m, 1261, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 79) + buf_set_byte(m, 1265, 75) + buf_set_byte(m, 1266, 32) + buf_set_byte(m, 1267, 102) + buf_set_byte(m, 1268, 114) + buf_set_byte(m, 1269, 97) + buf_set_byte(m, 1270, 109) + buf_set_byte(m, 1271, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 95) + buf_set_byte(m, 1273, 115) + buf_set_byte(m, 1274, 105) + buf_set_byte(m, 1275, 122) + buf_set_byte(m, 1276, 101) + buf_set_byte(m, 1277, 32) + buf_set_byte(m, 1278, 119) + buf_set_byte(m, 1279, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 1280, 100) + buf_set_byte(m, 1281, 116) + buf_set_byte(m, 1282, 104) + buf_set_byte(m, 1283, 61) + buf_set_byte(m, 1284, 0)) & 0 in
  m + 1264 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 99) + buf_set_byte(m, 1298, 111) + buf_set_byte(m, 1299, 117) + buf_set_byte(m, 1300, 110) + buf_set_byte(m, 1301, 116) + buf_set_byte(m, 1302, 61) + buf_set_byte(m, 1303, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 116) + buf_set_byte(m, 1314, 111) + buf_set_byte(m, 1315, 116) + buf_set_byte(m, 1316, 97) + buf_set_byte(m, 1317, 108) + buf_set_byte(m, 1318, 61) + buf_set_byte(m, 1319, 0)) & 0 in
  m + 1312 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 10) + buf_set_byte(m, 1329, 0)) & 0 in
  m + 1328 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 111) + buf_set_byte(m, 1345, 117) + buf_set_byte(m, 1346, 116) + buf_set_byte(m, 1347, 112) + buf_set_byte(m, 1348, 117) + buf_set_byte(m, 1349, 116) + buf_set_byte(m, 1350, 95) + buf_set_byte(m, 1351, 109)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 111) + buf_set_byte(m, 1353, 100) + buf_set_byte(m, 1354, 101) + buf_set_byte(m, 1355, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 105) + buf_set_byte(m, 1361, 100) + buf_set_byte(m, 1362, 101) + buf_set_byte(m, 1363, 110) + buf_set_byte(m, 1364, 116) + buf_set_byte(m, 1365, 105) + buf_set_byte(m, 1366, 116) + buf_set_byte(m, 1367, 121)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 99) + buf_set_byte(m, 1377, 111) + buf_set_byte(m, 1378, 110) + buf_set_byte(m, 1379, 99) + buf_set_byte(m, 1380, 97) + buf_set_byte(m, 1381, 116) + buf_set_byte(m, 1382, 95) + buf_set_byte(m, 1383, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 109) + buf_set_byte(m, 1385, 112) + buf_set_byte(m, 1386, 116) + buf_set_byte(m, 1387, 121) + buf_set_byte(m, 1388, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 79) + buf_set_byte(m, 1393, 75) + buf_set_byte(m, 1394, 32) + buf_set_byte(m, 1395, 111) + buf_set_byte(m, 1396, 117) + buf_set_byte(m, 1397, 116) + buf_set_byte(m, 1398, 112) + buf_set_byte(m, 1399, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 116) + buf_set_byte(m, 1401, 95) + buf_set_byte(m, 1402, 109) + buf_set_byte(m, 1403, 111) + buf_set_byte(m, 1404, 100) + buf_set_byte(m, 1405, 101) + buf_set_byte(m, 1406, 32) + buf_set_byte(m, 1407, 109)) & 0 in
  let _z2 = (buf_set_byte(m, 1408, 111) + buf_set_byte(m, 1409, 100) + buf_set_byte(m, 1410, 101) + buf_set_byte(m, 1411, 61) + buf_set_byte(m, 1412, 98) + buf_set_byte(m, 1413, 111) + buf_set_byte(m, 1414, 114) + buf_set_byte(m, 1415, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 1416, 111) + buf_set_byte(m, 1417, 119) + buf_set_byte(m, 1418, 101) + buf_set_byte(m, 1419, 100) + buf_set_byte(m, 1420, 32) + buf_set_byte(m, 1421, 109) + buf_set_byte(m, 1422, 97) + buf_set_byte(m, 1423, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1424, 101) + buf_set_byte(m, 1425, 114) + buf_set_byte(m, 1426, 105) + buf_set_byte(m, 1427, 97) + buf_set_byte(m, 1428, 108) + buf_set_byte(m, 1429, 105) + buf_set_byte(m, 1430, 122) + buf_set_byte(m, 1431, 97)) & 0 in
  let _z5 = (buf_set_byte(m, 1432, 116) + buf_set_byte(m, 1433, 105) + buf_set_byte(m, 1434, 111) + buf_set_byte(m, 1435, 110) + buf_set_byte(m, 1436, 61) + buf_set_byte(m, 1437, 122) + buf_set_byte(m, 1438, 101) + buf_set_byte(m, 1439, 114)) & 0 in
  let _z6 = (buf_set_byte(m, 1440, 111) + buf_set_byte(m, 1441, 45) + buf_set_byte(m, 1442, 99) + buf_set_byte(m, 1443, 111) + buf_set_byte(m, 1444, 112) + buf_set_byte(m, 1445, 121) + buf_set_byte(m, 1446, 32) + buf_set_byte(m, 1447, 98)) & 0 in
  let _z7 = (buf_set_byte(m, 1448, 117) + buf_set_byte(m, 1449, 102) + buf_set_byte(m, 1450, 102) + buf_set_byte(m, 1451, 101) + buf_set_byte(m, 1452, 114) + buf_set_byte(m, 1453, 61) + buf_set_byte(m, 1454, 48) + buf_set_byte(m, 1455, 10)) & 0 in
  let _z8 = (buf_set_byte(m, 1456, 0)) & 0 in
  m + 1392 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 115) + buf_set_byte(m, 1473, 101) + buf_set_byte(m, 1474, 103) + buf_set_byte(m, 1475, 109) + buf_set_byte(m, 1476, 101) + buf_set_byte(m, 1477, 110) + buf_set_byte(m, 1478, 116) + buf_set_byte(m, 1479, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 79) + buf_set_byte(m, 1489, 75) + buf_set_byte(m, 1490, 32) + buf_set_byte(m, 1491, 111) + buf_set_byte(m, 1492, 117) + buf_set_byte(m, 1493, 116) + buf_set_byte(m, 1494, 112) + buf_set_byte(m, 1495, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 116) + buf_set_byte(m, 1497, 95) + buf_set_byte(m, 1498, 109) + buf_set_byte(m, 1499, 111) + buf_set_byte(m, 1500, 100) + buf_set_byte(m, 1501, 101) + buf_set_byte(m, 1502, 32) + buf_set_byte(m, 1503, 109)) & 0 in
  let _z2 = (buf_set_byte(m, 1504, 111) + buf_set_byte(m, 1505, 100) + buf_set_byte(m, 1506, 101) + buf_set_byte(m, 1507, 61) + buf_set_byte(m, 1508, 115) + buf_set_byte(m, 1509, 101) + buf_set_byte(m, 1510, 103) + buf_set_byte(m, 1511, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 1512, 101) + buf_set_byte(m, 1513, 110) + buf_set_byte(m, 1514, 116) + buf_set_byte(m, 1515, 115) + buf_set_byte(m, 1516, 32) + buf_set_byte(m, 1517, 109) + buf_set_byte(m, 1518, 97) + buf_set_byte(m, 1519, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1520, 101) + buf_set_byte(m, 1521, 114) + buf_set_byte(m, 1522, 105) + buf_set_byte(m, 1523, 97) + buf_set_byte(m, 1524, 108) + buf_set_byte(m, 1525, 105) + buf_set_byte(m, 1526, 122) + buf_set_byte(m, 1527, 97)) & 0 in
  let _z5 = (buf_set_byte(m, 1528, 116) + buf_set_byte(m, 1529, 105) + buf_set_byte(m, 1530, 111) + buf_set_byte(m, 1531, 110) + buf_set_byte(m, 1532, 61) + buf_set_byte(m, 1533, 115) + buf_set_byte(m, 1534, 99) + buf_set_byte(m, 1535, 97)) & 0 in
  let _z6 = (buf_set_byte(m, 1536, 116) + buf_set_byte(m, 1537, 116) + buf_set_byte(m, 1538, 101) + buf_set_byte(m, 1539, 114) + buf_set_byte(m, 1540, 45) + buf_set_byte(m, 1541, 103) + buf_set_byte(m, 1542, 97) + buf_set_byte(m, 1543, 116)) & 0 in
  let _z7 = (buf_set_byte(m, 1544, 104) + buf_set_byte(m, 1545, 101) + buf_set_byte(m, 1546, 114) + buf_set_byte(m, 1547, 32) + buf_set_byte(m, 1548, 98) + buf_set_byte(m, 1549, 117) + buf_set_byte(m, 1550, 102) + buf_set_byte(m, 1551, 102)) & 0 in
  let _z8 = (buf_set_byte(m, 1552, 101) + buf_set_byte(m, 1553, 114) + buf_set_byte(m, 1554, 61) + buf_set_byte(m, 1555, 48) + buf_set_byte(m, 1556, 10) + buf_set_byte(m, 1557, 0)) & 0 in
  m + 1488 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 115) + buf_set_byte(m, 1569, 116) + buf_set_byte(m, 1570, 114) + buf_set_byte(m, 1571, 101) + buf_set_byte(m, 1572, 97) + buf_set_byte(m, 1573, 109) + buf_set_byte(m, 1574, 0)) & 0 in
  m + 1568 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 79) + buf_set_byte(m, 1585, 75) + buf_set_byte(m, 1586, 32) + buf_set_byte(m, 1587, 111) + buf_set_byte(m, 1588, 117) + buf_set_byte(m, 1589, 116) + buf_set_byte(m, 1590, 112) + buf_set_byte(m, 1591, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1592, 116) + buf_set_byte(m, 1593, 95) + buf_set_byte(m, 1594, 109) + buf_set_byte(m, 1595, 111) + buf_set_byte(m, 1596, 100) + buf_set_byte(m, 1597, 101) + buf_set_byte(m, 1598, 32) + buf_set_byte(m, 1599, 109)) & 0 in
  let _z2 = (buf_set_byte(m, 1600, 111) + buf_set_byte(m, 1601, 100) + buf_set_byte(m, 1602, 101) + buf_set_byte(m, 1603, 61) + buf_set_byte(m, 1604, 115) + buf_set_byte(m, 1605, 116) + buf_set_byte(m, 1606, 114) + buf_set_byte(m, 1607, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 1608, 97) + buf_set_byte(m, 1609, 109) + buf_set_byte(m, 1610, 32) + buf_set_byte(m, 1611, 109) + buf_set_byte(m, 1612, 97) + buf_set_byte(m, 1613, 116) + buf_set_byte(m, 1614, 101) + buf_set_byte(m, 1615, 114)) & 0 in
  let _z4 = (buf_set_byte(m, 1616, 105) + buf_set_byte(m, 1617, 97) + buf_set_byte(m, 1618, 108) + buf_set_byte(m, 1619, 105) + buf_set_byte(m, 1620, 122) + buf_set_byte(m, 1621, 97) + buf_set_byte(m, 1622, 116) + buf_set_byte(m, 1623, 105)) & 0 in
  let _z5 = (buf_set_byte(m, 1624, 111) + buf_set_byte(m, 1625, 110) + buf_set_byte(m, 1626, 61) + buf_set_byte(m, 1627, 98) + buf_set_byte(m, 1628, 111) + buf_set_byte(m, 1629, 117) + buf_set_byte(m, 1630, 110) + buf_set_byte(m, 1631, 100)) & 0 in
  let _z6 = (buf_set_byte(m, 1632, 101) + buf_set_byte(m, 1633, 100) + buf_set_byte(m, 1634, 45) + buf_set_byte(m, 1635, 112) + buf_set_byte(m, 1636, 97) + buf_set_byte(m, 1637, 103) + buf_set_byte(m, 1638, 101) + buf_set_byte(m, 1639, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 1640, 98) + buf_set_byte(m, 1641, 117) + buf_set_byte(m, 1642, 102) + buf_set_byte(m, 1643, 102) + buf_set_byte(m, 1644, 101) + buf_set_byte(m, 1645, 114) + buf_set_byte(m, 1646, 61) + buf_set_byte(m, 1647, 52)) & 0 in
  let _z8 = (buf_set_byte(m, 1648, 48) + buf_set_byte(m, 1649, 57) + buf_set_byte(m, 1650, 54) + buf_set_byte(m, 1651, 10) + buf_set_byte(m, 1652, 0)) & 0 in
  m + 1584 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1664, 69) + buf_set_byte(m, 1665, 82) + buf_set_byte(m, 1666, 82) + buf_set_byte(m, 1667, 61) + buf_set_byte(m, 1668, 117) + buf_set_byte(m, 1669, 110) + buf_set_byte(m, 1670, 107) + buf_set_byte(m, 1671, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1672, 111) + buf_set_byte(m, 1673, 119) + buf_set_byte(m, 1674, 110) + buf_set_byte(m, 1675, 95) + buf_set_byte(m, 1676, 109) + buf_set_byte(m, 1677, 111) + buf_set_byte(m, 1678, 100) + buf_set_byte(m, 1679, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1680, 10) + buf_set_byte(m, 1681, 0)) & 0 in
  m + 1664 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1696, 112) + buf_set_byte(m, 1697, 97) + buf_set_byte(m, 1698, 103) + buf_set_byte(m, 1699, 101) + buf_set_byte(m, 1700, 95) + buf_set_byte(m, 1701, 102) + buf_set_byte(m, 1702, 108) + buf_set_byte(m, 1703, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1704, 115) + buf_set_byte(m, 1705, 104) + buf_set_byte(m, 1706, 101) + buf_set_byte(m, 1707, 115) + buf_set_byte(m, 1708, 0)) & 0 in
  m + 1696 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1712, 69) + buf_set_byte(m, 1713, 82) + buf_set_byte(m, 1714, 82) + buf_set_byte(m, 1715, 61) + buf_set_byte(m, 1716, 105) + buf_set_byte(m, 1717, 110) + buf_set_byte(m, 1718, 118) + buf_set_byte(m, 1719, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1720, 108) + buf_set_byte(m, 1721, 105) + buf_set_byte(m, 1722, 100) + buf_set_byte(m, 1723, 95) + buf_set_byte(m, 1724, 98) + buf_set_byte(m, 1725, 117) + buf_set_byte(m, 1726, 102) + buf_set_byte(m, 1727, 102)) & 0 in
  let _z2 = (buf_set_byte(m, 1728, 101) + buf_set_byte(m, 1729, 114) + buf_set_byte(m, 1730, 10) + buf_set_byte(m, 1731, 0)) & 0 in
  m + 1712 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1744, 69) + buf_set_byte(m, 1745, 82) + buf_set_byte(m, 1746, 82) + buf_set_byte(m, 1747, 61) + buf_set_byte(m, 1748, 98) + buf_set_byte(m, 1749, 117) + buf_set_byte(m, 1750, 102) + buf_set_byte(m, 1751, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 1752, 101) + buf_set_byte(m, 1753, 114) + buf_set_byte(m, 1754, 95) + buf_set_byte(m, 1755, 116) + buf_set_byte(m, 1756, 111) + buf_set_byte(m, 1757, 111) + buf_set_byte(m, 1758, 95) + buf_set_byte(m, 1759, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1760, 109) + buf_set_byte(m, 1761, 97) + buf_set_byte(m, 1762, 108) + buf_set_byte(m, 1763, 108) + buf_set_byte(m, 1764, 10) + buf_set_byte(m, 1765, 0)) & 0 in
  m + 1744 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1776, 79) + buf_set_byte(m, 1777, 75) + buf_set_byte(m, 1778, 32) + buf_set_byte(m, 1779, 112) + buf_set_byte(m, 1780, 97) + buf_set_byte(m, 1781, 103) + buf_set_byte(m, 1782, 101) + buf_set_byte(m, 1783, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1784, 102) + buf_set_byte(m, 1785, 108) + buf_set_byte(m, 1786, 117) + buf_set_byte(m, 1787, 115) + buf_set_byte(m, 1788, 104) + buf_set_byte(m, 1789, 101) + buf_set_byte(m, 1790, 115) + buf_set_byte(m, 1791, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1792, 119) + buf_set_byte(m, 1793, 105) + buf_set_byte(m, 1794, 100) + buf_set_byte(m, 1795, 116) + buf_set_byte(m, 1796, 104) + buf_set_byte(m, 1797, 61) + buf_set_byte(m, 1798, 0)) & 0 in
  m + 1776 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1808, 32) + buf_set_byte(m, 1809, 112) + buf_set_byte(m, 1810, 101) + buf_set_byte(m, 1811, 114) + buf_set_byte(m, 1812, 95) + buf_set_byte(m, 1813, 112) + buf_set_byte(m, 1814, 97) + buf_set_byte(m, 1815, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 1816, 101) + buf_set_byte(m, 1817, 61) + buf_set_byte(m, 1818, 0)) & 0 in
  m + 1808 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1824, 32) + buf_set_byte(m, 1825, 102) + buf_set_byte(m, 1826, 108) + buf_set_byte(m, 1827, 117) + buf_set_byte(m, 1828, 115) + buf_set_byte(m, 1829, 104) + buf_set_byte(m, 1830, 101) + buf_set_byte(m, 1831, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1832, 61) + buf_set_byte(m, 1833, 0)) & 0 in
  m + 1824 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1840, 115) + buf_set_byte(m, 1841, 121) + buf_set_byte(m, 1842, 115) + buf_set_byte(m, 1843, 99) + buf_set_byte(m, 1844, 97) + buf_set_byte(m, 1845, 108) + buf_set_byte(m, 1846, 108) + buf_set_byte(m, 1847, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1848, 0)) & 0 in
  m + 1840 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1856, 110) + buf_set_byte(m, 1857, 111) + buf_set_byte(m, 1858, 95) + buf_set_byte(m, 1859, 105) + buf_set_byte(m, 1860, 110) + buf_set_byte(m, 1861, 112) + buf_set_byte(m, 1862, 117) + buf_set_byte(m, 1863, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1864, 115) + buf_set_byte(m, 1865, 0)) & 0 in
  m + 1856 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_31(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1872, 79) + buf_set_byte(m, 1873, 75) + buf_set_byte(m, 1874, 32) + buf_set_byte(m, 1875, 115) + buf_set_byte(m, 1876, 121) + buf_set_byte(m, 1877, 115) + buf_set_byte(m, 1878, 99) + buf_set_byte(m, 1879, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1880, 108) + buf_set_byte(m, 1881, 108) + buf_set_byte(m, 1882, 115) + buf_set_byte(m, 1883, 32) + buf_set_byte(m, 1884, 99) + buf_set_byte(m, 1885, 111) + buf_set_byte(m, 1886, 117) + buf_set_byte(m, 1887, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1888, 116) + buf_set_byte(m, 1889, 61) + buf_set_byte(m, 1890, 50) + buf_set_byte(m, 1891, 32) + buf_set_byte(m, 1892, 97) + buf_set_byte(m, 1893, 114) + buf_set_byte(m, 1894, 101) + buf_set_byte(m, 1895, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1896, 97) + buf_set_byte(m, 1897, 61) + buf_set_byte(m, 1898, 48) + buf_set_byte(m, 1899, 32) + buf_set_byte(m, 1900, 108) + buf_set_byte(m, 1901, 105) + buf_set_byte(m, 1902, 115) + buf_set_byte(m, 1903, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1904, 61) + buf_set_byte(m, 1905, 119) + buf_set_byte(m, 1906, 114) + buf_set_byte(m, 1907, 105) + buf_set_byte(m, 1908, 116) + buf_set_byte(m, 1909, 101) + buf_set_byte(m, 1910, 44) + buf_set_byte(m, 1911, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 1912, 120) + buf_set_byte(m, 1913, 105) + buf_set_byte(m, 1914, 116) + buf_set_byte(m, 1915, 10) + buf_set_byte(m, 1916, 0)) & 0 in
  m + 1872 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1920, 110) + buf_set_byte(m, 1921, 111) + buf_set_byte(m, 1922, 95) + buf_set_byte(m, 1923, 114) + buf_set_byte(m, 1924, 101) + buf_set_byte(m, 1925, 103) + buf_set_byte(m, 1926, 105) + buf_set_byte(m, 1927, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1928, 110) + buf_set_byte(m, 1929, 115) + buf_set_byte(m, 1930, 0)) & 0 in
  m + 1920 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_33(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1936, 79) + buf_set_byte(m, 1937, 75) + buf_set_byte(m, 1938, 32) + buf_set_byte(m, 1939, 115) + buf_set_byte(m, 1940, 121) + buf_set_byte(m, 1941, 115) + buf_set_byte(m, 1942, 99) + buf_set_byte(m, 1943, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1944, 108) + buf_set_byte(m, 1945, 108) + buf_set_byte(m, 1946, 115) + buf_set_byte(m, 1947, 32) + buf_set_byte(m, 1948, 99) + buf_set_byte(m, 1949, 111) + buf_set_byte(m, 1950, 117) + buf_set_byte(m, 1951, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1952, 116) + buf_set_byte(m, 1953, 61) + buf_set_byte(m, 1954, 51) + buf_set_byte(m, 1955, 32) + buf_set_byte(m, 1956, 97) + buf_set_byte(m, 1957, 114) + buf_set_byte(m, 1958, 101) + buf_set_byte(m, 1959, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1960, 97) + buf_set_byte(m, 1961, 61) + buf_set_byte(m, 1962, 48) + buf_set_byte(m, 1963, 32) + buf_set_byte(m, 1964, 108) + buf_set_byte(m, 1965, 105) + buf_set_byte(m, 1966, 115) + buf_set_byte(m, 1967, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 1968, 61) + buf_set_byte(m, 1969, 114) + buf_set_byte(m, 1970, 101) + buf_set_byte(m, 1971, 97) + buf_set_byte(m, 1972, 100) + buf_set_byte(m, 1973, 44) + buf_set_byte(m, 1974, 119) + buf_set_byte(m, 1975, 114)) & 0 in
  let _z5 = (buf_set_byte(m, 1976, 105) + buf_set_byte(m, 1977, 116) + buf_set_byte(m, 1978, 101) + buf_set_byte(m, 1979, 44) + buf_set_byte(m, 1980, 101) + buf_set_byte(m, 1981, 120) + buf_set_byte(m, 1982, 105) + buf_set_byte(m, 1983, 116)) & 0 in
  let _z6 = (buf_set_byte(m, 1984, 10) + buf_set_byte(m, 1985, 0)) & 0 in
  m + 1936 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn s_34(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2000, 114) + buf_set_byte(m, 2001, 101) + buf_set_byte(m, 2002, 103) + buf_set_byte(m, 2003, 105) + buf_set_byte(m, 2004, 111) + buf_set_byte(m, 2005, 110) + buf_set_byte(m, 2006, 115) + buf_set_byte(m, 2007, 0)) & 0 in
  m + 2000 + ((_z0) & 0);

effect(mmap)
fn s_35(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2016, 79) + buf_set_byte(m, 2017, 75) + buf_set_byte(m, 2018, 32) + buf_set_byte(m, 2019, 115) + buf_set_byte(m, 2020, 121) + buf_set_byte(m, 2021, 115) + buf_set_byte(m, 2022, 99) + buf_set_byte(m, 2023, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2024, 108) + buf_set_byte(m, 2025, 108) + buf_set_byte(m, 2026, 115) + buf_set_byte(m, 2027, 32) + buf_set_byte(m, 2028, 99) + buf_set_byte(m, 2029, 111) + buf_set_byte(m, 2030, 117) + buf_set_byte(m, 2031, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 2032, 116) + buf_set_byte(m, 2033, 61) + buf_set_byte(m, 2034, 51) + buf_set_byte(m, 2035, 32) + buf_set_byte(m, 2036, 97) + buf_set_byte(m, 2037, 114) + buf_set_byte(m, 2038, 101) + buf_set_byte(m, 2039, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 2040, 97) + buf_set_byte(m, 2041, 61) + buf_set_byte(m, 2042, 49) + buf_set_byte(m, 2043, 32) + buf_set_byte(m, 2044, 108) + buf_set_byte(m, 2045, 105) + buf_set_byte(m, 2046, 115) + buf_set_byte(m, 2047, 116)) & 0 in
  let _z4 = (buf_set_byte(m, 2048, 61) + buf_set_byte(m, 2049, 114) + buf_set_byte(m, 2050, 101) + buf_set_byte(m, 2051, 97) + buf_set_byte(m, 2052, 100) + buf_set_byte(m, 2053, 44) + buf_set_byte(m, 2054, 119) + buf_set_byte(m, 2055, 114)) & 0 in
  let _z5 = (buf_set_byte(m, 2056, 105) + buf_set_byte(m, 2057, 116) + buf_set_byte(m, 2058, 101) + buf_set_byte(m, 2059, 44) + buf_set_byte(m, 2060, 101) + buf_set_byte(m, 2061, 120) + buf_set_byte(m, 2062, 105) + buf_set_byte(m, 2063, 116)) & 0 in
  let _z6 = (buf_set_byte(m, 2064, 10) + buf_set_byte(m, 2065, 0)) & 0 in
  m + 2016 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn s_36(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2080, 69) + buf_set_byte(m, 2081, 82) + buf_set_byte(m, 2082, 82) + buf_set_byte(m, 2083, 61) + buf_set_byte(m, 2084, 117) + buf_set_byte(m, 2085, 110) + buf_set_byte(m, 2086, 107) + buf_set_byte(m, 2087, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 2088, 111) + buf_set_byte(m, 2089, 119) + buf_set_byte(m, 2090, 110) + buf_set_byte(m, 2091, 95) + buf_set_byte(m, 2092, 112) + buf_set_byte(m, 2093, 114) + buf_set_byte(m, 2094, 111) + buf_set_byte(m, 2095, 102)) & 0 in
  let _z2 = (buf_set_byte(m, 2096, 105) + buf_set_byte(m, 2097, 108) + buf_set_byte(m, 2098, 101) + buf_set_byte(m, 2099, 10) + buf_set_byte(m, 2100, 0)) & 0 in
  m + 2080 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_37(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2112, 99) + buf_set_byte(m, 2113, 108) + buf_set_byte(m, 2114, 97) + buf_set_byte(m, 2115, 109) + buf_set_byte(m, 2116, 112) + buf_set_byte(m, 2117, 95) + buf_set_byte(m, 2118, 105) + buf_set_byte(m, 2119, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 2120, 116) + buf_set_byte(m, 2121, 101) + buf_set_byte(m, 2122, 114) + buf_set_byte(m, 2123, 118) + buf_set_byte(m, 2124, 97) + buf_set_byte(m, 2125, 108) + buf_set_byte(m, 2126, 0)) & 0 in
  m + 2112 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_38(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2128, 69) + buf_set_byte(m, 2129, 82) + buf_set_byte(m, 2130, 82) + buf_set_byte(m, 2131, 61) + buf_set_byte(m, 2132, 105) + buf_set_byte(m, 2133, 110) + buf_set_byte(m, 2134, 118) + buf_set_byte(m, 2135, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2136, 108) + buf_set_byte(m, 2137, 105) + buf_set_byte(m, 2138, 100) + buf_set_byte(m, 2139, 95) + buf_set_byte(m, 2140, 105) + buf_set_byte(m, 2141, 110) + buf_set_byte(m, 2142, 116) + buf_set_byte(m, 2143, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 2144, 0)) & 0 in
  m + 2128 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_39(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2160, 69) + buf_set_byte(m, 2161, 82) + buf_set_byte(m, 2162, 82) + buf_set_byte(m, 2163, 61) + buf_set_byte(m, 2164, 105) + buf_set_byte(m, 2165, 110) + buf_set_byte(m, 2166, 118) + buf_set_byte(m, 2167, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2168, 108) + buf_set_byte(m, 2169, 105) + buf_set_byte(m, 2170, 100) + buf_set_byte(m, 2171, 95) + buf_set_byte(m, 2172, 105) + buf_set_byte(m, 2173, 110) + buf_set_byte(m, 2174, 116) + buf_set_byte(m, 2175, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 2176, 114) + buf_set_byte(m, 2177, 118) + buf_set_byte(m, 2178, 97) + buf_set_byte(m, 2179, 108) + buf_set_byte(m, 2180, 10) + buf_set_byte(m, 2181, 0)) & 0 in
  m + 2160 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_40(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2192, 99) + buf_set_byte(m, 2193, 108) + buf_set_byte(m, 2194, 97) + buf_set_byte(m, 2195, 109) + buf_set_byte(m, 2196, 112) + buf_set_byte(m, 2197, 0)) & 0 in
  m + 2192 + ((_z0) & 0);

effect(mmap)
fn s_41(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2208, 69) + buf_set_byte(m, 2209, 82) + buf_set_byte(m, 2210, 82) + buf_set_byte(m, 2211, 61) + buf_set_byte(m, 2212, 105) + buf_set_byte(m, 2213, 110) + buf_set_byte(m, 2214, 118) + buf_set_byte(m, 2215, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2216, 108) + buf_set_byte(m, 2217, 105) + buf_set_byte(m, 2218, 100) + buf_set_byte(m, 2219, 95) + buf_set_byte(m, 2220, 98) + buf_set_byte(m, 2221, 111) + buf_set_byte(m, 2222, 117) + buf_set_byte(m, 2223, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 2224, 100) + buf_set_byte(m, 2225, 10) + buf_set_byte(m, 2226, 0)) & 0 in
  m + 2208 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_42(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2240, 79) + buf_set_byte(m, 2241, 75) + buf_set_byte(m, 2242, 32) + buf_set_byte(m, 2243, 99) + buf_set_byte(m, 2244, 108) + buf_set_byte(m, 2245, 97) + buf_set_byte(m, 2246, 109) + buf_set_byte(m, 2247, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 2248, 95) + buf_set_byte(m, 2249, 105) + buf_set_byte(m, 2250, 110) + buf_set_byte(m, 2251, 116) + buf_set_byte(m, 2252, 101) + buf_set_byte(m, 2253, 114) + buf_set_byte(m, 2254, 118) + buf_set_byte(m, 2255, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 2256, 108) + buf_set_byte(m, 2257, 32) + buf_set_byte(m, 2258, 108) + buf_set_byte(m, 2259, 111) + buf_set_byte(m, 2260, 61) + buf_set_byte(m, 2261, 0)) & 0 in
  m + 2240 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_43(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2272, 32) + buf_set_byte(m, 2273, 104) + buf_set_byte(m, 2274, 105) + buf_set_byte(m, 2275, 61) + buf_set_byte(m, 2276, 0)) & 0 in
  m + 2272 + ((_z0) & 0);

effect(mmap)
fn s_44(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2288, 97) + buf_set_byte(m, 2289, 100) + buf_set_byte(m, 2290, 100) + buf_set_byte(m, 2291, 49) + buf_set_byte(m, 2292, 0)) & 0 in
  m + 2288 + ((_z0) & 0);

effect(mmap)
fn s_45(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2304, 115) + buf_set_byte(m, 2305, 117) + buf_set_byte(m, 2306, 98) + buf_set_byte(m, 2307, 95) + buf_set_byte(m, 2308, 99) + buf_set_byte(m, 2309, 108) + buf_set_byte(m, 2310, 97) + buf_set_byte(m, 2311, 109)) & 0 in
  let _z1 = (buf_set_byte(m, 2312, 112) + buf_set_byte(m, 2313, 0)) & 0 in
  m + 2304 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_46(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2320, 69) + buf_set_byte(m, 2321, 82) + buf_set_byte(m, 2322, 82) + buf_set_byte(m, 2323, 61) + buf_set_byte(m, 2324, 117) + buf_set_byte(m, 2325, 110) + buf_set_byte(m, 2326, 107) + buf_set_byte(m, 2327, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 2328, 111) + buf_set_byte(m, 2329, 119) + buf_set_byte(m, 2330, 110) + buf_set_byte(m, 2331, 95) + buf_set_byte(m, 2332, 111) + buf_set_byte(m, 2333, 112) + buf_set_byte(m, 2334, 10) + buf_set_byte(m, 2335, 0)) & 0 in
  m + 2320 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_47(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2336, 118) + buf_set_byte(m, 2337, 101) + buf_set_byte(m, 2338, 114) + buf_set_byte(m, 2339, 105) + buf_set_byte(m, 2340, 102) + buf_set_byte(m, 2341, 121) + buf_set_byte(m, 2342, 95) + buf_set_byte(m, 2343, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 2344, 114) + buf_set_byte(m, 2345, 97) + buf_set_byte(m, 2346, 110) + buf_set_byte(m, 2347, 115) + buf_set_byte(m, 2348, 102) + buf_set_byte(m, 2349, 101) + buf_set_byte(m, 2350, 114) + buf_set_byte(m, 2351, 0)) & 0 in
  m + 2336 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_48(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2352, 69) + buf_set_byte(m, 2353, 82) + buf_set_byte(m, 2354, 82) + buf_set_byte(m, 2355, 61) + buf_set_byte(m, 2356, 105) + buf_set_byte(m, 2357, 110) + buf_set_byte(m, 2358, 118) + buf_set_byte(m, 2359, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2360, 108) + buf_set_byte(m, 2361, 105) + buf_set_byte(m, 2362, 100) + buf_set_byte(m, 2363, 95) + buf_set_byte(m, 2364, 97) + buf_set_byte(m, 2365, 114) + buf_set_byte(m, 2366, 103) + buf_set_byte(m, 2367, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 2368, 0)) & 0 in
  m + 2352 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_49(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2384, 69) + buf_set_byte(m, 2385, 82) + buf_set_byte(m, 2386, 82) + buf_set_byte(m, 2387, 61) + buf_set_byte(m, 2388, 98) + buf_set_byte(m, 2389, 97) + buf_set_byte(m, 2390, 100) + buf_set_byte(m, 2391, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 2392, 104) + buf_set_byte(m, 2393, 101) + buf_set_byte(m, 2394, 97) + buf_set_byte(m, 2395, 100) + buf_set_byte(m, 2396, 101) + buf_set_byte(m, 2397, 114) + buf_set_byte(m, 2398, 10) + buf_set_byte(m, 2399, 0)) & 0 in
  m + 2384 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_50(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2400, 69) + buf_set_byte(m, 2401, 82) + buf_set_byte(m, 2402, 82) + buf_set_byte(m, 2403, 61) + buf_set_byte(m, 2404, 116) + buf_set_byte(m, 2405, 114) + buf_set_byte(m, 2406, 97) + buf_set_byte(m, 2407, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 2408, 115) + buf_set_byte(m, 2409, 102) + buf_set_byte(m, 2410, 101) + buf_set_byte(m, 2411, 114) + buf_set_byte(m, 2412, 95) + buf_set_byte(m, 2413, 99) + buf_set_byte(m, 2414, 111) + buf_set_byte(m, 2415, 117)) & 0 in
  let _z2 = (buf_set_byte(m, 2416, 110) + buf_set_byte(m, 2417, 116) + buf_set_byte(m, 2418, 95) + buf_set_byte(m, 2419, 109) + buf_set_byte(m, 2420, 105) + buf_set_byte(m, 2421, 115) + buf_set_byte(m, 2422, 109) + buf_set_byte(m, 2423, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 2424, 116) + buf_set_byte(m, 2425, 99) + buf_set_byte(m, 2426, 104) + buf_set_byte(m, 2427, 10) + buf_set_byte(m, 2428, 0)) & 0 in
  m + 2400 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_51(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2432, 69) + buf_set_byte(m, 2433, 82) + buf_set_byte(m, 2434, 82) + buf_set_byte(m, 2435, 61) + buf_set_byte(m, 2436, 105) + buf_set_byte(m, 2437, 110) + buf_set_byte(m, 2438, 118) + buf_set_byte(m, 2439, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 2440, 108) + buf_set_byte(m, 2441, 105) + buf_set_byte(m, 2442, 100) + buf_set_byte(m, 2443, 95) + buf_set_byte(m, 2444, 119) + buf_set_byte(m, 2445, 105) + buf_set_byte(m, 2446, 100) + buf_set_byte(m, 2447, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 2448, 104) + buf_set_byte(m, 2449, 10) + buf_set_byte(m, 2450, 0)) & 0 in
  m + 2432 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_52(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2464, 79) + buf_set_byte(m, 2465, 75) + buf_set_byte(m, 2466, 32) + buf_set_byte(m, 2467, 118) + buf_set_byte(m, 2468, 101) + buf_set_byte(m, 2469, 114) + buf_set_byte(m, 2470, 105) + buf_set_byte(m, 2471, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 2472, 121) + buf_set_byte(m, 2473, 95) + buf_set_byte(m, 2474, 116) + buf_set_byte(m, 2475, 114) + buf_set_byte(m, 2476, 97) + buf_set_byte(m, 2477, 110) + buf_set_byte(m, 2478, 115) + buf_set_byte(m, 2479, 102)) & 0 in
  let _z2 = (buf_set_byte(m, 2480, 101) + buf_set_byte(m, 2481, 114) + buf_set_byte(m, 2482, 32) + buf_set_byte(m, 2483, 99) + buf_set_byte(m, 2484, 111) + buf_set_byte(m, 2485, 117) + buf_set_byte(m, 2486, 110) + buf_set_byte(m, 2487, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 2488, 61) + buf_set_byte(m, 2489, 0)) & 0 in
  m + 2464 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_53(m:int) -> int =
  let _z0 = (buf_set_byte(m, 2496, 69) + buf_set_byte(m, 2497, 82) + buf_set_byte(m, 2498, 82) + buf_set_byte(m, 2499, 61) + buf_set_byte(m, 2500, 117) + buf_set_byte(m, 2501, 110) + buf_set_byte(m, 2502, 107) + buf_set_byte(m, 2503, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 2504, 111) + buf_set_byte(m, 2505, 119) + buf_set_byte(m, 2506, 110) + buf_set_byte(m, 2507, 95) + buf_set_byte(m, 2508, 99) + buf_set_byte(m, 2509, 109) + buf_set_byte(m, 2510, 100) + buf_set_byte(m, 2511, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 2512, 0)) & 0 in
  m + 2496 + ((_z0 + _z1 + _z2) & 0);


fn u_div_w(v:int, w:int) -> int =
  v >= 0 ? (v / w) :
  let q = (((v >> 1) & 9223372036854775807) / w) * 2 in
  let r = v - q * w in
  u_ge(r, w) != 0 ? (q + 1) : q;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let w = c_streq(box, argv_ptr(box, 2), s_5(m)) != 0 ? 8 :
             c_streq(box, argv_ptr(box, 2), s_6(m)) != 0 ? 2 : 0 in
     w == 0 ? (let _ = wr_cstr(1, box, s_7(m)) in 1 + (_ & 0)) :
     parse_u64(box, argv_ptr(box, 3), o1) == 0 ? (let _ = wr_cstr(1, box, s_8(m)) in 1 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     u_gt(cnt, u_div_w(-9, w)) != 0 ? (let _ = wr_cstr(1, box, s_9(m)) in 1 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_10(m)) + wr_u64(1, box, tmp, w) +
             wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, cnt) +
             wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, 8 + cnt * w) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_14(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k = argv_ptr(box, 2) in
     (c_streq(box, k, s_15(m)) != 0 || c_streq(box, k, s_16(m)) != 0) ?
       (let _ = wr_cstr(1, box, s_17(m)) in 0 + (_ & 0)) :
     c_streq(box, k, s_18(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_19(m)) in 0 + (_ & 0)) :
     c_streq(box, k, s_20(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_21(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_22(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_23(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let w = c_streq(box, argv_ptr(box, 2), s_5(m)) != 0 ? 8 :
             c_streq(box, argv_ptr(box, 2), s_6(m)) != 0 ? 2 : 0 in
     w == 0 ? (let _ = wr_cstr(1, box, s_7(m)) in 1 + (_ & 0)) :
     parse_u64(box, argv_ptr(box, 3), o1) == 0 ? (let _ = wr_cstr(1, box, s_8(m)) in 1 + (_ & 0)) :
     parse_u64(box, argv_ptr(box, 4), o2) == 0 ? (let _ = wr_cstr(1, box, s_24(m)) in 1 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     let bb = rd64le(o2, 0) in
     u_lt(bb, w) != 0 ? (let _ = wr_cstr(1, box, s_25(m)) in 1 + (_ & 0)) :
     let pp = u_div_w(bb, w) in
     let fl = cnt == 0 ? 0 : (1 + u_div_w(cnt - 1, pp)) in
     let _ = wr_cstr(1, box, s_26(m)) + wr_u64(1, box, tmp, w) +
             wr_cstr(1, box, s_27(m)) + wr_u64(1, box, tmp, pp) +
             wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, cnt) +
             wr_cstr(1, box, s_28(m)) + wr_u64(1, box, tmp, fl) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_29(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let pr = argv_ptr(box, 2) in
     c_streq(box, pr, s_30(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_31(m)) in 0 + (_ & 0)) :
     c_streq(box, pr, s_32(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_33(m)) in 0 + (_ & 0)) :
     c_streq(box, pr, s_34(m)) != 0 ?
       (let _ = wr_cstr(1, box, s_35(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_36(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_37(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_plus_strict(box, argv_ptr(box, 3), o1) in
     let k2 = parse_i64_plus_strict(box, argv_ptr(box, 4), o2) in
     let k3 = parse_i64_plus_strict(box, argv_ptr(box, 5), o3) in
     (k1==0||k2==0||k3==0) ? (let _ = wr_cstr(1, box, s_38(m)) in 1 + (_ & 0)) :
     let op = argv_ptr(box, 2) in
     let lo = rd64le(o1, 0) in
     let hi = rd64le(o2, 0) in
     let n = rd64le(o3, 0) in
     lo > hi ? (let _ = wr_cstr(1, box, s_39(m)) in 1 + (_ & 0)) :
     c_streq(box, op, s_40(m)) != 0 ?
       (n < 0 ? (let _ = wr_cstr(1, box, s_41(m)) in 1 + (_ & 0)) :
        let rlo = lo < 0 ? 0 : (lo > n ? n : lo) in
        let rhi = hi < 0 ? 0 : (hi > n ? n : hi) in
        let _ = wr_cstr(1, box, s_42(m)) + wr_i64(1, box, tmp, rlo) +
                wr_cstr(1, box, s_43(m)) + wr_i64(1, box, tmp, rhi) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
     c_streq(box, op, s_44(m)) != 0 ?
       (hi == 9223372036854775807 ? (let _ = wr_cstr(1, box, s_9(m)) in 1 + (_ & 0)) :
        let _ = wr_cstr(1, box, s_42(m)) + wr_i64(1, box, tmp, lo + 1) +
                wr_cstr(1, box, s_43(m)) + wr_i64(1, box, tmp, hi + 1) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
     c_streq(box, op, s_45(m)) != 0 ?
       (n < 0 ? (let _ = wr_cstr(1, box, s_41(m)) in 1 + (_ & 0)) :
        let _ = wr_cstr(1, box, s_42(m)) + wr_i64(1, box, tmp, 0 - n) +
                wr_cstr(1, box, s_43(m)) + wr_i64(1, box, tmp, n) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_46(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_47(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(box, 5), o4) in
     (k1==0||k2==0||k3==0||k4==0) ? (let _ = wr_cstr(1, box, s_48(m)) in 1 + (_ & 0)) :
     let dc = rd64le(o1, 0) in
     let act = rd64le(o2, 0) in
     let w = rd64le(o3, 0) in
     let hdr = rd64le(o4, 0) in
     hdr != 8 ? (let _ = wr_cstr(1, box, s_49(m)) in 1 + (_ & 0)) :
     dc != act ? (let _ = wr_cstr(1, box, s_50(m)) in 1 + (_ & 0)) :
     (w != 2 && w != 8) ? (let _ = wr_cstr(1, box, s_51(m)) in 1 + (_ & 0)) :
     u_gt(act, u_div_w(-9, w)) != 0 ? (let _ = wr_cstr(1, box, s_9(m)) in 1 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_52(m)) + wr_u64(1, box, tmp, act) +
             wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, 8 + act * w) + wr_cstr(1, box, s_13(m)) in 0 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_53(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
