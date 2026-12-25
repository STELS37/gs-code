effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

// 128-bit slot layout at slot*16: lo at +0, hi at +8 (two's complement)
fn u64_lt(a:int, b:int) -> int = (a ^ (1 << 63)) < (b ^ (1 << 63)) ? 1 : 0;
fn u64_ge(a:int, b:int) -> int = u64_lt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn s_lo(b:int, s:int) -> int = rd64(b, s * 16);
effect(mmap)
fn s_hi(b:int, s:int) -> int = rd64(b, s * 16 + 8);
effect(mmap)
fn s_set(b:int, s:int, lo:int, hi:int) -> int =
  let w = wr64(b, s * 16, lo) + wr64(b, s * 16 + 8, hi) in
  w >= (0 - 1000000) ? b : b;
effect(mmap)
fn s_copy(b:int, dst:int, src:int) -> int =
  s_set(b, dst, s_lo(b, src), s_hi(b, src));
effect(mmap)
fn s_zero(b:int, s:int) -> int = s_set(b, s, 0, 0);
effect(mmap)
fn s_is_zero(b:int, s:int) -> int = (s_lo(b, s) == 0 && s_hi(b, s) == 0) ? 1 : 0;
effect(mmap)
fn s_is_neg(b:int, s:int) -> int = s_hi(b, s) < 0 ? 1 : 0;

effect(mmap)
fn s_eq(b:int, x:int, y:int) -> int =
  (s_lo(b, x) == s_lo(b, y) && s_hi(b, x) == s_hi(b, y)) ? 1 : 0;

effect(mmap)
fn s_u_lt(b:int, x:int, y:int) -> int =
  let xh = s_hi(b, x) in
  let yh = s_hi(b, y) in
  xh != yh ? u64_lt(xh, yh) : u64_lt(s_lo(b, x), s_lo(b, y));

effect(mmap)
fn s_u_ge(b:int, x:int, y:int) -> int = s_u_lt(b, x, y) == 0 ? 1 : 0;

effect(mmap)
fn s_i_lt(b:int, x:int, y:int) -> int =
  let xh = s_hi(b, x) in
  let yh = s_hi(b, y) in
  xh != yh ? (xh < yh ? 1 : 0) : u64_lt(s_lo(b, x), s_lo(b, y));

effect(mmap)
fn s_add(b:int, dst:int, x:int, y:int) -> int =
  let xl = s_lo(b, x) in
  let yl = s_lo(b, y) in
  let lo = xl + yl in
  let c = u64_lt(lo, xl) in
  let hi = s_hi(b, x) + s_hi(b, y) + c in
  s_set(b, dst, lo, hi);

effect(mmap)
fn s_sub(b:int, dst:int, x:int, y:int) -> int =
  let xl = s_lo(b, x) in
  let yl = s_lo(b, y) in
  let lo = xl - yl in
  let br = u64_lt(xl, yl) in
  let hi = s_hi(b, x) - s_hi(b, y) - br in
  s_set(b, dst, lo, hi);

effect(mmap)
fn s_neg(b:int, dst:int, x:int) -> int =
  let xl = s_lo(b, x) in
  let xh = s_hi(b, x) in
  let lo = 0 - xl in
  let c = xl != 0 ? 1 : 0 in
  let hi = 0 - xh - c in
  s_set(b, dst, lo, hi);

effect(mmap)
fn s_abs(b:int, dst:int, x:int) -> int =
  s_is_neg(b, x) == 1 ? s_neg(b, dst, x) : s_copy(b, dst, x);

// 128-bit unsigned shift left by 1
effect(mmap)
fn s_shl1(b:int, dst:int, x:int) -> int =
  let xl = s_lo(b, x) in
  let xh = s_hi(b, x) in
  let top = (xl < 0) ? 1 : 0 in
  s_set(b, dst, xl << 1, (xh << 1) | top);

// bit index k (0..127)
effect(mmap)
fn s_bit(b:int, x:int, k:int) -> int =
  k < 64 ? ((s_lo(b, x) >> k) & 1) : ((s_hi(b, x) >> (k - 64)) & 1);

effect(mmap)
fn s_set_bit(b:int, s:int, k:int) -> int =
  k < 64 ? s_set(b, s, s_lo(b, s) | (1 << k), s_hi(b, s)) :
           s_set(b, s, s_lo(b, s), s_hi(b, s) | (1 << (k - 64)));

// Scratch layout for divmod: n=80, d=81, q=82, r=83
effect(mmap)
fn dm_step(b:int, i:int) -> int =
  let bit = 127 - i in
  let b1 = s_shl1(b, 83, 83) in
  let nb = s_bit(b1, 80, bit) in
  let b2 = nb == 1 ? s_set(b1, 83, s_lo(b1, 83) | 1, s_hi(b1, 83)) : b1 in
  s_u_ge(b2, 83, 81) == 1 ?
    (let b3 = s_sub(b2, 83, 83, 81) in s_set_bit(b3, 82, bit)) :
    b2;

effect(mmap)
fn s_udivmod(b:int, qdst:int, rdst:int, n:int, d:int) -> int =
  let b1 = s_copy(b, 80, n) in
  let b2 = s_copy(b1, 81, d) in
  let b3 = s_zero(b2, 82) in
  let b4 = s_zero(b3, 83) in
  let b5 = iterate(dm_step, 128, b4) in
  let b6 = s_copy(b5, qdst, 82) in
  s_copy(b6, rdst, 83);

// Signed truncated division: dst = n / d
effect(mmap)
fn s_idiv_trunc(b:int, dst:int, n:int, d:int) -> int =
  let neg = (s_is_neg(b, n) ^ s_is_neg(b, d)) in
  let b1 = s_abs(b, 84, n) in
  let b2 = s_abs(b1, 85, d) in
  let b3 = s_udivmod(b2, 86, 87, 84, 85) in
  neg == 1 ? s_neg(b3, dst, 86) : s_copy(b3, dst, 86);

// 128-bit mul (shift-and-add mod 2^128) using slots 90=acc, 91=a, 92=b
effect(mmap)
fn mul_step(b:int, i:int) -> int =
  let b1 = (s_lo(b, 92) & 1) == 1 ? s_add(b, 90, 90, 91) : b in
  let b2 = s_shl1(b1, 91, 91) in
  let bl = s_lo(b2, 92) in
  let bh = s_hi(b2, 92) in
  let carry = (bh & 1) == 1 ? (1 << 63) : 0 in
  let nlo = ((bl >> 1) & 9223372036854775807) | carry in
  let nhi = (bh >> 1) & 9223372036854775807 in
  s_set(b2, 92, nlo, nhi);

effect(mmap)
fn s_mul(b:int, dst:int, x:int, y:int) -> int =
  let b1 = s_zero(b, 90) in
  let b2 = s_copy(b1, 91, x) in
  let b3 = s_copy(b2, 92, y) in
  let b4 = iterate(mul_step, 128, b3) in
  s_copy(b4, dst, 90);

// Multiply unsigned slot x by 10
effect(mmap)
fn s_mul10(b:int, dst:int, x:int) -> int =
  let b1 = s_shl1(b, 93, x) in
  let b2 = s_shl1(b1, 94, 93) in
  let b3 = s_shl1(b2, 94, 94) in
  s_add(b3, dst, 94, 93);

// Parse argv[ai] into slot dst. Returns 1 on ok, 0 on error.
// Uses slots 95=acc, 96=digit, 97=max_div10; state at byte 2048..2079
effect(mmap)
fn parse_step(b:int, i:int) -> int =
  let st = rd64(b, 2048) in
  st != 1 ? b :
    (let ai = rd64(b, 2056) in
     let pos = rd64(b, 2064) + i in
     let ch = cli_argv_byte(ai, pos) in
     ch == 0 ? (let w = wr64(b, 2048, 2) in w >= (0 - 1000000) ? b : b) :
       ((ch < 48 || ch > 57) ? (let w = wr64(b, 2048, 0) in w >= (0 - 1000000) ? b : b) :
         (s_u_lt(b, 97, 95) == 1 ? (let w = wr64(b, 2048, 0) in w >= (0 - 1000000) ? b : b) :
           (let b1 = s_mul10(b, 95, 95) in
            let b2 = s_set(b1, 96, ch - 48, 0) in
            let b3 = s_add(b2, 95, 95, 96) in
            let w = wr64(b3, 2072, rd64(b3, 2072) + 1) in
            w >= (0 - 1000000) ? b3 : b3))));

effect(mmap)
fn parse_i128(b:int, ai:int, dst:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
    (let neg = c0 == 45 ? 1 : 0 in
     let start = (c0 == 45 || c0 == 43) ? 1 : 0 in
     cli_argv_byte(ai, start) == 0 ? 0 :
       (let w = wr64(b, 2048, 1) + wr64(b, 2056, ai) + wr64(b, 2064, start) + wr64(b, 2072, 0) in
        let b0 = w >= (0 - 1000000) ? b : b in
        let b1 = s_zero(b0, 95) in
        // max_div10 = (1 << 126) / 10
        let b2 = s_set(b1, 97, 0, 4611686018427387904) in
        let b3 = s_set(b2, 98, 10, 0) in
        let b4 = s_udivmod(b3, 97, 99, 97, 98) in
        let b5 = iterate(parse_step, 48, b4) in
        (rd64(b5, 2048) == 0 || rd64(b5, 2072) == 0) ? 0 :
          (let b6 = neg == 1 ? s_neg(b5, dst, 95) : s_copy(b5, dst, 95) in
           b6 >= (0 - 1000000) ? 1 : 1)));

// Format & write signed i128 from slot s to fd=1
// Scratch: 100=u, 101=10, 102=q, 103=r; digits at byte 2100..2163, count at 2080
effect(mmap)
fn fmt_step(b:int, i:int) -> int =
  s_is_zero(b, 100) == 1 ? b :
    (let b1 = s_udivmod(b, 102, 103, 100, 101) in
     let k = rd64(b1, 2080) in
     let w = buf_set_byte(b1, 2100 + k, 48 + s_lo(b1, 103)) + wr64(b1, 2080, k + 1) in
     s_copy(w >= (0 - 1000000) ? b1 : b1, 100, 102));

effect(mmap, write)
fn emit_rev_step(b:int, i:int) -> int =
  let k = rd64(b, 2080) in
  i >= k ? b :
    (sys_write_byte(1, buf_byte(b, 2100 + (k - 1 - i)) & 255) >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn write_i128(b:int, s:int) -> int =
  s_is_zero(b, s) == 1 ? (sys_write_byte(1, 48) >= (0 - 1000000) ? b : b) :
    (let neg = s_is_neg(b, s) in
     let w0 = neg == 1 ? sys_write_byte(1, 45) : 0 in
     let b1 = s_abs(w0 >= (0 - 1000000) ? b : b, 100, s) in
     let b2 = s_set(b1, 101, 10, 0) in
     let w1 = wr64(b2, 2080, 0) in
     let b3 = iterate(fmt_step, 42, w1 >= (0 - 1000000) ? b2 : b2) in
     iterate(emit_rev_step, rd64(b3, 2080), b3));

// Extended GCD: slots 110=old_r, 111=r, 112=old_s, 113=s, 114=old_t, 115=t, 116=q, 117=rem, 118=tmp
effect(mmap)
fn egcd_step(b:int, i:int) -> int =
  s_is_zero(b, 111) == 1 ? b :
    (let b1 = s_udivmod(b, 116, 117, 110, 111) in
     let b2 = s_copy(b1, 110, 111) in
     let b3 = s_copy(b2, 111, 117) in
     let b4 = s_mul(b3, 118, 116, 113) in
     let b5 = s_sub(b4, 118, 112, 118) in
     let b6 = s_copy(b5, 112, 113) in
     let b7 = s_copy(b6, 113, 118) in
     let b8 = s_mul(b7, 118, 116, 115) in
     let b9 = s_sub(b8, 118, 114, 118) in
     let b10 = s_copy(b9, 114, 115) in
     s_copy(b10, 115, 118));

// solve_diophantine: a=0, b=1, x0=2, y0=3, t=4, enf=5; outputs rx=10, ry=11
// returns 0 or 21
effect(mmap)
fn solve_dio(b:int) -> int =
  let b1 = s_mul(b, 20, 0, 2) in
  let b2 = s_mul(b1, 21, 1, 3) in
  let b3 = s_add(b2, 22, 20, 21) in
  (s_is_zero(b3, 5) == 1 || s_eq(b3, 22, 4) == 1) ?
    (let b4 = s_copy(b3, 10, 2) in let b5 = s_copy(b4, 11, 3) in b5 >= (0 - 1000000) ? 0 : 0) :
  (s_is_zero(b3, 0) == 1 && s_is_zero(b3, 1) == 1 ? 21 :
    (let b4 = s_abs(b3, 110, 0) in
     let b5 = s_abs(b4, 111, 1) in
     let b6 = s_set(b5, 112, 1, 0) in
     let b7 = s_zero(b6, 113) in
     let b8 = s_zero(b7, 114) in
     let b9 = s_set(b8, 115, 1, 0) in
     let b10 = iterate(egcd_step, 260, b9) in
     let b11 = s_is_neg(b10, 0) == 1 ? s_neg(b10, 112, 112) : b10 in
     let b12 = s_is_neg(b11, 1) == 1 ? s_neg(b11, 114, 114) : b11 in
     let b13 = s_abs(b12, 23, 4) in
     let b14 = s_udivmod(b13, 24, 25, 23, 110) in
     s_is_zero(b14, 25) == 0 ? 21 :
       (let b15 = s_idiv_trunc(b14, 26, 4, 110) in
        let b16 = s_mul(b15, 10, 112, 26) in
        let b17 = s_mul(b16, 11, 114, 26) in
        let b18 = s_mul(b17, 27, 0, 10) in
        let b19 = s_mul(b18, 28, 1, 11) in
        let b20 = s_add(b19, 29, 27, 28) in
        s_eq(b20, 29, 4) == 1 ? 0 : 21)));

// eval_route_v17: s=0, lo=1, enf=2; outputs is_ok at 2088, out_a=10, out_b=11
effect(mmap)
fn eval_route(b:int) -> int =
  let b1 = s_add(b, 30, 1, 1) in
  let b2 = s_set(b1, 31, 1, 0) in
  let b3 = s_add(b2, 32, 30, 31) in
  s_i_lt(b3, 0, 32) == 1 ? 22 :
  (s_is_zero(b3, 2) == 1 ?
    (let w = wr64(b3, 2088, 0) in let b4 = s_zero(w >= (0 - 1000000) ? b3 : b3, 10) in let b5 = s_zero(b4, 11) in b5 >= (0 - 1000000) ? 0 : 0) :
  (s_is_neg(b3, 0) == 1 ?
    (let w = wr64(b3, 2088, 0) in let b4 = s_copy(w >= (0 - 1000000) ? b3 : b3, 10, 0) in let b5 = s_zero(b4, 11) in b5 >= (0 - 1000000) ? 0 : 0) :
    (let b4 = s_copy(b3, 10, 1) in
     let b5 = s_sub(b4, 11, 0, 1) in
     let b6 = s_add(b5, 33, 10, 11) in
     (s_i_lt(b6, 10, 1) == 0 && s_i_lt(b6, 11, 1) == 0 && s_eq(b6, 33, 0) == 1 && s_eq(b6, 10, 11) == 0) ?
       (let w = wr64(b6, 2088, 1) in w >= (0 - 1000000) ? 0 : 0) : 23)));

// verify_route_witness: s=0, lo=1, a=2, b=3
effect(mmap)
fn verify_route(b:int) -> int =
  let b1 = s_add(b, 30, 1, 1) in
  let b2 = s_set(b1, 31, 1, 0) in
  let b3 = s_add(b2, 32, 30, 31) in
  let b4 = s_add(b3, 33, 2, 3) in
  (s_i_lt(b4, 0, 32) == 1 || s_is_neg(b4, 0) == 1 ||
   s_i_lt(b4, 2, 1) == 1 || s_i_lt(b4, 3, 1) == 1 ||
   s_eq(b4, 33, 0) == 0 || s_eq(b4, 2, 3) == 1) ? 23 : 0;

// verify_viewport: mounted=0, canvases=1, phys_h=2, log_top=3, origin=4, start=5, end=6
effect(mmap)
fn verify_vp(b:int) -> int =
  let b1 = s_set(b, 40, 25, 0) in
  let b2 = s_set(b1, 41, 1048576, 0) in
  let b3 = s_zero(b2, 42) in
  (s_i_lt(b3, 0, 42) == 1 || s_eq(b3, 0, 42) == 1 || s_i_lt(b3, 0, 40) == 0) ? 24 :
  (s_eq(b3, 1, 0) == 0 ? 24 :
  ((s_i_lt(b3, 2, 42) == 1 || s_eq(b3, 2, 42) == 1 || s_i_lt(b3, 41, 2) == 1) ? 24 :
  ((s_is_neg(b3, 3) == 1 || s_is_neg(b3, 4) == 1 || s_is_neg(b3, 5) == 1 || s_i_lt(b3, 6, 5) == 1) ? 24 : 0)));

effect(write)
fn put_c(c:int) -> int = sys_write_byte(1, c);

fn arg_eq_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 && cli_argv_byte(ai, 2) == 115 &&
  cli_argv_byte(ai, 3) == 101 && cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 && cli_argv_byte(ai, 8) == 115 &&
  cli_argv_byte(ai, 9) == 116 && cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn arg_eq_dio(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 && cli_argv_byte(ai, 2) == 100 &&
  cli_argv_byte(ai, 3) == 105 && cli_argv_byte(ai, 4) == 111 && cli_argv_byte(ai, 5) == 112 &&
  cli_argv_byte(ai, 6) == 104 && cli_argv_byte(ai, 7) == 97 && cli_argv_byte(ai, 8) == 110 &&
  cli_argv_byte(ai, 9) == 116 && cli_argv_byte(ai, 10) == 105 && cli_argv_byte(ai, 11) == 110 &&
  cli_argv_byte(ai, 12) == 101 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;

fn arg_eq_route(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 && cli_argv_byte(ai, 2) == 114 &&
  cli_argv_byte(ai, 3) == 111 && cli_argv_byte(ai, 4) == 117 && cli_argv_byte(ai, 5) == 116 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 45 && cli_argv_byte(ai, 8) == 118 &&
  cli_argv_byte(ai, 9) == 49 && cli_argv_byte(ai, 10) == 55 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn arg_eq_vroute(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 && cli_argv_byte(ai, 2) == 118 &&
  cli_argv_byte(ai, 3) == 101 && cli_argv_byte(ai, 4) == 114 && cli_argv_byte(ai, 5) == 105 &&
  cli_argv_byte(ai, 6) == 102 && cli_argv_byte(ai, 7) == 121 && cli_argv_byte(ai, 8) == 45 &&
  cli_argv_byte(ai, 9) == 114 && cli_argv_byte(ai, 10) == 111 && cli_argv_byte(ai, 11) == 117 &&
  cli_argv_byte(ai, 12) == 116 && cli_argv_byte(ai, 13) == 101 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;

fn arg_eq_vp(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 && cli_argv_byte(ai, 2) == 118 &&
  cli_argv_byte(ai, 3) == 105 && cli_argv_byte(ai, 4) == 101 && cli_argv_byte(ai, 5) == 119 &&
  cli_argv_byte(ai, 6) == 112 && cli_argv_byte(ai, 7) == 111 && cli_argv_byte(ai, 8) == 114 &&
  cli_argv_byte(ai, 9) == 116 && cli_argv_byte(ai, 10) == 0 ? 1 : 0;

effect(mmap)
fn set_dio_args(b:int, a:int, bb:int, x0:int, y0:int, t:int, enf:int) -> int =
  let b1 = s_set(b, 0, a, a < 0 ? (0 - 1) : 0) in
  let b2 = s_set(b1, 1, bb, bb < 0 ? (0 - 1) : 0) in
  let b3 = s_set(b2, 2, x0, x0 < 0 ? (0 - 1) : 0) in
  let b4 = s_set(b3, 3, y0, y0 < 0 ? (0 - 1) : 0) in
  let b5 = s_set(b4, 4, t, t < 0 ? (0 - 1) : 0) in
  s_set(b5, 5, enf, 0);

effect(mmap)
fn st_dio_check(b:int, a:int, bb:int, x0:int, y0:int, t:int, enf:int, exp_rc:int) -> int =
  let b1 = set_dio_args(b, a, bb, x0, y0, t, enf) in
  let rc = solve_dio(b1) in
  rc != exp_rc ? 0 :
  (exp_rc != 0 ? 1 :
    (let b2 = s_mul(b1, 50, 0, 10) in
     let b3 = s_mul(b2, 51, 1, 11) in
     let b4 = s_add(b3, 52, 50, 51) in
     enf == 0 ? ((s_lo(b4, 10) == x0 && s_lo(b4, 11) == y0) ? 1 : 0) :
       (s_eq(b4, 52, 4) == 1 ? 1 : 0)));

effect(mmap)
fn mul10_step(b:int, i:int) -> int = s_mul10(b, 0, 0);

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  let d0 = st_dio_check(b, 2, 3, 1, 1, 5, 1, 0) in
  let d1 = st_dio_check(b, 2, 3, 0, 0, 5, 1, 0) in
  let d2 = st_dio_check(b, 2, 3, 0 - 4, 3, 1, 1, 0) in
  let d3 = st_dio_check(b, 2, 3, 0, 0, 5, 0, 0) in
  let d4 = st_dio_check(b, 6, 10, 0, 0, 14, 1, 0) in
  let d5 = st_dio_check(b, 2, 4, 0, 0, 5, 1, 21) in
  let d6 = st_dio_check(b, 6, 10, 0, 0, 7, 1, 21) in
  let d7 = st_dio_check(b, 0, 0, 0, 0, 1, 1, 21) in
  // route tests
  let br1 = s_set(s_set(s_set(b, 0, 11, 0), 1, 5, 0), 2, 1, 0) in
  let r0 = (eval_route(br1) == 0 && rd64(br1, 2088) == 1 && s_lo(br1, 10) == 5 && s_lo(br1, 11) == 6) ? 1 : 0 in
  let br2 = s_set(s_set(s_set(b, 0, 0 - 5, 0 - 1), 1, 0 - 5, 0 - 1), 2, 1, 0) in
  let r1 = (eval_route(br2) == 0 && rd64(br2, 2088) == 0 && s_lo(br2, 10) == (0 - 5)) ? 1 : 0 in
  let br3 = s_set(s_set(s_set(b, 0, 11, 0), 1, 5, 0), 2, 0, 0) in
  let r2 = (eval_route(br3) == 0 && rd64(br3, 2088) == 0 && s_lo(br3, 10) == 0) ? 1 : 0 in
  // 10^30 + 1
  let bb0 = s_set(b, 0, 1, 0) in
  let bb1 = iterate(mul10_step, 30, bb0) in
  let bb1b = s_set(bb1, 60, 1, 0) in
  let bb2 = s_add(bb1b, 0, 0, 60) in
  let bb3 = s_set(s_set(bb2, 1, 0, 0), 2, 1, 0) in
  let r3 = (eval_route(bb3) == 0 && rd64(bb3, 2088) == 1 && s_eq(bb3, 10, 11) == 0) ? 1 : 0 in
  let br4 = s_set(s_set(s_set(b, 0, 10, 0), 1, 5, 0), 2, 1, 0) in
  let r4 = eval_route(br4) == 22 ? 1 : 0 in
  let w0 = verify_route(s_set(s_set(s_set(s_set(b, 0, 10, 0), 1, 5, 0), 2, 5, 0), 3, 5, 0)) == 23 ? 1 : 0 in
  let w1 = verify_route(s_set(s_set(s_set(s_set(b, 0, 12, 0), 1, 5, 0), 2, 6, 0), 3, 6, 0)) == 23 ? 1 : 0 in
  let w2 = verify_route(s_set(s_set(s_set(s_set(b, 0, 11, 0), 1, 5, 0), 2, 4, 0), 3, 7, 0)) == 23 ? 1 : 0 in
  let w3 = verify_route(s_set(s_set(s_set(s_set(b, 0, 11, 0), 1, 5, 0), 2, 5, 0), 3, 7, 0)) == 23 ? 1 : 0 in
  // viewport tests
  let bv0 = s_set(s_set(s_set(s_set(s_set(s_set(s_set(b, 0, 12, 0), 1, 12, 0), 2, 1048576, 0), 3, 20000001, 0), 4, 1000001, 0), 5, 100, 0), 6, 111, 0) in
  let v0 = verify_vp(bv0) == 0 ? 1 : 0 in
  let v1 = verify_vp(s_set(s_set(s_set(s_set(s_set(s_set(s_set(b, 0, 0, 0), 1, 0, 0), 2, 800, 0), 3, 0, 0), 4, 0, 0), 5, 0, 0), 6, 0, 0)) == 24 ? 1 : 0 in
  let v2 = verify_vp(s_set(s_set(s_set(s_set(s_set(s_set(s_set(b, 0, 25, 0), 1, 25, 0), 2, 800, 0), 3, 0, 0), 4, 0, 0), 5, 0, 0), 6, 24, 0)) == 24 ? 1 : 0 in
  let v3 = verify_vp(s_set(s_set(s_set(s_set(s_set(s_set(s_set(b, 0, 12, 0), 1, 11, 0), 2, 800, 0), 3, 0, 0), 4, 0, 0), 5, 0, 0), 6, 11, 0)) == 24 ? 1 : 0 in
  let v4 = verify_vp(s_set(s_set(s_set(s_set(s_set(s_set(s_set(b, 0, 12, 0), 1, 12, 0), 2, 1048577, 0), 3, 0, 0), 4, 0, 0), 5, 0, 0), 6, 11, 0)) == 24 ? 1 : 0 in
  let passed = d0+d1+d2+d3+d4+d5+d6+d7+r0+r1+r2+r3+r4+w0+w1+w2+w3+v0+v1+v2+v3+v4 in
  passed != 22 ? sys_exit(30) :
    (let w =
      put_c(123)+put_c(34)+put_c(111)+put_c(107)+put_c(34)+put_c(58)+put_c(116)+put_c(114)+put_c(117)+put_c(101)+
      put_c(44)+put_c(34)+put_c(112)+put_c(97)+put_c(115)+put_c(115)+put_c(101)+put_c(100)+put_c(34)+put_c(58)+
      sys_write_i64(1, passed)+
      put_c(44)+put_c(34)+put_c(102)+put_c(97)+put_c(105)+put_c(108)+put_c(101)+put_c(100)+put_c(34)+put_c(58)+put_c(48)+put_c(125)+put_c(10) in
     sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(mmap, write, exit_group)
fn emit_ok_true(x:int) -> int =
  let w = put_c(123)+put_c(34)+put_c(111)+put_c(107)+put_c(34)+put_c(58)+put_c(116)+put_c(114)+put_c(117)+put_c(101)+put_c(125)+put_c(10) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, write, exit_group)
fn cmd_dio(b:int) -> int =
  (parse_i128(b, 2, 0) & parse_i128(b, 3, 1) & parse_i128(b, 4, 2) &
   parse_i128(b, 5, 3) & parse_i128(b, 6, 4) & parse_i128(b, 7, 5)) == 0 ? sys_exit(2) :
  (let rc = solve_dio(b) in
   rc != 0 ? sys_exit(rc) :
   (let w0 = put_c(123)+put_c(34)+put_c(111)+put_c(107)+put_c(34)+put_c(58)+put_c(116)+put_c(114)+put_c(117)+put_c(101)+
             put_c(44)+put_c(34)+put_c(120)+put_c(34)+put_c(58)+put_c(34) in
    let b1 = write_i128(w0 >= (0 - 1000000) ? b : b, 10) in
    let w1 = put_c(34)+put_c(44)+put_c(34)+put_c(121)+put_c(34)+put_c(58)+put_c(34) in
    let b2 = write_i128(w1 >= (0 - 1000000) ? b1 : b1, 11) in
    let w2 = put_c(34)+put_c(44)+put_c(34)+put_c(116)+put_c(97)+put_c(103)+put_c(34)+put_c(58)+put_c(49)+put_c(49)+put_c(125)+put_c(10) in
    sys_exit((b2 + w2) < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_route(b:int) -> int =
  (parse_i128(b, 2, 0) & parse_i128(b, 3, 1) & parse_i128(b, 4, 2)) == 0 ? sys_exit(2) :
  (let rc = eval_route(b) in
   rc != 0 ? sys_exit(rc) :
   (rd64(b, 2088) == 1 ?
     (let w0 = put_c(123)+put_c(34)+put_c(116)+put_c(97)+put_c(103)+put_c(34)+put_c(58)+put_c(34)+put_c(79)+put_c(107)+put_c(34)+
               put_c(44)+put_c(34)+put_c(97)+put_c(34)+put_c(58)+put_c(34) in
      let b1 = write_i128(w0 >= (0 - 1000000) ? b : b, 10) in
      let w1 = put_c(34)+put_c(44)+put_c(34)+put_c(98)+put_c(34)+put_c(58)+put_c(34) in
      let b2 = write_i128(w1 >= (0 - 1000000) ? b1 : b1, 11) in
      let w2 = put_c(34)+put_c(44)+put_c(34)+put_c(99)+put_c(97)+put_c(108)+put_c(108)+put_c(101)+put_c(114)+put_c(34)+put_c(58)+put_c(48)+put_c(125)+put_c(10) in
      sys_exit((b2 + w2) < (0 - 1000000) ? 99 : 0)) :
     (let w0 = put_c(123)+put_c(34)+put_c(116)+put_c(97)+put_c(103)+put_c(34)+put_c(58)+put_c(34)+put_c(69)+put_c(114)+put_c(114)+put_c(34)+
               put_c(44)+put_c(34)+put_c(118)+put_c(97)+put_c(108)+put_c(117)+put_c(101)+put_c(34)+put_c(58)+put_c(34) in
      let b1 = write_i128(w0 >= (0 - 1000000) ? b : b, 10) in
      let w2 = put_c(34)+put_c(44)+put_c(34)+put_c(99)+put_c(97)+put_c(108)+put_c(108)+put_c(101)+put_c(114)+put_c(34)+put_c(58)+put_c(48)+put_c(125)+put_c(10) in
      sys_exit((b1 + w2) < (0 - 1000000) ? 99 : 0))));

effect(mmap, write, exit_group)
fn cmd_vroute(b:int) -> int =
  (parse_i128(b, 2, 0) & parse_i128(b, 3, 1) & parse_i128(b, 4, 2) & parse_i128(b, 5, 3)) == 0 ? sys_exit(2) :
  (let rc = verify_route(b) in rc != 0 ? sys_exit(rc) : emit_ok_true(0));

effect(mmap, write, exit_group)
fn cmd_vp(b:int) -> int =
  (parse_i128(b, 2, 0) & parse_i128(b, 3, 1) & parse_i128(b, 4, 2) &
   parse_i128(b, 5, 3) & parse_i128(b, 6, 4) & parse_i128(b, 7, 5) & parse_i128(b, 8, 6)) == 0 ? sys_exit(2) :
  (let rc = verify_vp(b) in rc != 0 ? sys_exit(rc) : emit_ok_true(0));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(4096) in
  (argc == 2 && arg_eq_selftest(1) == 1) ? run_selftest(b) :
  ((argc == 8 && arg_eq_dio(1) == 1) ? cmd_dio(b) :
  ((argc == 5 && arg_eq_route(1) == 1) ? cmd_route(b) :
  ((argc == 6 && arg_eq_vroute(1) == 1) ? cmd_vroute(b) :
  ((argc == 9 && arg_eq_vp(1) == 1) ? cmd_vp(b) : sys_exit(2)))));
