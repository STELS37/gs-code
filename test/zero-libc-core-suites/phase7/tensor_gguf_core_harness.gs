// Pure-GS zero-libc port: phase7/tensor_gguf_core_harness

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) +
   buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) +
   buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b, off + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

fn sext32(v:int) -> int =
  let x = v & 4294967295 in
  (x & 2147483648) != 0 ? (x - 4294967296) : x;

fn sext8(v:int) -> int =
  let x = v & 255 in
  (x & 128) != 0 ? (x - 256) : x;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

fn abs64(x:int) -> int = x < 0 ? (0 - x) : x;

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

effect(mmap, read)
fn read_stdin_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let in_buf = rd64le(box, 0) in
  let max_in = rd64le(box, 8) in
  let total = rd64le(box, 16) in
  total >= max_in ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 3) in box + (_ & 0)) :
  let r = fx_read(0, in_buf + total, max_in - total) in
  r < 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 2) in box + (_ & 0)) :
  r == 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 0) in box + (_ & 0)) :
  (let _ = wr64le(box, 16, total + r) in box + (_ & 0));

effect(mmap, read)
fn read_all_stdin(box:int, in_buf:int, max_in:int, err_out:int) -> int =
  let _0 = wr64le(box, 0, in_buf) + wr64le(box, 8, max_in) + wr64le(box, 16, 0) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(read_stdin_step, 4096, box + (_0 & 0)) in
  let err = rd64le(box + (_1 & 0), 32) in
  let _2 = wr64le(err_out, 0, err) in
  rd64le(box + ((_1 + _2) & 0), 16);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc & 4294967295) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) in
  fx_write(1, out + (_0 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) + wr64le(out, 32, o3) in
  fx_write(1, out + (_0 & 0), 40);

fn fnv1a_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv1a_u64(h:int, v:int) -> int =
  let h0 = fnv1a_byte(h, v) in
  let h1 = fnv1a_byte(h0, v >> 8) in
  let h2 = fnv1a_byte(h1, v >> 16) in
  let h3 = fnv1a_byte(h2, v >> 24) in
  let h4 = fnv1a_byte(h3, v >> 32) in
  let h5 = fnv1a_byte(h4, v >> 40) in
  let h6 = fnv1a_byte(h5, v >> 48) in
  fnv1a_byte(h6, v >> 56);

fn mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) * (0 - 4658895280553007687) in
  let b = (a ^ ((a >> 27) & 137438953471)) * (0 - 7723592293110705685) in
  b ^ ((b >> 31) & 8589934591);

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 16384 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_op(m:int) -> int = let p = m + 16400 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 111) + buf_set_byte(p, 3, 112) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 16408 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 61) + buf_set_byte(p, 14, 56) + buf_set_byte(p, 15, 47) + buf_set_byte(p, 16, 56) + buf_set_byte(p, 17, 10) + buf_set_byte(p, 18, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 16432 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_usage(m:int) -> int = let p = m + 16448 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 115) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 58) + buf_set_byte(p, 6, 32) + buf_set_byte(p, 7, 45) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 115) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 108) + buf_set_byte(p, 12, 102) + buf_set_byte(p, 13, 116) + buf_set_byte(p, 14, 101) + buf_set_byte(p, 15, 115) + buf_set_byte(p, 16, 116) + buf_set_byte(p, 17, 32) + buf_set_byte(p, 18, 124) + buf_set_byte(p, 19, 32) + buf_set_byte(p, 20, 45) + buf_set_byte(p, 21, 45) + buf_set_byte(p, 22, 111) + buf_set_byte(p, 23, 112) + buf_set_byte(p, 24, 32) + buf_set_byte(p, 25, 60) + buf_set_byte(p, 26, 97) + buf_set_byte(p, 27, 108) + buf_set_byte(p, 28, 105) + buf_set_byte(p, 29, 103) + buf_set_byte(p, 30, 110) + buf_set_byte(p, 31, 51) + buf_set_byte(p, 32, 50) + buf_set_byte(p, 33, 124) + buf_set_byte(p, 34, 102) + buf_set_byte(p, 35, 49) + buf_set_byte(p, 36, 54) + buf_set_byte(p, 37, 124) + buf_set_byte(p, 38, 98) + buf_set_byte(p, 39, 102) + buf_set_byte(p, 40, 49) + buf_set_byte(p, 41, 54) + buf_set_byte(p, 42, 124) + buf_set_byte(p, 43, 113) + buf_set_byte(p, 44, 56) + buf_set_byte(p, 45, 95) + buf_set_byte(p, 46, 48) + buf_set_byte(p, 47, 124) + buf_set_byte(p, 48, 105) + buf_set_byte(p, 49, 113) + buf_set_byte(p, 50, 52) + buf_set_byte(p, 51, 95) + buf_set_byte(p, 52, 110) + buf_set_byte(p, 53, 108) + buf_set_byte(p, 54, 124) + buf_set_byte(p, 55, 113) + buf_set_byte(p, 56, 52) + buf_set_byte(p, 57, 95) + buf_set_byte(p, 58, 107) + buf_set_byte(p, 59, 62) + buf_set_byte(p, 60, 10) + buf_set_byte(p, 61, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_unk(m:int) -> int = let p = m + 16512 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 110) + buf_set_byte(p, 2, 107) + buf_set_byte(p, 3, 110) + buf_set_byte(p, 4, 111) + buf_set_byte(p, 5, 119) + buf_set_byte(p, 6, 110) + buf_set_byte(p, 7, 32) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 45) + buf_set_byte(p, 10, 111) + buf_set_byte(p, 11, 112) + buf_set_byte(p, 12, 10) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_a32(m:int) -> int = let p = m + 16528 in let _ = (buf_set_byte(p, 0, 97) + buf_set_byte(p, 1, 108) + buf_set_byte(p, 2, 105) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 51) + buf_set_byte(p, 6, 50) + buf_set_byte(p, 7, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_f16(m:int) -> int = let p = m + 16536 in let _ = (buf_set_byte(p, 0, 102) + buf_set_byte(p, 1, 49) + buf_set_byte(p, 2, 54) + buf_set_byte(p, 3, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_bf16(m:int) -> int = let p = m + 16544 in let _ = (buf_set_byte(p, 0, 98) + buf_set_byte(p, 1, 102) + buf_set_byte(p, 2, 49) + buf_set_byte(p, 3, 54) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_q8(m:int) -> int = let p = m + 16552 in let _ = (buf_set_byte(p, 0, 113) + buf_set_byte(p, 1, 56) + buf_set_byte(p, 2, 95) + buf_set_byte(p, 3, 48) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_iq4(m:int) -> int = let p = m + 16560 in let _ = (buf_set_byte(p, 0, 105) + buf_set_byte(p, 1, 113) + buf_set_byte(p, 2, 52) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 108) + buf_set_byte(p, 6, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_q4k(m:int) -> int = let p = m + 16568 in let _ = (buf_set_byte(p, 0, 113) + buf_set_byte(p, 1, 52) + buf_set_byte(p, 2, 95) + buf_set_byte(p, 3, 107) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);

fn iq4_lut(i:int) -> int = i == 0 ? (-127) : i == 1 ? (-104) : i == 2 ? (-83) : i == 3 ? (-65) : i == 4 ? (-49) : i == 5 ? (-35) : i == 6 ? (-22) : i == 7 ? (-10) : i == 8 ? (1) : i == 9 ? (13) : i == 10 ? (25) : i == 11 ? (38) : i == 12 ? (53) : i == 13 ? (69) : i == 14 ? (89) : i == 15 ? (113) : 0;

// Exact IEEE-754 binary16 -> binary32 bit conversion
fn fp16_norm_step(st:int, i:int) -> int =
  let mant = st & 4095 in
  let exp = (st >> 16) & 255 in
  (mant & 1024) != 0 ? st :
  ((exp - 1) << 16) | (mant << 1);

fn fp16_to_f32b(h:int) -> int =
  let sign = ((h >> 15) & 1) << 31 in
  let exp = (h >> 10) & 31 in
  let mant = h & 1023 in
  exp == 0 ?
    (mant == 0 ? sign :
     let st = iterate(fp16_norm_step, 12, (1 << 16) | mant) in
     let nexp = ((st >> 16) & 255) in
     let nmant = st & 1023 in
     (sign | (((nexp + 112) & 255) << 23) | (nmant << 13)) & 4294967295) :
  exp == 31 ?
    ((sign | 2139095040 | (mant << 13)) & 4294967295) :
  ((sign | (((exp + 112) & 255) << 23) | (mant << 13)) & 4294967295);

fn bf16_to_f32b(b:int) -> int = ((b & 65535) << 16) & 4294967295;

// Exact software IEEE-754 binary32 rounding helper (round-to-nearest-even)
fn f32_pack_rn(sign:int, exp:int, sig:int, sticky:int) -> int =
  // sig is normalized or subnormal with bit 23 = hidden bit (or < bit 23 for subnormal)
  // Actually use sig shifted left by 3 (guard=bit2, round=bit1, sticky=bit0)
  let s = (sig | (sticky != 0 ? 1 : 0)) in
  exp <= 0 ?
    // subnormal or zero: shift right by (1 - exp)
    let sh = 1 - exp in
    sh > 30 ? (sign << 31) :
    let kept = s >> sh in
    let mask = (1 << sh) - 1 in
    let lost = s & mask in
    let s2 = kept | (lost != 0 ? 1 : 0) in
    let lsb = (s2 >> 3) & 1 in
    let grs = s2 & 7 in
    let rnd = (grs > 4 || (grs == 4 && lsb != 0)) ? 1 : 0 in
    let m = (s2 >> 3) + rnd in
    ((sign << 31) | m) & 4294967295 :
  let lsb = (s >> 3) & 1 in
  let grs = s & 7 in
  let rnd = (grs > 4 || (grs == 4 && lsb != 0)) ? 1 : 0 in
  let m = (s >> 3) + rnd in
  let nm = m >= 16777216 ? (m >> 1) : m in
  let ne = m >= 16777216 ? (exp + 1) : exp in
  ne >= 255 ? (((sign << 31) | 2139095040) & 4294967295) :
  (((sign << 31) | (ne << 23) | (nm & 8388607)) & 4294967295);

// Convert signed integer (-255..255 or any small i64) to f32 bits (exact for |v| < 2^24)
fn f32_norm_i_step(st:int, i:int) -> int =
  let m = st & 4294967295 in
  let e = (st >> 32) & 255 in
  (m & 8388608) != 0 ? st :
  ((e - 1) << 32) | (m << 1);

fn i_to_f32b(v:int) -> int =
  v == 0 ? 0 :
  let s = v < 0 ? 1 : 0 in
  let a = v < 0 ? (0 - v) : v in
  let st = iterate(f32_norm_i_step, 24, (150 << 32) | a) in
  let m = st & 8388607 in
  let e = (st >> 32) & 255 in
  ((s << 31) | (e << 23) | m) & 4294967295;

// Exact software IEEE-754 binary32 multiply (a * b)
fn f32_clz24_step(st:int, i:int) -> int =
  let m = st & 16777215 in
  let e = (st >> 32) & 511 in
  (m & 8388608) != 0 ? st :
  (((e - 1) & 511) << 32) | (m << 1);

fn f32_mul(a:int, b:int) -> int =
  let sa = (a >> 31) & 1 in
  let sb = (b >> 31) & 1 in
  let sr = sa ^ sb in
  let ea = (a >> 23) & 255 in
  let eb = (b >> 23) & 255 in
  let ma = a & 8388607 in
  let mb = b & 8388607 in
  let anan = (ea == 255 && ma != 0) ? 1 : 0 in
  let bnan = (eb == 255 && mb != 0) ? 1 : 0 in
  (anan != 0 || bnan != 0) ? 2143289344 :
  let ainf = (ea == 255 && ma == 0) ? 1 : 0 in
  let binf = (eb == 255 && mb == 0) ? 1 : 0 in
  let az = (ea == 0 && ma == 0) ? 1 : 0 in
  let bz = (eb == 0 && mb == 0) ? 1 : 0 in
  ((ainf != 0 && bz != 0) || (binf != 0 && az != 0)) ? 2143289344 :
  (ainf != 0 || binf != 0) ? (((sr << 31) | 2139095040) & 4294967295) :
  (az != 0 || bz != 0) ? ((sr << 31) & 4294967295) :
  let sta = ea == 0 ? iterate(f32_clz24_step, 24, (1 << 32) | ma) : ((ea << 32) | (ma | 8388608)) in
  let stb = eb == 0 ? iterate(f32_clz24_step, 24, (1 << 32) | mb) : ((eb << 32) | (mb | 8388608)) in
  let ea0 = (sta >> 32) & 511 in
  let ea1 = (ea0 & 256) != 0 ? (ea0 - 512) : ea0 in
  let eb0 = (stb >> 32) & 511 in
  let eb1 = (eb0 & 256) != 0 ? (eb0 - 512) : eb0 in
  let sig_a = sta & 16777215 in
  let sig_b = stb & 16777215 in
  let prod = sig_a * sig_b in
  // prod is in [2^46, 2^48)
  let ov = (prod >> 47) & 1 in
  let exp = ea1 + eb1 - 127 + ov in
  let sh = 20 + ov in
  let kept = prod >> sh in
  let sticky = (prod & ((1 << sh) - 1)) != 0 ? 1 : 0 in
  f32_pack_rn(sr, exp, kept, sticky);

// Exact software IEEE-754 binary32 add (a + b)
fn f32_add_norm_step(st:int, i:int) -> int =
  let m = st & 536870911 in
  let e = (st >> 32) & 1023 in
  m == 0 ? st :
  (m & 67108864) != 0 ? st :
  (((e - 1) & 1023) << 32) | (m << 1);

fn f32_add(a:int, b:int) -> int =
  let sa = (a >> 31) & 1 in
  let sb = (b >> 31) & 1 in
  let ea = (a >> 23) & 255 in
  let eb = (b >> 23) & 255 in
  let ma = a & 8388607 in
  let mb = b & 8388607 in
  let anan = (ea == 255 && ma != 0) ? 1 : 0 in
  let bnan = (eb == 255 && mb != 0) ? 1 : 0 in
  (anan != 0 || bnan != 0) ? 2143289344 :
  let ainf = (ea == 255 && ma == 0) ? 1 : 0 in
  let binf = (eb == 255 && mb == 0) ? 1 : 0 in
  (ainf != 0 && binf != 0) ? (sa != sb ? 2143289344 : a) :
  ainf != 0 ? a :
  binf != 0 ? b :
  let amag = a & 2147483647 in
  let bmag = b & 2147483647 in
  (amag == 0 && bmag == 0) ? ((sa & sb) << 31) :
  amag == 0 ? b :
  bmag == 0 ? a :
  // Swap so A has >= magnitude
  let swap = bmag > amag ? 1 : 0 in
  let s1 = swap != 0 ? sb : sa in
  let s2 = swap != 0 ? sa : sb in
  let e1r = swap != 0 ? eb : ea in
  let e2r = swap != 0 ? ea : eb in
  let m1r = swap != 0 ? mb : ma in
  let m2r = swap != 0 ? ma : mb in
  let e1 = e1r == 0 ? 1 : e1r in
  let e2 = e2r == 0 ? 1 : e2r in
  let sig1 = (e1r == 0 ? m1r : (m1r | 8388608)) << 3 in
  let sig2 = (e2r == 0 ? m2r : (m2r | 8388608)) << 3 in
  let diff = e1 - e2 in
  let sh2 = diff > 30 ? 30 : diff in
  let al2 = (sig2 >> sh2) | ((sh2 > 0 && (sig2 & ((1 << sh2) - 1)) != 0) ? 1 : 0) in
  s1 == s2 ?
    (let sum = sig1 + al2 in
     sum >= 134217728 ?
       f32_pack_rn(s1, e1 + 1, sum >> 1, sum & 1) :
       f32_pack_rn(s1, e1, sum, 0)) :
    (let df = sig1 - al2 in
     df == 0 ? 0 :
     let st = iterate(f32_add_norm_step, 30, (e1 << 32) | df) in
     let ne0 = (st >> 32) & 1023 in
     let ne = (ne0 & 512) != 0 ? (ne0 - 1024) : ne0 in
     let ns = st & 536870911 in
     f32_pack_rn(s1, ne, ns, 0));

fn f32_sub(a:int, b:int) -> int = f32_add(a, (b ^ 2147483648) & 4294967295);

effect(mmap)
fn f16_step(st:int, i:int) -> int =
  let in_b = rd64le(st, 0) in
  let out_b = rd64le(st, 8) in
  let _ = wr32le(out_b, i * 4, fp16_to_f32b(rd16le(in_b, i * 2))) in
  st + (_ & 0);

effect(mmap)
fn bf16_step(st:int, i:int) -> int =
  let in_b = rd64le(st, 0) in
  let out_b = rd64le(st, 8) in
  let _ = wr32le(out_b, i * 4, bf16_to_f32b(rd16le(in_b, i * 2))) in
  st + (_ & 0);

effect(mmap)
fn q8_step(st:int, j:int) -> int =
  let in_b = rd64le(st, 0) in
  let out_b = rd64le(st, 8) in
  let d = rd64le(st, 16) in
  let q = sext8(buf_byte(in_b, 2 + j)) in
  let _ = wr32le(out_b, j * 4, f32_mul(d, i_to_f32b(q))) in
  st + (_ & 0);

effect(mmap)
fn iq4_step(st:int, j:int) -> int =
  let in_b = rd64le(st, 0) in
  let out_b = rd64le(st, 8) in
  let d = rd64le(st, 16) in
  let by = buf_byte(in_b, 2 + j) in
  let _0 = wr32le(out_b, j * 4, f32_mul(d, i_to_f32b(iq4_lut(by & 15)))) in
  let _1 = wr32le(out_b, (j + 16) * 4, f32_mul(d, i_to_f32b(iq4_lut((by >> 4) & 15)))) in
  st + ((_0 + _1) & 0);

effect(mmap)
fn q4k_sc_step(st:int, j:int) -> int =
  let blk = rd64le(st, 0) in
  let sc = rd64le(st, 24) in
  let mn = rd64le(st, 32) in
  let b4 = buf_byte(blk, 4 + j) in
  let b8 = buf_byte(blk, 8 + j) in
  let b12 = buf_byte(blk, 12 + j) in
  let _ = buf_set_byte(sc, j, b4 & 63) +
          buf_set_byte(mn, j, b8 & 63) +
          buf_set_byte(sc, j + 4, (b12 & 15) | (((b4 >> 6) & 3) << 4)) +
          buf_set_byte(mn, j + 4, ((b12 >> 4) & 15) | (((b8 >> 6) & 3) << 4)) in
  st + (_ & 0);

effect(mmap)
fn q4k_j_step(st:int, idx:int) -> int =
  let blk = rd64le(st, 0) in
  let out_b = rd64le(st, 8) in
  let d = rd64le(st, 16) in
  let sc = rd64le(st, 24) in
  let mn = rd64le(st, 32) in
  let dmin = rd64le(st, 40) in
  let g = idx / 32 in
  let j = idx % 32 in
  let ds = f32_mul(d, i_to_f32b(buf_byte(sc, g))) in
  let dm = f32_mul(dmin, i_to_f32b(buf_byte(mn, g))) in
  let qs = blk + 16 + (g / 2) * 32 in
  let sh = (g % 2) * 4 in
  let q = (buf_byte(qs, j) >> sh) & 15 in
  let v = f32_sub(f32_mul(ds, i_to_f32b(q)), dm) in
  let _ = wr32le(out_b, idx * 4, v) in
  st + (_ & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int) -> int =
  let p1 = (((0 + 31) & (0 - 32)) == 0 && ((1 + 31) & (0 - 32)) == 32 && ((32 + 31) & (0 - 32)) == 32 && ((33 + 31) & (0 - 32)) == 64) ? 1 : 0 in
  let p2 = u_gt(0 - 31, 0 - 32) != 0 ? 1 : 0 in
  let p3 = fp16_to_f32b(15360) == 1065353216 ? 1 : 0 in
  let p4 = fp16_to_f32b(49152) == 3221225472 ? 1 : 0 in
  let p5 = fp16_to_f32b(12288) == 1040187392 ? 1 : 0 in
  let p6 = bf16_to_f32b(16256) == 1065353216 ? 1 : 0 in
  let p7 = fp16_to_f32b(1) == 864026624 ? 1 : 0 in
  let p8 = fp16_to_f32b(31744) == 2139095040 ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let st = m + 640 in
  let sc = m + 768 in
  let mn = m + 832 in
  let out_b = m + 1024 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box) :
  (ac < 3 || c_streq(box, argv_ptr(box, 1), s_op(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_usage(m)) in 2 + (_ & 0)) :
  (let n = read_all_stdin(box, in_buf, 512, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   let op = argv_ptr(box, 2) in
   c_streq(box, op, s_a32(m)) != 0 ?
     (n != 8 ? 2 :
      let x = rd64le(in_buf, 0) in
      u_gt(x, 0 - 32) != 0 ? 3 :
      let _ = wr64le(out_b, 0, (x + 31) & (0 - 32)) in
      let _w = fx_write(1, out_b + (_ & 0), 8) in
      _w < 0 ? 2 : 0) :
   c_streq(box, op, s_f16(m)) != 0 ?
     ((n == 0 || (n % 2) != 0) ? 2 :
      let cnt = n / 2 in
      cnt > 256 ? 3 :
      let _0 = wr64le(st, 0, in_buf) + wr64le(st, 8, out_b) in
      let _1 = iterate(f16_step, cnt, st + (_0 & 0)) in
      let _w = fx_write(1, out_b + (_1 & 0), cnt * 4) in
      _w < 0 ? 2 : 0) :
   c_streq(box, op, s_bf16(m)) != 0 ?
     ((n == 0 || (n % 2) != 0) ? 2 :
      let cnt = n / 2 in
      cnt > 256 ? 3 :
      let _0 = wr64le(st, 0, in_buf) + wr64le(st, 8, out_b) in
      let _1 = iterate(bf16_step, cnt, st + (_0 & 0)) in
      let _w = fx_write(1, out_b + (_1 & 0), cnt * 4) in
      _w < 0 ? 2 : 0) :
   c_streq(box, op, s_q8(m)) != 0 ?
     (n != 34 ? 2 :
      let d = fp16_to_f32b(rd16le(in_buf, 0)) in
      let _0 = wr64le(st, 0, in_buf) + wr64le(st, 8, out_b) + wr64le(st, 16, d) in
      let _1 = iterate(q8_step, 32, st + (_0 & 0)) in
      let _w = fx_write(1, out_b + (_1 & 0), 128) in
      _w < 0 ? 2 : 0) :
   c_streq(box, op, s_iq4(m)) != 0 ?
     (n != 18 ? 2 :
      let d = fp16_to_f32b(rd16le(in_buf, 0)) in
      let _0 = wr64le(st, 0, in_buf) + wr64le(st, 8, out_b) + wr64le(st, 16, d) in
      let _1 = iterate(iq4_step, 16, st + (_0 & 0)) in
      let _w = fx_write(1, out_b + (_1 & 0), 128) in
      _w < 0 ? 2 : 0) :
   c_streq(box, op, s_q4k(m)) != 0 ?
     (n != 144 ? 2 :
      let d = fp16_to_f32b(rd16le(in_buf, 0)) in
      let dmin = fp16_to_f32b(rd16le(in_buf, 2)) in
      let _0 = wr64le(st, 0, in_buf) + wr64le(st, 8, out_b) + wr64le(st, 16, d) +
               wr64le(st, 24, sc) + wr64le(st, 32, mn) + wr64le(st, 40, dmin) in
      let _1 = iterate(q4k_sc_step, 4, st + (_0 & 0)) in
      let _2 = iterate(q4k_j_step, 256, st + (_1 & 0)) in
      let _w = fx_write(1, out_b + (_2 & 0), 1024) in
      _w < 0 ? 2 : 0) :
   (let _ = wr_cstr(2, box, s_unk(m)) in 2 + (_ & 0)));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
