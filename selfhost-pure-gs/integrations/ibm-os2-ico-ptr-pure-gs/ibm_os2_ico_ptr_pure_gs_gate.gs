// IBM OS/2 1.x/2.x Bitmap/Icon/Pointer ("BM"/"BA"/"CI"/"CP"/"IC"/"PT") Header Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Common prefix (14 bytes, 0x00..0x0D):
//   0x00..0x01  ASCII type: "BM", "BA", "CI", "CP", "IC", "PT"
//   0x02..0x05  LE32 cbSize (for "BA": must be 14; others: 26..buf_len)
//   0x06..0x09  for "BA": LE32 offNext (0 or 14..buf_len-1); others: LE16 xHotspot, LE16 yHotspot
//   0x0A..0x0D  for "BA": LE16 cxDisplay, LE16 cyDisplay; others: LE32 offBits (26..buf_len)
//
// DIB header at 0x0E (non-"BA"):
//   cbFix == 12 (OS/2 1.x): LE16 cx, LE16 cy (1..16384), LE16 cPlanes == 1, LE16 cBitCount in {1,4,8,24}
//   cbFix == 40 or 64 (OS/2 2.x): LE32 cx, LE32 cy (1..16384), LE16 cPlanes == 1, LE16 cBitCount in {1,4,8,24}
//
// Memory layout in s:ints (8192 ints):
//   [0..95]      working header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);
fn le16(s:ints, off:int) -> int = b_at(s, off) + (b_at(s, off + 1) * 256);
fn safe_u28(s:ints, off:int) -> int = (b_at(s, off + 3) <= 15) ? 1 : 0;

fn le32(s:ints, off:int) -> int =
  b_at(s, off) +
  (b_at(s, off + 1) * 256) +
  (b_at(s, off + 2) * 65536) +
  (b_at(s, off + 3) * 16777216);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn is_ba(s:ints) -> int =
  ((b_at(s, 0) == 66) && (b_at(s, 1) == 65)) ? 1 : 0;

fn is_bm_type(s:ints) -> int =
  (((b_at(s, 0) == 66) && (b_at(s, 1) == 77)) ||
   ((b_at(s, 0) == 67) && (b_at(s, 1) == 73)) ||
   ((b_at(s, 0) == 67) && (b_at(s, 1) == 80)) ||
   ((b_at(s, 0) == 73) && (b_at(s, 1) == 67)) ||
   ((b_at(s, 0) == 80) && (b_at(s, 1) == 84))) ? 1 : 0;

fn bpp_ok(v:int) -> int =
  ((v == 1) || (v == 4) || (v == 8) || (v == 24)) ? 1 : 0;

fn validate_ba(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 14, 268435455) == 1) &&
   (safe_u28(s, 2) == 1) &&
   (le32(s, 2) == 14) &&
   (safe_u28(s, 6) == 1) &&
   ((le32(s, 6) == 0) || (in_range(le32(s, 6), 14, buf_len - 1) == 1)) &&
   (in_range(le16(s, 10), 0, 16384) == 1) &&
   (in_range(le16(s, 12), 0, 16384) == 1)) ? 1 : 0;

fn dib12_ok(s:ints) -> int =
  ((in_range(le16(s, 18), 1, 16384) == 1) &&
   (in_range(le16(s, 20), 1, 16384) == 1) &&
   (le16(s, 22) == 1) &&
   (bpp_ok(le16(s, 24)) == 1)) ? 1 : 0;

fn dib2x_ok(s:ints) -> int =
  ((safe_u28(s, 18) == 1) &&
   (safe_u28(s, 22) == 1) &&
   (in_range(le32(s, 18), 1, 16384) == 1) &&
   (in_range(le32(s, 22), 1, 16384) == 1) &&
   (le16(s, 26) == 1) &&
   (bpp_ok(le16(s, 28)) == 1)) ? 1 : 0;

fn dib_ok(s:ints, cbfix:int, buf_len:int) -> int =
  ((14 + cbfix) <= buf_len) ?
    ((cbfix == 12) ? dib12_ok(s) :
      (((cbfix == 40) || (cbfix == 64)) ? dib2x_ok(s) : 0)) : 0;

fn validate_bm(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 26, 268435455) == 1) &&
   (safe_u28(s, 2) == 1) &&
   (in_range(le32(s, 2), 26, buf_len) == 1) &&
   (safe_u28(s, 10) == 1) &&
   (in_range(le32(s, 10), 26, buf_len) == 1) &&
   (safe_u28(s, 14) == 1) &&
   (dib_ok(s, le32(s, 14), buf_len) == 1)) ? 1 : 0;

fn validate_os2(s:ints, buf_len:int) -> int =
  (is_ba(s) == 1) ? validate_ba(s, buf_len) :
    ((is_bm_type(s) == 1) ? validate_bm(s, buf_len) : 0);

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr(s:ints) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(__l_z16(s, 0), 16), 32), 48), 64);

fn set_le16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn set_le32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256),
      off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

// Baseline valid OS/2 1.x "BM": cbSize=26, offBits=26, cbFix=12, 32x32, planes=1, bpp=8
fn seed_bm1x(s:ints) -> ints =
  set_le16(set_le16(set_le16(set_le16(
    set_le32(set_le32(set_le32(
      ints_set(ints_set(__l_clr(s), 0, 66), 1, 77),
      2, 26), 10, 26), 14, 12),
    18, 32), 20, 32), 22, 1), 24, 8);

// Baseline valid OS/2 2.x "BM": cbSize=54, offBits=54, cbFix=40, 32x32, planes=1, bpp=8
fn seed_bm2x(s:ints, cbfix:int) -> ints =
  set_le16(set_le16(set_le32(set_le32(
    set_le32(set_le32(set_le32(
      ints_set(ints_set(__l_clr(s), 0, 66), 1, 77),
      2, 14 + cbfix), 10, 14 + cbfix), 14, cbfix),
    18, 32), 22, 32), 26, 1), 28, 8);

// Baseline valid "BA": cbSize=14, offNext=0, cxDisplay=640, cyDisplay=480
fn seed_ba(s:ints) -> ints =
  set_le16(set_le16(set_le32(set_le32(
    ints_set(ints_set(__l_clr(s), 0, 66), 1, 65),
    2, 14), 6, 0), 10, 640), 12, 480);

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

fn __l_run_one(s:ints, tid:int, buf_len:int, want:int) -> ints =
  __l_rec(s, tid, (validate_os2(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid types, OS/2 1.x/2.x & bit counts (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_bm1x(s), 0, 128, 1);
fn t01(s:ints) -> ints = __l_run_one(set_le16(set_le16(ints_set(ints_set(seed_bm1x(s), 0, 67), 1, 73), 6, 16), 8, 16), 1, 128, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 67), 1, 80), 2, 128, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 73), 1, 67), 3, 128, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 80), 1, 84), 4, 128, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_ba(s), 5, 14, 1);
fn t06(s:ints) -> ints = __l_run_one(set_le32(seed_ba(s), 6, 40), 6, 128, 1);
fn t07(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 1), 7, 128, 1);
fn t08(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 4), 8, 128, 1);
fn t09(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 24), 9, 128, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_bm2x(s, 40), 10, 128, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_bm2x(s, 64), 11, 128, 1);

// Batch 2: truncation, magic allowlist & "BA" bounds (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_bm1x(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_ba(s), 13, 13, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_bm1x(s), 14, 25, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_bm2x(s, 40), 15, 53, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_bm2x(s, 64), 16, 77, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_bm1x(s), 1, 88), 17, 128, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 90), 1, 90), 18, 128, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 98), 1, 109), 19, 128, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_bm1x(s), 0, 0), 1, 0), 20, 128, 0);
fn t21(s:ints) -> ints = __l_run_one(set_le32(seed_ba(s), 2, 15), 21, 128, 0);
fn t22(s:ints) -> ints = __l_run_one(set_le32(seed_ba(s), 6, 13), 22, 128, 0);
fn t23(s:ints) -> ints = __l_run_one(set_le32(seed_ba(s), 6, 128), 23, 128, 0);

// Batch 3: cbSize, offBits, cbFix & overflow guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_ba(s), 9, 128), 24, 128, 0);
fn t25(s:ints) -> ints = __l_run_one(set_le16(seed_ba(s), 10, 16385), 25, 128, 0);
fn t26(s:ints) -> ints = __l_run_one(set_le16(set_le16(seed_ba(s), 10, 0), 12, 0), 26, 14, 1);
fn t27(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 2, 25), 27, 128, 0);
fn t28(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 2, 129), 28, 128, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_bm1x(s), 5, 128), 29, 128, 0);
fn t30(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 10, 25), 30, 128, 0);
fn t31(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 10, 129), 31, 128, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_bm1x(s), 13, 128), 32, 128, 0);
fn t33(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 14, 0), 33, 128, 0);
fn t34(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 14, 16), 34, 128, 0);
fn t35(s:ints) -> ints = __l_run_one(set_le32(seed_bm1x(s), 14, 108), 35, 128, 0);

// Batch 4: OS/2 1.x & 2.x dimensions, cPlanes & cBitCount (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 18, 0), 36, 128, 0);
fn t37(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 20, 0), 37, 128, 0);
fn t38(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 22, 0), 38, 128, 0);
fn t39(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 22, 2), 39, 128, 0);
fn t40(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 0), 40, 128, 0);
fn t41(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 2), 41, 128, 0);
fn t42(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 16), 42, 128, 0);
fn t43(s:ints) -> ints = __l_run_one(set_le16(seed_bm1x(s), 24, 32), 43, 128, 0);
fn t44(s:ints) -> ints = __l_run_one(set_le32(seed_bm2x(s, 40), 18, 0), 44, 128, 0);
fn t45(s:ints) -> ints = __l_run_one(set_le32(seed_bm2x(s, 40), 22, 0), 45, 128, 0);
fn t46(s:ints) -> ints = __l_run_one(set_le16(seed_bm2x(s, 40), 26, 4), 46, 128, 0);
fn t47(s:ints) -> ints = __l_run_one(set_le16(seed_bm2x(s, 40), 28, 16), 47, 128, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x4F533221 ("OS2!" = 1330852385), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1330852385), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
