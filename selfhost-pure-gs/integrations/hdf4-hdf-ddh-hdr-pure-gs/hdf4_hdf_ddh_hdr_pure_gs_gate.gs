// NCSA HDF4 (.HDF) 0x0E031301 Magic & Data Descriptor Header/Block Chain Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     working .HDF buffer
//   [7900..7906] state: (valid, ddh_off, dd_idx, num_dd, next_ddh, buf_len, done)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  (b_at(s, off) < 128) ? 1 : 0;

fn be32_nonneg(s:ints, off:int) -> int =
  (b_at(s, off) * 16777216) + (b_at(s, off + 1) * 65536) + (b_at(s, off + 2) * 256) + b_at(s, off + 3);

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 14) && (b_at(s, 1) == 3) && (b_at(s, 2) == 19) && (b_at(s, 3) == 1)) ? 1 : 0;

fn dd_ok(s:ints, doff:int, blen:int) -> int =
  let tag = be16(s, doff) in
  let off_hi = be32_hi_ok(s, doff + 4) in
  let len_hi = be32_hi_ok(s, doff + 8) in
  let d_off = (off_hi == 1) ? be32_nonneg(s, doff + 4) : 0 in
  let d_len = (len_hi == 1) ? be32_nonneg(s, doff + 8) : 0 in
  ((tag == 1) ||
   ((off_hi == 1) && (len_hi == 1) &&
    ((d_len == 0) || ((d_off <= blen) && (d_len <= (blen - d_off)))))) ? 1 : 0;

fn ddh_ok(s:ints, off:int, blen:int) -> int =
  ((off >= 4) &&
   (off <= (blen - 6)) &&
   (be16(s, off) >= 1) &&
   (be16(s, off) <= 64) &&
   (be32_hi_ok(s, off + 2) == 1) &&
   ((be16(s, off) * 12) <= (blen - off - 6)) &&
   ((be32_nonneg(s, off + 2) == 0) ||
    ((be32_nonneg(s, off + 2) >= (off + 6 + (be16(s, off) * 12))) &&
     (be32_nonneg(s, off + 2) < blen)))) ? 1 : 0;

fn step_dd(s:ints, ddh_off:int, dd_idx:int, blen:int) -> ints =
  let ok = dd_ok(s, ddh_off + 6 + (dd_idx * 12), blen) in
  ints_set(ints_set(s, 7900, ok), 7902, dd_idx + 1);

fn step_next_ddh(s:ints, next_ddh:int, blen:int) -> ints =
  (next_ddh == 0) ?
    ints_set(s, 7906, 1) :
    ((ddh_ok(s, next_ddh, blen) == 1) ?
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 7901, next_ddh),
            7902, 0),
          7903, be16(s, next_ddh)),
        7904, be32_nonneg(s, next_ddh + 2)) :
      ints_set(s, 7900, 0));

fn step_hdf_body(s:ints) -> ints =
  let valid = ints_get(s, 7900, 0) in
  let ddh_off = ints_get(s, 7901, 0) in
  let dd_idx = ints_get(s, 7902, 0) in
  let num_dd = ints_get(s, 7903, 0) in
  let next_ddh = ints_get(s, 7904, 0) in
  let blen = ints_get(s, 7905, 0) in
  let done = ints_get(s, 7906, 0) in
  ((valid == 0) || (done == 1)) ? s :
  ((dd_idx < num_dd) ?
    step_dd(s, ddh_off, dd_idx, blen) :
    step_next_ddh(s, next_ddh, blen));

fn step_hdf(s:ints, _i:int, _d:int) -> ints = step_hdf_body(s);

fn init_hdf(s:ints, blen:int) -> ints =
  let ok = ((blen >= 10) && (magic_ok(s) == 1) && (ddh_ok(s, 4, blen) == 1)) ? 1 : 0 in
  let ndd = (ok == 1) ? be16(s, 4) : 0 in
  let nxt = (ok == 1) ? be32_nonneg(s, 6) : 0 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(s, 7900, ok),
              7901, 4),
            7902, 0),
          7903, ndd),
        7904, nxt),
      7905, blen),
    7906, 0);

fn validate_hdf_go(s:ints, blen:int) -> ints =
  let s0 = init_hdf(s, blen) in
  let s1 = iterate(step_hdf, 128, s0, 0) in
  ints_set(s1, 7900, ((ints_get(s1, 7900, 0) == 1) && (ints_get(s1, 7906, 0) == 1)) ? 1 : 0);

// Big-endian writers & helpers
fn w1(s:ints, o:int, a:int) -> ints = ints_set(s, o, a);
fn w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put_be16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, (v / 256) % 256), off + 1, v % 256);

fn put_be32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, (v / 16777216) % 256),
        off + 1, (v / 65536) % 256),
      off + 2, (v / 256) % 256),
    off + 3, v % 256);

fn put_dd(s:ints, off:int, tag:int, ref:int, doff:int, dlen:int) -> ints =
  put_be32(put_be32(put_be16(put_be16(s, off, tag), off + 2, ref), off + 4, doff), off + 8, dlen);

fn put_ddh(s:ints, off:int, ndd:int, nxt:int) -> ints =
  put_be32(put_be16(s, off, ndd), off + 2, nxt);

fn clr_step(s:ints, i:int, _d:int) -> ints = ints_set(s, i, 0);
fn clr128(s:ints) -> ints = iterate(clr_step, 128, s, 0);

// Base valid HDF4 (32 bytes): magic 0x0E031301, DDH@4 (ndd=1, next=0), DD@10 (tag=0x0066, ref=1, off=22, len=10)
fn seed_hdf(s:ints) -> ints =
  put_dd(put_ddh(w4(clr128(s), 0, 14, 3, 19, 1), 4, 1, 0), 10, 102, 1, 22, 10);

fn seed_chain2(s:ints) -> ints =
  put_dd(put_ddh(put_dd(put_ddh(w4(clr128(s), 0, 14, 3, 19, 1), 4, 1, 22), 10, 102, 1, 40, 8), 22, 1, 0), 28, 103, 2, 48, 8);

fn seed_chain3(s:ints) -> ints =
  put_dd(put_ddh(put_dd(put_ddh(put_dd(put_ddh(w4(clr128(s), 0, 14, 3, 19, 1), 4, 1, 22), 10, 102, 1, 58, 2), 22, 1, 40), 28, 103, 2, 60, 2), 40, 1, 0), 46, 104, 3, 62, 2);

fn __l_rec(s:ints, tid:int, ok:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + tid, ok),
            7937, ints_get(s, 7937, 0) + 1),
          7938, ints_get(s, 7938, 0) + ok),
        7939, ints_get(s, 7939, 0) + ((ok == 1) ? 0 : 1)),
      7940, tid),
    7941, ok);

fn __l_rec_res(s:ints, tid:int, want:int) -> ints =
  __l_rec(s, tid, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, tid:int, blen:int, want:int) -> ints =
  __l_rec_res(validate_hdf_go(s, blen), tid, want);

// Batch 1: valid HDF4 headers & chains (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(put_dd(seed_hdf(s), 10, 1, 0, 0, 0), 0, 22, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_hdf(s), 1, 32, 1);
fn t02(s:ints) -> ints = __l_run_one(put_dd(seed_hdf(s), 10, 102, 1, 999, 0), 2, 32, 1);
fn t03(s:ints) -> ints = __l_run_one(put_dd(seed_hdf(s), 10, 1, 1, 999, 999), 3, 32, 1);
fn t04(s:ints) -> ints = __l_run_one(put_dd(put_dd(put_ddh(seed_hdf(s), 4, 2, 0), 10, 102, 1, 34, 8), 22, 103, 2, 42, 8), 4, 64, 1);
fn t05(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 18, 42), 5, 64, 1);
fn t06(s:ints) -> ints = __l_run_one(seed_chain2(s), 6, 64, 1);
fn t07(s:ints) -> ints = __l_run_one(put_dd(put_ddh(put_ddh(seed_hdf(s), 4, 1, 32), 32, 1, 0), 38, 103, 2, 50, 8), 7, 64, 1);
fn t08(s:ints) -> ints = __l_run_one(put_dd(put_dd(put_dd(put_ddh(seed_hdf(s), 4, 3, 0), 10, 1, 0, 0, 0), 22, 102, 1, 46, 4), 34, 103, 2, 50, 4), 8, 64, 1);
fn t09(s:ints) -> ints = __l_run_one(put_dd(seed_hdf(s), 10, 102, 1, 0, 4), 9, 32, 1);
fn t10(s:ints) -> ints = __l_run_one(put_dd(seed_hdf(s), 10, 65535, 65535, 22, 1), 10, 23, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_chain3(s), 11, 64, 1);

// Batch 2: truncation & bad magic (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_hdf(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_hdf(s), 13, 3, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_hdf(s), 14, 4, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_hdf(s), 15, 9, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_hdf(s), 16, 10, 0);
fn t17(s:ints) -> ints = __l_run_one(seed_hdf(s), 17, 21, 0);
fn t18(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 0, 15), 18, 32, 0);
fn t19(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 1, 4), 19, 32, 0);
fn t20(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 2, 20), 20, 32, 0);
fn t21(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 3, 2), 21, 32, 0);
fn t22(s:ints) -> ints = __l_run_one(w4(seed_hdf(s), 0, 0, 0, 0, 0), 22, 32, 0);
fn t23(s:ints) -> ints = __l_run_one(w4(seed_hdf(s), 0, 72, 68, 70, 52), 23, 32, 0);

// Batch 3: bad num_dd, bad next_ddh, cycles (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(put_be16(seed_hdf(s), 4, 0), 24, 32, 0);
fn t25(s:ints) -> ints = __l_run_one(put_be16(seed_hdf(s), 4, 65), 25, 2048, 0);
fn t26(s:ints) -> ints = __l_run_one(put_be16(seed_hdf(s), 4, 256), 26, 4096, 0);
fn t27(s:ints) -> ints = __l_run_one(put_be16(seed_hdf(s), 4, 2), 27, 22, 0);
fn t28(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 6, 4), 28, 32, 0);
fn t29(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 6, 2), 29, 32, 0);
fn t30(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 6, 10), 30, 32, 0);
fn t31(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 6, 22), 31, 22, 0);
fn t32(s:ints) -> ints = __l_run_one(put_be32(seed_hdf(s), 6, 100), 32, 64, 0);
fn t33(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 6, 128), 33, 64, 0);
fn t34(s:ints) -> ints = __l_run_one(put_be16(seed_chain2(s), 22, 0), 34, 64, 0);
fn t35(s:ints) -> ints = __l_run_one(put_be32(seed_chain2(s), 24, 4), 35, 64, 0);

// Batch 4: bad 2nd DDH & OOB DD payloads (tests 36..43)
fn t36(s:ints) -> ints = __l_run_one(put_be16(seed_chain2(s), 22, 65), 36, 2048, 0);
fn t37(s:ints) -> ints = __l_run_one(seed_chain2(s), 37, 25, 0);
fn t38(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 14, 128), 38, 32, 0);
fn t39(s:ints) -> ints = __l_run_one(w1(seed_hdf(s), 18, 128), 39, 32, 0);
fn t40(s:ints) -> ints = __l_run_one(put_be32(put_be32(seed_hdf(s), 14, 32), 18, 1), 40, 32, 0);
fn t41(s:ints) -> ints = __l_run_one(put_be32(put_be32(seed_hdf(s), 14, 22), 18, 11), 41, 32, 0);
fn t42(s:ints) -> ints = __l_run_one(put_dd(put_dd(put_ddh(seed_hdf(s), 4, 2, 0), 10, 102, 1, 34, 8), 22, 103, 2, 50, 20), 42, 64, 0);
fn t43(s:ints) -> ints = __l_run_one(put_be32(put_be32(seed_chain2(s), 32, 40), 36, 30), 43, 64, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

// Summary tag: magic_tag = 0x48444634 ("HDF4" = 1212433972), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1212433972), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
