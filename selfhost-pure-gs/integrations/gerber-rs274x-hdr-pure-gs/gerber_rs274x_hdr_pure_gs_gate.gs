// Gerber RS-274X PCB Artwork Format (%FS/%MO/%ADD/D01-D03/M02*) Framing Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     working ASCII stream buffer
//   [7900..7908] state: (err, in_pct, blk_start, blk_len, word_start, word_len, seen_fs, seen_mo, seen_m02)
//   [7909]       valid result (1=PASS, 0=FAIL)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_d16(c:int) -> int = ((c >= 49) && (c <= 54)) ? 1 : 0;
fn is_d19(c:int) -> int = ((c >= 49) && (c <= 57)) ? 1 : 0;
fn is_printable(c:int) -> int = ((c >= 32) && (c <= 126)) ? 1 : 0;
fn is_char_ok(c:int) -> int = ((is_printable(c) == 1) || (c == 10) || (c == 13)) ? 1 : 0;
fn is_word_lead(c:int) -> int =
  ((c == 71) || (c == 68) || (c == 88) || (c == 89) || (c == 73) || (c == 74) || (c == 77)) ? 1 : 0;

// %FS(L|T)(A|I)X[1-6][1-6]Y[1-6][1-6]*% -> blk_len == 11
fn check_fs(s:ints, bs:int, bl:int) -> int =
  ((bl == 11) &&
   (b_at(s, bs) == 70) && (b_at(s, bs + 1) == 83) &&
   ((b_at(s, bs + 2) == 76) || (b_at(s, bs + 2) == 84)) &&
   ((b_at(s, bs + 3) == 65) || (b_at(s, bs + 3) == 73)) &&
   (b_at(s, bs + 4) == 88) &&
   (is_d16(b_at(s, bs + 5)) == 1) && (is_d16(b_at(s, bs + 6)) == 1) &&
   (b_at(s, bs + 7) == 89) &&
   (is_d16(b_at(s, bs + 8)) == 1) && (is_d16(b_at(s, bs + 9)) == 1) &&
   (b_at(s, bs + 10) == 42)) ? 1 : 0;

// %MO(MM|IN)*% -> blk_len == 5
fn check_mo(s:ints, bs:int, bl:int) -> int =
  ((bl == 5) &&
   (b_at(s, bs) == 77) && (b_at(s, bs + 1) == 79) &&
   (((b_at(s, bs + 2) == 77) && (b_at(s, bs + 3) == 77)) ||
    ((b_at(s, bs + 2) == 73) && (b_at(s, bs + 3) == 78))) &&
   (b_at(s, bs + 4) == 42)) ? 1 : 0;

// %ADD[1-9][0-9][0-9]?...*%
fn check_ad(s:ints, bs:int, bl:int) -> int =
  ((bl >= 6) &&
   (b_at(s, bs) == 65) && (b_at(s, bs + 1) == 68) && (b_at(s, bs + 2) == 68) &&
   (is_d19(b_at(s, bs + 3)) == 1) && (is_digit(b_at(s, bs + 4)) == 1) &&
   (b_at(s, bs + bl - 1) == 42)) ? 1 : 0;

fn is_fs_prefix(s:ints, bs:int, bl:int) -> int =
  ((bl >= 2) && (b_at(s, bs) == 70) && (b_at(s, bs + 1) == 83)) ? 1 : 0;

fn is_mo_prefix(s:ints, bs:int, bl:int) -> int =
  ((bl >= 2) && (b_at(s, bs) == 77) && (b_at(s, bs + 1) == 79)) ? 1 : 0;

fn is_ad_prefix(s:ints, bs:int, bl:int) -> int =
  ((bl >= 3) && (b_at(s, bs) == 65) && (b_at(s, bs + 1) == 68) && (b_at(s, bs + 2) == 68)) ? 1 : 0;

fn is_m02(s:ints, ws:int, wl:int) -> int =
  ((wl == 3) && (b_at(s, ws) == 77) && (b_at(s, ws + 1) == 48) && (b_at(s, ws + 2) == 50)) ? 1 : 0;

fn init_state(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(s, 7900, 0),
                  7901, 0),
                7902, 0),
              7903, 0),
            7904, 0),
          7905, 0),
        7906, 0),
      7907, 0),
    7908, 0);

fn step_close_pct(s:ints) -> ints =
  let err = ints_get(s, 7900, 0) in
  let bs = ints_get(s, 7902, 0) in
  let bl = ints_get(s, 7903, 0) in
  let sfs = ints_get(s, 7906, 0) in
  let smo = ints_get(s, 7907, 0) in
  let has_star = ((bl >= 2) && (b_at(s, bs + bl - 1) == 42)) ? 1 : 0 in
  let p_fs = is_fs_prefix(s, bs, bl) in
  let p_mo = is_mo_prefix(s, bs, bl) in
  let p_ad = is_ad_prefix(s, bs, bl) in
  let blk_ok = (p_fs == 1) ? check_fs(s, bs, bl) : ((p_mo == 1) ? check_mo(s, bs, bl) : ((p_ad == 1) ? check_ad(s, bs, bl) : has_star)) in
  let nerr = ((err == 1) || (blk_ok == 0)) ? 1 : 0 in
  let nsfs = ((p_fs == 1) && (blk_ok == 1)) ? 1 : sfs in
  let nsmo = ((p_mo == 1) && (blk_ok == 1)) ? 1 : smo in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 7900, nerr),
          7901, 0),
        7903, 0),
      7906, nsfs),
    7907, nsmo);

fn step_in_pct(s:ints, c:int) -> ints =
  (c == 37) ?
    step_close_pct(s) :
    ints_set(s, 7903, ints_get(s, 7903, 0) + 1);

fn step_close_word(s:ints) -> ints =
  let err = ints_get(s, 7900, 0) in
  let ws = ints_get(s, 7904, 0) in
  let wl = ints_get(s, 7905, 0) in
  let sm02 = ints_get(s, 7908, 0) in
  let lead_ok = (wl == 0) ? 1 : is_word_lead(b_at(s, ws)) in
  let nerr = ((err == 1) || (lead_ok == 0)) ? 1 : 0 in
  let nsm02 = ((sm02 == 1) || (is_m02(s, ws, wl) == 1)) ? 1 : 0 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 7900, nerr),
        7904, 0),
      7905, 0),
    7908, nsm02);

fn step_open_pct(s:ints, i:int) -> ints =
  let err = ints_get(s, 7900, 0) in
  let wl = ints_get(s, 7905, 0) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 7900, ((err == 1) || (wl > 0)) ? 1 : 0),
            7901, 1),
          7902, i + 1),
        7903, 0),
      7904, 0),
    7905, 0);

fn step_word_char(s:ints, i:int) -> ints =
  let wl = ints_get(s, 7905, 0) in
  let nws = (wl == 0) ? i : ints_get(s, 7904, 0) in
  ints_set(ints_set(s, 7904, nws), 7905, wl + 1);

fn step_out_pct(s:ints, i:int, c:int) -> ints =
  (c == 37) ?
    step_open_pct(s, i) :
  ((c == 42) ?
    step_close_word(s) :
  (((c == 10) || (c == 13)) ?
    s :
    step_word_char(s, i)));

fn step_gerber_c(s:ints, i:int, c:int) -> ints =
  (is_char_ok(c) == 0) ?
    ints_set(s, 7900, 1) :
  ((ints_get(s, 7901, 0) == 1) ?
    step_in_pct(s, c) :
    step_out_pct(s, i, c));

fn step_gerber(s:ints, i:int, _d:int) -> ints =
  step_gerber_c(s, i, b_at(s, i));

fn finalize_gerber(s:ints, buf_len:int) -> ints =
  ints_set(
    s,
    7909,
    ((buf_len >= 1) &&
     (ints_get(s, 7900, 0) == 0) &&
     (ints_get(s, 7901, 0) == 0) &&
     (ints_get(s, 7905, 0) == 0) &&
     (ints_get(s, 7906, 0) == 1) &&
     (ints_get(s, 7907, 0) == 1) &&
     (ints_get(s, 7908, 0) == 1)) ? 1 : 0);

fn validate_gerber_go(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(step_gerber, buf_len, s0, 0) in
  finalize_gerber(s1, buf_len);

// Compact ASCII writers
fn w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn w1(s:ints, o:int, a:int) -> ints = ints_set(s, o, a);

// "%FSLAX24Y24*%" (13 bytes at offset o)
fn put_fs(s:ints, o:int) -> ints =
  w1(w4(w4(w4(s, o, 37, 70, 83, 76), o + 4, 65, 88, 50, 52), o + 8, 89, 50, 52, 42), o + 12, 37);

// "%MOMM*%" (7 bytes at offset o)
fn put_mo_mm(s:ints, o:int) -> ints =
  w1(w1(w1(w4(s, o, 37, 77, 79, 77), o + 4, 77), o + 5, 42), o + 6, 37);

// "%MOIN*%" (7 bytes at offset o)
fn put_mo_in(s:ints, o:int) -> ints =
  w1(w1(w1(w4(s, o, 37, 77, 79, 73), o + 4, 78), o + 5, 42), o + 6, 37);

// "M02*" (4 bytes at offset o)
fn put_m02(s:ints, o:int) -> ints =
  w4(s, o, 77, 48, 50, 42);

// "%ADD10C,0.25*%" (14 bytes at o)
fn put_add10(s:ints, o:int) -> ints =
  w1(w1(w4(w4(w4(s, o, 37, 65, 68, 68), o + 4, 49, 48, 67, 44), o + 8, 48, 46, 50, 53), o + 12, 42), o + 13, 37);

// Base valid stream (24 bytes): "%FSLAX24Y24*%%MOMM*%M02*"
fn seed_min(s:ints) -> ints =
  put_m02(put_mo_mm(put_fs(s, 0), 13), 20);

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
  __l_rec(s, tid, (ints_get(s, 7909, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, tid:int, buf_len:int, want:int) -> ints =
  __l_rec_res(validate_gerber_go(s, buf_len), tid, want);

// Batch 1: valid streams (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_min(s), 0, 24, 1);
fn t01(s:ints) -> ints = __l_run_one(put_m02(w1(w1(put_mo_in(w1(w1(put_fs(s, 0), 13, 13), 14, 10), 15), 22, 13), 23, 10), 24), 1, 28, 1);
fn t02(s:ints) -> ints = __l_run_one(w1(w4(w4(seed_min(s), 3, 84, 73, 88, 51), 7, 53, 89, 51, 53), 10, 53), 2, 24, 1);
fn t03(s:ints) -> ints = __l_run_one(put_m02(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 34), 3, 38, 1);
fn t04(s:ints) -> ints = __l_run_one(put_m02(w1(w1(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 25, 48, 48, 82, 44), 33, 42), 34, 37), 35), 4, 39, 1);
fn t05(s:ints) -> ints = __l_run_one(put_m02(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 24, 57, 57, 57, 79), 34), 5, 38, 1);
fn t06(s:ints) -> ints = __l_run_one(put_m02(w4(w4(w4(w4(put_mo_mm(put_fs(s, 0), 13), 20, 71, 48, 49, 42), 24, 68, 49, 48, 42), 28, 88, 49, 48, 42), 32, 68, 48, 51, 42), 36), 6, 40, 1);
fn t07(s:ints) -> ints = __l_run_one(put_m02(w4(w4(put_mo_mm(put_fs(s, 0), 13), 20, 73, 49, 48, 42), 24, 74, 48, 42, 71), 27), 7, 31, 1);
fn t08(s:ints) -> ints = __l_run_one(put_m02(w4(w4(put_mo_mm(put_fs(s, 0), 13), 20, 37, 76, 80, 68), 24, 42, 37, 88, 49), 26), 8, 30, 1);
fn t09(s:ints) -> ints = __l_run_one(w1(w4(seed_min(s), 6, 49, 49, 89, 49), 10, 49), 9, 24, 1);
fn t10(s:ints) -> ints = __l_run_one(w1(w4(seed_min(s), 6, 54, 54, 89, 54), 10, 54), 10, 24, 1);
fn t11(s:ints) -> ints = __l_run_one(put_m02(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 34, 68, 48, 49, 42), 38), 11, 42, 1);

// Batch 2: missing sections, unclosed blocks, bad %FS (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_min(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(put_m02(s, 0), 13, 4, 0);
fn t14(s:ints) -> ints = __l_run_one(put_m02(put_mo_mm(s, 0), 7), 14, 11, 0);
fn t15(s:ints) -> ints = __l_run_one(put_m02(put_fs(s, 0), 13), 15, 17, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_min(s), 16, 20, 0);
fn t17(s:ints) -> ints = __l_run_one(w1(seed_min(s), 19, 32), 17, 24, 0);
fn t18(s:ints) -> ints = __l_run_one(seed_min(s), 18, 23, 0);
fn t19(s:ints) -> ints = __l_run_one(w1(seed_min(s), 11, 32), 19, 24, 0);
fn t20(s:ints) -> ints = __l_run_one(w1(seed_min(s), 18, 32), 20, 24, 0);
fn t21(s:ints) -> ints = __l_run_one(w1(seed_min(s), 3, 90), 21, 24, 0);
fn t22(s:ints) -> ints = __l_run_one(w1(seed_min(s), 4, 82), 22, 24, 0);
fn t23(s:ints) -> ints = __l_run_one(w1(seed_min(s), 5, 90), 23, 24, 0);

// Batch 3: bad %FS digits, bad %MO, bad %ADD (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(w1(seed_min(s), 6, 48), 24, 24, 0);
fn t25(s:ints) -> ints = __l_run_one(w1(seed_min(s), 7, 55), 25, 24, 0);
fn t26(s:ints) -> ints = __l_run_one(w1(seed_min(s), 8, 90), 26, 24, 0);
fn t27(s:ints) -> ints = __l_run_one(w1(seed_min(s), 9, 48), 27, 24, 0);
fn t28(s:ints) -> ints = __l_run_one(w1(seed_min(s), 10, 57), 28, 24, 0);
fn t29(s:ints) -> ints = __l_run_one(put_m02(put_mo_mm(w4(put_fs(s, 0), 9, 50, 42, 37, 37), 12), 19), 29, 23, 0);
fn t30(s:ints) -> ints = __l_run_one(w4(seed_min(s), 16, 67, 77, 42, 37), 30, 24, 0);
fn t31(s:ints) -> ints = __l_run_one(w4(seed_min(s), 16, 70, 84, 42, 37), 31, 24, 0);
fn t32(s:ints) -> ints = __l_run_one(put_m02(w4(w4(put_fs(s, 0), 13, 37, 77, 79, 77), 17, 42, 37, 77, 48), 19), 32, 23, 0);
fn t33(s:ints) -> ints = __l_run_one(put_m02(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 24, 48, 57, 67, 44), 34), 33, 38, 0);
fn t34(s:ints) -> ints = __l_run_one(put_m02(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 24, 48, 48, 67, 44), 34), 34, 38, 0);
fn t35(s:ints) -> ints = __l_run_one(put_m02(w4(put_add10(put_mo_mm(put_fs(s, 0), 13), 20), 24, 49, 65, 67, 44), 34), 35, 38, 0);

// Batch 4: bad word letters, control bytes, high byte, empty %% (tests 36..43)
fn t36(s:ints) -> ints = __l_run_one(put_m02(w4(put_mo_mm(put_fs(s, 0), 13), 20, 90, 49, 48, 42), 24), 36, 28, 0);
fn t37(s:ints) -> ints = __l_run_one(put_m02(w4(put_mo_mm(put_fs(s, 0), 13), 20, 81, 48, 49, 42), 24), 37, 28, 0);
fn t38(s:ints) -> ints = __l_run_one(w1(seed_min(s), 20, 0), 38, 24, 0);
fn t39(s:ints) -> ints = __l_run_one(w1(seed_min(s), 20, 9), 39, 24, 0);
fn t40(s:ints) -> ints = __l_run_one(w1(seed_min(s), 20, 27), 40, 24, 0);
fn t41(s:ints) -> ints = __l_run_one(w1(seed_min(s), 20, 127), 41, 24, 0);
fn t42(s:ints) -> ints = __l_run_one(w1(seed_min(s), 20, 128), 42, 24, 0);
fn t43(s:ints) -> ints = __l_run_one(put_m02(w4(put_mo_mm(put_fs(s, 0), 13), 20, 37, 37, 77, 48), 22), 43, 26, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

// Summary tag: magic_tag = 0x47524258 ("GRBX" = 1196573272), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1196573272), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
