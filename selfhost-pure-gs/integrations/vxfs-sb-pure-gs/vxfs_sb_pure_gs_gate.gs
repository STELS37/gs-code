// GS-CODE-PURE-GS-VXFS-SB-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Veritas VxFS Superblock (LE magic 0xA501FCF5).
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1023    : superblock byte buffer (1 byte per int)
//   7000..7012 : parsed output & error status
//   7936..7943 : summary <8i (pass, fail, total, overall_ok, 0, 0, 0, 0)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn r_u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn r_le32_lo(s:ints, off:int) -> int =
  (ints_get(s, off, 0) & 255)
  + ((ints_get(s, off + 1, 0) & 255) * 256)
  + ((ints_get(s, off + 2, 0) & 255) * 65536);

// Returns -1 if byte3 >= 128 (avoids signed i32 bit-31 overflow);
// otherwise returns full non-negative LE32 value.
fn r_le32_pos(s:ints, off:int) -> int =
  let b3 = ints_get(s, off + 3, 0) & 255 in
  (b3 >= 128) ? -1 : (r_le32_lo(s, off) + (b3 * 16777216));

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = ints_set(s, off, v & 255) in
  let s2 = ints_set(s1, off + 1, (v / 256) & 255) in
  let s3 = ints_set(s2, off + 2, (v / 65536) & 255) in
  ints_set(s3, off + 3, (v / 16777216) & 255);

fn w_le32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn zero_vol_step(s:ints, i:int, _arg:int) -> ints =
  ints_set(s, 52 + i, 0);

fn fill_vol_step(s:ints, i:int, ch:int) -> ints =
  ints_set(s, 52 + i, ch);

fn write_rootvol(s:ints) -> ints =
  let s0 = iterate(zero_vol_step, 16, s, 0) in
  let s1 = ints_set(s0, 52, 114) in // r
  let s2 = ints_set(s1, 53, 111) in // o
  let s3 = ints_set(s2, 54, 111) in // o
  let s4 = ints_set(s3, 55, 116) in // t
  let s5 = ints_set(s4, 56, 118) in // v
  let s6 = ints_set(s5, 57, 111) in // o
  ints_set(s6, 58, 108);            // l

fn write_valid_sb(s:ints, ver:int, bsize:int, sz:int, dsize:int, ninode:int, ndsb:int, clean:int, loglen:int, ctime:int) -> ints =
  let s1 = w_le32_raw(s, 0, 245, 252, 1, 165) in // LE32 0xA501FCF5
  let s2 = w_le32(s1, 4, ver) in
  let s3 = w_le32(s2, 8, ctime) in
  let s4 = w_le32(s3, 24, bsize) in
  let s5 = w_le32(s4, 28, sz) in
  let s6 = w_le32(s5, 32, dsize) in
  let s7 = w_le32(s6, 36, ninode) in
  let s8 = w_le32(s7, 40, ndsb) in
  let s9 = w_le32(s8, 44, clean) in
  let s10 = w_le32(s9, 48, loglen) in
  write_rootvol(s10);

fn is_valid_bsize(v:int) -> int =
  ((v == 1024) || (v == 2048) || (v == 4096) || (v == 8192)) ? 1 : 0;

fn check_magic_vxfs(s:ints) -> int =
  let b0 = r_u8(s, 0) in
  let b1 = r_u8(s, 1) in
  let b2 = r_u8(s, 2) in
  let b3 = r_u8(s, 3) in
  ((b0 == 245) && (b1 == 252) && (b2 == 1) && (b3 == 165)) ? 1 : 0;

fn vol_step_nz(s:ints, b:int) -> ints =
  let nul = ints_get(s, 7012, 0) in
  let vlen = ints_get(s, 7010, 0) in
  (nul == 1) ? ints_set(s, 7011, 13) :
  ((b < 32) || (b >= 127)) ? ints_set(s, 7011, 12) :
  ints_set(s, 7010, vlen + 1);

fn vol_step(s:ints, i:int, _arg:int) -> ints =
  let err = ints_get(s, 7011, 0) in
  let b = r_u8(s, 52 + i) in
  (err != 0) ? s :
  (b == 0) ? ints_set(s, 7012, 1) :
  vol_step_nz(s, b);

fn validate_volname(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 7010, 0), 7011, 0), 7012, 0) in
  let s2 = iterate(vol_step, 16, s1, 0) in
  let err = ints_get(s2, 7011, 0) in
  (err != 0) ? ints_set(s2, 7000, err) : s2;

fn validate_fields(s:ints) -> ints =
  let ver = r_le32_pos(s, 4) in
  let ctime = r_le32_pos(s, 8) in
  let bsize = r_le32_pos(s, 24) in
  let sz = r_le32_pos(s, 28) in
  let dsize = r_le32_pos(s, 32) in
  let ninode = r_le32_pos(s, 36) in
  let ndsb = r_le32_pos(s, 40) in
  let clean = r_le32_pos(s, 44) in
  let loglen = r_le32_pos(s, 48) in
  let s1 = ints_set(s, 7001, ver) in
  let s2 = ints_set(s1, 7002, ctime) in
  let s3 = ints_set(s2, 7003, bsize) in
  let s4 = ints_set(s3, 7004, sz) in
  let s5 = ints_set(s4, 7005, dsize) in
  let s6 = ints_set(s5, 7006, ninode) in
  let s7 = ints_set(s6, 7007, ndsb) in
  let s8 = ints_set(s7, 7008, clean) in
  let s9 = ints_set(s8, 7009, loglen) in
  ((ver < 1) || (ver > 15)) ? ints_set(s9, 7000, 3) :
  (is_valid_bsize(bsize) == 0) ? ints_set(s9, 7000, 4) :
  (sz <= 0) ? ints_set(s9, 7000, 5) :
  ((dsize <= 0) || (dsize > sz)) ? ints_set(s9, 7000, 6) :
  (ndsb < 1) ? ints_set(s9, 7000, 7) :
  (ninode < 1) ? ints_set(s9, 7000, 8) :
  (ctime <= 0) ? ints_set(s9, 7000, 9) :
  ((clean < 0) || (clean > 255)) ? ints_set(s9, 7000, 10) :
  ((loglen <= 0) || (loglen > sz)) ? ints_set(s9, 7000, 11) :
  validate_volname(s9);

fn validate_after_len(s:ints) -> ints =
  let mag = check_magic_vxfs(s) in
  (mag != 1) ? ints_set(s, 7000, 2) : validate_fields(s);

fn validate_vxfs(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 7000, 0) in
  (buf_len < 1024) ? ints_set(s1, 7000, 1) : validate_after_len(s1);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, (got == expected) ? 1 : 0);

fn chk_ok_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, ((st == 0) && (got == expected)) ? 1 : 0);

// --- Check groups ---

fn run_g1(s:ints) -> ints =
  let c0 = chk_eq(validate_vxfs(write_valid_sb(s, 7, 1024, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 0, 7000, 0) in
  let c1 = chk_eq(validate_vxfs(write_valid_sb(c0, 7, 2048, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 1, 7000, 0) in
  let c2 = chk_eq(validate_vxfs(write_valid_sb(c1, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 2, 7000, 0) in
  let c3 = chk_eq(validate_vxfs(write_valid_sb(c2, 7, 8192, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 3, 7000, 0) in
  let c4 = chk_eq(validate_vxfs(write_valid_sb(c3, 1, 4096, 1048576, 1000000, 4096, 2, 0, 4096, 1700000000), 1024), 4, 7000, 0) in
  let c5 = chk_eq(validate_vxfs(write_valid_sb(c4, 15, 4096, 1048576, 1000000, 4096, 2, 255, 4096, 1700000000), 1024), 5, 7000, 0) in
  let c6 = chk_ok_eq(validate_vxfs(write_valid_sb(c5, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 6, 7001, 7) in
  let c7 = chk_eq(c6, 7, 7003, 4096) in
  let c8 = chk_eq(c7, 8, 7004, 1048576) in
  let c9 = chk_eq(c8, 9, 7005, 1000000) in
  let c10 = chk_eq(c9, 10, 7007, 2) in
  chk_eq(c10, 11, 7009, 4096);

fn run_g2(s:ints) -> ints =
  let c12 = chk_ok_eq(validate_vxfs(write_valid_sb(s, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 12, 7010, 7) in
  let c13 = chk_ok_eq(validate_vxfs(iterate(zero_vol_step, 16, c12, 0), 1024), 13, 7010, 0) in
  let c14 = chk_ok_eq(validate_vxfs(iterate(fill_vol_step, 16, c13, 65), 1024), 14, 7010, 16) in
  let c15 = chk_eq(validate_vxfs(write_valid_sb(c14, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1023), 15, 7000, 1) in
  let c16 = chk_eq(validate_vxfs(c15, 0), 16, 7000, 1) in
  let c17 = chk_eq(validate_vxfs(c16, 512), 17, 7000, 1) in
  let c18 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c17, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 0, 0), 1024), 18, 7000, 2) in
  let c19 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c18, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1, 0), 1024), 19, 7000, 2) in
  let c20 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c19, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 2, 0), 1024), 20, 7000, 2) in
  let c21 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c20, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 3, 164), 1024), 21, 7000, 2) in
  chk_eq(validate_vxfs(w_le32_raw(c21, 0, 0, 0, 0, 0), 1024), 22, 7000, 2);

fn run_g3(s:ints) -> ints =
  let c23 = chk_eq(validate_vxfs(write_valid_sb(s, 0, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 23, 7000, 3) in
  let c24 = chk_eq(validate_vxfs(write_valid_sb(c23, 16, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 24, 7000, 3) in
  let c25 = chk_eq(validate_vxfs(w_le32_raw(write_valid_sb(c24, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 4, 0, 0, 0, 128), 1024), 25, 7000, 3) in
  let c26 = chk_eq(validate_vxfs(write_valid_sb(c25, 7, 512, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 26, 7000, 4) in
  let c27 = chk_eq(validate_vxfs(write_valid_sb(c26, 7, 16384, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 27, 7000, 4) in
  let c28 = chk_eq(validate_vxfs(write_valid_sb(c27, 7, 3072, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 28, 7000, 4) in
  let c29 = chk_eq(validate_vxfs(write_valid_sb(c28, 7, 4096, 0, 1000000, 4096, 2, 90, 4096, 1700000000), 1024), 29, 7000, 5) in
  let c30 = chk_eq(validate_vxfs(w_le32_raw(write_valid_sb(c29, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 28, 0, 0, 0, 128), 1024), 30, 7000, 5) in
  let c31 = chk_eq(validate_vxfs(write_valid_sb(c30, 7, 4096, 1048576, 0, 4096, 2, 90, 4096, 1700000000), 1024), 31, 7000, 6) in
  chk_eq(validate_vxfs(write_valid_sb(c31, 7, 4096, 1048576, 1048577, 4096, 2, 90, 4096, 1700000000), 1024), 32, 7000, 6);

fn run_g4(s:ints) -> ints =
  let c33 = chk_eq(validate_vxfs(write_valid_sb(s, 7, 4096, 1048576, 1000000, 4096, 0, 90, 4096, 1700000000), 1024), 33, 7000, 7) in
  let c34 = chk_eq(validate_vxfs(write_valid_sb(c33, 7, 4096, 1048576, 1000000, 0, 2, 90, 4096, 1700000000), 1024), 34, 7000, 8) in
  let c35 = chk_eq(validate_vxfs(write_valid_sb(c34, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 0), 1024), 35, 7000, 9) in
  let c36 = chk_eq(validate_vxfs(w_le32_raw(write_valid_sb(c35, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 8, 0, 0, 0, 128), 1024), 36, 7000, 9) in
  let c37 = chk_eq(validate_vxfs(write_valid_sb(c36, 7, 4096, 1048576, 1000000, 4096, 2, 256, 4096, 1700000000), 1024), 37, 7000, 10) in
  let c38 = chk_eq(validate_vxfs(w_le32_raw(write_valid_sb(c37, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 44, 0, 0, 0, 128), 1024), 38, 7000, 10) in
  let c39 = chk_eq(validate_vxfs(write_valid_sb(c38, 7, 4096, 1048576, 1000000, 4096, 2, 90, 0, 1700000000), 1024), 39, 7000, 11) in
  let c40 = chk_eq(validate_vxfs(write_valid_sb(c39, 7, 4096, 1048576, 1000000, 4096, 2, 90, 1048577, 1700000000), 1024), 40, 7000, 11) in
  let c41 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c40, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 54, 7), 1024), 41, 7000, 12) in
  let c42 = chk_eq(validate_vxfs(ints_set(write_valid_sb(c41, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 54, 128), 1024), 42, 7000, 12) in
  chk_eq(validate_vxfs(ints_set(write_valid_sb(c42, 7, 4096, 1048576, 1000000, 4096, 2, 90, 4096, 1700000000), 62, 65), 1024), 43, 7000, 13);

fn inc_slot(s:ints, slot:int) -> ints =
  let cur = ints_get(s, slot, 0) in
  ints_set(s, slot, cur + 1);

fn sum_step(s:ints, i:int, _arg:int) -> ints =
  let v = ints_get(s, 7944 + i, 0) in
  (v == 1) ? inc_slot(s, 7936) : inc_slot(s, 7937);

fn finalize(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 7936, 0), 7937, 0) in
  let s2 = iterate(sum_step, 44, s1, 0) in
  let p = ints_get(s2, 7936, 0) in
  let f = ints_get(s2, 7937, 0) in
  let s3 = ints_set(s2, 7938, 44) in
  let s4 = ints_set(s3, 7939, ((p == 44) && (f == 0)) ? 1 : 0) in
  let s5 = ints_set(s4, 7940, 0) in
  let s6 = ints_set(s5, 7941, 0) in
  let s7 = ints_set(s6, 7942, 0) in
  ints_set(s7, 7943, 0);

fn main(s:ints) -> ints =
  finalize(run_g4(run_g3(run_g2(run_g1(s)))));
