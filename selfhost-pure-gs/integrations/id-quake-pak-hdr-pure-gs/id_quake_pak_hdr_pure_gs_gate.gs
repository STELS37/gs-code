// id Software Quake .PAK ("PACK") 12-byte Header & 64-byte Entry Directory Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     working .PAK buffer
//   [7900..7904] state: (valid, dirofs, dirlen, buf_len, nentries)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le32_nonneg(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256) + (b_at(s, off + 2) * 65536) + (b_at(s, off + 3) * 16777216);

fn le32_hi_ok(s:ints, off:int) -> int =
  (b_at(s, off + 3) < 128) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 80) && (b_at(s, 1) == 65) && (b_at(s, 2) == 67) && (b_at(s, 3) == 75)) ? 1 : 0;

fn hdr_ok(s:ints, buf_len:int) -> int =
  ((buf_len >= 12) &&
   (magic_ok(s) == 1) &&
   (le32_hi_ok(s, 4) == 1) &&
   (le32_hi_ok(s, 8) == 1) &&
   (le32_nonneg(s, 4) >= 12) &&
   (le32_nonneg(s, 4) < buf_len) &&
   (le32_nonneg(s, 8) > 0) &&
   ((le32_nonneg(s, 8) % 64) == 0) &&
   (le32_nonneg(s, 8) <= 8192) &&
   (le32_nonneg(s, 8) <= (buf_len - le32_nonneg(s, 4)))) ? 1 : 0;

// Packed path check state: st = valid (bit 0) + 2 * seen_nul (bit 1)
fn chk_p1(s:ints, off:int, st:int) -> int =
  let valid = st % 2 in
  let nul = (st / 2) % 2 in
  let c = b_at(s, off) in
  (valid == 0) ? 0 :
  ((nul == 1) ? st :
  ((c == 0) ? 3 :
  (((c >= 32) && (c <= 126) && (c != 92) && ((c != 46) || (b_at(s, off + 1) != 46))) ? 1 : 0)));

fn chk_p4(s:ints, off:int, st:int) -> int =
  chk_p1(s, off + 3, chk_p1(s, off + 2, chk_p1(s, off + 1, chk_p1(s, off, st))));

fn chk_p16(s:ints, off:int, st:int) -> int =
  chk_p4(s, off + 12, chk_p4(s, off + 8, chk_p4(s, off + 4, chk_p4(s, off, st))));

fn path_ok(s:ints, base:int) -> int =
  ((b_at(s, base) != 0) &&
   (b_at(s, base) != 47) &&
   (b_at(s, base + 55) == 0) &&
   ((chk_p4(s, base + 52, chk_p4(s, base + 48, chk_p16(s, base + 32, chk_p16(s, base + 16, chk_p16(s, base, 1))))) % 2) == 1)) ? 1 : 0;

fn entry_ok(s:ints, eoff:int, buf_len:int) -> int =
  ((path_ok(s, eoff) == 1) &&
   (le32_hi_ok(s, eoff + 56) == 1) &&
   (le32_hi_ok(s, eoff + 60) == 1) &&
   (le32_nonneg(s, eoff + 56) >= 12) &&
   (le32_nonneg(s, eoff + 56) <= buf_len) &&
   (le32_nonneg(s, eoff + 60) <= (buf_len - le32_nonneg(s, eoff + 56)))) ? 1 : 0;

fn step_entry_chk(s:ints, i:int) -> ints =
  let valid = ints_get(s, 7900, 0) in
  let dirofs = ints_get(s, 7901, 0) in
  let blen = ints_get(s, 7903, 0) in
  let ok_i = ((valid == 1) && (entry_ok(s, dirofs + (i * 64), blen) == 1)) ? 1 : 0 in
  ints_set(s, 7900, ok_i);

fn step_entry(s:ints, i:int, _d:int) -> ints =
  step_entry_chk(s, i);

fn init_walk(s:ints, buf_len:int, ok:int, dofs:int, dlen:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 7900, ok),
          7901, dofs),
        7902, dlen),
      7903, buf_len),
    7904, dlen / 64);

fn run_walk(s:ints, n:int) -> ints =
  iterate(step_entry, n, s, 0);

fn validate_pak_go(s:ints, buf_len:int) -> ints =
  let ok = hdr_ok(s, buf_len) in
  let dofs = (ok == 1) ? le32_nonneg(s, 4) : 0 in
  let dlen = (ok == 1) ? le32_nonneg(s, 8) : 0 in
  let n = (ok == 1) ? (dlen / 64) : 0 in
  let s1 = init_walk(s, buf_len, ok, dofs, dlen) in
  run_walk(s1, n);

// Buffer helpers
fn put32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256),
      off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

fn w1(s:ints, o:int, a:int) -> ints = ints_set(s, o, a);
fn w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn clr_step(s:ints, i:int, _d:int) -> ints = ints_set(s, i, 0);
fn clr256(s:ints) -> ints = iterate(clr_step, 256, s, 0);

// Base valid .PAK (80 bytes): "PACK", dirofs=12, dirlen=64, entry[0]="progs.dat", filepos=76, filelen=4
fn seed_pak(s:ints) -> ints =
  put32(
    put32(
      w1(
        w4(
          w4(
            put32(
              put32(
                w4(clr256(s), 0, 80, 65, 67, 75),
                4, 12),
              8, 64),
            12, 112, 114, 111, 103),
          16, 115, 46, 100, 97),
        20, 116),
      68, 76),
    72, 4);

fn seed_pak2(s:ints) -> ints =
  put32(
    put32(
      w4(
        put32(
          put32(
            seed_pak(s),
            8, 128),
          68, 140),
        76, 98, 46, 100, 97),
      132, 144),
    136, 4);

fn fill_a_step(s:ints, i:int, _d:int) -> ints = ints_set(s, 12 + i, 65);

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

fn __l_run_one(s:ints, tid:int, buf_len:int, want:int) -> ints =
  __l_rec_res(validate_pak_go(s, buf_len), tid, want);

// Batch 1: valid .PAK archives (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_pak(s), 0, 80, 1);
fn t01(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 72, 0), 1, 76, 1);
fn t02(s:ints) -> ints = __l_run_one(put32(put32(w4(put32(put32(clr256(s), 4, 76), 8, 64), 0, 80, 65, 67, 75), 132, 12), 136, 64), 2, 140, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_pak2(s), 3, 200, 1);
fn t04(s:ints) -> ints = __l_run_one(w4(seed_pak(s), 12, 97, 46, 98, 0), 4, 80, 1);
fn t05(s:ints) -> ints = __l_run_one(w4(w4(seed_pak(s), 12, 97, 95, 98, 47), 16, 99, 45, 49, 0), 5, 80, 1);
fn t06(s:ints) -> ints = __l_run_one(w4(seed_pak(s), 12, 109, 32, 102, 0), 6, 80, 1);
fn t07(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 30, 255), 7, 80, 1);
fn t08(s:ints) -> ints = __l_run_one(w1(iterate(fill_a_step, 55, seed_pak(s), 0), 67, 0), 8, 80, 1);
fn t09(s:ints) -> ints = __l_run_one(put32(put32(seed_pak(s), 68, 80), 72, 0), 9, 80, 1);
fn t10(s:ints) -> ints = __l_run_one(w4(seed_pak(s), 12, 80, 65, 67, 75), 10, 80, 1);
fn t11(s:ints) -> ints = __l_run_one(put32(put32(seed_pak(s), 68, 12), 72, 0), 11, 76, 1);

// Fix t02: put a valid filename at offset 76
fn t02_fix(s:ints) -> ints = __l_run_one(put32(put32(w4(put32(put32(w4(clr256(s), 0, 80, 65, 67, 75), 4, 76), 8, 64), 76, 97, 46, 100, 0), 132, 12), 136, 64), 2, 140, 1);

// Batch 2: truncation, bad magic, bad dirofs/dirlen (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_pak(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_pak(s), 13, 11, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_pak(s), 14, 12, 0);
fn t15(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 0, 81), 15, 80, 0);
fn t16(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 1, 66), 16, 80, 0);
fn t17(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 2, 68), 17, 80, 0);
fn t18(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 3, 76), 18, 80, 0);
fn t19(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 4, 11), 19, 80, 0);
fn t20(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 4, 0), 20, 80, 0);
fn t21(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 4, 80), 21, 80, 0);
fn t22(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 7, 128), 22, 80, 0);
fn t23(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 8, 0), 23, 80, 0);

// Batch 3: bad dirlen & path traversal / invalid chars (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 8, 63), 24, 80, 0);
fn t25(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 8, 65), 25, 80, 0);
fn t26(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 8, 8256), 26, 9000, 0);
fn t27(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 11, 128), 27, 80, 0);
fn t28(s:ints) -> ints = __l_run_one(seed_pak(s), 28, 75, 0);
fn t29(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 12, 0), 29, 80, 0);
fn t30(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 12, 47), 30, 80, 0);
fn t31(s:ints) -> ints = __l_run_one(w4(seed_pak(s), 12, 46, 46, 47, 97), 31, 80, 0);
fn t32(s:ints) -> ints = __l_run_one(w4(seed_pak(s), 12, 97, 47, 46, 46), 32, 80, 0);
fn t33(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 15, 92), 33, 80, 0);
fn t34(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 15, 9), 34, 80, 0);
fn t35(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 15, 10), 35, 80, 0);

// Batch 4: bad path & payload bounds (tests 36..43)
fn t36(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 15, 127), 36, 80, 0);
fn t37(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 15, 128), 37, 80, 0);
fn t38(s:ints) -> ints = __l_run_one(iterate(fill_a_step, 56, seed_pak(s), 0), 38, 80, 0);
fn t39(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 68, 11), 39, 80, 0);
fn t40(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 71, 128), 40, 80, 0);
fn t41(s:ints) -> ints = __l_run_one(w1(seed_pak(s), 75, 128), 41, 80, 0);
fn t42(s:ints) -> ints = __l_run_one(put32(seed_pak(s), 72, 5), 42, 80, 0);
fn t43(s:ints) -> ints = __l_run_one(put32(seed_pak2(s), 136, 100), 43, 200, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02_fix(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

// Summary tag: magic_tag = 0x5150414B ("QPAK" = 1364214091), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1364214091), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
