// SMPTE ST 377-1 MXF KLV packet stream & Header Partition Pack strict Pure-GS zero-libc gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..1023]    working MXF KLV buffer
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off) >= 0) && (b_at(s, off) < 128)) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (b_at(s, off) * 16777216) +
  (b_at(s, off + 1) * 65536) +
  (b_at(s, off + 2) * 256) +
  b_at(s, off + 3);

fn be64_zero(s:ints, off:int) -> int =
  ((b_at(s, off) == 0) && (b_at(s, off + 1) == 0) &&
   (b_at(s, off + 2) == 0) && (b_at(s, off + 3) == 0) &&
   (b_at(s, off + 4) == 0) && (b_at(s, off + 5) == 0) &&
   (b_at(s, off + 6) == 0) && (b_at(s, off + 7) == 0)) ? 1 : 0;

fn be64_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off) == 0) && (b_at(s, off + 1) == 0) &&
   (b_at(s, off + 2) == 0) && (b_at(s, off + 3) == 0) &&
   (b_at(s, off + 4) >= 0) && (b_at(s, off + 4) < 128)) ? 1 : 0;

// SMPTE Universal Label prefix: 06 0E 2B 34
fn check_ul_prefix(s:ints, off:int) -> int =
  ((b_at(s, off) == 6) && (b_at(s, off + 1) == 14) &&
   (b_at(s, off + 2) == 43) && (b_at(s, off + 3) == 52)) ? 1 : 0;

// Header Partition Pack key: 06 0E 2B 34 02 05 01 01 0D 01 02 01 01 02 [01..04] 00
fn check_hdr_part_key(s:ints, off:int) -> int =
  ((check_ul_prefix(s, off) == 1) &&
   (b_at(s, off + 4) == 2) && (b_at(s, off + 5) == 5) &&
   (b_at(s, off + 6) == 1) && (b_at(s, off + 7) == 1) &&
   (b_at(s, off + 8) == 13) && (b_at(s, off + 9) == 1) &&
   (b_at(s, off + 10) == 2) && (b_at(s, off + 11) == 1) &&
   (b_at(s, off + 12) == 1) && (b_at(s, off + 13) == 2) &&
   (b_at(s, off + 14) >= 1) && (b_at(s, off + 14) <= 4) &&
   (b_at(s, off + 15) == 0)) ? 1 : 0;

// Strict BER length decoder (returns -1 on invalid/indefinite/oversized/truncated/overflow)
fn ber_hdr_len(s:ints, pos:int, buf_len:int) -> int =
  (pos >= buf_len) ? -1 :
  ((b_at(s, pos) < 128) ? 1 :
   (((b_at(s, pos) >= 129) && (b_at(s, pos) <= 132)) ?
     (((pos + 1 + (b_at(s, pos) - 128)) <= buf_len) ? (1 + (b_at(s, pos) - 128)) : -1) :
     -1));

fn ber_val_len_raw(s:ints, pos:int, b0:int) -> int =
  (b0 < 128) ? b0 :
  ((b0 == 129) ? b_at(s, pos + 1) :
  ((b0 == 130) ? be16(s, pos + 1) :
  ((b0 == 131) ? ((b_at(s, pos + 1) * 65536) + be16(s, pos + 2)) :
   ((be32_hi_ok(s, pos + 1) == 1) ? be32_pos(s, pos + 1) : -1))));

fn ber_val_len(s:ints, pos:int, buf_len:int) -> int =
  (ber_hdr_len(s, pos, buf_len) < 0) ? -1 :
  ber_val_len_raw(s, pos, b_at(s, pos));

fn check_minor_ver(m:int) -> int =
  (m == 2) ? 1 : ((m == 3) ? 1 : 0);

fn check_ec_item_len(ecnt:int, elen:int) -> int =
  (ecnt == 0) ? ((elen == 0) ? 1 : ((elen == 16) ? 1 : 0)) :
  ((elen == 16) ? 1 : 0);

// Validate Partition Pack payload at voff with length vlen
fn check_part_pack_fields(s:ints, voff:int, vlen:int, kag:int, ecnt:int, elen:int) -> int =
  (vlen < 88) ? 0 :
  ((be16(s, voff) != 1) ? 0 :
  ((check_minor_ver(be16(s, voff + 2)) == 0) ? 0 :
  ((kag < 0) ? 0 :
  ((kag > 65536) ? 0 :
  ((be64_zero(s, voff + 8) == 0) ? 0 :
  ((be64_hi_ok(s, voff + 24) == 0) ? 0 :
  ((check_ul_prefix(s, voff + 64) == 0) ? 0 :
  ((ecnt < 0) ? 0 :
  ((ecnt > 32) ? 0 :
  ((check_ec_item_len(ecnt, elen) == 0) ? 0 :
   ((vlen >= (88 + (ecnt * 16))) ? 1 : 0)))))))))));

fn check_part_pack(s:ints, voff:int, vlen:int) -> int =
  (vlen < 88) ? 0 :
  ((be32_hi_ok(s, voff + 4) == 0) ? 0 :
  ((be32_hi_ok(s, voff + 80) == 0) ? 0 :
  ((be32_hi_ok(s, voff + 84) == 0) ? 0 :
   check_part_pack_fields(
     s, voff, vlen,
     be32_pos(s, voff + 4),
     be32_pos(s, voff + 80),
     be32_pos(s, voff + 84)
   ))));

// Return next packet offset after valid KLV packet at pos, or -1 on error
fn klv_next_inner(s:ints, pos:int, buf_len:int, bh:int, vl:int) -> int =
  ((bh < 0) || (vl < 0)) ? -1 :
  ((vl <= (buf_len - (pos + 16 + bh))) ? (pos + 16 + bh + vl) : -1);

fn klv_next(s:ints, pos:int, buf_len:int) -> int =
  (pos == buf_len) ? pos :
  (((pos + 17) > buf_len) ? -1 :
  ((check_ul_prefix(s, pos) == 0) ? -1 :
   klv_next_inner(
     s, pos, buf_len,
     ber_hdr_len(s, pos + 16, buf_len),
     ber_val_len(s, pos + 16, buf_len)
   )));

fn klv_step(s:ints, pos:int, buf_len:int) -> int =
  (pos < 0) ? -1 : klv_next(s, pos, buf_len);

// Walk up to 15 additional KLV packets after the Header Partition Pack (total cap <= 16)
fn walk_klv_15(s:ints, p0:int, buf_len:int) -> int =
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s,
  klv_step(s, p0, buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len);

fn validate_mxf_after_hdr(s:ints, buf_len:int, bh:int, vl:int) -> int =
  ((bh < 0) || (vl < 0)) ? 0 :
  ((vl > (buf_len - (16 + bh))) ? 0 :
  ((check_part_pack(s, 16 + bh, vl) == 0) ? 0 :
   ((walk_klv_15(s, 16 + bh + vl, buf_len) == buf_len) ? 1 : 0)));

fn validate_mxf_klv(s:ints, buf_len:int) -> int =
  (buf_len < 17) ? 0 :
  ((check_hdr_part_key(s, 0) == 0) ? 0 :
   validate_mxf_after_hdr(
     s, buf_len,
     ber_hdr_len(s, 16, buf_len),
     ber_val_len(s, 16, buf_len)
   ));

fn set_be32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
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

fn set_be16(s:ints, off:int, b0:int, b1:int) -> ints =
  ints_set(ints_set(s, off, b0), off + 1, b1);

fn set_ul_prefix(s:ints, off:int) -> ints =
  set_be32(s, off, 6, 14, 43, 52);

fn set_hdr_part_key(s:ints) -> ints =
  set_be32(
    set_be32(
      set_be32(
        set_ul_prefix(s, 0),
        4, 2, 5, 1, 1
      ),
      8, 13, 1, 2, 1
    ),
    12, 1, 2, 4, 0
  );

fn clear_part_zeros(s:ints) -> ints =
  set_be32(
    set_be32(
      set_be32(
        set_be32(
          set_be32(
            set_be32(s, 21, 0, 0, 0, 0),
            25, 0, 0, 0, 0
          ),
          29, 0, 0, 0, 0
        ),
        41, 0, 0, 0, 0
      ),
      45, 0, 0, 0, 0
    ),
    97, 0, 0, 0, 0
  );

fn seed_valid_hdr(s:ints) -> ints =
  set_be32(
    set_ul_prefix(
      set_be16(
        set_be16(
          ints_set(clear_part_zeros(set_hdr_part_key(s)), 16, 88),
          17, 0, 1
        ),
        19, 0, 3
      ),
      81
    ),
    101, 0, 0, 0, 16
  );

fn add_empty_klv(s:ints, off:int) -> ints =
  ints_set(
    set_be32(
      set_be32(
        set_be32(set_ul_prefix(s, off), off + 4, 0, 0, 0, 0),
        off + 8, 0, 0, 0, 0
      ),
      off + 12, 0, 0, 0, 0
    ),
    off + 16, 0
  );

fn add_15_klvs(s:ints) -> ints =
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(
  add_empty_klv(s, 105),
  122), 139), 156), 173), 190),
  207), 224), 241), 258), 275),
  292), 309), 326), 343);

fn seed_ec1(s:ints) -> ints =
  set_be32(
    ints_set(seed_valid_hdr(s), 16, 104),
    97, 0, 0, 0, 1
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
  rec_case(s, id, validate_mxf_klv(s, buf_len), exp);

// Batch 1: valid baselines, key variants, truncation & trailing garbage (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid_hdr(s), 0, 105, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 14, 1), 1, 105, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 14, 2), 2, 105, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 14, 3), 3, 105, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 14, 0), 4, 105, 0);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 14, 5), 5, 105, 0);
fn t06(s:ints) -> ints = __l_run_one(seed_valid_hdr(s), 6, 16, 0);
fn t07(s:ints) -> ints = __l_run_one(seed_valid_hdr(s), 7, 104, 0);
fn t08(s:ints) -> ints = __l_run_one(seed_valid_hdr(s), 8, 106, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 0, 7), 9, 105, 0);

// Batch 2: BER length forms (short, 0x80 indefinite, 0x81, 0x84, 0x85 oversized) (tests 10..17)
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 16, 128), 10, 105, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 16, 133), 11, 105, 0);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 16, 87), 12, 104, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 16, 127), 13, 144, 1);
fn t14(s:ints) -> ints = __l_run_one(set_be16(add_empty_klv(seed_valid_hdr(s), 105), 121, 129, 0), 14, 123, 1);
fn t15(s:ints) -> ints = __l_run_one(set_be16(add_empty_klv(seed_valid_hdr(s), 105), 121, 130, 0), 15, 124, 1);
fn t16(s:ints) -> ints = __l_run_one(ints_set(add_empty_klv(seed_valid_hdr(s), 105), 121, 128), 16, 122, 0);
fn t17(s:ints) -> ints = __l_run_one(set_be32(add_empty_klv(seed_valid_hdr(s), 105), 121, 132, 128, 0, 0), 17, 126, 0);

// Batch 3: MajorVersion, MinorVersion, KAGSize bounds (tests 18..25)
fn t18(s:ints) -> ints = __l_run_one(set_be16(seed_valid_hdr(s), 17, 0, 2), 18, 105, 0);
fn t19(s:ints) -> ints = __l_run_one(set_be16(seed_valid_hdr(s), 17, 0, 0), 19, 105, 0);
fn t20(s:ints) -> ints = __l_run_one(set_be16(seed_valid_hdr(s), 19, 0, 2), 20, 105, 1);
fn t21(s:ints) -> ints = __l_run_one(set_be16(seed_valid_hdr(s), 19, 0, 1), 21, 105, 0);
fn t22(s:ints) -> ints = __l_run_one(set_be16(seed_valid_hdr(s), 19, 0, 4), 22, 105, 0);
fn t23(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 21, 0, 1, 0, 0), 23, 105, 1);
fn t24(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 21, 0, 1, 0, 1), 24, 105, 0);
fn t25(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 21, 128, 0, 0, 0), 25, 105, 0);

// Batch 4: ThisPartition == 0, FooterPartition high32/bit-31, OperationalPattern UL (tests 26..33)
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 32, 1), 26, 105, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 25, 1), 27, 105, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 44, 1), 28, 105, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 45, 128), 29, 105, 0);
fn t30(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 45, 0, 0, 1, 0), 30, 105, 1);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 81, 0), 31, 105, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 84, 53), 32, 105, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_valid_hdr(s), 15, 1), 33, 105, 0);

// Batch 5: EssenceContainers count, item length, anti-bomb & overflow (tests 34..41)
fn t34(s:ints) -> ints = __l_run_one(seed_ec1(s), 34, 121, 1);
fn t35(s:ints) -> ints = __l_run_one(seed_ec1(s), 35, 120, 0);
fn t36(s:ints) -> ints = __l_run_one(set_be32(seed_ec1(s), 101, 0, 0, 0, 15), 36, 121, 0);
fn t37(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 101, 0, 0, 0, 0), 37, 105, 1);
fn t38(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 101, 0, 0, 0, 8), 38, 105, 0);
fn t39(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 97, 0, 0, 0, 33), 39, 105, 0);
fn t40(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 97, 128, 0, 0, 0), 40, 105, 0);
fn t41(s:ints) -> ints = __l_run_one(set_be32(seed_valid_hdr(s), 101, 128, 0, 0, 0), 41, 105, 0);

// Batch 6: multi-KLV stream walking, packet cap (16 max), bad trailing UL (tests 42..47)
fn t42(s:ints) -> ints = __l_run_one(add_empty_klv(seed_valid_hdr(s), 105), 42, 122, 1);
fn t43(s:ints) -> ints = __l_run_one(add_empty_klv(seed_valid_hdr(s), 105), 43, 121, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(add_empty_klv(seed_valid_hdr(s), 105), 105, 7), 44, 122, 0);
fn t45(s:ints) -> ints = __l_run_one(add_15_klvs(seed_valid_hdr(s)), 45, 360, 1);
fn t46(s:ints) -> ints = __l_run_one(add_empty_klv(add_15_klvs(seed_valid_hdr(s)), 360), 46, 377, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(add_empty_klv(seed_valid_hdr(s), 105), 121, 5), 47, 127, 1);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(s))))))));
fn run_b3(s:ints) -> ints = t25(t24(t23(t22(t21(t20(t19(t18(s))))))));
fn run_b4(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(s))))))));
fn run_b5(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(s))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(t43(t42(s))))));

// Summary tag: magic_tag = 0x4D584631 ("MXF1" = 1297630769), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1297630769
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
