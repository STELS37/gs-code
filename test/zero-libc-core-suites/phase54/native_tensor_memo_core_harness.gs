// Pure-GS zero-libc port for 00_phase54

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
  let _z0 = (buf_set_byte(m, 1024, 85) + buf_set_byte(m, 1025, 83) + buf_set_byte(m, 1026, 65) + buf_set_byte(m, 1027, 71) + buf_set_byte(m, 1028, 69) + buf_set_byte(m, 1029, 58) + buf_set_byte(m, 1030, 32) + buf_set_byte(m, 1031, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 45) + buf_set_byte(m, 1033, 115) + buf_set_byte(m, 1034, 101) + buf_set_byte(m, 1035, 108) + buf_set_byte(m, 1036, 102) + buf_set_byte(m, 1037, 116) + buf_set_byte(m, 1038, 101) + buf_set_byte(m, 1039, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 116) + buf_set_byte(m, 1041, 32) + buf_set_byte(m, 1042, 124) + buf_set_byte(m, 1043, 32) + buf_set_byte(m, 1044, 107) + buf_set_byte(m, 1045, 101) + buf_set_byte(m, 1046, 121) + buf_set_byte(m, 1047, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 1048, 46) + buf_set_byte(m, 1049, 46) + buf_set_byte(m, 1050, 46) + buf_set_byte(m, 1051, 32) + buf_set_byte(m, 1052, 124) + buf_set_byte(m, 1053, 32) + buf_set_byte(m, 1054, 113) + buf_set_byte(m, 1055, 117)) & 0 in
  let _z4 = (buf_set_byte(m, 1056, 101) + buf_set_byte(m, 1057, 117) + buf_set_byte(m, 1058, 101) + buf_set_byte(m, 1059, 32) + buf_set_byte(m, 1060, 46) + buf_set_byte(m, 1061, 46) + buf_set_byte(m, 1062, 46) + buf_set_byte(m, 1063, 32)) & 0 in
  let _z5 = (buf_set_byte(m, 1064, 124) + buf_set_byte(m, 1065, 32) + buf_set_byte(m, 1066, 97) + buf_set_byte(m, 1067, 100) + buf_set_byte(m, 1068, 109) + buf_set_byte(m, 1069, 105) + buf_set_byte(m, 1070, 116) + buf_set_byte(m, 1071, 32)) & 0 in
  let _z6 = (buf_set_byte(m, 1072, 46) + buf_set_byte(m, 1073, 46) + buf_set_byte(m, 1074, 46) + buf_set_byte(m, 1075, 10) + buf_set_byte(m, 1076, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 45) + buf_set_byte(m, 1089, 45) + buf_set_byte(m, 1090, 115) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 108) + buf_set_byte(m, 1093, 102) + buf_set_byte(m, 1094, 116) + buf_set_byte(m, 1095, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 115) + buf_set_byte(m, 1097, 116) + buf_set_byte(m, 1098, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 83) + buf_set_byte(m, 1105, 69) + buf_set_byte(m, 1106, 76) + buf_set_byte(m, 1107, 70) + buf_set_byte(m, 1108, 84) + buf_set_byte(m, 1109, 69) + buf_set_byte(m, 1110, 83) + buf_set_byte(m, 1111, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 95) + buf_set_byte(m, 1113, 80) + buf_set_byte(m, 1114, 65) + buf_set_byte(m, 1115, 83) + buf_set_byte(m, 1116, 83) + buf_set_byte(m, 1117, 32) + buf_set_byte(m, 1118, 110) + buf_set_byte(m, 1119, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1120, 116) + buf_set_byte(m, 1121, 105) + buf_set_byte(m, 1122, 118) + buf_set_byte(m, 1123, 101) + buf_set_byte(m, 1124, 95) + buf_set_byte(m, 1125, 116) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1128, 115) + buf_set_byte(m, 1129, 111) + buf_set_byte(m, 1130, 114) + buf_set_byte(m, 1131, 95) + buf_set_byte(m, 1132, 109) + buf_set_byte(m, 1133, 101) + buf_set_byte(m, 1134, 109) + buf_set_byte(m, 1135, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 1136, 61) + buf_set_byte(m, 1137, 56) + buf_set_byte(m, 1138, 47) + buf_set_byte(m, 1139, 56) + buf_set_byte(m, 1140, 10) + buf_set_byte(m, 1141, 0)) & 0 in
  m + 1104 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 83) + buf_set_byte(m, 1153, 69) + buf_set_byte(m, 1154, 76) + buf_set_byte(m, 1155, 70) + buf_set_byte(m, 1156, 84) + buf_set_byte(m, 1157, 69) + buf_set_byte(m, 1158, 83) + buf_set_byte(m, 1159, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 95) + buf_set_byte(m, 1161, 70) + buf_set_byte(m, 1162, 65) + buf_set_byte(m, 1163, 73) + buf_set_byte(m, 1164, 76) + buf_set_byte(m, 1165, 32) + buf_set_byte(m, 1166, 110) + buf_set_byte(m, 1167, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 116) + buf_set_byte(m, 1169, 105) + buf_set_byte(m, 1170, 118) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 95) + buf_set_byte(m, 1173, 116) + buf_set_byte(m, 1174, 101) + buf_set_byte(m, 1175, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1176, 115) + buf_set_byte(m, 1177, 111) + buf_set_byte(m, 1178, 114) + buf_set_byte(m, 1179, 95) + buf_set_byte(m, 1180, 109) + buf_set_byte(m, 1181, 101) + buf_set_byte(m, 1182, 109) + buf_set_byte(m, 1183, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 1184, 61) + buf_set_byte(m, 1185, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 47) + buf_set_byte(m, 1201, 56) + buf_set_byte(m, 1202, 10) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 107) + buf_set_byte(m, 1217, 101) + buf_set_byte(m, 1218, 121) + buf_set_byte(m, 1219, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 69) + buf_set_byte(m, 1233, 82) + buf_set_byte(m, 1234, 82) + buf_set_byte(m, 1235, 79) + buf_set_byte(m, 1236, 82) + buf_set_byte(m, 1237, 32) + buf_set_byte(m, 1238, 105) + buf_set_byte(m, 1239, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 118) + buf_set_byte(m, 1241, 97) + buf_set_byte(m, 1242, 108) + buf_set_byte(m, 1243, 105) + buf_set_byte(m, 1244, 100) + buf_set_byte(m, 1245, 32) + buf_set_byte(m, 1246, 97) + buf_set_byte(m, 1247, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 103) + buf_set_byte(m, 1249, 115) + buf_set_byte(m, 1250, 10) + buf_set_byte(m, 1251, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 75) + buf_set_byte(m, 1265, 69) + buf_set_byte(m, 1266, 89) + buf_set_byte(m, 1267, 32) + buf_set_byte(m, 1268, 104) + buf_set_byte(m, 1269, 97) + buf_set_byte(m, 1270, 115) + buf_set_byte(m, 1271, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 61) + buf_set_byte(m, 1273, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 115) + buf_set_byte(m, 1282, 104) + buf_set_byte(m, 1283, 97) + buf_set_byte(m, 1284, 114) + buf_set_byte(m, 1285, 101) + buf_set_byte(m, 1286, 100) + buf_set_byte(m, 1287, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 113) + buf_set_byte(m, 1313, 117) + buf_set_byte(m, 1314, 101) + buf_set_byte(m, 1315, 117) + buf_set_byte(m, 1316, 101) + buf_set_byte(m, 1317, 0)) & 0 in
  m + 1312 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 81) + buf_set_byte(m, 1329, 85) + buf_set_byte(m, 1330, 69) + buf_set_byte(m, 1331, 85) + buf_set_byte(m, 1332, 69) + buf_set_byte(m, 1333, 32) + buf_set_byte(m, 1334, 115) + buf_set_byte(m, 1335, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 101) + buf_set_byte(m, 1337, 112) + buf_set_byte(m, 1338, 115) + buf_set_byte(m, 1339, 61) + buf_set_byte(m, 1340, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 32) + buf_set_byte(m, 1345, 102) + buf_set_byte(m, 1346, 105) + buf_set_byte(m, 1347, 110) + buf_set_byte(m, 1348, 97) + buf_set_byte(m, 1349, 108) + buf_set_byte(m, 1350, 95) + buf_set_byte(m, 1351, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1352, 105) + buf_set_byte(m, 1353, 122) + buf_set_byte(m, 1354, 101) + buf_set_byte(m, 1355, 61) + buf_set_byte(m, 1356, 0)) & 0 in
  m + 1344 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 112) + buf_set_byte(m, 1362, 111) + buf_set_byte(m, 1363, 112) + buf_set_byte(m, 1364, 115) + buf_set_byte(m, 1365, 61) + buf_set_byte(m, 1366, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 32) + buf_set_byte(m, 1377, 99) + buf_set_byte(m, 1378, 104) + buf_set_byte(m, 1379, 101) + buf_set_byte(m, 1380, 99) + buf_set_byte(m, 1381, 107) + buf_set_byte(m, 1382, 115) + buf_set_byte(m, 1383, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 109) + buf_set_byte(m, 1385, 61) + buf_set_byte(m, 1386, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 97) + buf_set_byte(m, 1393, 100) + buf_set_byte(m, 1394, 109) + buf_set_byte(m, 1395, 105) + buf_set_byte(m, 1396, 116) + buf_set_byte(m, 1397, 0)) & 0 in
  m + 1392 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 65) + buf_set_byte(m, 1409, 68) + buf_set_byte(m, 1410, 77) + buf_set_byte(m, 1411, 73) + buf_set_byte(m, 1412, 84) + buf_set_byte(m, 1413, 10) + buf_set_byte(m, 1414, 0)) & 0 in
  m + 1408 + ((_z0) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 69) + buf_set_byte(m, 1425, 86) + buf_set_byte(m, 1426, 73) + buf_set_byte(m, 1427, 67) + buf_set_byte(m, 1428, 84) + buf_set_byte(m, 1429, 95) + buf_set_byte(m, 1430, 65) + buf_set_byte(m, 1431, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 77) + buf_set_byte(m, 1433, 73) + buf_set_byte(m, 1434, 84) + buf_set_byte(m, 1435, 10) + buf_set_byte(m, 1436, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 82) + buf_set_byte(m, 1441, 69) + buf_set_byte(m, 1442, 74) + buf_set_byte(m, 1443, 69) + buf_set_byte(m, 1444, 67) + buf_set_byte(m, 1445, 84) + buf_set_byte(m, 1446, 32) + buf_set_byte(m, 1447, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 101) + buf_set_byte(m, 1449, 97) + buf_set_byte(m, 1450, 115) + buf_set_byte(m, 1451, 111) + buf_set_byte(m, 1452, 110) + buf_set_byte(m, 1453, 61) + buf_set_byte(m, 1454, 108) + buf_set_byte(m, 1455, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 1456, 119) + buf_set_byte(m, 1457, 95) + buf_set_byte(m, 1458, 100) + buf_set_byte(m, 1459, 101) + buf_set_byte(m, 1460, 110) + buf_set_byte(m, 1461, 115) + buf_set_byte(m, 1462, 105) + buf_set_byte(m, 1463, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 1464, 121) + buf_set_byte(m, 1465, 10) + buf_set_byte(m, 1466, 0)) & 0 in
  m + 1440 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 82) + buf_set_byte(m, 1473, 69) + buf_set_byte(m, 1474, 74) + buf_set_byte(m, 1475, 69) + buf_set_byte(m, 1476, 67) + buf_set_byte(m, 1477, 84) + buf_set_byte(m, 1478, 32) + buf_set_byte(m, 1479, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 101) + buf_set_byte(m, 1481, 97) + buf_set_byte(m, 1482, 115) + buf_set_byte(m, 1483, 111) + buf_set_byte(m, 1484, 110) + buf_set_byte(m, 1485, 61) + buf_set_byte(m, 1486, 98) + buf_set_byte(m, 1487, 117)) & 0 in
  let _z2 = (buf_set_byte(m, 1488, 100) + buf_set_byte(m, 1489, 103) + buf_set_byte(m, 1490, 101) + buf_set_byte(m, 1491, 116) + buf_set_byte(m, 1492, 10) + buf_set_byte(m, 1493, 0)) & 0 in
  m + 1472 + ((_z0 + _z1 + _z2) & 0);


fn is_finite_f32(bits:int) -> int =
  ((bits >> 23) & 255) != 255 ? 1 : 0;

fn memo_key(op:int, a:int, b:int) -> int =
  let h0 = 0 - 3750763034362895579 in
  let h1 = fnv64_u32(h0, op) in
  let h2 = fnv64_u32(h1, a) in
  fnv64_u32(h2, b);

fn eval_admit(max_b:int, used_b:int, cand_b:int, cand_c:int, min_c:int) -> int =
  (max_b == 0 || u_gt(cand_b, max_b) != 0) ? 3 :
  u_le(used_b + cand_b, max_b) != 0 ? 0 :
  u_gt(cand_c, min_c) != 0 ? 1 : 2;

effect(mmap)
fn q_init_step(q:int, i:int) -> int =
  let _0 = wr64le(q + 64, i * 8, 0) in
  let _1 = wr64le(q + 896, i * 8, 0) in
  let _2 = wr64le(q + 1728, i * 8, 0) in
  q + ((_0 + _1 + _2) & 0);

effect(mmap)
fn q_init(q:int) -> int =
  let _0 = wr64le(q, 0, 0) + wr64le(q, 8, 0) in
  let _1 = iterate(q_init_step, 97, q + (_0 & 0)) in
  (_1 & 0);

effect(mmap)
fn q_set(q:int, key:int, prio:int) -> int =
  let pres = rd64le(q + 64, key * 8) in
  let _0 = pres == 0 ? (wr64le(q + 64, key * 8, 1) + wr64le(q, 8, rd64le(q, 8) + 1)) : 0 in
  let nxt = rd64le(q, 0) + 1 in
  let _1 = wr64le(q, 0, nxt) + wr64le(q + 896, key * 8, prio) + wr64le(q + 1728, key * 8, nxt) in
  (_0 + _1) & 0;

effect(mmap)
fn q_remove(q:int, key:int) -> int =
  let pres = rd64le(q + 64, key * 8) in
  pres != 0 ? (wr64le(q + 64, key * 8, 0) + wr64le(q, 8, rd64le(q, 8) - 1)) : 0;

effect(mmap)
fn q_pop_step(sctx:int, i:int) -> int =
  let q = rd64le(sctx, 0) in
  rd64le(q + 64, i * 8) == 0 ? sctx :
  let best = rd64le(sctx, 8) in
  let pi = rd64le(q + 896, i * 8) in
  let oi = rd64le(q + 1728, i * 8) in
  let better = best < 0 ? 1 :
    let pb = rd64le(q + 896, best * 8) in
    let ob = rd64le(q + 1728, best * 8) in
    (u_lt(pi, pb) != 0 || (pi == pb && u_lt(oi, ob) != 0)) ? 1 : 0 in
  better != 0 ? (let _ = wr64le(sctx, 8, i) in sctx + (_ & 0)) : sctx;

effect(mmap)
fn q_pop(q:int, sctx:int, out_k:int, out_p:int) -> int =
  let _0 = wr64le(sctx, 0, q) + wr64le(sctx, 8, -1) in
  let _1 = iterate(q_pop_step, 97, sctx + (_0 & 0)) in
  let best = rd64le(sctx + (_1 & 0), 8) in
  best < 0 ? 0 :
  (let _2 = wr64le(out_k, 0, best) + wr64le(out_p, 0, rd64le(q + 896, best * 8)) +
            wr64le(q + 64, best * 8, 0) + wr64le(q, 8, rd64le(q, 8) - 1) in
   1 + (_2 & 0));

fn lcg_next(seed:int) -> int =
  (seed * 1664525 + 1013904223) & 4294967295;

effect(mmap)
fn q_stress_step(ctx:int, i:int) -> int =
  let q = rd64le(ctx, 0) in
  let sctx = rd64le(ctx, 8) in
  let seed0 = rd64le(ctx, 16) in
  let h = rd64le(ctx, 24) in
  let pops = rd64le(ctx, 32) in
  let out_k = rd64le(ctx, 40) in
  let out_p = rd64le(ctx, 48) in
  let s1 = lcg_next(seed0) in
  let key = s1 % 97 in
  let s2 = lcg_next(s1) in
  let op = s2 % 3 in
  op == 0 ?
    (let s3 = lcg_next(s2) in
     let prio = s3 % 33 in
     let _ = q_set(q, key, prio) + wr64le(ctx, 16, s3) in
     ctx + (_ & 0)) :
  op == 1 ?
    (let _ = q_remove(q, key) + wr64le(ctx, 16, s2) in
     ctx + (_ & 0)) :
  (let ok = q_pop(q, sctx, out_k, out_p) in
   let _ = ok != 0 ?
     (wr64le(ctx, 32, pops + 1) + wr64le(ctx, 24, fnv64_u32(fnv64_u32(h, rd64le(out_k, 0)), rd64le(out_p, 0)))) :
     wr64le(ctx, 24, fnv64_u32(h, 4294967295)) in
   let _2 = wr64le(ctx, 16, s2) in
   ctx + ((_ + _2) & 0));

effect(mmap)
fn run_queue_stress(q:int, sctx:int, ctx:int, out_k:int, out_p:int, steps:int, seed:int) -> int =
  let _0 = q_init(q) + wr64le(ctx, 0, q) + wr64le(ctx, 8, sctx) + wr64le(ctx, 16, seed & 4294967295) +
           wr64le(ctx, 24, 0 - 3750763034362895579) + wr64le(ctx, 32, 0) +
           wr64le(ctx, 40, out_k) + wr64le(ctx, 48, out_p) in
  let _1 = iterate(q_stress_step, steps & 4294967295, ctx + (_0 & 0)) in
  (_1 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let q = m + 8192 in
  let sctx = m + 12288 in
  let ctx = m + 12544 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let p1 = memo_key(1, 0, 1065353216) != memo_key(1, 2147483648, 1065353216) ? 1 : 0 in
     let p2 = memo_key(2, 1065353216, 1073741824) != memo_key(2, 1073741824, 1065353216) ? 1 : 0 in
     let p3 = (is_finite_f32(1065353216) == 1 && is_finite_f32(2139095040) == 0 && is_finite_f32(4286578688) == 0 && is_finite_f32(2143289344) == 0) ? 1 : 0 in
     let _0 = q_init(q) + q_set(q, 10, 5) + q_set(q, 3, 5) + q_set(q, 7, 2) in
     let q0 = q + (_0 & 0) in
     let ok1 = q_pop(q0, sctx, o1, o2) != 0 && rd64le(o1, 0) == 7 && rd64le(o2, 0) == 2 ? 1 : 0 in
     let ok2 = q_pop(q0 + ok1 - ok1, sctx, o1, o2) != 0 && rd64le(o1, 0) == 10 && rd64le(o2, 0) == 5 ? 1 : 0 in
     let ok3 = q_pop(q0 + ok2 - ok2, sctx, o1, o2) != 0 && rd64le(o1, 0) == 3 && rd64le(o2, 0) == 5 ? 1 : 0 in
     let ok4 = q_pop(q0 + ok3 - ok3, sctx, o1, o2) == 0 && rd64le(q0, 8) == 0 ? 1 : 0 in
     let p4 = (ok1 + ok2 + ok3 + ok4) == 4 ? 1 : 0 in
     let _1 = q_set(q0 + p4 - p4, 1, 5) + q_set(q0, 2, 5) + q_set(q0, 1, 5) in
     let q1 = q0 + (_1 & 0) in
     let p5 = q_pop(q1, sctx, o1, o2) != 0 && rd64le(o1, 0) == 2 ? 1 : 0 in
     let _2 = run_queue_stress(q1 + p5 - p5, sctx, ctx, o1, o2, 200, 31) in
     let q2 = q1 + (_2 & 0) in
     let c2 = ctx + (_2 & 0) in
     let sz1 = rd64le(q2, 8) in
     let po1 = rd64le(c2, 32) in
     let h1 = rd64le(c2, 24) in
     let _3 = run_queue_stress(q2, sctx, c2, o1, o2, 200, 31) in
     let q3 = q2 + (_3 & 0) in
     let c3 = c2 + (_3 & 0) in
     let p6 = (sz1 == rd64le(q3, 8) && po1 == rd64le(c3, 32) && h1 == rd64le(c3, 24)) ? 1 : 0 in
     let p7 = (eval_admit(6500, 2000, 1024, 1000000, 0) == 0 && eval_admit(6500, 6000, 4096, 10000, 1000000) == 2 && eval_admit(6500, 6000, 4096, 100000000, 1000000) == 1) ? 1 : 0 in
     let p8 = (eval_admit(0, 0, 16, 100, 0) == 3 && eval_admit(100, 0, 200, 1000000, 0) == 3) ? 1 : 0 in
     let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
     pass == 8 ? (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_3(m)) + wr_i64(1, box, tmp, pass) + wr_cstr(1, box, s_4(m)) in 1 + (_ & 0))) :
  (ac == 5 && c_streq(box, cmd, s_5(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let ab = rd64le(o2, 0) & 4294967295 in
     let bb = rd64le(o3, 0) & 4294967295 in
     let shared = (is_finite_f32(ab) != 0 && is_finite_f32(bb) != 0) ? 1 : 0 in
     let _ = wr_cstr(1, box, s_7(m)) + wr_hex64(1, tmp, memo_key(rd64le(o1, 0) & 4294967295, ab, bb)) +
             wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, shared) + wr_cstr(1, box, s_9(m)) in
     0 + (_ & 0)) :
  (ac == 4 && c_streq(box, cmd, s_10(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let _0 = run_queue_stress(q, sctx, ctx, o3, o4, rd64le(o1, 0), rd64le(o2, 0)) in
     let _ = wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, rd64le(o1, 0)) +
             wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, rd64le(q, 8)) +
             wr_cstr(1, box, s_13(m)) + wr_u64(1, box, tmp, rd64le(ctx, 32)) +
             wr_cstr(1, box, s_14(m)) + wr_hex64(1, tmp, rd64le(ctx, 24)) + wr_cstr(1, box, s_9(m)) in
     0 + ((_0 + _) & 0)) :
  (ac == 7 && c_streq(box, cmd, s_15(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(box, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = eval_admit(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0)) in
     rc == 0 ? (let _ = wr_cstr(1, box, s_16(m)) in 0 + (_ & 0)) :
     rc == 1 ? (let _ = wr_cstr(1, box, s_17(m)) in 0 + (_ & 0)) :
     rc == 2 ? (let _ = wr_cstr(1, box, s_18(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_19(m)) in 1 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
