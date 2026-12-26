// quake2_bsp_ibsp_hdr_pure_gs_gate.gs
// id Tech 2 Quake II .BSP "IBSP" v38 160-byte LE header & 19-lump directory validator.
// Output header at s[0..4]: MAGIC=0x49425350 ("IBSP"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn le32_ovf(s: ints, off: int) -> int = b(s, off + 3) >= 128 ? 1 : 0;

fn le32(s: ints, off: int) -> int =
  b(s, off) + b(s, off + 1) * 256 + b(s, off + 2) * 65536 + b(s, off + 3) * 16777216;

fn is_ibsp_magic(s: ints) -> int =
  b(s, 0) != 73 ? 0 :
  b(s, 1) != 66 ? 0 :
  b(s, 2) != 83 ? 0 :
  b(s, 3) != 80 ? 0 : 1;

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn put_le32(s: ints, off: int, v: int) -> ints =
  setb(
    setb(
      setb(
        setb(s, off, v & 255),
        off + 1, (v >> 8) & 255),
      off + 2, (v >> 16) & 255),
    off + 3, (v >> 24) & 127);

fn put_lump(s: ints, idx: int, off: int, length: int) -> ints =
  put_le32(put_le32(s, 8 + idx * 8, off), 8 + idx * 8 + 4, length);

fn make_base(s: ints) -> ints =
  let s0 = clear_buf(s, 200) in
  let s1 = setb(setb(setb(setb(s0, 0, 73), 1, 66), 2, 83), 3, 80) in
  put_le32(s1, 4, 38);

// Step 1: Validate each of the 19 lump entries (bounds & bit-31 overflow)
// Error code accumulated in s[12].
fn lump_check_step(s: ints, i: int, buf_len: int) -> ints =
  let err = ints_get(s, 12, 0) in
  let loff_p = 8 + i * 8 in
  let llen_p = loff_p + 4 in
  let ovf = (err == 0 ? (le32_ovf(s, loff_p) | le32_ovf(s, llen_p)) : 0) in
  let off = (err == 0 ? (ovf == 0 ? le32(s, loff_p) : 0) : 0) in
  let ln = (err == 0 ? (ovf == 0 ? le32(s, llen_p) : 0) : 0) in
  let bad_empty =
    (err == 0 ? (ovf == 0 ? (ln == 0 ?
      (off == 0 ? 0 : (off < 160 ? 1 : (off > buf_len ? 1 : 0)))
      : 0) : 0) : 0) in
  let bad_nonempty =
    (err == 0 ? (ovf == 0 ? (ln > 0 ?
      (off < 160 ? 1 : (off > buf_len ? 1 : (ln > buf_len - off ? 1 : 0)))
      : 0) : 0) : 0) in
  let nerr =
    err != 0 ? err :
    ovf != 0 ? 4 :
    bad_empty == 1 ? 5 :
    bad_nonempty == 1 ? 5 : 0 in
  ints_set(s, 12, nerr);

// Step 2: Flat pairwise non-overlap check over all i < j in 0..18 (361 iterations, no division)
// s[20]=i, s[21]=j, s[12]=err
fn overlap_step(s: ints, _k: int, _p: int) -> ints =
  let err = ints_get(s, 12, 0) in
  let ii = ints_get(s, 20, 0) in
  let jj = ints_get(s, 21, 0) in
  let active = (err == 0 ? (ii < jj ? 1 : 0) : 0) in
  let oi = active == 1 ? le32(s, 8 + ii * 8) : 0 in
  let li = active == 1 ? le32(s, 8 + ii * 8 + 4) : 0 in
  let oj = active == 1 ? le32(s, 8 + jj * 8) : 0 in
  let lj = active == 1 ? le32(s, 8 + jj * 8 + 4) : 0 in
  let both = (active == 1 ? (li > 0 ? (lj > 0 ? 1 : 0) : 0) : 0) in
  let ov =
    (both == 1 ?
      ((oi < oj + lj ? 1 : 0) == 1 ? (oj < oi + li ? 1 : 0) : 0)
      : 0) in
  let nerr = ov == 1 ? 6 : err in
  let nj = jj + 1 in
  let nii = nj == 19 ? ii + 1 : ii in
  let nj2 = nj == 19 ? 0 : nj in
  let s1 = ints_set(s, 12, nerr) in
  let s2 = ints_set(s1, 20, nii) in
  ints_set(s2, 21, nj2);

// Return codes in s[10]:
//   0 = OK
//   1 = truncated header (buf_len < 160)
//   2 = bad magic (not "IBSP")
//   3 = bad version (!= 38)
//   4 = bit-31 overflow on lump offset or length
//   5 = out-of-bounds lump offset or length
//   6 = overlapping non-empty lumps
fn validate_ibsp(s: ints, buf_len: int) -> ints =
  let hok = buf_len >= 160 ? 1 : 0 in
  let mok = hok == 1 ? is_ibsp_magic(s) : 0 in
  let vovf = hok == 1 ? le32_ovf(s, 4) : 1 in
  let vok = (hok == 1 ? (vovf == 0 ? (le32(s, 4) == 38 ? 1 : 0) : 0) : 0) in
  let pre_ok = (hok == 1 ? (mok == 1 ? (vok == 1 ? 1 : 0) : 0) : 0) in
  let s0 = ints_set(ints_set(ints_set(s, 12, 0), 20, 0), 21, 0) in
  let s1 = pre_ok == 1 ? iterate(lump_check_step, 19, s0, buf_len) : s0 in
  let lerr = ints_get(s1, 12, 0) in
  let s2 = (pre_ok == 1 ? (lerr == 0 ? iterate(overlap_step, 361, s1, 0) : s1) : s1) in
  let final_err = ints_get(s2, 12, 0) in
  let rc =
    hok == 0 ? 1 :
    mok == 0 ? 2 :
    vok == 0 ? 3 :
    final_err != 0 ? final_err : 0 in
  ints_set(s2, 10, rc);

fn fill_19_seq_step(s: ints, i: int, _p: int) -> ints =
  put_lump(s, i, 160 + i * 16, 16);

fn rec_vec(s: ints, idx: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let s1 = ints_set(s, 1, np) in
  let s2 = ints_set(s1, 2, nf) in
  let s3 = ints_set(s2, 3, t + 1) in
  ints_set(s3, 300 + idx, ok);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1229083472), 1, 0), 2, 0), 3, 0), 4, 0) in

  // 0: Valid minimal IBSP v38 (all 19 lumps empty at offset 0)
  let st = rec_vec(validate_ibsp(make_base(st), 160), 0, 0) in
  // 1: Valid empty lump 0 with offset == 160
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 160, 0), 160), 1, 0) in
  // 2: Valid empty lump 18 with offset == buf_len
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 18, 256, 0), 256), 2, 0) in
  // 3: Valid single non-empty lump 0 exact fit [160, 200)
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 160, 40), 200), 3, 0) in
  // 4: Valid two adjacent non-overlapping lumps [160, 176) and [176, 192)
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 16), 1, 176, 16), 192), 4, 0) in
  // 5: Valid out-of-order non-overlapping lumps: lump 0 [200, 220), lump 1 [160, 200)
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 200, 20), 1, 160, 40), 220), 5, 0) in
  // 6: Valid all 19 lumps populated sequentially [160 + i*16, +16)
  let st = rec_vec(validate_ibsp(iterate(fill_19_seq_step, 19, make_base(st), 0), 160 + 19 * 16), 6, 0) in
  // 7: Valid with gap between lumps [160, 164) and [200, 204)
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 4), 18, 200, 4), 256), 7, 0) in
  // 8: Valid lump 18 only [160, 161)
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 18, 160, 1), 161), 8, 0) in
  // 9: Valid with extra trailing bytes past last lump
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 5, 160, 10), 1024), 9, 0) in
  // 10: Valid mixed empty (offset 0 and offset 160) with non-empty lump 10 [160, 200)
  let st = rec_vec(validate_ibsp(put_lump(put_lump(put_lump(make_base(st), 0, 0, 0), 1, 160, 0), 10, 160, 40), 200), 10, 0) in
  // 11: Valid empty lump overlapping non-empty lump range (empty occupies 0 bytes)
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 40), 1, 170, 0), 200), 11, 0) in

  // 12..15: Truncated header (buf_len = 0, 4, 80, 159)
  let st = rec_vec(validate_ibsp(make_base(st), 0), 12, 1) in
  let st = rec_vec(validate_ibsp(make_base(st), 4), 13, 1) in
  let st = rec_vec(validate_ibsp(make_base(st), 80), 14, 1) in
  let st = rec_vec(validate_ibsp(make_base(st), 159), 15, 1) in

  // 16..19: Bad magic (byte 0, 1, 2, 3 corrupted)
  let st = rec_vec(validate_ibsp(setb(make_base(st), 0, 74), 160), 16, 2) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 1, 67), 160), 17, 2) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 2, 84), 160), 18, 2) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 3, 81), 160), 19, 2) in

  // 20..23: Bad version (0, 29 [Quake 1], 46 [Quake 3], bit-31 set)
  let st = rec_vec(validate_ibsp(put_le32(make_base(st), 4, 0), 160), 20, 3) in
  let st = rec_vec(validate_ibsp(put_le32(make_base(st), 4, 29), 160), 21, 3) in
  let st = rec_vec(validate_ibsp(put_le32(make_base(st), 4, 46), 160), 22, 3) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 7, 128), 160), 23, 3) in

  // 24..27: Bit-31 overflow on lump offset/length
  let st = rec_vec(validate_ibsp(setb(make_base(st), 8 + 3, 128), 512), 24, 4) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 8 + 7, 128), 512), 25, 4) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 8 + 18 * 8 + 3, 255), 512), 26, 4) in
  let st = rec_vec(validate_ibsp(setb(make_base(st), 8 + 18 * 8 + 7, 129), 512), 27, 4) in

  // 28..35: Out-of-bounds lump offset / length
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 0, 10), 256), 28, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 159, 1), 256), 29, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 1, 0), 256), 30, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 159, 0), 256), 31, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 257, 0), 256), 32, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 0, 256, 1), 256), 33, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 18, 160, 97), 256), 34, 5) in
  let st = rec_vec(validate_ibsp(put_lump(make_base(st), 7, 300, 10), 256), 35, 5) in

  // 36..43: Overlapping non-empty lumps
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 20), 1, 179, 10), 256), 36, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 20), 1, 160, 20), 256), 37, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 40), 1, 170, 10), 256), 38, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 170, 10), 1, 160, 40), 256), 39, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 0, 160, 1), 18, 160, 1), 256), 40, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 5, 200, 20), 12, 190, 11), 256), 41, 6) in
  let st = rec_vec(validate_ibsp(put_lump(put_lump(make_base(st), 10, 180, 30), 11, 209, 10), 256), 42, 6) in
  let st = rec_vec(validate_ibsp(put_lump(iterate(fill_19_seq_step, 19, make_base(st), 0), 18, 160, 8), 512), 43, 6) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
