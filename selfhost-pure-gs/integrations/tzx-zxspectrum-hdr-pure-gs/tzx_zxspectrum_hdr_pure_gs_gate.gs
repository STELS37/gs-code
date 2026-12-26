// ZX Spectrum (.tzx) Cassette Tape Image 10-Byte Header & Block Walker Verifier (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (10 bytes):
//   0..7:  ASCII signature "ZXTape!\x1a" (90,88,84,97,112,101,33,26)
//   8:     major version (== 1)
//   9:     minor version (<= 21, e.g. 1.20)
//
// Supported block IDs (flat bounded walk up to 64 blocks starting at offset 10):
//   0x10 (16): Standard Speed Data   (1 + 2 pause + 2 len + len)
//   0x11 (17): Turbo Speed Data      (1 + 12 timings + 1 used_bits[1..8] + 2 pause + 3 len_le24 + len)
//   0x20 (32): Pause / Stop Tape     (1 + 2 duration)
//   0x21 (33): Group Start           (1 + 1 name_len + name_len)
//   0x22 (34): Group End             (1)
//   0x30 (48): Text Description      (1 + 1 text_len + text_len)
//   0x32 (50): Archive Info          (1 + 2 block_len[>=1] + block_len)
//   Any other block ID -> reject (fail-closed).
//
// Anti-bomb & bounds:
//   buf_len in [10, 512]; header-only buf_len == 10 is valid (0 blocks).
//   Every block must have next_off > off and next_off <= buf_len.
//   Walk finishes valid iff ok == 1 && off == buf_len after bounded steps.
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working TZX buffer
//   [7900..7902] walker scratch (pos, ok, blocks_seen)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256);

fn le24(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256) + (b_at(s, off + 2) * 65536);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

// Exact 8-byte signature "ZXTape!\x1a"
fn check_magic(s:ints) -> int =
  ((b_at(s, 0) == 90) &&
   (b_at(s, 1) == 88) &&
   (b_at(s, 2) == 84) &&
   (b_at(s, 3) == 97) &&
   (b_at(s, 4) == 112) &&
   (b_at(s, 5) == 101) &&
   (b_at(s, 6) == 33) &&
   (b_at(s, 7) == 26)) ? 1 : 0;

fn check_hdr(s:ints, buf_len:int) -> int =
  ((buf_len >= 10) &&
   (buf_len <= 512) &&
   (check_magic(s) == 1) &&
   (b_at(s, 8) == 1) &&
   (b_at(s, 9) >= 0) &&
   (b_at(s, 9) <= 21)) ? 1 : 0;

// Walker state helpers (single-use linear s:ints)
fn __l_set_w(s:ints, pos:int, ok:int, cnt:int) -> ints =
  ints_set(ints_set(ints_set(s, 7900, pos), 7901, ok), 7902, cnt);

fn __l_fail_w(s:ints) -> ints =
  ints_set(s, 7901, 0);

fn __l_apply_next(s:ints, pos:int, nxt:int, cnt:int, buf_len:int) -> ints =
  ((nxt > pos) && (nxt <= buf_len) && (cnt < 64))
    ? __l_set_w(s, nxt, 1, cnt + 1)
    : __l_fail_w(s);

// Per-block next-offset validators (return -1 on invalid/truncated/overflow)
fn block_10_next(s:ints, pos:int, buf_len:int) -> int =
  ((pos + 5) <= buf_len)
    ? (pos + 5 + le16(s, pos + 3))
    : (0 - 1);

fn block_11_next(s:ints, pos:int, buf_len:int) -> int =
  (((pos + 19) <= buf_len) && (in_range(b_at(s, pos + 13), 1, 8) == 1))
    ? (pos + 19 + le24(s, pos + 16))
    : (0 - 1);

fn block_20_next(s:ints, pos:int, buf_len:int) -> int =
  ((pos + 3) <= buf_len) ? (pos + 3) : (0 - 1);

fn block_21_30_next(s:ints, pos:int, buf_len:int) -> int =
  ((pos + 2) <= buf_len)
    ? (pos + 2 + b_at(s, pos + 1))
    : (0 - 1);

fn block_22_next(s:ints, pos:int, buf_len:int) -> int =
  ((pos + 1) <= buf_len) ? (pos + 1) : (0 - 1);

fn block_32_next(s:ints, pos:int, buf_len:int) -> int =
  (((pos + 3) <= buf_len) && (le16(s, pos + 1) >= 1))
    ? (pos + 3 + le16(s, pos + 1))
    : (0 - 1);

fn __l_do_10(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_10_next(s, pos, buf_len), cnt, buf_len);

fn __l_do_11(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_11_next(s, pos, buf_len), cnt, buf_len);

fn __l_do_20(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_20_next(s, pos, buf_len), cnt, buf_len);

fn __l_do_21_30(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_21_30_next(s, pos, buf_len), cnt, buf_len);

fn __l_do_22(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_22_next(s, pos, buf_len), cnt, buf_len);

fn __l_do_32(s:ints, pos:int, cnt:int, buf_len:int) -> ints =
  __l_apply_next(s, pos, block_32_next(s, pos, buf_len), cnt, buf_len);

fn __l_step_bid(s:ints, bid:int, pos:int, cnt:int, buf_len:int) -> ints =
  (bid == 16) ? __l_do_10(s, pos, cnt, buf_len) :
  (bid == 17) ? __l_do_11(s, pos, cnt, buf_len) :
  (bid == 32) ? __l_do_20(s, pos, cnt, buf_len) :
  (bid == 33) ? __l_do_21_30(s, pos, cnt, buf_len) :
  (bid == 34) ? __l_do_22(s, pos, cnt, buf_len) :
  (bid == 48) ? __l_do_21_30(s, pos, cnt, buf_len) :
  (bid == 50) ? __l_do_32(s, pos, cnt, buf_len) :
  __l_fail_w(s);

fn __l_step_eval(s:ints, pos:int, ok:int, cnt:int, buf_len:int) -> ints =
  (ok == 0) ? s :
  (pos == buf_len) ? s :
  ((pos < 10) || (pos > buf_len)) ? __l_fail_w(s) :
  __l_step_bid(s, b_at(s, pos), pos, cnt, buf_len);

fn __l_step(s:ints, buf_len:int) -> ints =
  __l_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7902, 0), buf_len);

fn __l_step4(s:ints, buf_len:int) -> ints =
  __l_step(__l_step(__l_step(__l_step(s, buf_len), buf_len), buf_len), buf_len);

fn __l_step16(s:ints, buf_len:int) -> ints =
  __l_step4(__l_step4(__l_step4(__l_step4(s, buf_len), buf_len), buf_len), buf_len);

fn __l_walk_64(s:ints, buf_len:int) -> ints =
  __l_step16(__l_step16(__l_step16(__l_step16(s, buf_len), buf_len), buf_len), buf_len);

fn __l_finish_eval(s:ints, buf_len:int) -> ints =
  ((ints_get(s, 7901, 0) == 1) && (ints_get(s, 7900, 0) == buf_len))
    ? s
    : __l_fail_w(s);

fn __l_validate_tzx_state(s:ints, buf_len:int) -> ints =
  (check_hdr(s, buf_len) == 1)
    ? __l_finish_eval(__l_walk_64(__l_set_w(s, 10, 1, 0), buf_len), buf_len)
    : __l_set_w(s, 0, 0, 0);

// Summary recording helpers (strict single-use linear threading)
fn __l_rec_pass(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 1),
            7937, tot + 1),
          7938, pas + 1),
        7939, fai),
      7940, id),
    7941, 1);

fn __l_rec_fail(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 0),
            7937, tot + 1),
          7938, pas),
        7939, fai + 1),
      7940, id),
    7941, 0);

fn __l_record_res(s:ints, id:int, ok:int) -> ints =
  (ok == 1)
    ? __l_rec_pass(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0))
    : __l_rec_fail(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0));

fn __l_run_after(s:ints, id:int, want:int) -> ints =
  __l_record_res(s, id, (ints_get(s, 7901, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, want:int) -> ints =
  __l_run_after(__l_validate_tzx_state(s, buf_len), id, want);

// Seed helpers (minimal linear writes)
fn __l_put_u16_le(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn __l_put_u24_le(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(s, off, v % 256),
      off + 1, (v / 256) % 256),
    off + 2, (v / 65536) % 256);

fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints, off:int) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, off), off+8), off+16), off+24);

fn __l_clr64(s:ints, off:int) -> ints =
  __l_clr32(__l_clr32(s, off), off + 32);

fn seed_hdr(s:ints, major:int, minor:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(
                    ints_set(__l_clr64(s, 0), 0, 90),
                    1, 88),
                  2, 84),
                3, 97),
              4, 112),
            5, 101),
          6, 33),
        7, 26),
      8, major),
    9, minor);

fn seed_valid(s:ints) -> ints = seed_hdr(s, 1, 20);

// Block writers at offset off
fn add_b10(s:ints, off:int, pause:int, dlen:int) -> ints =
  __l_put_u16_le(__l_put_u16_le(ints_set(s, off, 16), off + 1, pause), off + 3, dlen);

fn add_b11(s:ints, off:int, used_bits:int, pause:int, dlen:int) -> ints =
  __l_put_u24_le(
    __l_put_u16_le(
      ints_set(ints_set(s, off, 17), off + 13, used_bits),
      off + 14, pause),
    off + 16, dlen);

fn add_b20(s:ints, off:int, dur:int) -> ints =
  __l_put_u16_le(ints_set(s, off, 32), off + 1, dur);

fn add_b21(s:ints, off:int, nlen:int) -> ints =
  ints_set(ints_set(s, off, 33), off + 1, nlen);

fn add_b22(s:ints, off:int) -> ints =
  ints_set(s, off, 34);

fn add_b30(s:ints, off:int, tlen:int) -> ints =
  ints_set(ints_set(s, off, 48), off + 1, tlen);

fn add_b32(s:ints, off:int, blen:int) -> ints =
  __l_put_u16_le(ints_set(s, off, 50), off + 1, blen);

// Multi-block chain seeds (flat single-use helpers)
fn __l_c1a(s:ints) -> ints = add_b21(seed_valid(s), 10, 3);
fn __l_c1b(s:ints) -> ints = add_b10(__l_c1a(s), 15, 100, 2);
fn seed_chain1(s:ints) -> ints = add_b22(__l_c1b(s), 22);

fn __l_c2a(s:ints) -> ints = add_b30(seed_valid(s), 10, 4);
fn __l_c2b(s:ints) -> ints = add_b32(__l_c2a(s), 16, 2);
fn seed_chain2(s:ints) -> ints = add_b20(__l_c2b(s), 21, 50);

// Batch 1: header signature, version & buffer length guards (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 10, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_hdr(s, 1, 0), 1, 10, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_hdr(s, 1, 21), 2, 10, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_valid(s), 3, 9, 0);
fn t04(s:ints) -> ints = __l_run_one(seed_valid(s), 4, 0, 0);
fn t05(s:ints) -> ints = __l_run_one(seed_valid(s), 5, 513, 0);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 89), 6, 10, 0);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 34), 7, 10, 0);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 27), 8, 10, 0);
fn t09(s:ints) -> ints = __l_run_one(seed_hdr(s, 0, 20), 9, 10, 0);
fn t10(s:ints) -> ints = __l_run_one(seed_hdr(s, 2, 20), 10, 10, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_hdr(s, 1, 22), 11, 10, 0);

// Batch 2: single valid blocks & multi-block chains (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(add_b10(seed_valid(s), 10, 1000, 4), 12, 19, 1);
fn t13(s:ints) -> ints = __l_run_one(add_b10(seed_valid(s), 10, 0, 0), 13, 15, 1);
fn t14(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 8, 500, 5), 14, 34, 1);
fn t15(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 1, 0, 0), 15, 29, 1);
fn t16(s:ints) -> ints = __l_run_one(add_b20(seed_valid(s), 10, 0), 16, 13, 1);
fn t17(s:ints) -> ints = __l_run_one(add_b20(seed_valid(s), 10, 2000), 17, 13, 1);
fn t18(s:ints) -> ints = __l_run_one(add_b21(seed_valid(s), 10, 4), 18, 16, 1);
fn t19(s:ints) -> ints = __l_run_one(add_b22(seed_valid(s), 10), 19, 11, 1);
fn t20(s:ints) -> ints = __l_run_one(add_b30(seed_valid(s), 10, 6), 20, 18, 1);
fn t21(s:ints) -> ints = __l_run_one(add_b32(seed_valid(s), 10, 3), 21, 16, 1);
fn t22(s:ints) -> ints = __l_run_one(seed_chain1(s), 22, 23, 1);
fn t23(s:ints) -> ints = __l_run_one(seed_chain2(s), 23, 24, 1);

// Batch 3: truncation, length overflow & invalid field guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(add_b10(seed_valid(s), 10, 0, 4), 24, 14, 0);
fn t25(s:ints) -> ints = __l_run_one(add_b10(seed_valid(s), 10, 0, 4), 25, 18, 0);
fn t26(s:ints) -> ints = __l_run_one(add_b10(seed_valid(s), 10, 0, 4), 26, 20, 0);
fn t27(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 8, 0, 5), 27, 28, 0);
fn t28(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 8, 0, 5), 28, 33, 0);
fn t29(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 0, 0, 5), 29, 34, 0);
fn t30(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 9, 0, 5), 30, 34, 0);
fn t31(s:ints) -> ints = __l_run_one(add_b11(seed_valid(s), 10, 8, 0, 100000), 31, 34, 0);
fn t32(s:ints) -> ints = __l_run_one(add_b20(seed_valid(s), 10, 100), 32, 12, 0);
fn t33(s:ints) -> ints = __l_run_one(add_b21(seed_valid(s), 10, 4), 33, 11, 0);
fn t34(s:ints) -> ints = __l_run_one(add_b21(seed_valid(s), 10, 4), 34, 15, 0);
fn t35(s:ints) -> ints = __l_run_one(add_b30(seed_valid(s), 10, 6), 35, 17, 0);

// Batch 4: archive info, unknown block ID, bit-31/negative & multi-block faults (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(add_b32(seed_valid(s), 10, 0), 36, 13, 0);
fn t37(s:ints) -> ints = __l_run_one(add_b32(seed_valid(s), 10, 3), 37, 12, 0);
fn t38(s:ints) -> ints = __l_run_one(add_b32(seed_valid(s), 10, 3), 38, 15, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 10, 18), 39, 15, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 10, 255), 40, 15, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 10, 0), 41, 15, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 10, 51), 42, 15, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(add_b20(seed_valid(s), 10, 10), 13, 99), 43, 16, 0);
fn t44(s:ints) -> ints = __l_run_one(add_b10(add_b22(seed_valid(s), 10), 11, 0, 10), 44, 20, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 128), 45, 10, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 128), 46, 10, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 9, 128), 47, 10, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x545A5821 ("TZX!" = 1415206945), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1415206945), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
