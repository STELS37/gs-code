// TRS-80 (.cas) Cassette Tape Image Sync Leader & System/BASIC Framing Verifier
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Stream layout (buf_len <= 512):
//   Leader: 1..256 bytes of 0x00
//   Sync:   exact 0xA5 (165)
//   Format A (System tape):
//     Header: 0x55 (85) + 6-byte printable ASCII filename (32..126)
//     Blocks (bounded walk up to 16):
//       0x3C (60) + len (0 encodes 256) + LE16 load_addr + payload[len] + cksum_mod256
//         where cksum = (load_lo + load_hi + sum(payload)) % 256
//       0x78 (120) + LE16 entry_addr (must end exactly at buf_len)
//   Format B (Level II BASIC):
//     Header: 0xD3 0xD3 0xD3 (211,211,211) + 1-byte printable ASCII filename (32..126)
//     Body:   0 or more bytes
//     End:    exact 0x00 0x00 terminator at buf_len-2..buf_len-1
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working CAS tape buffer
//   [7900..7903] walker scratch (ok, pos, done, leader_done)
//   [7910..7912] checksum scratch (pos, rem, acc)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn ascii_ok(b:int) -> int = in_range(b, 32, 126);

fn fname6_ok(s:ints, off:int) -> int =
  ((ascii_ok(b_at(s, off)) == 1) &&
   (ascii_ok(b_at(s, off + 1)) == 1) &&
   (ascii_ok(b_at(s, off + 2)) == 1) &&
   (ascii_ok(b_at(s, off + 3)) == 1) &&
   (ascii_ok(b_at(s, off + 4)) == 1) &&
   (ascii_ok(b_at(s, off + 5)) == 1)) ? 1 : 0;

// Bounded additive checksum mod 256 over [start, start + cnt)
fn __l_cs_set(s:ints, pos:int, rem:int, acc:int) -> ints =
  ints_set(ints_set(ints_set(s, 7910, pos), 7911, rem), 7912, acc);

fn __l_cs_step_eval(s:ints, pos:int, rem:int, acc:int) -> ints =
  (rem <= 0) ? s :
  __l_cs_set(s, pos + 1, rem - 1, (acc + b_at(s, pos)) % 256);

fn __l_cs_step(s:ints) -> ints =
  __l_cs_step_eval(s, ints_get(s, 7910, 0), ints_get(s, 7911, 0), ints_get(s, 7912, 0));

fn __l_cs4(s:ints) -> ints = __l_cs_step(__l_cs_step(__l_cs_step(__l_cs_step(s))));
fn __l_cs16(s:ints) -> ints = __l_cs4(__l_cs4(__l_cs4(__l_cs4(s))));
fn __l_cs64(s:ints) -> ints = __l_cs16(__l_cs16(__l_cs16(__l_cs16(s))));
fn __l_cs256(s:ints) -> ints = __l_cs64(__l_cs64(__l_cs64(__l_cs64(s))));

// Leader scanner: scans 0x00 prefix up to 256 bytes, stops at first non-zero
fn __l_set_w(s:ints, ok:int, pos:int, done:int, ldone:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7900, ok), 7901, pos), 7902, done), 7903, ldone);

fn __l_fail_w(s:ints) -> ints = __l_set_w(s, 0, 0, 1, 1);

fn __l_ld_step_eval(s:ints, ok:int, pos:int, ldone:int, buf_len:int) -> ints =
  ((ok == 0) || (ldone == 1)) ? s :
  (pos >= buf_len) ? __l_fail_w(s) :
  (b_at(s, pos) == 0)
    ? ((pos < 256) ? __l_set_w(s, 1, pos + 1, 0, 0) : __l_fail_w(s))
    : ((pos >= 1) && (b_at(s, pos) == 165))
      ? __l_set_w(s, 1, pos + 1, 0, 1)
      : __l_fail_w(s);

fn __l_ld_step(s:ints, buf_len:int) -> ints =
  __l_ld_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7903, 0), buf_len);

fn __l_ld4(s:ints, bl:int) -> ints = __l_ld_step(__l_ld_step(__l_ld_step(__l_ld_step(s, bl), bl), bl), bl);
fn __l_ld16(s:ints, bl:int) -> ints = __l_ld4(__l_ld4(__l_ld4(__l_ld4(s, bl), bl), bl), bl);
fn __l_ld64(s:ints, bl:int) -> ints = __l_ld16(__l_ld16(__l_ld16(__l_ld16(s, bl), bl), bl), bl);
fn __l_ld256(s:ints, bl:int) -> ints = __l_ld64(__l_ld64(__l_ld64(__l_ld64(s, bl), bl), bl), bl);
fn __l_ld257(s:ints, bl:int) -> ints = __l_ld_step(__l_ld256(s, bl), bl);

// System tape block stepper (0x3C data block or 0x78 EOF block)
fn blk_dlen(s:ints, pos:int) -> int =
  (b_at(s, pos + 1) == 0) ? 256 : b_at(s, pos + 1);

fn __l_sys_data_after(s:ints, pos:int, dlen:int, buf_len:int) -> ints =
  (ints_get(s, 7912, 0) == b_at(s, pos + 4 + dlen))
    ? __l_set_w(s, 1, pos + 5 + dlen, 0, 1)
    : __l_fail_w(s);

fn __l_sys_data_cs(s:ints, pos:int, dlen:int, buf_len:int) -> ints =
  __l_sys_data_after(__l_cs256(__l_cs_set(s, pos + 2, dlen + 2, 0)), pos, dlen, buf_len);

fn __l_sys_data(s:ints, pos:int, dlen:int, buf_len:int) -> ints =
  ((pos + 5 + dlen) <= buf_len)
    ? __l_sys_data_cs(s, pos, dlen, buf_len)
    : __l_fail_w(s);

fn __l_sys_eof(s:ints, pos:int, buf_len:int) -> ints =
  ((pos + 3) == buf_len)
    ? __l_set_w(s, 1, buf_len, 1, 1)
    : __l_fail_w(s);

fn __l_sys_step_eval(s:ints, ok:int, pos:int, done:int, buf_len:int) -> ints =
  ((ok == 0) || (done == 1)) ? s :
  (pos >= buf_len) ? __l_fail_w(s) :
  (b_at(s, pos) == 60) ? __l_sys_data(s, pos, blk_dlen(s, pos), buf_len) :
  (b_at(s, pos) == 120) ? __l_sys_eof(s, pos, buf_len) :
  __l_fail_w(s);

fn __l_sys_step(s:ints, buf_len:int) -> ints =
  __l_sys_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7902, 0), buf_len);

fn __l_sys4(s:ints, bl:int) -> ints = __l_sys_step(__l_sys_step(__l_sys_step(__l_sys_step(s, bl), bl), bl), bl);
fn __l_sys8(s:ints, bl:int) -> ints = __l_sys4(__l_sys4(s, bl), bl);

// Dispatch System vs Level II BASIC after sync byte
fn __l_check_basic(s:ints, hpos:int, buf_len:int) -> ints =
  (((hpos + 6) <= buf_len) &&
   (b_at(s, hpos + 1) == 211) &&
   (b_at(s, hpos + 2) == 211) &&
   (ascii_ok(b_at(s, hpos + 3)) == 1) &&
   (b_at(s, buf_len - 2) == 0) &&
   (b_at(s, buf_len - 1) == 0))
    ? __l_set_w(s, 1, buf_len, 1, 1)
    : __l_fail_w(s);

fn __l_sys_finish(s:ints) -> ints =
  ((ints_get(s, 7900, 0) == 1) && (ints_get(s, 7902, 0) == 1))
    ? s
    : __l_fail_w(s);

fn __l_check_sys(s:ints, hpos:int, buf_len:int) -> ints =
  (((hpos + 7) <= buf_len) && (fname6_ok(s, hpos + 1) == 1))
    ? __l_sys_finish(__l_sys8(__l_set_w(s, 1, hpos + 7, 0, 1), buf_len))
    : __l_fail_w(s);

fn __l_after_leader_eval(s:ints, ok:int, hpos:int, ldone:int, buf_len:int) -> ints =
  ((ok == 0) || (ldone == 0) || (hpos >= buf_len)) ? __l_fail_w(s) :
  (b_at(s, hpos) == 85) ? __l_check_sys(s, hpos, buf_len) :
  (b_at(s, hpos) == 211) ? __l_check_basic(s, hpos, buf_len) :
  __l_fail_w(s);

fn __l_after_leader(s:ints, buf_len:int) -> ints =
  __l_after_leader_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7903, 0), buf_len);

fn __l_validate_cas(s:ints, buf_len:int) -> ints =
  ((buf_len >= 8) && (buf_len <= 512))
    ? __l_after_leader(__l_ld257(__l_set_w(s, 1, 0, 0, 0), buf_len), buf_len)
    : __l_fail_w(s);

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
  __l_record_res(s, id, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, want:int) -> ints =
  __l_run_after(__l_validate_cas(s, buf_len), id, want);

// Seed helpers
fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints, off:int) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, off), off+8), off+16), off+24);

fn __l_clr128(s:ints, off:int) -> ints =
  __l_clr32(__l_clr32(__l_clr32(__l_clr32(s, off), off+32), off+64), off+96);

fn __l_clr320(s:ints) -> ints =
  __l_clr128(__l_clr128(__l_clr32(__l_clr32(s, 256), 288), 128), 0);

// Valid System tape: 4 zero leader, 0xA5, 0x55, "TEST  ",
//   0x3C, len=2, load=0x5000 (0,80), data=(10,20), cksum=(0+80+10+20)%256=110,
//   0x78, entry=0x5000 (0,80) -> total = 22 bytes
fn __l_sys_hdr(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s,
      4, 165), 5, 85), 6, 84), 7, 69),
      8, 83), 9, 84), 10, 32), 11, 32);

fn __l_sys_blk1(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(s,
      12, 60), 13, 2), 14, 0), 15, 80),
      16, 10), 17, 20), 18, 110);

fn __l_sys_eof1(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 19, 120), 20, 0), 21, 80);

fn seed_sys(s:ints) -> ints =
  __l_sys_eof1(__l_sys_blk1(__l_sys_hdr(__l_clr320(s))));

// Valid System tape with 2 data blocks (29 bytes)
fn __l_sys2_blk2(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(s,
      19, 60), 20, 2), 21, 1), 22, 80),
      23, 5), 24, 6), 25, 92);

fn __l_sys2_eof(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 26, 120), 27, 0), 28, 80);

fn seed_sys2(s:ints) -> ints =
  __l_sys2_eof(__l_sys2_blk2(__l_sys_blk1(__l_sys_hdr(__l_clr320(s)))));

// Valid System tape with len=0 encoding 256 bytes (all zeros, cksum=0, total = 4+1+7+261+3 = 276)
fn __l_sys256_body(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(__l_sys_hdr(__l_clr320(s)), 12, 60),
    13, 0), 273, 120), 274, 0), 275, 80);

// Valid System tape with 1-byte leader (19 bytes)
fn __l_sys_ld1_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(__l_clr320(s),
      1, 165), 2, 85), 3, 65), 4, 66),
      5, 67), 6, 68), 7, 69), 8, 70);
fn seed_sys_ld1(s:ints) -> ints =
  ints_set(ints_set(ints_set(__l_sys_ld1_a(s), 9, 120), 10, 0), 11, 80);

// Valid Level II BASIC tape: 4 zero leader, 0xA5, 0xD3, 0xD3, 0xD3, 'P', body(1,2,3), 0x00, 0x00 (14 bytes)
fn __l_bas_hdr(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(__l_clr320(s), 4, 165), 5, 211), 6, 211), 7, 211), 8, 80);

fn seed_bas(s:ints) -> ints =
  ints_set(ints_set(ints_set(__l_bas_hdr(s), 9, 1), 10, 2), 11, 3);

// Valid minimal Level II BASIC (empty body, 11 bytes)
fn seed_bas_empty(s:ints) -> ints = __l_bas_hdr(s);

// Batch 1: valid System & BASIC streams (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_sys(s), 0, 22, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_sys2(s), 1, 29, 1);
fn t02(s:ints) -> ints = __l_run_one(__l_sys256_body(s), 2, 276, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_sys_ld1(s), 3, 12, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_bas(s), 4, 14, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_bas_empty(s), 5, 11, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 8, 32), 6, 14, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 8, 126), 7, 14, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 6, 48), 8, 22, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 11, 126), 9, 22, 1);
fn t10(s:ints) -> ints = __l_run_one(ints_set(ints_set(__l_clr320(s), 256, 165), 257, 211), 10, 263, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_sys(s), 16, 20), 18, 120), 11, 22, 1);

// Batch 2: leader, sync & header-type guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_sys(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_sys(s), 13, 7, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_sys(s), 14, 513, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 0, 165), 15, 22, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 0, 1), 16, 22, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 4, 164), 17, 22, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 4, 166), 18, 22, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 4, 0), 19, 22, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 5, 86), 20, 22, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 5, 0), 21, 22, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 5, 255), 22, 22, 0);
fn t23(s:ints) -> ints = __l_run_one(__l_clr320(s), 23, 270, 0);

// Batch 3: System filename, block ID, checksum & EOF guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 6, 31), 24, 22, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 6, 0), 25, 22, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 11, 127), 26, 22, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 11, 128), 27, 22, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 12, 61), 28, 22, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 12, 0), 29, 22, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 18, 111), 30, 22, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 16, 11), 31, 22, 0);
fn t32(s:ints) -> ints = __l_run_one(seed_sys(s), 32, 21, 0);
fn t33(s:ints) -> ints = __l_run_one(seed_sys(s), 33, 23, 0);
fn t34(s:ints) -> ints = __l_run_one(seed_sys(s), 34, 19, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_sys2(s), 25, 93), 35, 29, 0);

// Batch 4: 256-byte block tamper & Level II BASIC header/terminator guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(__l_sys256_body(s), 272, 1), 36, 276, 0);
fn t37(s:ints) -> ints = __l_run_one(__l_sys256_body(s), 37, 275, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 6, 210), 38, 14, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 7, 212), 39, 14, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 8, 31), 40, 14, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 8, 127), 41, 14, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 8, 255), 42, 14, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 12, 1), 43, 14, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_bas(s), 13, 1), 44, 14, 0);
fn t45(s:ints) -> ints = __l_run_one(seed_bas_empty(s), 45, 10, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 19, 121), 46, 22, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_sys(s), 1, 128), 47, 22, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x43415321 ("CAS!" = 1128354593), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1128354593), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
