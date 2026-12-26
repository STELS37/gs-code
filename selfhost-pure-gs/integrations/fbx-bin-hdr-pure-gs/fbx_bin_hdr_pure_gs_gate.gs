// GS-CODE-PURE-GS-FBX-BIN-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Autodesk FBX Binary header & top-level node framing (no nested iterate).

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 16 + off) & 255;

fn rd_u31(s:ints, off:int) -> int =
  rd_b(s, off) + (rd_b(s, off + 1) * 256) + (rd_b(s, off + 2) * 65536) + ((rd_b(s, off + 3) & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn u32_nz(s:ints, off:int) -> int =
  (rd_b(s, off) != 0 || rd_b(s, off + 1) != 0 || rd_b(s, off + 2) != 0 || rd_b(s, off + 3) != 0) ? 1 : 0;

fn check_magic_p1(s:ints) -> int =
  (rd_b(s, 0) == 75 && rd_b(s, 1) == 97 && rd_b(s, 2) == 121 && rd_b(s, 3) == 100 &&
   rd_b(s, 4) == 97 && rd_b(s, 5) == 114 && rd_b(s, 6) == 97 && rd_b(s, 7) == 32 &&
   rd_b(s, 8) == 70 && rd_b(s, 9) == 66 && rd_b(s, 10) == 88 && rd_b(s, 11) == 32) ? 1 : 0;

fn check_magic_p2(s:ints) -> int =
  (rd_b(s, 12) == 66 && rd_b(s, 13) == 105 && rd_b(s, 14) == 110 && rd_b(s, 15) == 97 &&
   rd_b(s, 16) == 114 && rd_b(s, 17) == 121 && rd_b(s, 18) == 32 && rd_b(s, 19) == 32 &&
   rd_b(s, 20) == 0 && rd_b(s, 21) == 26 && rd_b(s, 22) == 0) ? 1 : 0;

fn check_magic(s:ints) -> int =
  check_magic_p1(s) == 0 ? 0 : check_magic_p2(s);

fn zero_13(s:ints, pos:int) -> int =
  (u32_nz(s, pos) != 0 || u32_nz(s, pos + 4) != 0 || u32_nz(s, pos + 8) != 0 || rd_b(s, pos + 12) != 0) ? 0 : 1;

fn zero_25(s:ints, pos:int) -> int =
  (u32_nz(s, pos) != 0 || u32_nz(s, pos + 4) != 0 || u32_nz(s, pos + 8) != 0 ||
   u32_nz(s, pos + 12) != 0 || u32_nz(s, pos + 16) != 0 || u32_nz(s, pos + 20) != 0 ||
   rd_b(s, pos + 24) != 0) ? 0 : 1;

fn is_sentinel(s:ints, pos:int, nh:int) -> int =
  nh == 25 ? zero_25(s, pos) : zero_13(s, pos);

fn bad_char(s:ints, base:int, idx:int, nlen:int) -> int =
  idx >= nlen ? 0 :
  let c = rd_b(s, base + idx) in
  (c < 32 || c > 126) ? 1 : 0;

fn ascii_chunk8(s:ints, base:int, start:int, nlen:int) -> int =
  (bad_char(s, base, start, nlen) != 0 ||
   bad_char(s, base, start + 1, nlen) != 0 ||
   bad_char(s, base, start + 2, nlen) != 0 ||
   bad_char(s, base, start + 3, nlen) != 0 ||
   bad_char(s, base, start + 4, nlen) != 0 ||
   bad_char(s, base, start + 5, nlen) != 0 ||
   bad_char(s, base, start + 6, nlen) != 0 ||
   bad_char(s, base, start + 7, nlen) != 0) ? 0 : 1;

fn name_ascii_ok(s:ints, base:int, nlen:int) -> int =
  ascii_chunk8(s, base, 0, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 8, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 16, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 24, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 32, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 40, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 48, nlen) == 0 ? 0 :
  ascii_chunk8(s, base, 56, nlen);

fn set_err(s:ints, e:int) -> ints = ints_set(s, 2100, e);

fn node_fields_ov(s:ints, pos:int, nh:int) -> int =
  nh == 25 ?
    ((has_hi_bit(s, pos) != 0 || u32_nz(s, pos + 4) != 0 ||
      has_hi_bit(s, pos + 8) != 0 || u32_nz(s, pos + 12) != 0 ||
      has_hi_bit(s, pos + 16) != 0 || u32_nz(s, pos + 20) != 0) ? 1 : 0) :
    ((has_hi_bit(s, pos) != 0 || has_hi_bit(s, pos + 4) != 0 || has_hi_bit(s, pos + 8) != 0) ? 1 : 0);

fn node_step_body(s:ints, pos:int, buf_len:int, nh:int) -> ints =
  let nc = g(s, 2103) in
  let end_off = rd_u31(s, pos) in
  let prop_len = nh == 25 ? rd_u31(s, pos + 16) : rd_u31(s, pos + 8) in
  let nlen = nh == 25 ? rd_b(s, pos + 24) : rd_b(s, pos + 12) in
  let nbase = pos + nh in
  nc >= 16 ? set_err(s, 5) :
  node_fields_ov(s, pos, nh) != 0 ? set_err(s, 6) :
  (nlen < 1 || nlen > 64) ? set_err(s, 7) :
  (nbase + nlen > buf_len) ? set_err(s, 8) :
  name_ascii_ok(s, nbase, nlen) == 0 ? set_err(s, 7) :
  (end_off < nbase + nlen || end_off > buf_len) ? set_err(s, 9) :
  (prop_len > end_off - (nbase + nlen)) ? set_err(s, 10) :
  ints_set(ints_set(s, 2101, end_off), 2103, nc + 1);

fn __fbx_node_step(s:ints, i:int, buf_len:int, nh:int) -> ints =
  (g(s, 2100) != 0 || g(s, 2102) != 0) ? s :
  let pos = g(s, 2101) in
  (pos + nh > buf_len) ? set_err(s, 4) :
  is_sentinel(s, pos, nh) == 1 ? ints_set(ints_set(s, 2101, pos + nh), 2102, 1) :
  node_step_body(s, pos, buf_len, nh);

fn __l_finish(s:ints, err:int, nc:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1178753057),
          1, err == 0 ? 1 : 0),
        2, err),
      3, nc),
    4, 0);

fn __fbx_finalize(s:ints) -> ints =
  let e = g(s, 2100) in
  let dn = g(s, 2102) in
  let nc = g(s, 2103) in
  let fe = e != 0 ? e : (dn == 0 ? 11 : 0) in
  __l_finish(s, fe, fe == 0 ? nc : 0);

fn __fbx_init(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 2100, 0),
        2101, 27),
      2102, 0),
    2103, 0);

fn run_validate_args(s:ints, buf_len:int) -> ints =
  buf_len < 27 ? __l_finish(s, 1, 0) :
  check_magic(s) == 0 ? __l_finish(s, 2, 0) :
  has_hi_bit(s, 23) != 0 ? __l_finish(s, 3, 0) :
  let ver = rd_u31(s, 23) in
  (ver < 7100 || ver > 7700) ? __l_finish(s, 3, 0) :
  let nh = ver >= 7500 ? 25 : 13 in
  __fbx_finalize(iterate(__fbx_node_step, 17, __fbx_init(s), buf_len, nh));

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

fn __clr_fbx(s:ints, i:int) -> ints = ints_set(s, 16 + i, 0);

fn wr_magic(s:ints, ver_lo:int, ver_hi:int) -> ints =
  wr_u32(
    wr_u32(
      wr_u32(
        wr_u32(
          wr_u32(
            wr_u32(
              wr_u32(iterate(__clr_fbx, 512, s), 0, 75, 97, 121, 100),
              4, 97, 114, 97, 32),
            8, 70, 66, 88, 32),
          12, 66, 105, 110, 97),
        16, 114, 121, 32, 32),
      20, 0, 26, 0, ver_lo),
    24, ver_hi, 0, 0, 0);

// 7400 = 0x1CE8 (232, 28)
fn base_7400(s:ints) -> ints = wr_magic(s, 232, 28);
// 7500 = 0x1D4C (76, 29)
fn base_7500(s:ints) -> ints = wr_magic(s, 76, 29);

// Write a 32-bit node (nh=13) with 1-char name 'A' (65) and optional body bytes
fn wr_node32(s:ints, pos:int, end_off:int, nprops:int, plen:int, nlen:int, c0:int) -> ints =
  ints_set(
    ints_set(
      wr_u32(
        wr_u32(
          wr_u32(s, pos, end_off & 255, (end_off / 256) & 255, 0, 0),
          pos + 4, nprops & 255, 0, 0, 0),
        pos + 8, plen & 255, (plen / 256) & 255, 0, 0),
      16 + pos + 12, nlen),
    16 + pos + 13, c0);

// Write a 64-bit node (nh=25) with 1-char name 'A'
fn wr_node64(s:ints, pos:int, end_off:int, nprops:int, plen:int, nlen:int, c0:int) -> ints =
  ints_set(
    ints_set(
      wr_u32(
        wr_u32(
          wr_u32(s, pos, end_off & 255, (end_off / 256) & 255, 0, 0),
          pos + 8, nprops & 255, 0, 0, 0),
        pos + 16, plen & 255, (plen / 256) & 255, 0, 0),
      16 + pos + 24, nlen),
    16 + pos + 25, c0);

fn __rep_n32_step(s:ints, i:int) -> ints =
  let pos = 27 + (i * 14) in
  wr_node32(s, pos, pos + 14, 0, 0, 1, 65 + (i % 26));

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
  // 0: empty valid 7400 (27 + 13 sentinel = 40) -> OK, cnt=0
  let s0 = rec_chk_val(run_validate_args(base_7400(s), 40), 0, 1, 0, 0) in
  // 1: empty valid 7500 (27 + 25 sentinel = 52) -> OK, cnt=0
  let s1 = rec_chk_val(run_validate_args(base_7500(s0), 52), 1, 1, 0, 0) in
  // 2: valid 7100 (0x1BBC = 188, 27) -> OK
  let s2 = rec_chk(run_validate_args(wr_magic(s1, 188, 27), 40), 2, 1, 0) in
  // 3: valid 7700 (0x1E14 = 20, 30) -> OK
  let s3 = rec_chk(run_validate_args(wr_magic(s2, 20, 30), 52), 3, 1, 0) in
  // 4: buf_len=26 -> err 1
  let s4 = rec_chk(run_validate_args(base_7400(s3), 26), 4, 0, 1) in
  // 5: buf_len=-1 -> err 1
  rec_chk(run_validate_args(base_7400(s4), -1), 5, 0, 1);

fn st_b2(s:ints) -> ints =
  // 6: bad magic byte 0 -> err 2
  let s0 = rec_chk(run_validate_args(ints_set(base_7400(s), 16, 88), 40), 6, 0, 2) in
  // 7: bad magic byte 21 (0x1A -> 0x1B) -> err 2
  let s1 = rec_chk(run_validate_args(ints_set(base_7400(s0), 16 + 21, 27), 40), 7, 0, 2) in
  // 8: bad magic byte 22 (0 -> 1) -> err 2
  let s2 = rec_chk(run_validate_args(ints_set(base_7400(s1), 16 + 22, 1), 40), 8, 0, 2) in
  // 9: version 7099 (187, 27) -> err 3
  let s3 = rec_chk(run_validate_args(wr_magic(s2, 187, 27), 40), 9, 0, 3) in
  // 10: version 7701 (21, 30) -> err 3
  let s4 = rec_chk(run_validate_args(wr_magic(s3, 21, 30), 52), 10, 0, 3) in
  // 11: version bit 31 set -> err 3
  rec_chk(run_validate_args(ints_set(base_7400(s4), 16 + 26, 128), 40), 11, 0, 3);

fn st_b3(s:ints) -> ints =
  // 12: truncated sentinel (7400, len=39) -> err 4
  let s0 = rec_chk(run_validate_args(base_7400(s), 39), 12, 0, 4) in
  // 13: truncated sentinel (7500, len=51) -> err 4
  let s1 = rec_chk(run_validate_args(base_7500(s0), 51), 13, 0, 4) in
  // 14: 1 valid 32-bit node (27..41, sentinel 41..54) -> OK, cnt=1
  let s2 = rec_chk_val(run_validate_args(wr_node32(base_7400(s1), 27, 41, 0, 0, 1, 65), 54), 14, 1, 0, 1) in
  // 15: 1 valid 64-bit node (27..53, sentinel 53..78) -> OK, cnt=1
  let s3 = rec_chk_val(run_validate_args(wr_node64(base_7500(s2), 27, 53, 0, 0, 1, 66), 78), 15, 1, 0, 1) in
  // 16: 1 valid 32-bit node with 10-byte prop body (27..51, sentinel 51..64) -> OK
  let s4 = rec_chk(run_validate_args(wr_node32(base_7400(s3), 27, 51, 1, 10, 1, 65), 64), 16, 1, 0) in
  // 17: 2 valid 32-bit nodes -> OK, cnt=2
  rec_chk_val(run_validate_args(wr_node32(wr_node32(base_7400(s4), 27, 41, 0, 0, 1, 65), 41, 55, 0, 0, 1, 66), 68), 17, 1, 0, 2);

fn st_b4(s:ints) -> ints =
  // 18: 16 valid 32-bit nodes (27 + 16*14 = 251, +13 = 264) -> OK, cnt=16
  let s0 = rec_chk_val(run_validate_args(iterate(__rep_n32_step, 16, base_7400(s)), 264), 18, 1, 0, 16) in
  // 19: 17 nodes (> 16 cap) -> err 5
  let s1 = rec_chk(run_validate_args(iterate(__rep_n32_step, 17, base_7400(s0)), 278), 19, 0, 5) in
  // 20: 32-bit end_offset bit 31 set -> err 6
  let s2 = rec_chk(run_validate_args(ints_set(wr_node32(base_7400(s1), 27, 41, 0, 0, 1, 65), 16 + 30, 128), 54), 20, 0, 6) in
  // 21: 32-bit num_props bit 31 set -> err 6
  let s3 = rec_chk(run_validate_args(ints_set(wr_node32(base_7400(s2), 27, 41, 0, 0, 1, 65), 16 + 34, 128), 54), 21, 0, 6) in
  // 22: 32-bit prop_len bit 31 set -> err 6
  let s4 = rec_chk(run_validate_args(ints_set(wr_node32(base_7400(s3), 27, 41, 0, 0, 1, 65), 16 + 38, 128), 54), 22, 0, 6) in
  // 23: 64-bit end_offset hi32 != 0 -> err 6
  rec_chk(run_validate_args(ints_set(wr_node64(base_7500(s4), 27, 53, 0, 0, 1, 65), 16 + 31, 1), 78), 23, 0, 6);

fn st_b5(s:ints) -> ints =
  // 24: 64-bit num_props hi32 != 0 -> err 6
  let s0 = rec_chk(run_validate_args(ints_set(wr_node64(base_7500(s), 27, 53, 0, 0, 1, 65), 16 + 39, 1), 78), 24, 0, 6) in
  // 25: 64-bit prop_len hi32 != 0 -> err 6
  let s1 = rec_chk(run_validate_args(ints_set(wr_node64(base_7500(s0), 27, 53, 0, 0, 1, 65), 16 + 47, 1), 78), 25, 0, 6) in
  // 26: name_len = 0 -> err 7
  let s2 = rec_chk(run_validate_args(wr_node32(base_7400(s1), 27, 40, 0, 0, 0, 65), 53), 26, 0, 7) in
  // 27: name_len = 65 -> err 7
  let s3 = rec_chk(run_validate_args(wr_node32(base_7400(s2), 27, 105, 0, 0, 65, 65), 118), 27, 0, 7) in
  // 28: name control char (0x0A) -> err 7
  let s4 = rec_chk(run_validate_args(wr_node32(base_7400(s3), 27, 41, 0, 0, 1, 10), 54), 28, 0, 7) in
  // 29: name DEL char (127) -> err 7
  rec_chk(run_validate_args(wr_node32(base_7400(s4), 27, 41, 0, 0, 1, 127), 54), 29, 0, 7);

fn st_b6(s:ints) -> ints =
  // 30: name high byte (200) -> err 7
  let s0 = rec_chk(run_validate_args(wr_node32(base_7400(s), 27, 41, 0, 0, 1, 200), 54), 30, 0, 7) in
  // 31: truncated name (pos+nh+nlen > buf_len) -> err 8
  let s1 = rec_chk(run_validate_args(wr_node32(base_7400(s0), 27, 50, 0, 0, 10, 65), 45), 31, 0, 8) in
  // 32: non-monotonic end_offset (end_off < pos+nh+nlen) -> err 9
  let s2 = rec_chk(run_validate_args(wr_node32(base_7400(s1), 27, 40, 0, 0, 1, 65), 54), 32, 0, 9) in
  // 33: end_offset == 0 (backwards) -> err 9
  let s3 = rec_chk(run_validate_args(wr_node32(base_7400(s2), 27, 0, 0, 0, 1, 65), 54), 33, 0, 9) in
  // 34: end_offset > buf_len -> err 9
  let s4 = rec_chk(run_validate_args(wr_node32(base_7400(s3), 27, 100, 0, 0, 1, 65), 54), 34, 0, 9) in
  // 35: property_list_len > node body -> err 10
  rec_chk(run_validate_args(wr_node32(base_7400(s4), 27, 45, 1, 5, 1, 65), 58), 35, 0, 10);

fn st_b7(s:ints) -> ints =
  // 36: property_list_len exact fit (45 - 41 = 4) -> OK
  let s0 = rec_chk(run_validate_args(wr_node32(base_7400(s), 27, 45, 1, 4, 1, 65), 58), 36, 1, 0) in
  // 37: 64-bit prop_len > node body -> err 10
  let s1 = rec_chk(run_validate_args(wr_node64(base_7500(s0), 27, 57, 1, 5, 1, 65), 82), 37, 0, 10) in
  // 38: 64-bit prop_len exact fit (57 - 53 = 4) -> OK
  let s2 = rec_chk(run_validate_args(wr_node64(base_7500(s1), 27, 57, 1, 4, 1, 65), 82), 38, 1, 0) in
  // 39: 64-bit end_offset > buf_len -> err 9
  let s3 = rec_chk(run_validate_args(wr_node64(base_7500(s2), 27, 200, 0, 0, 1, 65), 78), 39, 0, 9) in
  // 40: 64-bit name_len=0 -> err 7
  let s4 = rec_chk(run_validate_args(wr_node64(base_7500(s3), 27, 52, 0, 0, 0, 65), 77), 40, 0, 7) in
  // 41: missing sentinel after valid node -> err 4
  rec_chk(run_validate_args(wr_node32(base_7400(s4), 27, 41, 0, 0, 1, 65), 41), 41, 0, 4);

fn st_b8(s:ints) -> ints =
  // 42: name_len=1 with space (32) printable -> OK
  let s0 = rec_chk(run_validate_args(wr_node32(base_7400(s), 27, 41, 0, 0, 1, 32), 54), 42, 1, 0) in
  // 43: name_len=1 with '~' (126) printable -> OK
  rec_chk(run_validate_args(wr_node32(base_7400(s0), 27, 41, 0, 0, 1, 126), 54), 43, 1, 0);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1178753057),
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
