// Pure-GS zero-libc port for 08_phase89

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
  let _z0 = (buf_set_byte(m, 1024, 65) + buf_set_byte(m, 1025, 66) + buf_set_byte(m, 1026, 67) + buf_set_byte(m, 1027, 68) + buf_set_byte(m, 1028, 69) + buf_set_byte(m, 1029, 70) + buf_set_byte(m, 1030, 71) + buf_set_byte(m, 1031, 72)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 73) + buf_set_byte(m, 1033, 74) + buf_set_byte(m, 1034, 75) + buf_set_byte(m, 1035, 76) + buf_set_byte(m, 1036, 77) + buf_set_byte(m, 1037, 78) + buf_set_byte(m, 1038, 79) + buf_set_byte(m, 1039, 80)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 81) + buf_set_byte(m, 1041, 82) + buf_set_byte(m, 1042, 83) + buf_set_byte(m, 1043, 84) + buf_set_byte(m, 1044, 85) + buf_set_byte(m, 1045, 86) + buf_set_byte(m, 1046, 87) + buf_set_byte(m, 1047, 88)) & 0 in
  let _z3 = (buf_set_byte(m, 1048, 89) + buf_set_byte(m, 1049, 90) + buf_set_byte(m, 1050, 50) + buf_set_byte(m, 1051, 51) + buf_set_byte(m, 1052, 52) + buf_set_byte(m, 1053, 53) + buf_set_byte(m, 1054, 54) + buf_set_byte(m, 1055, 55)) & 0 in
  let _z4 = (buf_set_byte(m, 1056, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 45) + buf_set_byte(m, 1073, 45) + buf_set_byte(m, 1074, 115) + buf_set_byte(m, 1075, 101) + buf_set_byte(m, 1076, 108) + buf_set_byte(m, 1077, 102) + buf_set_byte(m, 1078, 116) + buf_set_byte(m, 1079, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 115) + buf_set_byte(m, 1081, 116) + buf_set_byte(m, 1082, 0)) & 0 in
  m + 1072 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 83) + buf_set_byte(m, 1089, 69) + buf_set_byte(m, 1090, 76) + buf_set_byte(m, 1091, 70) + buf_set_byte(m, 1092, 84) + buf_set_byte(m, 1093, 69) + buf_set_byte(m, 1094, 83) + buf_set_byte(m, 1095, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1096, 95) + buf_set_byte(m, 1097, 80) + buf_set_byte(m, 1098, 65) + buf_set_byte(m, 1099, 83) + buf_set_byte(m, 1100, 83) + buf_set_byte(m, 1101, 32) + buf_set_byte(m, 1102, 56) + buf_set_byte(m, 1103, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1104, 56) + buf_set_byte(m, 1105, 10) + buf_set_byte(m, 1106, 0)) & 0 in
  m + 1088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 112) + buf_set_byte(m, 1121, 97) + buf_set_byte(m, 1122, 103) + buf_set_byte(m, 1123, 101) + buf_set_byte(m, 1124, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 112) + buf_set_byte(m, 1137, 97) + buf_set_byte(m, 1138, 103) + buf_set_byte(m, 1139, 101) + buf_set_byte(m, 1140, 61) + buf_set_byte(m, 1141, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 10) + buf_set_byte(m, 1153, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 110) + buf_set_byte(m, 1169, 101) + buf_set_byte(m, 1170, 116) + buf_set_byte(m, 1171, 103) + buf_set_byte(m, 1172, 117) + buf_set_byte(m, 1173, 97) + buf_set_byte(m, 1174, 114) + buf_set_byte(m, 1175, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 102) + buf_set_byte(m, 1185, 111) + buf_set_byte(m, 1186, 114) + buf_set_byte(m, 1187, 98) + buf_set_byte(m, 1188, 105) + buf_set_byte(m, 1189, 100) + buf_set_byte(m, 1190, 100) + buf_set_byte(m, 1191, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 110) + buf_set_byte(m, 1193, 61) + buf_set_byte(m, 1194, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 102) + buf_set_byte(m, 1201, 101) + buf_set_byte(m, 1202, 101) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 103) + buf_set_byte(m, 1217, 99) + buf_set_byte(m, 1218, 111) + buf_set_byte(m, 1219, 105) + buf_set_byte(m, 1220, 110) + buf_set_byte(m, 1221, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 103) + buf_set_byte(m, 1233, 102) + buf_set_byte(m, 1234, 105) + buf_set_byte(m, 1235, 97) + buf_set_byte(m, 1236, 116) + buf_set_byte(m, 1237, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 115) + buf_set_byte(m, 1249, 116) + buf_set_byte(m, 1250, 97) + buf_set_byte(m, 1251, 98) + buf_set_byte(m, 1252, 108) + buf_set_byte(m, 1253, 101) + buf_set_byte(m, 1254, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 100) + buf_set_byte(m, 1265, 101) + buf_set_byte(m, 1266, 109) + buf_set_byte(m, 1267, 111) + buf_set_byte(m, 1268, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 99) + buf_set_byte(m, 1281, 108) + buf_set_byte(m, 1282, 97) + buf_set_byte(m, 1283, 115) + buf_set_byte(m, 1284, 115) + buf_set_byte(m, 1285, 61) + buf_set_byte(m, 1286, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 116) + buf_set_byte(m, 1298, 111) + buf_set_byte(m, 1299, 70) + buf_set_byte(m, 1300, 101) + buf_set_byte(m, 1301, 101) + buf_set_byte(m, 1302, 115) + buf_set_byte(m, 1303, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 0)) & 0 in
  m + 1296 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 32) + buf_set_byte(m, 1313, 116) + buf_set_byte(m, 1314, 111) + buf_set_byte(m, 1315, 82) + buf_set_byte(m, 1316, 101) + buf_set_byte(m, 1317, 118) + buf_set_byte(m, 1318, 101) + buf_set_byte(m, 1319, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 117) + buf_set_byte(m, 1321, 101) + buf_set_byte(m, 1322, 61) + buf_set_byte(m, 1323, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 99) + buf_set_byte(m, 1330, 111) + buf_set_byte(m, 1331, 110) + buf_set_byte(m, 1332, 115) + buf_set_byte(m, 1333, 101) + buf_set_byte(m, 1334, 114) + buf_set_byte(m, 1335, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 101) + buf_set_byte(m, 1337, 100) + buf_set_byte(m, 1338, 61) + buf_set_byte(m, 1339, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 103) + buf_set_byte(m, 1345, 117) + buf_set_byte(m, 1346, 115) + buf_set_byte(m, 1347, 100) + buf_set_byte(m, 1348, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 111) + buf_set_byte(m, 1361, 107) + buf_set_byte(m, 1362, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 114) + buf_set_byte(m, 1377, 101) + buf_set_byte(m, 1378, 115) + buf_set_byte(m, 1379, 101) + buf_set_byte(m, 1380, 114) + buf_set_byte(m, 1381, 118) + buf_set_byte(m, 1382, 101) + buf_set_byte(m, 1383, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 115) + buf_set_byte(m, 1385, 104) + buf_set_byte(m, 1386, 111) + buf_set_byte(m, 1387, 114) + buf_set_byte(m, 1388, 116) + buf_set_byte(m, 1389, 102) + buf_set_byte(m, 1390, 97) + buf_set_byte(m, 1391, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 108) + buf_set_byte(m, 1393, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 115) + buf_set_byte(m, 1409, 116) + buf_set_byte(m, 1410, 97) + buf_set_byte(m, 1411, 108) + buf_set_byte(m, 1412, 101) + buf_set_byte(m, 1413, 95) + buf_set_byte(m, 1414, 111) + buf_set_byte(m, 1415, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 97) + buf_set_byte(m, 1417, 99) + buf_set_byte(m, 1418, 108) + buf_set_byte(m, 1419, 101) + buf_set_byte(m, 1420, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 111) + buf_set_byte(m, 1425, 114) + buf_set_byte(m, 1426, 97) + buf_set_byte(m, 1427, 99) + buf_set_byte(m, 1428, 108) + buf_set_byte(m, 1429, 101) + buf_set_byte(m, 1430, 95) + buf_set_byte(m, 1431, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 110) + buf_set_byte(m, 1433, 118) + buf_set_byte(m, 1434, 97) + buf_set_byte(m, 1435, 108) + buf_set_byte(m, 1436, 105) + buf_set_byte(m, 1437, 100) + buf_set_byte(m, 1438, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 115) + buf_set_byte(m, 1441, 116) + buf_set_byte(m, 1442, 97) + buf_set_byte(m, 1443, 98) + buf_set_byte(m, 1444, 108) + buf_set_byte(m, 1445, 101) + buf_set_byte(m, 1446, 95) + buf_set_byte(m, 1447, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 101) + buf_set_byte(m, 1449, 112) + buf_set_byte(m, 1450, 101) + buf_set_byte(m, 1451, 103) + buf_set_byte(m, 1452, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 111) + buf_set_byte(m, 1457, 114) + buf_set_byte(m, 1458, 97) + buf_set_byte(m, 1459, 99) + buf_set_byte(m, 1460, 108) + buf_set_byte(m, 1461, 101) + buf_set_byte(m, 1462, 95) + buf_set_byte(m, 1463, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 105) + buf_set_byte(m, 1465, 118) + buf_set_byte(m, 1466, 101) + buf_set_byte(m, 1467, 114) + buf_set_byte(m, 1468, 103) + buf_set_byte(m, 1469, 101) + buf_set_byte(m, 1470, 110) + buf_set_byte(m, 1471, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 1472, 101) + buf_set_byte(m, 1473, 0)) & 0 in
  m + 1456 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 104) + buf_set_byte(m, 1489, 101) + buf_set_byte(m, 1490, 97) + buf_set_byte(m, 1491, 108) + buf_set_byte(m, 1492, 116) + buf_set_byte(m, 1493, 104) + buf_set_byte(m, 1494, 121) + buf_set_byte(m, 1495, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 32) + buf_set_byte(m, 1505, 114) + buf_set_byte(m, 1506, 101) + buf_set_byte(m, 1507, 97) + buf_set_byte(m, 1508, 115) + buf_set_byte(m, 1509, 111) + buf_set_byte(m, 1510, 110) + buf_set_byte(m, 1511, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 114) + buf_set_byte(m, 1521, 101) + buf_set_byte(m, 1522, 100) + buf_set_byte(m, 1523, 97) + buf_set_byte(m, 1524, 99) + buf_set_byte(m, 1525, 116) + buf_set_byte(m, 1526, 0)) & 0 in
  m + 1520 + ((_z0) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 105) + buf_set_byte(m, 1537, 110) + buf_set_byte(m, 1538, 116) + buf_set_byte(m, 1539, 54) + buf_set_byte(m, 1540, 52) + buf_set_byte(m, 1541, 0)) & 0 in
  m + 1536 + ((_z0) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1552, 111) + buf_set_byte(m, 1553, 107) + buf_set_byte(m, 1554, 61) + buf_set_byte(m, 1555, 48) + buf_set_byte(m, 1556, 10) + buf_set_byte(m, 1557, 0)) & 0 in
  m + 1552 + ((_z0) & 0);

effect(mmap)
fn s_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 111) + buf_set_byte(m, 1569, 107) + buf_set_byte(m, 1570, 61) + buf_set_byte(m, 1571, 49) + buf_set_byte(m, 1572, 32) + buf_set_byte(m, 1573, 118) + buf_set_byte(m, 1574, 97) + buf_set_byte(m, 1575, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 61) + buf_set_byte(m, 1577, 0)) & 0 in
  m + 1568 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 98) + buf_set_byte(m, 1585, 97) + buf_set_byte(m, 1586, 115) + buf_set_byte(m, 1587, 101) + buf_set_byte(m, 1588, 51) + buf_set_byte(m, 1589, 50) + buf_set_byte(m, 1590, 0)) & 0 in
  m + 1584 + ((_z0) & 0);


effect(mmap)
fn ipv4_oct_step(ctx:int, j:int) -> int =
  let done = rd64le(ctx, 24) in
  done != 0 ? ctx :
  let s = rd64le(ctx, 0) in
  let pos = rd64le(ctx, 8) in
  let c = buf_byte(s, pos) in
  (c < 48 || c > 57) ? (let _ = wr64le(ctx, 24, 1) in ctx + (_ & 0)) :
  let v = rd64le(ctx, 16) * 10 + (c - 48) in
  v > 255 ? (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
  let _ = wr64le(ctx, 16, v) + wr64le(ctx, 8, pos + 1) + wr64le(ctx, 32, rd64le(ctx, 32) + 1) in
  ctx + (_ & 0);

effect(mmap)
fn ipv4_part_step(ctx:int, i:int) -> int =
  rd64le(ctx, 40) != 0 ? ctx :
  let _0 = wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) in
  let _1 = iterate(ipv4_oct_step, 16, ctx + (_0 & 0)) in
  let st = rd64le(ctx + (_1 & 0), 24) in
  let dig = rd64le(ctx, 32) in
  (st == 2 || dig == 0) ? (let _ = wr64le(ctx, 40, 1) in ctx + (_ & 0)) :
  let v = rd64le(ctx, 16) in
  let _w = wr64le(ctx + 64, i * 8, v) in
  let s = rd64le(ctx, 0) in
  let pos = rd64le(ctx, 8) in
  i < 3 ?
    (buf_byte(s, pos) != 46 ? (let _ = wr64le(ctx, 40, 1) in ctx + ((_w + _) & 0)) :
     (let _ = wr64le(ctx, 8, pos + 1) in ctx + ((_w + _) & 0))) :
  ctx + (_w & 0);

effect(mmap)
fn is_forbidden_ipv4(ctx:int, s:int) -> int =
  let _0 = wr64le(ctx, 0, s) + wr64le(ctx, 8, 0) + wr64le(ctx, 40, 0) in
  let _1 = iterate(ipv4_part_step, 4, ctx + (_0 & 0)) in
  (rd64le(ctx + (_1 & 0), 40) != 0 || buf_byte(s, rd64le(ctx, 8)) != 0) ? 1 :
  let o0 = rd64le(ctx + 64, 0) in
  let o1 = rd64le(ctx + 64, 8) in
  (o0 == 0 || o0 == 10 || o0 == 127) ? 1 :
  (o0 == 169 && o1 == 254) ? 1 :
  (o0 == 172 && o1 >= 16 && o1 <= 31) ? 1 :
  (o0 == 192 && o1 == 168) ? 1 : 0;

fn abs_diff(a:int, b:int) -> int = u_ge(a, b) != 0 ? (a - b) : (b - a);

fn u_div_small(v:int, d:int) -> int =
  v >= 0 ? (v / d) :
  let q = (((v >> 1) & 9223372036854775807) / d) * 2 in
  let r = v - q * d in
  u_ge(r, d) != 0 ? (q + 1) : q;

effect(mmap)
fn b32_flush_step(ctx:int, k:int) -> int =
  let bits = rd64le(ctx, 16) in
  bits < 5 ? ctx :
  let nbits = bits - 5 in
  let buf = rd64le(ctx, 8) in
  let pos = rd64le(ctx, 24) in
  let out = rd64le(ctx, 32) in
  let alp = rd64le(ctx, 40) in
  let _ = buf_set_byte(out, pos, buf_byte(alp, (buf >> nbits) & 31)) +
          wr64le(ctx, 16, nbits) + wr64le(ctx, 24, pos + 1) in
  ctx + (_ & 0);

effect(mmap)
fn b32_step(ctx:int, i:int) -> int =
  let inp = rd64le(ctx, 0) in
  let buf = (rd64le(ctx, 8) << 8) | buf_byte(inp, i) in
  let bits = rd64le(ctx, 16) + 8 in
  let _0 = wr64le(ctx, 8, buf) + wr64le(ctx, 16, bits) in
  let _1 = iterate(b32_flush_step, 3, ctx + (_0 & 0)) in
  _1;

effect(mmap)
fn base32_enc(m:int, ctx:int, inp:int, n:int, out:int) -> int =
  let _0 = wr64le(ctx, 0, inp) + wr64le(ctx, 8, 0) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) +
           wr64le(ctx, 32, out) + wr64le(ctx, 40, s_0(m)) in
  let _1 = iterate(b32_step, n, ctx + (_0 & 0)) in
  let bits = rd64le(ctx + (_1 & 0), 16) in
  let pos = rd64le(ctx, 24) in
  let _2 = bits > 0 ?
    (buf_set_byte(out, pos, buf_byte(rd64le(ctx, 40), (rd64le(ctx, 8) << (5 - bits)) & 31)) + wr64le(ctx, 24, pos + 1)) : 0 in
  let fpos = rd64le(ctx, 24) in
  let _3 = buf_set_byte(out, fpos, 0) in
  fpos + ((_2 + _3) & 0);

effect(mmap)
fn redact_emit_hash(out:int, o:int, k:int) -> int =
  (o + k < 255) ? (buf_set_byte(out, o + k, 35) & 0) : 0;

effect(mmap)
fn redact_run_step(ctx:int, k:int) -> int =
  let inp = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let i = rd64le(ctx, 16) in
  let o = rd64le(ctx, 24) in
  o + k < 255 ? (let _ = buf_set_byte(out, o + k, buf_byte(inp, i + k)) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn redact_scan_step(ctx:int, step:int) -> int =
  let j = rd64le(ctx, 32) in
  let inp = rd64le(ctx, 0) in
  let c = buf_byte(inp, j) in
  (c >= 48 && c <= 57) ? (let _ = wr64le(ctx, 32, j + 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn redact_step(ctx:int, step:int) -> int =
  let inp = rd64le(ctx, 0) in
  let out = rd64le(ctx, 8) in
  let i = rd64le(ctx, 16) in
  let o = rd64le(ctx, 24) in
  let c = buf_byte(inp, i) in
  (c == 0 || o >= 255) ? ctx :
  (c >= 48 && c <= 57) ?
    (let _0 = wr64le(ctx, 32, i) in
     let _1 = iterate(redact_scan_step, 1024, ctx + (_0 & 0)) in
     let j = rd64le(ctx + (_1 & 0), 32) in
     let run = j - i in
     run >= 7 ?
       (let _h = (o + 7 < 255) ? (buf_set_byte(out, o, 35) + buf_set_byte(out, o+1, 35) + buf_set_byte(out, o+2, 35) + buf_set_byte(out, o+3, 35) + buf_set_byte(out, o+4, 35) + buf_set_byte(out, o+5, 35) + buf_set_byte(out, o+6, 35) + wr64le(ctx, 24, o + 7)) : wr64le(ctx, 24, 255) in
        let _i = wr64le(ctx, 16, j) in
        ctx + ((_h + _i) & 0)) :
     (let _r = iterate(redact_run_step, run, ctx) in
      let no = (o + run < 255) ? (o + run) : 255 in
      let _i = wr64le(ctx, 16, j) + wr64le(ctx, 24, no) in
      ctx + ((_r + _i) & 0))) :
  (let _ = buf_set_byte(out, o, c) + wr64le(ctx, 16, i + 1) + wr64le(ctx, 24, o + 1) in
   ctx + (_ & 0));

effect(mmap)
fn redact_digits(ctx:int, inp:int, out:int) -> int =
  let _0 = wr64le(ctx, 0, inp) + wr64le(ctx, 8, out) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) in
  let _1 = iterate(redact_step, 1024, ctx + (_0 & 0)) in
  let o = rd64le(ctx + (_1 & 0), 24) in
  let _2 = buf_set_byte(out, o, 0) in
  o + (_2 & 0);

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
  let o8 = m + 624 in
  let ctx = m + 8192 in
  let out = m + 8704 in
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  (ac == 6 && c_streq(box, cmd, s_3(m)) != 0) ?
    (let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(box, 5), o4) in
     (k2 == 0 || k3 == 0 || k4 == 0) ? 2 :
     let defv = rd64le(o2, 0) in
     let minv = rd64le(o3, 0) in
     let maxv = rd64le(o4, 0) in
     u_gt(minv, maxv) != 0 ? 2 :
     let ok = parse_u64(box, argv_ptr(box, 2), o1) in
     let v = ok == 0 ? defv : rd64le(o1, 0) in
     let c1 = u_lt(v, minv) != 0 ? minv : v in
     let c2 = u_gt(c1, maxv) != 0 ? maxv : c1 in
     let _ = wr_cstr(1, box, s_4(m)) + wr_u64(1, box, tmp, c2) + wr_cstr(1, box, s_5(m)) in 0 + (_ & 0)) :
  (ac == 3 && c_streq(box, cmd, s_6(m)) != 0) ?
    (let _ = wr_cstr(1, box, s_7(m)) + wr_u64(1, box, tmp, is_forbidden_ipv4(ctx, argv_ptr(box, 2))) + wr_cstr(1, box, s_5(m)) in 0 + (_ & 0)) :
  (ac == 4 && c_streq(box, cmd, s_8(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 3), o1) in
     k1 == 0 ? 2 :
     let a = argv_ptr(box, 2) in
     let amt = rd64le(o1, 0) in
     let is_gc = c_streq(box, a, s_9(m)) in
     let is_st = (c_streq(box, a, s_10(m)) != 0 || c_streq(box, a, s_11(m)) != 0) ? 1 : 0 in
     let is_dm = c_streq(box, a, s_12(m)) in
     (is_gc == 0 && is_st == 0 && is_dm == 0) ? 2 :
     let tf = is_gc != 0 ? u_div_small(amt * 5, 6) : is_st != 0 ? u_div_small(amt * 4, 5) : amt in
     let tr = amt - tf in
     let cls = is_gc != 0 ? s_9(m) : is_st != 0 ? s_11(m) : s_12(m) in
     let _ = wr_cstr(1, box, s_13(m)) + wr_cstr(1, box, cls) +
             wr_cstr(1, box, s_14(m)) + wr_u64(1, box, tmp, tf) +
             wr_cstr(1, box, s_15(m)) + wr_u64(1, box, tmp, tr) +
             wr_cstr(1, box, s_16(m)) + wr_u64(1, box, tmp, (tf + tr == amt) ? 1 : 0) +
             wr_cstr(1, box, s_5(m)) in 0 + (_ & 0)) :
  (ac == 10 && c_streq(box, cmd, s_17(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64(box, argv_ptr(box, 5), o4) in
     let k5 = parse_u64(box, argv_ptr(box, 6), o5) in
     let k6 = parse_u64(box, argv_ptr(box, 7), o6) in
     let k7 = parse_u64(box, argv_ptr(box, 8), o7) in
     let k8 = parse_u64(box, argv_ptr(box, 9), o8) in
     (k1==0||k2==0||k3==0||k4==0||k5==0||k6==0||k7==0||k8==0) ? 2 :
     let circ = rd64le(o1, 0) in
     let resv = rd64le(o2, 0) in
     let pp = rd64le(o3, 0) in
     let bp = rd64le(o4, 0) in
     let age = rd64le(o5, 0) in
     let stale = rd64le(o6, 0) in
     let md = rd64le(o7, 0) in
     let mdiv = rd64le(o8, 0) in
     let par = 1000000000 in
     let p_bp = (abs_diff(pp, par) * 10000) / par in
     let b_bp = (abs_diff(bp, par) * 10000) / par in
     let d_bp = (abs_diff(pp, bp) * 10000) / par in
     let code = u_lt(resv, circ) != 0 ? 1 :
                u_gt(age, stale) != 0 ? 2 :
                (pp == 0 || bp == 0) ? 3 :
                (u_gt(p_bp, md) != 0 || u_gt(b_bp, md) != 0) ? 4 :
                u_gt(d_bp, mdiv) != 0 ? 5 : 0 in
     let rsn = code == 0 ? s_18(m) : code == 1 ? s_19(m) : code == 2 ? s_20(m) :
               code == 3 ? s_21(m) : code == 4 ? s_22(m) : s_23(m) in
     let _ = wr_cstr(1, box, s_24(m)) + wr_u64(1, box, tmp, code == 0 ? 1 : 0) +
             wr_cstr(1, box, s_25(m)) + wr_cstr(1, box, rsn) + wr_cstr(1, box, s_5(m)) in 0 + (_ & 0)) :
  (ac == 3 && c_streq(box, cmd, s_26(m)) != 0) ?
    (let _r = redact_digits(ctx, argv_ptr(box, 2), out) in
     let _ = wr_cstr(1, box, out) + wr_cstr(1, box, s_5(m)) in 0 + ((_r + _) & 0)) :
  (ac == 3 && c_streq(box, cmd, s_27(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_28(m)) in 2 + (_ & 0)) :
     let v = rd64le(o1, 0) in
     u_gt(v, 9223372036854775807) != 0 ?
       (let _ = wr_cstr(1, box, s_28(m)) in 2 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_29(m)) + wr_u64(1, box, tmp, v) + wr_cstr(1, box, s_5(m)) in 0 + (_ & 0))) :
  (ac == 3 && c_streq(box, cmd, s_30(m)) != 0) ?
    (let s = argv_ptr(box, 2) in
     let n = c_strlen(box, s) in
     (n == 0 || n > 120) ? 2 :
     let _b = base32_enc(m, ctx, s, n, out) in
     let _ = wr_cstr(1, box, out) + wr_cstr(1, box, s_5(m)) in 0 + ((_b + _) & 0)) :
  2;


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
