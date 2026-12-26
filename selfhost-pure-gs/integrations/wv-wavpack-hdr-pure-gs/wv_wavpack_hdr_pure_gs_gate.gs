// GS-CODE-PURE-GS-WV-WAVPACK-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for WavPack (.wv) 32-byte block header & metadata sub-block framing.

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 16 + off) & 255;

fn rd_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn rd_le16(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256);

fn is_all_ff(s:ints, off:int) -> int =
  (rd_b(s, off) == 255 && rd_b(s, off + 1) == 255 &&
   rd_b(s, off + 2) == 255 && rd_b(s, off + 3) == 255) ? 1 : 0;

fn check_magic(s:ints) -> int =
  (rd_b(s, 0) == 119 && rd_b(s, 1) == 118 && rd_b(s, 2) == 112 && rd_b(s, 3) == 107) ? 1 : 0;

fn rd_sr_idx(s:ints) -> int =
  // (flags >> 23) & 0xF computed from bytes 26..27 without bit-31 shifts
  ((rd_b(s, 27) & 7) * 2) + (rd_b(s, 26) / 128);

fn set_err(s:ints, e:int) -> ints = ints_set(s, 2100, e);

fn check_sub_step(s:ints, pos:int, end_pos:int) -> ints =
  let id = rd_b(s, pos) in
  let large = (id & 128) != 0 ? 1 : 0 in
  let hsz = large == 1 ? 4 : 2 in
  (pos + hsz > end_pos) ? set_err(s, 9) :
  let wlen = large == 1 ?
    (rd_b(s, pos + 1) + (rd_b(s, pos + 2) * 256) + (rd_b(s, pos + 3) * 65536)) :
    rd_b(s, pos + 1) in
  let dbytes = wlen * 2 in
  let rem = end_pos - (pos + hsz) in
  let sc = g(s, 2102) in
  sc >= 16 ? set_err(s, 10) :
  dbytes > rem ? set_err(s, 9) :
  ints_set(ints_set(s, 2101, pos + hsz + dbytes), 2102, sc + 1);

fn __wv_sub_step(s:ints, i:int, end_pos:int) -> ints =
  g(s, 2100) != 0 ? s :
  let pos = g(s, 2101) in
  pos >= end_pos ? s :
  check_sub_step(s, pos, end_pos);

fn __l_finish(s:ints, err:int, cnt:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1465274475),
          1, err == 0 ? 1 : 0),
        2, err),
      3, cnt),
    4, 0);

fn __wv_finalize(s:ints, end_pos:int) -> ints =
  let e = g(s, 2100) in
  let pos = g(s, 2101) in
  let cnt = g(s, 2102) in
  let fe = e != 0 ? e : (pos != end_pos ? 9 : 0) in
  __l_finish(s, fe, fe == 0 ? cnt : 0);

fn __wv_init(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 2100, 0), 2101, 32), 2102, 0);

fn eval_hdr_err(s:ints, buf_len:int) -> int =
  buf_len < 32 ? 1 :
  check_magic(s) == 0 ? 2 :
  has_hi_bit(s, 4) != 0 ? 3 :
  let bsz = rd_u31(s, 4) in
  (bsz < 24 || bsz > buf_len - 8) ? 3 :
  let ver = rd_le16(s, 8) in
  (ver < 1026 || ver > 1040) ? 4 :
  (has_hi_bit(s, 16) != 0 || has_hi_bit(s, 20) != 0) ? 5 :
  let bsmp = rd_u31(s, 20) in
  (bsmp <= 0 || bsmp > 131072) ? 6 :
  let bidx = rd_u31(s, 16) in
  let unk_tot = is_all_ff(s, 12) in
  let tot_hi = has_hi_bit(s, 12) in
  let tot = rd_u31(s, 12) in
  (unk_tot == 0 && tot_hi == 0 && (bidx > tot || bsmp > tot - bidx)) ? 7 :
  rd_sr_idx(s) > 14 ? 8 : 0;

fn run_validate_args(s:ints, buf_len:int) -> ints =
  let he = eval_hdr_err(s, buf_len) in
  he != 0 ? __l_finish(s, he, 0) :
  let end_pos = rd_u31(s, 4) + 8 in
  __wv_finalize(iterate(__wv_sub_step, 17, __wv_init(s), end_pos), end_pos);

fn run_validate(s:ints) -> ints =
  let bl = g(s, 1) in
  run_validate_args(s, bl);

// --- Selftest helpers ---
fn wr_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, b0),
        16 + off + 1, b1),
      16 + off + 2, b2),
    16 + off + 3, b3);

fn __clr_wv(s:ints, i:int) -> ints = ints_set(s, 16 + i, 0);

// Valid default 32-byte header: "wvpk", bsz=24, ver=0x0410 (16,4), tot=44100, bidx=0, bsmp=1024, sr=9 (44100Hz -> byte26=128, byte27=4)
fn base_wv(s:ints) -> ints =
  wr_u32(
    wr_u32(
      wr_u32(
        wr_u32(
          wr_u32(
            wr_u32(
              wr_u32(iterate(__clr_wv, 128, s), 0, 119, 118, 112, 107),
              4, 24, 0, 0, 0),
            8, 16, 4, 0, 0),
          12, 68, 172, 0, 0),
        16, 0, 0, 0, 0),
      20, 0, 4, 0, 0),
    24, 0, 0, 128, 4);

fn wr_sub_sm(s:ints, pos:int, id:int, wlen:int) -> ints =
  ints_set(ints_set(s, 16 + pos, id), 16 + pos + 1, wlen);

fn wr_sub_lg(s:ints, pos:int, id:int, b1:int, b2:int, b3:int) -> ints =
  wr_u32(s, pos, id | 128, b1, b2, b3);

fn __rep_sub_step(s:ints, i:int) -> ints = wr_sub_sm(s, 32 + (i * 2), 1, 0);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  // 0: valid 32-byte header (0 sub-blocks) -> OK, cnt=0
  let s0 = rec_chk_val(run_validate_args(base_wv(s), 32), 0, 1, 0, 0) in
  // 1: valid ver=0x0402 -> OK
  let s1 = rec_chk(run_validate_args(wr_u32(base_wv(s0), 8, 2, 4, 0, 0), 32), 1, 1, 0) in
  // 2: valid ver=0x0407 -> OK
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 8, 7, 4, 0, 0), 32), 2, 1, 0) in
  // 3: buf_len=31 -> err 1
  let s3 = rec_chk(run_validate_args(base_wv(s2), 31), 3, 0, 1) in
  // 4: buf_len=0 -> err 1
  let s4 = rec_chk(run_validate_args(s3, 0), 4, 0, 1) in
  // 5: buf_len=-1 -> err 1
  rec_chk(run_validate_args(s4, -1), 5, 0, 1);

fn st_b2(s:ints) -> ints =
  // 6: bad magic byte 0 -> err 2
  let s0 = rec_chk(run_validate_args(ints_set(base_wv(s), 16, 88), 32), 6, 0, 2) in
  // 7: bad magic byte 3 -> err 2
  let s1 = rec_chk(run_validate_args(ints_set(base_wv(s0), 16 + 3, 108), 32), 7, 0, 2) in
  // 8: bsz=23 (< 24) -> err 3
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 4, 23, 0, 0, 0), 32), 8, 0, 3) in
  // 9: bsz=25 > buf_len-8 (24) -> err 3
  let s3 = rec_chk(run_validate_args(wr_u32(base_wv(s2), 4, 25, 0, 0, 0), 32), 9, 0, 3) in
  // 10: bsz bit 31 set -> err 3
  let s4 = rec_chk(run_validate_args(wr_u32(base_wv(s3), 4, 24, 0, 0, 128), 32), 10, 0, 3) in
  // 11: version=0x0401 (< 0x0402) -> err 4
  rec_chk(run_validate_args(wr_u32(base_wv(s4), 8, 1, 4, 0, 0), 32), 11, 0, 4);

fn st_b3(s:ints) -> ints =
  // 12: version=0x0411 (> 0x0410) -> err 4
  let s0 = rec_chk(run_validate_args(wr_u32(base_wv(s), 8, 17, 4, 0, 0), 32), 12, 0, 4) in
  // 13: version=0x0500 -> err 4
  let s1 = rec_chk(run_validate_args(wr_u32(base_wv(s0), 8, 0, 5, 0, 0), 32), 13, 0, 4) in
  // 14: block_index bit 31 set -> err 5
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 16, 0, 0, 0, 128), 32), 14, 0, 5) in
  // 15: block_samples bit 31 set -> err 5
  let s3 = rec_chk(run_validate_args(wr_u32(base_wv(s2), 20, 0, 4, 0, 128), 32), 15, 0, 5) in
  // 16: block_samples=0 -> err 6
  let s4 = rec_chk(run_validate_args(wr_u32(base_wv(s3), 20, 0, 0, 0, 0), 32), 16, 0, 6) in
  // 17: block_samples=131073 (> 131072) -> err 6
  rec_chk(run_validate_args(wr_u32(base_wv(s4), 20, 1, 0, 2, 0), 32), 17, 0, 6);

fn st_b4(s:ints) -> ints =
  // 18: block_samples=131072 (with unknown total_samples=0xFFFFFFFF) -> OK
  let s0 = rec_chk(run_validate_args(wr_u32(wr_u32(base_wv(s), 12, 255, 255, 255, 255), 20, 0, 0, 2, 0), 32), 18, 1, 0) in
  // 19: block_samples=1 -> OK
  let s1 = rec_chk(run_validate_args(wr_u32(base_wv(s0), 20, 1, 0, 0, 0), 32), 19, 1, 0) in
  // 20: block_index + block_samples > total_samples (44000+1024 > 44100) -> err 7
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 16, 224, 171, 0, 0), 32), 20, 0, 7) in
  // 21: block_index == total_samples (44100+1024 > 44100) -> err 7
  let s3 = rec_chk(run_validate_args(wr_u32(base_wv(s2), 16, 68, 172, 0, 0), 32), 21, 0, 7) in
  // 22: block_index + block_samples == total_samples (43076+1024 == 44100) -> OK
  let s4 = rec_chk(run_validate_args(wr_u32(base_wv(s3), 16, 68, 168, 0, 0), 32), 22, 1, 0) in
  // 23: block_index > total_samples (50000 > 44100) -> err 7
  rec_chk(run_validate_args(wr_u32(base_wv(s4), 16, 80, 195, 0, 0), 32), 23, 0, 7);

fn st_b5(s:ints) -> ints =
  // 24: total_samples=0xFFFFFFFF skips total check even with large block_index -> OK
  let s0 = rec_chk(run_validate_args(wr_u32(wr_u32(base_wv(s), 12, 255, 255, 255, 255), 16, 0, 0, 1, 0), 32), 24, 1, 0) in
  // 25: sr_idx=15 (custom/invalid: byte26=128, byte27=7) -> err 8
  let s1 = rec_chk(run_validate_args(wr_u32(base_wv(s0), 24, 0, 0, 128, 7), 32), 25, 0, 8) in
  // 26: sr_idx=14 (max valid: byte26=0, byte27=7) -> OK
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 24, 0, 0, 0, 7), 32), 26, 1, 0) in
  // 27: sr_idx=0 (byte26=0, byte27=0) -> OK
  let s3 = rec_chk(run_validate_args(wr_u32(base_wv(s2), 24, 0, 0, 0, 0), 32), 27, 1, 0) in
  // 28: sr_idx=15 with high bit 31 set (byte26=128, byte27=135) -> err 8
  let s4 = rec_chk(run_validate_args(wr_u32(base_wv(s3), 24, 0, 0, 128, 135), 32), 28, 0, 8) in
  // 29: 1 small sub-block (id=0x01, wlen=2 -> 2+4=6 B, bsz=30, len=38) -> OK, cnt=1
  rec_chk_val(run_validate_args(wr_sub_sm(wr_u32(base_wv(s4), 4, 30, 0, 0, 0), 32, 1, 2), 38), 29, 1, 0, 1);

fn st_b6(s:ints) -> ints =
  // 30: 2 small sub-blocks (2+2 + 2+4 = 10 B, bsz=34, len=42) -> OK, cnt=2
  let s0 = rec_chk_val(run_validate_args(wr_sub_sm(wr_sub_sm(wr_u32(base_wv(s), 4, 34, 0, 0, 0), 32, 1, 1), 36, 2, 2), 42), 30, 1, 0, 2) in
  // 31: 1 large sub-block (4+4=8 B, bsz=32, len=40) -> OK, cnt=1
  let s1 = rec_chk_val(run_validate_args(wr_sub_lg(wr_u32(base_wv(s0), 4, 32, 0, 0, 0), 32, 10, 2, 0, 0), 40), 31, 1, 0, 1) in
  // 32: truncated small sub-block header (1 byte left, bsz=25) -> err 9
  let s2 = rec_chk(run_validate_args(wr_u32(base_wv(s1), 4, 25, 0, 0, 0), 33), 32, 0, 9) in
  // 33: truncated small sub-block payload (wlen=3 needs 6 B, only 2 left) -> err 9
  let s3 = rec_chk(run_validate_args(wr_sub_sm(wr_u32(base_wv(s2), 4, 28, 0, 0, 0), 32, 1, 3), 36), 33, 0, 9) in
  // 34: truncated large sub-block header (only 2 B left) -> err 9
  let s4 = rec_chk(run_validate_args(wr_sub_sm(wr_u32(base_wv(s3), 4, 26, 0, 0, 0), 32, 129, 0), 34), 34, 0, 9) in
  // 35: truncated large sub-block payload -> err 9
  rec_chk(run_validate_args(wr_sub_lg(wr_u32(base_wv(s4), 4, 30, 0, 0, 0), 32, 10, 5, 0, 0), 38), 35, 0, 9);

fn st_b7(s:ints) -> ints =
  // 36: 16 empty small sub-blocks (32 B, bsz=56, len=64) -> OK, cnt=16
  let s0 = rec_chk_val(run_validate_args(iterate(__rep_sub_step, 16, wr_u32(base_wv(s), 4, 56, 0, 0, 0)), 64), 36, 1, 0, 16) in
  // 37: 17 empty small sub-blocks (> 16 cap) -> err 10
  let s1 = rec_chk(run_validate_args(iterate(__rep_sub_step, 17, wr_u32(base_wv(s0), 4, 58, 0, 0, 0)), 66), 37, 0, 10) in
  // 38: 1 large + 1 small sub-block (6 + 4 = 10 B, bsz=34, len=42) -> OK, cnt=2
  let s2 = rec_chk_val(run_validate_args(wr_sub_sm(wr_sub_lg(wr_u32(base_wv(s1), 4, 34, 0, 0, 0), 32, 1, 1, 0, 0), 38, 2, 1), 42), 38, 1, 0, 2) in
  // 39: valid header with extra bytes beyond block_size+8 -> OK
  let s3 = rec_chk(run_validate_args(base_wv(s2), 64), 39, 1, 0) in
  // 40: odd-length flag sub-block (id=0x41, wlen=1 -> 4 B, bsz=28) -> OK
  let s4 = rec_chk_val(run_validate_args(wr_sub_sm(wr_u32(base_wv(s3), 4, 28, 0, 0, 0), 32, 65, 1), 36), 40, 1, 0, 1) in
  // 41: version 0x040A -> OK
  rec_chk(run_validate_args(wr_u32(base_wv(s4), 8, 10, 4, 0, 0), 32), 41, 1, 0);

fn st_b8(s:ints) -> ints =
  // 42: bad magic byte 1 -> err 2
  let s0 = rec_chk(run_validate_args(ints_set(base_wv(s), 16 + 1, 0), 32), 42, 0, 2) in
  // 43: bad magic byte 2 -> err 2
  rec_chk(run_validate_args(ints_set(base_wv(s0), 16 + 2, 0), 32), 43, 0, 2);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1465274475),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
