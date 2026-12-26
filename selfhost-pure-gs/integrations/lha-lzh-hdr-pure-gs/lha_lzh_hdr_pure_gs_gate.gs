// LHA/LZH archive header level 0/1 strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..1023]    working LHA/LZH buffer
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  b_at(s, off) +
  (b_at(s, off + 1) * 256) +
  (b_at(s, off + 2) * 65536) +
  (b_at(s, off + 3) * 16777216);

fn method_c3_ok(c:int) -> int =
  (c == 48) ? 1 :
  ((c == 49) ? 1 :
  ((c == 52) ? 1 :
  ((c == 53) ? 1 :
  ((c == 54) ? 1 :
  ((c == 55) ? 1 :
  ((c == 100) ? 1 : 0))))));

// Exact 5-byte ASCII method ID: "-lh0-", "-lh1-", "-lh4-", "-lh5-", "-lh6-", "-lh7-", "-lhd-"
fn check_method(s:ints, pos:int) -> int =
  (b_at(s, pos + 2) != 45) ? 0 :
  ((b_at(s, pos + 3) != 108) ? 0 :
  ((b_at(s, pos + 4) != 104) ? 0 :
  ((b_at(s, pos + 6) != 45) ? 0 :
   method_c3_ok(b_at(s, pos + 5)))));

fn check_level(lv:int) -> int =
  (lv == 0) ? 1 : ((lv == 1) ? 1 : 0);

fn sb_i(s:ints, start:int, count:int, idx:int) -> int =
  (idx < count) ? b_at(s, start + idx) : 0;

fn sum8(s:ints, st:int, cnt:int, b:int) -> int =
  sb_i(s, st, cnt, b + 0) + sb_i(s, st, cnt, b + 1) +
  sb_i(s, st, cnt, b + 2) + sb_i(s, st, cnt, b + 3) +
  sb_i(s, st, cnt, b + 4) + sb_i(s, st, cnt, b + 5) +
  sb_i(s, st, cnt, b + 6) + sb_i(s, st, cnt, b + 7);

fn sum_hdr_64(s:ints, st:int, cnt:int) -> int =
  (sum8(s, st, cnt, 0) + sum8(s, st, cnt, 8) +
   sum8(s, st, cnt, 16) + sum8(s, st, cnt, 24) +
   sum8(s, st, cnt, 32) + sum8(s, st, cnt, 40) +
   sum8(s, st, cnt, 48) + sum8(s, st, cnt, 56)) & 255;

fn fn_char_ok(c:int) -> int =
  (c >= 32) ? ((c <= 126) ? 1 : 0) : 0;

// State: -1=fail, 0=normal, 1=saw one '.'
fn fn_step(c:int, st:int) -> int =
  (st < 0) ? -1 :
  ((fn_char_ok(c) == 0) ? -1 :
  ((c == 46) ? ((st == 1) ? -1 : 1) : 0));

fn fn_sc(s:ints, off:int, nlen:int, i:int, st:int) -> int =
  (i >= nlen) ? st : fn_step(b_at(s, off + i), st);

fn fn_scan_16(s:ints, off:int, nlen:int) -> int =
  fn_sc(s, off, nlen, 15,
  fn_sc(s, off, nlen, 14,
  fn_sc(s, off, nlen, 13,
  fn_sc(s, off, nlen, 12,
  fn_sc(s, off, nlen, 11,
  fn_sc(s, off, nlen, 10,
  fn_sc(s, off, nlen, 9,
  fn_sc(s, off, nlen, 8,
  fn_sc(s, off, nlen, 7,
  fn_sc(s, off, nlen, 6,
  fn_sc(s, off, nlen, 5,
  fn_sc(s, off, nlen, 4,
  fn_sc(s, off, nlen, 3,
  fn_sc(s, off, nlen, 2,
  fn_sc(s, off, nlen, 1,
  fn_sc(s, off, nlen, 0, 0))))))))))))))));

fn check_filename(s:ints, off:int, nlen:int) -> int =
  (nlen < 1) ? 0 :
  ((nlen > 16) ? 0 :
  ((b_at(s, off) == 47) ? 0 :
  ((b_at(s, off) == 92) ? 0 :
   ((fn_scan_16(s, off, nlen) >= 0) ? 1 : 0))));

// Require strictly `< buf_len` so at least 1 byte remains for the 0x00 EOF terminator
fn entry_next_inner(s:ints, pos:int, buf_len:int, hsz:int, csz:int, osz:int, nlen:int) -> int =
  (csz < 0) ? -1 :
  ((csz > 65536) ? -1 :
  ((osz < 0) ? -1 :
  ((osz > 262144) ? -1 :
  (((22 + nlen) > hsz) ? -1 :
  ((check_filename(s, pos + 22, nlen) == 0) ? -1 :
  ((csz < (buf_len - (pos + hsz + 2))) ? (pos + hsz + 2 + csz) : -1))))));

fn entry_next(s:ints, pos:int, buf_len:int) -> int =
  (pos < 0) ? -1 :
  ((pos >= buf_len) ? -1 :
  ((b_at(s, pos) == 0) ? ((pos + 1 == buf_len) ? buf_len : -1) :
  (((pos + 22) > buf_len) ? -1 :
  ((b_at(s, pos) < 22) ? -1 :
  ((b_at(s, pos) > 64) ? -1 :
  (((pos + b_at(s, pos) + 2) > buf_len) ? -1 :
  ((sum_hdr_64(s, pos + 2, b_at(s, pos)) != b_at(s, pos + 1)) ? -1 :
  ((check_method(s, pos) == 0) ? -1 :
  ((check_level(b_at(s, pos + 20)) == 0) ? -1 :
  ((le32_hi_ok(s, pos + 7) == 0) ? -1 :
  ((le32_hi_ok(s, pos + 11) == 0) ? -1 :
   entry_next_inner(
     s, pos, buf_len,
     b_at(s, pos),
     le32_pos(s, pos + 7),
     le32_pos(s, pos + 11),
     b_at(s, pos + 21)
   ))))))))))));

fn entry_step(s:ints, pos:int, buf_len:int) -> int =
  (pos < 0) ? -1 :
  ((pos == buf_len) ? buf_len : entry_next(s, pos, buf_len));

fn walk_8(s:ints, buf_len:int) -> int =
  entry_step(s,
  entry_step(s,
  entry_step(s,
  entry_step(s,
  entry_step(s,
  entry_step(s,
  entry_step(s,
  entry_step(s, 0, buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len), buf_len);

fn validate_lha(s:ints, buf_len:int) -> int =
  (buf_len < 1) ? 0 :
  ((walk_8(s, buf_len) == buf_len) ? 1 : 0);

fn set4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, b0),
        off + 1, b1
      ),
      off + 2, b2
    ),
    off + 3, b3
  );

fn fix_cksum(s:ints, pos:int) -> ints =
  ints_set(s, pos + 1, sum_hdr_64(s, pos + 2, ints_get(s, pos, 0)));

fn __l_bump_ck(s:ints, off:int) -> ints =
  ints_set(s, off, (ints_get(s, off, 0) + 1) & 255);

fn seed_entry_raw(s:ints, pos:int) -> ints =
  set4(
    set4(
      set4(
        set4(
          set4(
            set4(
              set4(
                set4(
                  ints_set(ints_set(s, pos, 28), pos + 1, 0),
                  pos + 2, 45, 108, 104, 53
                ),
                pos + 6, 45, 4, 0, 0
              ),
              pos + 10, 0, 8, 0, 0
            ),
            pos + 14, 0, 0, 0, 0
          ),
          pos + 18, 0, 0, 0, 4
        ),
        pos + 22, 97, 46, 103, 115
      ),
      pos + 26, 0, 0, 0, 0
    ),
    pos + 30, 0, 0, 0, 0
  );

fn seed_valid(s:ints) -> ints =
  ints_set(fix_cksum(seed_entry_raw(s, 0), 0), 34, 0);

fn seed_two(s:ints) -> ints =
  ints_set(
    fix_cksum(
      seed_entry_raw(
        fix_cksum(seed_entry_raw(s, 0), 0),
        34
      ),
      34
    ),
    68, 0
  );

fn __l_rec_upd(s:ints, id:int, ok:int, got:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, ok),
            7937, ints_get(s, 7937, 0) + 1
          ),
          7938, ints_get(s, 7938, 0) + ok
        ),
        7939, ints_get(s, 7939, 0) + (1 - ok)
      ),
      7940, id
    ),
    7941, got
  );

fn rec_case(s:ints, id:int, got:int, exp:int) -> ints =
  __l_rec_upd(s, id, (got == exp) ? 1 : 0, got);

fn __l_run_one(s:ints, id:int, buf_len:int, exp:int) -> ints =
  rec_case(s, id, validate_lha(s, buf_len), exp);

// Batch 1: valid baseline, EOF-only, truncation, trailing garbage, bad checksum (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 35, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(s, 0, 0), 1, 1, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_valid(s), 2, 0, 0);
fn t03(s:ints) -> ints = __l_run_one(seed_valid(s), 3, 21, 0);
fn t04(s:ints) -> ints = __l_run_one(seed_valid(s), 4, 34, 0);
fn t05(s:ints) -> ints = __l_run_one(seed_valid(s), 5, 36, 0);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 34, 1), 6, 35, 0);
fn t07(s:ints) -> ints = __l_run_one(__l_bump_ck(seed_valid(s), 1), 7, 35, 0);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 21), 8, 35, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 65), 9, 70, 0);

// Batch 2: method ID allowlist (-lh0-,-lh1-,-lh4-,-lh5-,-lh6-,-lh7-,-lhd-) & rejects (tests 10..19)
fn t10(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 48), 0), 10, 35, 1);
fn t11(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 49), 0), 11, 35, 1);
fn t12(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 52), 0), 12, 35, 1);
fn t13(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 54), 0), 13, 35, 1);
fn t14(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 55), 0), 14, 35, 1);
fn t15(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 100), 0), 15, 35, 1);
fn t16(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 50), 0), 16, 35, 0);
fn t17(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 5, 56), 0), 17, 35, 0);
fn t18(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 2, 43), 0), 18, 35, 0);
fn t19(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 6, 43), 0), 19, 35, 0);

// Batch 3: header level 0/1 allowlist & rejects (tests 20..24)
fn t20(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 20, 1), 0), 20, 35, 1);
fn t21(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 20, 2), 0), 21, 35, 0);
fn t22(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 20, 3), 0), 22, 35, 0);
fn t23(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 20, 255), 0), 23, 35, 0);
fn t24(s:ints) -> ints = __l_run_one(seed_valid(s), 24, 30, 0);

// Batch 4: comp_size & orig_size anti-bomb & bit-31 overflow (tests 25..31)
fn t25(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 7, 1, 0, 1, 0), 0), 25, 65570, 0);
fn t26(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 7, 0, 0, 0, 128), 0), 26, 35, 0);
fn t27(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 11, 1, 0, 4, 0), 0), 27, 35, 0);
fn t28(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 11, 0, 0, 0, 128), 0), 28, 35, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(fix_cksum(set4(seed_valid(s), 7, 0, 0, 0, 0), 0), 30, 0), 29, 31, 1);
fn t30(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 11, 0, 0, 4, 0), 0), 30, 35, 1);
fn t31(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 7, 5, 0, 0, 0), 0), 31, 35, 0);

// Batch 5: filename path-traversal & ASCII guards (tests 32..42)
fn t32(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 21, 0), 0), 32, 35, 0);
fn t33(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 21, 7), 0), 33, 35, 0);
fn t34(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 21, 17), 0), 34, 35, 0);
fn t35(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 22, 47), 0), 35, 35, 0);
fn t36(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 22, 92), 0), 36, 35, 0);
fn t37(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 22, 46, 46, 47, 97), 0), 37, 35, 0);
fn t38(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 22, 97, 47, 46, 46), 0), 38, 35, 0);
fn t39(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 23, 10), 0), 39, 35, 0);
fn t40(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 24, 127), 0), 40, 35, 0);
fn t41(s:ints) -> ints = __l_run_one(fix_cksum(ints_set(seed_valid(s), 24, 31), 0), 41, 35, 0);
fn t42(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_valid(s), 22, 97, 47, 98, 46), 0), 42, 35, 1);

// Batch 6: multi-entry archive stream walk & bad second entry (tests 43..47)
fn t43(s:ints) -> ints = __l_run_one(seed_two(s), 43, 69, 1);
fn t44(s:ints) -> ints = __l_run_one(seed_two(s), 44, 68, 0);
fn t45(s:ints) -> ints = __l_run_one(seed_two(s), 45, 70, 0);
fn t46(s:ints) -> ints = __l_run_one(__l_bump_ck(seed_two(s), 35), 46, 69, 0);
fn t47(s:ints) -> ints = __l_run_one(fix_cksum(set4(seed_two(s), 56, 46, 46, 47, 98), 34), 47, 69, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(s))))))))));
fn run_b3(s:ints) -> ints = t24(t23(t22(t21(t20(s)))));
fn run_b4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(s)))))));
fn run_b5(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(s)))))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(t43(s)))));

// Summary tag: magic_tag = 0x4C484135 ("LHA5" = 1279803701), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1279803701
    ),
    7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0
  );

fn init_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 7936, 0),
        7937, 0
      ),
      7938, 0
    ),
    7939, 0
  );

fn main(s:ints) -> ints =
  finalize_summary(
    run_b6(
      run_b5(
        run_b4(
          run_b3(
            run_b2(
              run_b1(
                init_summary(s)
              )
            )
          )
        )
      )
    )
  );
