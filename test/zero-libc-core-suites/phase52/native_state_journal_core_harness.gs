// Pure-GS zero-libc port for 03_phase52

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
  let _z2 = (buf_set_byte(m, 1040, 116) + buf_set_byte(m, 1041, 32) + buf_set_byte(m, 1042, 124) + buf_set_byte(m, 1043, 32) + buf_set_byte(m, 1044, 97) + buf_set_byte(m, 1045, 112) + buf_set_byte(m, 1046, 112) + buf_set_byte(m, 1047, 108)) & 0 in
  let _z3 = (buf_set_byte(m, 1048, 121) + buf_set_byte(m, 1049, 32) + buf_set_byte(m, 1050, 46) + buf_set_byte(m, 1051, 46) + buf_set_byte(m, 1052, 46) + buf_set_byte(m, 1053, 32) + buf_set_byte(m, 1054, 124) + buf_set_byte(m, 1055, 32)) & 0 in
  let _z4 = (buf_set_byte(m, 1056, 99) + buf_set_byte(m, 1057, 104) + buf_set_byte(m, 1058, 101) + buf_set_byte(m, 1059, 99) + buf_set_byte(m, 1060, 107) + buf_set_byte(m, 1061, 115) + buf_set_byte(m, 1062, 117) + buf_set_byte(m, 1063, 109)) & 0 in
  let _z5 = (buf_set_byte(m, 1064, 32) + buf_set_byte(m, 1065, 46) + buf_set_byte(m, 1066, 46) + buf_set_byte(m, 1067, 46) + buf_set_byte(m, 1068, 32) + buf_set_byte(m, 1069, 124) + buf_set_byte(m, 1070, 32) + buf_set_byte(m, 1071, 101)) & 0 in
  let _z6 = (buf_set_byte(m, 1072, 118) + buf_set_byte(m, 1073, 111) + buf_set_byte(m, 1074, 108) + buf_set_byte(m, 1075, 118) + buf_set_byte(m, 1076, 101) + buf_set_byte(m, 1077, 32) + buf_set_byte(m, 1078, 46) + buf_set_byte(m, 1079, 46)) & 0 in
  let _z7 = (buf_set_byte(m, 1080, 46) + buf_set_byte(m, 1081, 10) + buf_set_byte(m, 1082, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 45) + buf_set_byte(m, 1089, 45) + buf_set_byte(m, 1090, 115) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 108) + buf_set_byte(m, 1093, 102) + buf_set_byte(m, 1094, 116) + buf_set_byte(m, 1095, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 115) + buf_set_byte(m, 1097, 116) + buf_set_byte(m, 1098, 0)) & 0 in
  m + 1088 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 83) + buf_set_byte(m, 1105, 69) + buf_set_byte(m, 1106, 76) + buf_set_byte(m, 1107, 70) + buf_set_byte(m, 1108, 84) + buf_set_byte(m, 1109, 69) + buf_set_byte(m, 1110, 83) + buf_set_byte(m, 1111, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 95) + buf_set_byte(m, 1113, 80) + buf_set_byte(m, 1114, 65) + buf_set_byte(m, 1115, 83) + buf_set_byte(m, 1116, 83) + buf_set_byte(m, 1117, 32) + buf_set_byte(m, 1118, 110) + buf_set_byte(m, 1119, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1120, 116) + buf_set_byte(m, 1121, 105) + buf_set_byte(m, 1122, 118) + buf_set_byte(m, 1123, 101) + buf_set_byte(m, 1124, 95) + buf_set_byte(m, 1125, 115) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1128, 116) + buf_set_byte(m, 1129, 101) + buf_set_byte(m, 1130, 95) + buf_set_byte(m, 1131, 106) + buf_set_byte(m, 1132, 111) + buf_set_byte(m, 1133, 117) + buf_set_byte(m, 1134, 114) + buf_set_byte(m, 1135, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 1136, 97) + buf_set_byte(m, 1137, 108) + buf_set_byte(m, 1138, 61) + buf_set_byte(m, 1139, 56) + buf_set_byte(m, 1140, 47) + buf_set_byte(m, 1141, 56) + buf_set_byte(m, 1142, 10) + buf_set_byte(m, 1143, 0)) & 0 in
  m + 1104 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 83) + buf_set_byte(m, 1153, 69) + buf_set_byte(m, 1154, 76) + buf_set_byte(m, 1155, 70) + buf_set_byte(m, 1156, 84) + buf_set_byte(m, 1157, 69) + buf_set_byte(m, 1158, 83) + buf_set_byte(m, 1159, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 95) + buf_set_byte(m, 1161, 70) + buf_set_byte(m, 1162, 65) + buf_set_byte(m, 1163, 73) + buf_set_byte(m, 1164, 76) + buf_set_byte(m, 1165, 32) + buf_set_byte(m, 1166, 110) + buf_set_byte(m, 1167, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 116) + buf_set_byte(m, 1169, 105) + buf_set_byte(m, 1170, 118) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 95) + buf_set_byte(m, 1173, 115) + buf_set_byte(m, 1174, 116) + buf_set_byte(m, 1175, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 1176, 116) + buf_set_byte(m, 1177, 101) + buf_set_byte(m, 1178, 95) + buf_set_byte(m, 1179, 106) + buf_set_byte(m, 1180, 111) + buf_set_byte(m, 1181, 117) + buf_set_byte(m, 1182, 114) + buf_set_byte(m, 1183, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 1184, 97) + buf_set_byte(m, 1185, 108) + buf_set_byte(m, 1186, 61) + buf_set_byte(m, 1187, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 47) + buf_set_byte(m, 1201, 56) + buf_set_byte(m, 1202, 10) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 97) + buf_set_byte(m, 1217, 112) + buf_set_byte(m, 1218, 112) + buf_set_byte(m, 1219, 108) + buf_set_byte(m, 1220, 121) + buf_set_byte(m, 1221, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 69) + buf_set_byte(m, 1233, 82) + buf_set_byte(m, 1234, 82) + buf_set_byte(m, 1235, 79) + buf_set_byte(m, 1236, 82) + buf_set_byte(m, 1237, 32) + buf_set_byte(m, 1238, 105) + buf_set_byte(m, 1239, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 118) + buf_set_byte(m, 1241, 97) + buf_set_byte(m, 1242, 108) + buf_set_byte(m, 1243, 105) + buf_set_byte(m, 1244, 100) + buf_set_byte(m, 1245, 32) + buf_set_byte(m, 1246, 97) + buf_set_byte(m, 1247, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1248, 103) + buf_set_byte(m, 1249, 115) + buf_set_byte(m, 1250, 10) + buf_set_byte(m, 1251, 0)) & 0 in
  m + 1232 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 65) + buf_set_byte(m, 1265, 80) + buf_set_byte(m, 1266, 80) + buf_set_byte(m, 1267, 76) + buf_set_byte(m, 1268, 73) + buf_set_byte(m, 1269, 69) + buf_set_byte(m, 1270, 68) + buf_set_byte(m, 1271, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 98) + buf_set_byte(m, 1273, 97) + buf_set_byte(m, 1274, 108) + buf_set_byte(m, 1275, 61) + buf_set_byte(m, 1276, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 115) + buf_set_byte(m, 1282, 97) + buf_set_byte(m, 1283, 118) + buf_set_byte(m, 1284, 61) + buf_set_byte(m, 1285, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 114) + buf_set_byte(m, 1298, 101) + buf_set_byte(m, 1299, 118) + buf_set_byte(m, 1300, 61) + buf_set_byte(m, 1301, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 119) + buf_set_byte(m, 1314, 114) + buf_set_byte(m, 1315, 105) + buf_set_byte(m, 1316, 116) + buf_set_byte(m, 1317, 116) + buf_set_byte(m, 1318, 101) + buf_set_byte(m, 1319, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 61) + buf_set_byte(m, 1321, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 105) + buf_set_byte(m, 1330, 110) + buf_set_byte(m, 1331, 118) + buf_set_byte(m, 1332, 95) + buf_set_byte(m, 1333, 101) + buf_set_byte(m, 1334, 118) + buf_set_byte(m, 1335, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 108) + buf_set_byte(m, 1337, 61) + buf_set_byte(m, 1338, 48) + buf_set_byte(m, 1339, 32) + buf_set_byte(m, 1340, 112) + buf_set_byte(m, 1341, 111) + buf_set_byte(m, 1342, 115) + buf_set_byte(m, 1343, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1344, 95) + buf_set_byte(m, 1345, 101) + buf_set_byte(m, 1346, 118) + buf_set_byte(m, 1347, 97) + buf_set_byte(m, 1348, 108) + buf_set_byte(m, 1349, 61) + buf_set_byte(m, 1350, 48) + buf_set_byte(m, 1351, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 1352, 104) + buf_set_byte(m, 1353, 97) + buf_set_byte(m, 1354, 115) + buf_set_byte(m, 1355, 104) + buf_set_byte(m, 1356, 61) + buf_set_byte(m, 1357, 0)) & 0 in
  m + 1328 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 10) + buf_set_byte(m, 1361, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 82) + buf_set_byte(m, 1377, 69) + buf_set_byte(m, 1378, 74) + buf_set_byte(m, 1379, 69) + buf_set_byte(m, 1380, 67) + buf_set_byte(m, 1381, 84) + buf_set_byte(m, 1382, 69) + buf_set_byte(m, 1383, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 32) + buf_set_byte(m, 1385, 114) + buf_set_byte(m, 1386, 101) + buf_set_byte(m, 1387, 97) + buf_set_byte(m, 1388, 115) + buf_set_byte(m, 1389, 111) + buf_set_byte(m, 1390, 110) + buf_set_byte(m, 1391, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 115) + buf_set_byte(m, 1409, 116) + buf_set_byte(m, 1410, 97) + buf_set_byte(m, 1411, 108) + buf_set_byte(m, 1412, 101) + buf_set_byte(m, 1413, 95) + buf_set_byte(m, 1414, 114) + buf_set_byte(m, 1415, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 118) + buf_set_byte(m, 1417, 105) + buf_set_byte(m, 1418, 115) + buf_set_byte(m, 1419, 105) + buf_set_byte(m, 1420, 111) + buf_set_byte(m, 1421, 110) + buf_set_byte(m, 1422, 10) + buf_set_byte(m, 1423, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 105) + buf_set_byte(m, 1425, 110) + buf_set_byte(m, 1426, 105) + buf_set_byte(m, 1427, 116) + buf_set_byte(m, 1428, 105) + buf_set_byte(m, 1429, 97) + buf_set_byte(m, 1430, 108) + buf_set_byte(m, 1431, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 105) + buf_set_byte(m, 1433, 110) + buf_set_byte(m, 1434, 118) + buf_set_byte(m, 1435, 97) + buf_set_byte(m, 1436, 114) + buf_set_byte(m, 1437, 105) + buf_set_byte(m, 1438, 97) + buf_set_byte(m, 1439, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 1440, 116) + buf_set_byte(m, 1441, 10) + buf_set_byte(m, 1442, 0)) & 0 in
  m + 1424 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 116) + buf_set_byte(m, 1457, 114) + buf_set_byte(m, 1458, 97) + buf_set_byte(m, 1459, 110) + buf_set_byte(m, 1460, 115) + buf_set_byte(m, 1461, 102) + buf_set_byte(m, 1462, 101) + buf_set_byte(m, 1463, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 95) + buf_set_byte(m, 1465, 105) + buf_set_byte(m, 1466, 110) + buf_set_byte(m, 1467, 118) + buf_set_byte(m, 1468, 97) + buf_set_byte(m, 1469, 114) + buf_set_byte(m, 1470, 105) + buf_set_byte(m, 1471, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1472, 110) + buf_set_byte(m, 1473, 116) + buf_set_byte(m, 1474, 10) + buf_set_byte(m, 1475, 0)) & 0 in
  m + 1456 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 99) + buf_set_byte(m, 1489, 104) + buf_set_byte(m, 1490, 101) + buf_set_byte(m, 1491, 99) + buf_set_byte(m, 1492, 107) + buf_set_byte(m, 1493, 115) + buf_set_byte(m, 1494, 117) + buf_set_byte(m, 1495, 109)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 67) + buf_set_byte(m, 1505, 72) + buf_set_byte(m, 1506, 69) + buf_set_byte(m, 1507, 67) + buf_set_byte(m, 1508, 75) + buf_set_byte(m, 1509, 83) + buf_set_byte(m, 1510, 85) + buf_set_byte(m, 1511, 77)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 95) + buf_set_byte(m, 1513, 79) + buf_set_byte(m, 1514, 75) + buf_set_byte(m, 1515, 32) + buf_set_byte(m, 1516, 104) + buf_set_byte(m, 1517, 97) + buf_set_byte(m, 1518, 115) + buf_set_byte(m, 1519, 104)) & 0 in
  let _z2 = (buf_set_byte(m, 1520, 61) + buf_set_byte(m, 1521, 0)) & 0 in
  m + 1504 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 67) + buf_set_byte(m, 1537, 72) + buf_set_byte(m, 1538, 69) + buf_set_byte(m, 1539, 67) + buf_set_byte(m, 1540, 75) + buf_set_byte(m, 1541, 83) + buf_set_byte(m, 1542, 85) + buf_set_byte(m, 1543, 77)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 95) + buf_set_byte(m, 1545, 77) + buf_set_byte(m, 1546, 73) + buf_set_byte(m, 1547, 83) + buf_set_byte(m, 1548, 77) + buf_set_byte(m, 1549, 65) + buf_set_byte(m, 1550, 84) + buf_set_byte(m, 1551, 67)) & 0 in
  let _z2 = (buf_set_byte(m, 1552, 72) + buf_set_byte(m, 1553, 32) + buf_set_byte(m, 1554, 101) + buf_set_byte(m, 1555, 120) + buf_set_byte(m, 1556, 112) + buf_set_byte(m, 1557, 101) + buf_set_byte(m, 1558, 99) + buf_set_byte(m, 1559, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 1560, 101) + buf_set_byte(m, 1561, 100) + buf_set_byte(m, 1562, 61) + buf_set_byte(m, 1563, 0)) & 0 in
  m + 1536 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 32) + buf_set_byte(m, 1569, 97) + buf_set_byte(m, 1570, 99) + buf_set_byte(m, 1571, 116) + buf_set_byte(m, 1572, 117) + buf_set_byte(m, 1573, 97) + buf_set_byte(m, 1574, 108) + buf_set_byte(m, 1575, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 0)) & 0 in
  m + 1568 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 101) + buf_set_byte(m, 1585, 118) + buf_set_byte(m, 1586, 111) + buf_set_byte(m, 1587, 108) + buf_set_byte(m, 1588, 118) + buf_set_byte(m, 1589, 101) + buf_set_byte(m, 1590, 0)) & 0 in
  m + 1584 + ((_z0) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1600, 80) + buf_set_byte(m, 1601, 82) + buf_set_byte(m, 1602, 79) + buf_set_byte(m, 1603, 86) + buf_set_byte(m, 1604, 69) + buf_set_byte(m, 1605, 78) + buf_set_byte(m, 1606, 0)) & 0 in
  m + 1600 + ((_z0) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1616, 70) + buf_set_byte(m, 1617, 65) + buf_set_byte(m, 1618, 73) + buf_set_byte(m, 1619, 76) + buf_set_byte(m, 1620, 69) + buf_set_byte(m, 1621, 68) + buf_set_byte(m, 1622, 0)) & 0 in
  m + 1616 + ((_z0) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1632, 85) + buf_set_byte(m, 1633, 78) + buf_set_byte(m, 1634, 82) + buf_set_byte(m, 1635, 69) + buf_set_byte(m, 1636, 65) + buf_set_byte(m, 1637, 67) + buf_set_byte(m, 1638, 72) + buf_set_byte(m, 1639, 65)) & 0 in
  let _z1 = (buf_set_byte(m, 1640, 66) + buf_set_byte(m, 1641, 76) + buf_set_byte(m, 1642, 69) + buf_set_byte(m, 1643, 0)) & 0 in
  m + 1632 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1648, 65) + buf_set_byte(m, 1649, 68) + buf_set_byte(m, 1650, 77) + buf_set_byte(m, 1651, 73) + buf_set_byte(m, 1652, 84) + buf_set_byte(m, 1653, 84) + buf_set_byte(m, 1654, 69) + buf_set_byte(m, 1655, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1656, 0)) & 0 in
  m + 1648 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1664, 82) + buf_set_byte(m, 1665, 69) + buf_set_byte(m, 1666, 74) + buf_set_byte(m, 1667, 69) + buf_set_byte(m, 1668, 67) + buf_set_byte(m, 1669, 84) + buf_set_byte(m, 1670, 69) + buf_set_byte(m, 1671, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1672, 0)) & 0 in
  m + 1664 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1680, 69) + buf_set_byte(m, 1681, 86) + buf_set_byte(m, 1682, 79) + buf_set_byte(m, 1683, 76) + buf_set_byte(m, 1684, 86) + buf_set_byte(m, 1685, 69) + buf_set_byte(m, 1686, 32) + buf_set_byte(m, 1687, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1688, 116) + buf_set_byte(m, 1689, 97) + buf_set_byte(m, 1690, 116) + buf_set_byte(m, 1691, 117) + buf_set_byte(m, 1692, 115) + buf_set_byte(m, 1693, 61) + buf_set_byte(m, 1694, 0)) & 0 in
  m + 1680 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1696, 32) + buf_set_byte(m, 1697, 118) + buf_set_byte(m, 1698, 105) + buf_set_byte(m, 1699, 111) + buf_set_byte(m, 1700, 108) + buf_set_byte(m, 1701, 97) + buf_set_byte(m, 1702, 116) + buf_set_byte(m, 1703, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1704, 111) + buf_set_byte(m, 1705, 110) + buf_set_byte(m, 1706, 115) + buf_set_byte(m, 1707, 61) + buf_set_byte(m, 1708, 0)) & 0 in
  m + 1696 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1712, 32) + buf_set_byte(m, 1713, 119) + buf_set_byte(m, 1714, 105) + buf_set_byte(m, 1715, 116) + buf_set_byte(m, 1716, 110) + buf_set_byte(m, 1717, 101) + buf_set_byte(m, 1718, 115) + buf_set_byte(m, 1719, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1720, 95) + buf_set_byte(m, 1721, 120) + buf_set_byte(m, 1722, 61) + buf_set_byte(m, 1723, 0)) & 0 in
  m + 1712 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1728, 32) + buf_set_byte(m, 1729, 119) + buf_set_byte(m, 1730, 105) + buf_set_byte(m, 1731, 116) + buf_set_byte(m, 1732, 110) + buf_set_byte(m, 1733, 101) + buf_set_byte(m, 1734, 115) + buf_set_byte(m, 1735, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1736, 95) + buf_set_byte(m, 1737, 111) + buf_set_byte(m, 1738, 116) + buf_set_byte(m, 1739, 104) + buf_set_byte(m, 1740, 101) + buf_set_byte(m, 1741, 114) + buf_set_byte(m, 1742, 61) + buf_set_byte(m, 1743, 0)) & 0 in
  m + 1728 + ((_z0 + _z1) & 0);


fn journal_hash(bal:int, sav:int, rev:int, exp_rev:int, s1:int, s2:int) -> int =
  let h0 = 0 - 3750763034362895579 in
  let h1 = fnv64_u64(h0, bal) in
  let h2 = fnv64_u64(h1, sav) in
  let h3 = fnv64_u64(h2, rev) in
  let h4 = fnv64_u64(h3, exp_rev) in
  let h5 = fnv64_u64(h4, s1) in
  fnv64_u64(h5, s2);

effect(mmap)
fn apply_tx(bal:int, sav:int, rev:int, exp_rev:int, s1:int, s2:int, out:int) -> int =
  (bal < 0 || sav < 0) ? 2 :
  exp_rev != rev ? 1 :
  (s1 < 0 || s2 < 0) ? 3 :
  let b1 = bal - s1 in
  let v1 = sav + s1 in
  (b1 < 0 || v1 < 0) ? 3 :
  let b2 = b1 - s2 in
  let v2 = v1 + s2 in
  (b2 < 0 || v2 < 0) ? 3 :
  let wr = (b2 != bal || v2 != sav) ? 2 : 0 in
  let h = journal_hash(b2, v2, rev + 1, exp_rev, s1, s2) in
  let _ = wr64le(out, 0, b2) + wr64le(out, 8, v2) + wr64le(out, 16, rev + 1) + wr64le(out, 24, wr) + wr64le(out, 32, h) in
  0 + (_ & 0);

effect(mmap)
fn eval_evolution(mode:int, x:int, y:int, z:int, other:int, out:int) -> int =
  let _0 = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 7) in
  mode == 3 ? (2 + (_0 & 0)) :
  mode == 4 ?
    (x < 10 ? (let _ = wr64le(out, 0, 1) + wr64le(out, 8, x) in 4 + ((_0 + _) & 0)) : (3 + (_0 & 0))) :
  let sx = x < 0 ? 0 : x in
  let sy = y < sx ? sx : y in
  let sz = z < sy ? sy : z in
  let so = other < 7 ? 7 : other in
  let diff = sz - sx in
  mode == 0 ?
    (let mask = (diff < 0 ? 1 : 0) | (so < 7 ? 2 : 0) in
     let _ = wr64le(out, 0, mask) in
     (mask == 0 ? 0 : 1) + ((_0 + _) & 0)) :
  mode == 1 ?
    (let mask = (diff < 1 ? 1 : 0) | (so < 7 ? 2 : 0) in
     let _ = wr64le(out, 0, mask) + (diff < 1 ? (wr64le(out, 8, 0) + wr64le(out, 16, so)) : 0) in
     (mask == 0 ? 0 : 1) + ((_0 + _) & 0)) :
  mode == 2 ?
    (let mask = (diff < 1 ? 1 : 0) | (so >= 7 ? 2 : 0) in
     let _ = wr64le(out, 0, mask) + ((diff < 1 || so >= 7) ? (wr64le(out, 8, 0) + wr64le(out, 16, so)) : 0) in
     (mask == 0 ? 0 : 1) + ((_0 + _) & 0)) :
  2 + (_0 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let o6 = m + 592 in
  let o7 = m + 608 in
  let res = m + 640 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let p1 = apply_tx(100, 25, 0, 0, 10, 20, res) == 0 && rd64le(res, 0) == 70 && rd64le(res, 8) == 55 && rd64le(res, 16) == 1 && rd64le(res, 24) == 2 ? 1 : 0 in
     let p2 = apply_tx(70, 55, 1, 0, 10, 20, res) == 1 ? 1 : 0 in
     let p3 = apply_tx(70, 55, 1, 1, 0, 0, res) == 0 && rd64le(res, 0) == 70 && rd64le(res, 8) == 55 && rd64le(res, 16) == 2 && rd64le(res, 24) == 0 ? 1 : 0 in
     let p4 = apply_tx(70, 55, 2, 2, 1, 100, res) == 3 ? 1 : 0 in
     let p5 = apply_tx(-1, 25, 0, 0, 0, 0, res) == 2 ? 1 : 0 in
     let p6 = journal_hash(67, 58, 3, 2, 1, 2) != journal_hash(999, 58, 3, 2, 1, 2) ? 1 : 0 in
     let e0 = eval_evolution(0, 0, 0, 0, 7, res) == 0 && rd64le(res, 0) == 0 ? 1 : 0 in
     let e1 = eval_evolution(1, 0, 0, 0, 7, res) == 1 && rd64le(res, 0) == 1 ? 1 : 0 in
     let e2 = eval_evolution(2, 0, 0, 0, 7, res) == 1 && rd64le(res, 0) == 3 ? 1 : 0 in
     let e3 = eval_evolution(3, 0, 0, 0, 7, res) == 2 ? 1 : 0 in
     let p7 = (e0 + e1 + e2 + e3) == 4 ? 1 : 0 in
     let p8 = eval_evolution(4, 0, 0, 0, 0, res) == 4 && eval_evolution(4, 20, 0, 0, 0, res) == 3 ? 1 : 0 in
     let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
     pass == 8 ? (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_3(m)) + wr_i64(1, box, tmp, pass) + wr_cstr(1, box, s_4(m)) in 1 + (_ & 0))) :
  (ac == 8 && c_streq(box, cmd, s_5(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     let k6 = parse_i64_wrap(box, argv_ptr(box, 7), o6) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = apply_tx(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0), res) in
     rc == 0 ?
       (let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, rd64le(res, 0)) +
                wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, rd64le(res, 8)) +
                wr_cstr(1, box, s_9(m)) + wr_i64(1, box, tmp, rd64le(res, 16)) +
                wr_cstr(1, box, s_10(m)) + wr_i64(1, box, tmp, rd64le(res, 24)) +
                wr_cstr(1, box, s_11(m)) + wr_hex64(1, tmp, rd64le(res, 32)) +
                wr_cstr(1, box, s_12(m)) in 0 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_13(m)) +
             wr_cstr(1, box, rc == 1 ? s_14(m) : rc == 2 ? s_15(m) : s_16(m)) in
     1 + (_ & 0)) :
  (ac == 9 && c_streq(box, cmd, s_17(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     let k6 = parse_i64_wrap(box, argv_ptr(box, 7), o6) in
     let k7 = parse_i64_wrap(box, argv_ptr(box, 8), o7) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0 || k7 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let he = journal_hash(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0)) in
     let ha = journal_hash(rd64le(o7, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0)) in
     he == ha ? (let _ = wr_cstr(1, box, s_18(m)) + wr_hex64(1, tmp, he) + wr_cstr(1, box, s_12(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_19(m)) + wr_hex64(1, tmp, he) +
              wr_cstr(1, box, s_20(m)) + wr_hex64(1, tmp, ha) + wr_cstr(1, box, s_12(m)) in 1 + (_ & 0))) :
  (ac == 7 && c_streq(box, cmd, s_21(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = eval_evolution(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), res) in
     let st = rc == 0 ? s_22(m) : rc == 1 ? s_23(m) : rc == 2 ? s_24(m) : rc == 3 ? s_25(m) : s_26(m) in
     let _ = wr_cstr(1, box, s_27(m)) + wr_cstr(1, box, st) +
             wr_cstr(1, box, s_28(m)) + wr_i64(1, box, tmp, rd64le(res, 0)) +
             wr_cstr(1, box, s_29(m)) + wr_i64(1, box, tmp, rd64le(res, 8)) +
             wr_cstr(1, box, s_30(m)) + wr_i64(1, box, tmp, rd64le(res, 16)) +
             wr_cstr(1, box, s_12(m)) in
     (rc == 0 || rc == 3) ? 0 + (_ & 0) : 1 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
