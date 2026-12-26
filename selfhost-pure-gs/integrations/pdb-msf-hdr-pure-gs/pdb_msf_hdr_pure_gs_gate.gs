// GS-CODE-PURE-GS-PDB-MSF-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Microsoft PDB / MSF 7.00 SuperBlock & directory block map.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds).
//
// Region layout (8192 ints):
//   0..4095    : packet byte buffer (1 byte per int)
//   4096..6303 : exact duplicate bitset (2208 ints * 30 bits = 66240 blocks)
//   6400..6463 : touched bitset word indices for O(k) cleanup
//   7000..7009 : parsed output & error status
//   7936..7943 : summary <8i (pass, fail, total, overall_ok, 0, 0, 0, 0)
//   7944..7986 : per-check flags (43 checks: 1=PASS, 0=FAIL)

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

fn pow2_30(k:int) -> int =
  (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : (k == 3) ? 8 :
  (k == 4) ? 16 : (k == 5) ? 32 : (k == 6) ? 64 : (k == 7) ? 128 :
  (k == 8) ? 256 : (k == 9) ? 512 : (k == 10) ? 1024 : (k == 11) ? 2048 :
  (k == 12) ? 4096 : (k == 13) ? 8192 : (k == 14) ? 16384 : (k == 15) ? 32768 :
  (k == 16) ? 65536 : (k == 17) ? 131072 : (k == 18) ? 262144 : (k == 19) ? 524288 :
  (k == 20) ? 1048576 : (k == 21) ? 2097152 : (k == 22) ? 4194304 : (k == 23) ? 8388608 :
  (k == 24) ? 16777216 : (k == 25) ? 33554432 : (k == 26) ? 67108864 : (k == 27) ? 134217728 :
  (k == 28) ? 268435456 : 536870912;

// Exact 32-byte MSF 7.00 magic: "Microsoft C/C++ MSF 7.00\r\n\x1aDS\x00\x00\x00"
fn magic_byte(i:int) -> int =
  (i == 0) ? 77 : (i == 1) ? 105 : (i == 2) ? 99 : (i == 3) ? 114 :
  (i == 4) ? 111 : (i == 5) ? 115 : (i == 6) ? 111 : (i == 7) ? 102 :
  (i == 8) ? 116 : (i == 9) ? 32 : (i == 10) ? 67 : (i == 11) ? 47 :
  (i == 12) ? 67 : (i == 13) ? 43 : (i == 14) ? 43 : (i == 15) ? 32 :
  (i == 16) ? 77 : (i == 17) ? 83 : (i == 18) ? 70 : (i == 19) ? 32 :
  (i == 20) ? 55 : (i == 21) ? 46 : (i == 22) ? 48 : (i == 23) ? 48 :
  (i == 24) ? 13 : (i == 25) ? 10 : (i == 26) ? 26 : (i == 27) ? 68 :
  (i == 28) ? 83 : 0;

fn write_magic_step(s:ints, i:int, _arg:int) -> ints =
  ints_set(s, i, magic_byte(i));

fn write_valid_hdr(s:ints, blk_sz:int, fbm:int, nblks:int, ndb:int, unk:int, map_addr:int) -> ints =
  let s1 = iterate(write_magic_step, 32, s, 0) in
  let s2 = w_le32(s1, 32, blk_sz) in
  let s3 = w_le32(s2, 36, fbm) in
  let s4 = w_le32(s3, 40, nblks) in
  let s5 = w_le32(s4, 44, ndb) in
  let s6 = w_le32(s5, 48, unk) in
  w_le32(s6, 52, map_addr);

fn check_magic_step(s:ints, i:int, _arg:int) -> ints =
  let cur = ints_get(s, 7009, 0) in
  let ok = (r_u8(s, i) == magic_byte(i)) ? 1 : 0 in
  ints_set(s, 7009, (cur == 1) ? ok : 0);

fn clear_seen_step(s:ints, i:int, _arg:int) -> ints =
  let widx = ints_get(s, 6400 + i, -1) in
  (widx >= 0) ? ints_set(s, 4096 + widx, 0) : s;

fn clear_seen_init_step(s:ints, i:int, _arg:int) -> ints =
  ints_set(s, 6400 + i, -1);

fn clear_seen(s:ints) -> ints =
  let s1 = iterate(clear_seen_step, 64, s, 0) in
  iterate(clear_seen_init_step, 64, s1, 0);

fn mark_bp_new(s:ints, i:int, widx:int, new_word:int) -> ints =
  let s1 = ints_set(s, 4096 + widx, new_word) in
  let s2 = ints_set(s1, 6400 + i, widx) in
  let cnt = ints_get(s2, 7007, 0) in
  ints_set(s2, 7007, cnt + 1);

fn mark_bp_seen(s:ints, i:int, bp:int) -> ints =
  let widx = bp / 30 in
  let bit = pow2_30(bp % 30) in
  let word = ints_get(s, 4096 + widx, 0) in
  ((word & bit) != 0) ? ints_set(s, 7000, 17) : mark_bp_new(s, i, widx, word | bit);

fn check_bp_body(s:ints, i:int) -> ints =
  let blk_sz = ints_get(s, 7001, 0) in
  let nblks = ints_get(s, 7003, 0) in
  let map_addr = ints_get(s, 7005, 0) in
  let off = (map_addr * blk_sz) + (i * 4) in
  let bp = r_le32_pos(s, off) in
  (bp < 0) ? ints_set(s, 7000, 15) :
  (bp < 3) ? ints_set(s, 7000, 14) :
  (bp >= nblks) ? ints_set(s, 7000, 15) :
  (bp == map_addr) ? ints_set(s, 7000, 16) :
  mark_bp_seen(s, i, bp);

fn check_bp_step(s:ints, i:int, _arg:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let count = ints_get(s, 7006, 0) in
  ((st != 0) || (i >= count)) ? s : check_bp_body(s, i);

fn run_bp_loop(s:ints) -> ints =
  let s1 = iterate(check_bp_step, 64, s, 0) in
  clear_seen(s1);

fn validate_block_map_body(s:ints, buf_len:int) -> ints =
  let blk_sz = ints_get(s, 7001, 0) in
  let dir_blocks = ints_get(s, 7006, 0) in
  let map_addr = ints_get(s, 7005, 0) in
  let map_off = map_addr * blk_sz in
  let map_bytes = dir_blocks * 4 in
  (dir_blocks > 64) ? ints_set(s, 7000, 11) :
  ((map_off < 0) || (map_off + map_bytes > buf_len)) ? ints_set(s, 7000, 13) :
  run_bp_loop(s);

fn validate_block_map(s:ints, buf_len:int, check_map:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  ((st != 0) || (check_map == 0)) ? s : validate_block_map_body(s, buf_len);

fn is_valid_blk_sz(v:int) -> int =
  ((v == 512) || (v == 1024) || (v == 2048) || (v == 4096)) ? 1 : 0;

fn validate_dir_blocks(s:ints, blk_sz:int, nblks:int, ndb:int) -> ints =
  let dir_blocks = (ndb + blk_sz - 1) / blk_sz in
  let s6 = ints_set(s, 7006, dir_blocks) in
  ((dir_blocks < 1) || (dir_blocks > (nblks - 3)) || (dir_blocks > 1024)) ? ints_set(s6, 7000, 11) :
  ((dir_blocks * 4) > blk_sz) ? ints_set(s6, 7000, 12) :
  s6;

fn validate_fields(s:ints) -> ints =
  let blk_sz = r_le32_pos(s, 32) in
  let fbm = r_le32_pos(s, 36) in
  let nblks = r_le32_pos(s, 40) in
  let ndb = r_le32_pos(s, 44) in
  let unk = r_le32_pos(s, 48) in
  let map_addr = r_le32_pos(s, 52) in
  let s1 = ints_set(s, 7001, blk_sz) in
  let s2 = ints_set(s1, 7002, fbm) in
  let s3 = ints_set(s2, 7003, nblks) in
  let s4 = ints_set(s3, 7004, ndb) in
  let s5 = ints_set(s4, 7005, map_addr) in
  (is_valid_blk_sz(blk_sz) == 0) ? ints_set(s5, 7000, 3) :
  ((fbm != 1) && (fbm != 2)) ? ints_set(s5, 7000, 4) :
  ((nblks < 4) || (nblks > 65536)) ? ints_set(s5, 7000, 5) :
  (unk != 0) ? ints_set(s5, 7000, 6) :
  (ndb <= 0) ? ints_set(s5, 7000, 7) :
  ((ndb & 3) != 0) ? ints_set(s5, 7000, 8) :
  (ndb > 16777216) ? ints_set(s5, 7000, 9) :
  ((map_addr < 3) || (map_addr >= nblks)) ? ints_set(s5, 7000, 10) :
  validate_dir_blocks(s5, blk_sz, nblks, ndb);

fn validate_after_magic(s:ints, buf_len:int, check_map:int) -> ints =
  let s4 = iterate(check_magic_step, 32, s, 0) in
  let ok = ints_get(s4, 7009, 0) in
  (ok != 1) ? ints_set(s4, 7000, 2) :
  validate_block_map(validate_fields(s4), buf_len, check_map);

fn validate_msf(s:ints, buf_len:int, check_map:int) -> ints =
  let s1 = ints_set(s, 7000, 0) in
  let s2 = ints_set(s1, 7007, 0) in
  let s3 = ints_set(s2, 7009, 1) in
  (buf_len < 56) ? ints_set(s3, 7000, 1) : validate_after_magic(s3, buf_len, check_map);

// Single-use linear check recorders
fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, (got == expected) ? 1 : 0);

fn chk_ok_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, ((st == 0) && (got == expected)) ? 1 : 0);

// --- Check groups ---

fn run_group_1(s:ints) -> ints =
  let c0 = chk_eq(validate_msf(write_valid_hdr(s, 512, 1, 16, 256, 0, 3), 56, 0), 0, 7000, 0) in
  let c1 = chk_eq(validate_msf(write_valid_hdr(c0, 1024, 1, 32, 512, 0, 4), 56, 0), 1, 7000, 0) in
  let c2 = chk_eq(validate_msf(write_valid_hdr(c1, 2048, 2, 64, 1024, 0, 5), 56, 0), 2, 7000, 0) in
  let c3 = chk_eq(validate_msf(write_valid_hdr(c2, 4096, 1, 100, 1024, 0, 5), 56, 0), 3, 7000, 0) in
  let c4 = chk_eq(c3, 4, 7002, 1) in
  let c6 = chk_eq(c4, 6, 7001, 4096) in
  let c7 = chk_eq(c6, 7, 7003, 100) in
  let c8 = chk_eq(c7, 8, 7004, 1024) in
  let c9 = chk_eq(c8, 9, 7005, 5) in
  chk_ok_eq(validate_msf(write_valid_hdr(c9, 4096, 2, 100, 1024, 0, 5), 56, 0), 5, 7002, 2);

fn run_group_2(s:ints) -> ints =
  let c10 = chk_ok_eq(validate_msf(write_valid_hdr(s, 512, 1, 16, 516, 0, 3), 56, 0), 10, 7006, 2) in
  let c11 = chk_ok_eq(validate_msf(write_valid_hdr(c10, 512, 1, 16, 512, 0, 3), 56, 0), 11, 7006, 1) in
  let c12 = chk_eq(validate_msf(write_valid_hdr(c11, 512, 1, 16, 512, 0, 3), 55, 0), 12, 7000, 1) in
  let c13 = chk_eq(validate_msf(c12, 0, 0), 13, 7000, 1) in
  let c14 = chk_eq(validate_msf(c13, 32, 0), 14, 7000, 1) in
  let c15 = chk_eq(validate_msf(ints_set(write_valid_hdr(c14, 512, 1, 16, 512, 0, 3), 0, 109), 56, 0), 15, 7000, 2) in
  let c16 = chk_eq(validate_msf(ints_set(write_valid_hdr(c15, 512, 1, 16, 512, 0, 3), 20, 54), 56, 0), 16, 7000, 2) in
  let c17 = chk_eq(validate_msf(ints_set(write_valid_hdr(c16, 512, 1, 16, 512, 0, 3), 31, 1), 56, 0), 17, 7000, 2) in
  let c18 = chk_eq(validate_msf(ints_set(write_valid_hdr(c17, 512, 1, 16, 512, 0, 3), 24, 10), 56, 0), 18, 7000, 2) in
  chk_eq(validate_msf(ints_set(write_valid_hdr(c18, 512, 1, 16, 512, 0, 3), 26, 27), 56, 0), 19, 7000, 2);

fn run_group_3(s:ints) -> ints =
  let c20 = chk_eq(validate_msf(write_valid_hdr(s, 256, 1, 16, 512, 0, 3), 56, 0), 20, 7000, 3) in
  let c21 = chk_eq(validate_msf(write_valid_hdr(c20, 8192, 1, 16, 512, 0, 3), 56, 0), 21, 7000, 3) in
  let c22 = chk_eq(validate_msf(write_valid_hdr(c21, 0, 1, 16, 512, 0, 3), 56, 0), 22, 7000, 3) in
  let c23 = chk_eq(validate_msf(write_valid_hdr(c22, 1536, 1, 16, 512, 0, 3), 56, 0), 23, 7000, 3) in
  let c24 = chk_eq(validate_msf(write_valid_hdr(c23, 512, 0, 16, 512, 0, 3), 56, 0), 24, 7000, 4) in
  let c25 = chk_eq(validate_msf(write_valid_hdr(c24, 512, 3, 16, 512, 0, 3), 56, 0), 25, 7000, 4) in
  let c26 = chk_eq(validate_msf(write_valid_hdr(c25, 512, 1, 3, 512, 0, 3), 56, 0), 26, 7000, 5) in
  let c27 = chk_eq(validate_msf(write_valid_hdr(c26, 512, 1, 0, 512, 0, 3), 56, 0), 27, 7000, 5) in
  let c28 = chk_eq(validate_msf(write_valid_hdr(c27, 512, 1, 65537, 512, 0, 3), 56, 0), 28, 7000, 5) in
  chk_eq(validate_msf(write_valid_hdr(c28, 512, 1, 16, 512, 1, 3), 56, 0), 29, 7000, 6);

fn run_group_4(s:ints) -> ints =
  let c30 = chk_eq(validate_msf(write_valid_hdr(s, 512, 1, 16, 0, 0, 3), 56, 0), 30, 7000, 7) in
  let c31 = chk_eq(validate_msf(write_valid_hdr(c30, 512, 1, 16, 1025, 0, 3), 56, 0), 31, 7000, 8) in
  let c32 = chk_eq(validate_msf(write_valid_hdr(c31, 512, 1, 16, 16777220, 0, 3), 56, 0), 32, 7000, 9) in
  let c33 = chk_eq(validate_msf(write_valid_hdr(c32, 512, 1, 16, 512, 0, 2), 56, 0), 33, 7000, 10) in
  let c34 = chk_eq(validate_msf(write_valid_hdr(c33, 512, 1, 16, 512, 0, 16), 56, 0), 34, 7000, 10) in
  let c35 = chk_eq(validate_msf(write_valid_hdr(c34, 512, 1, 5, 2048, 0, 3), 56, 0), 35, 7000, 11) in
  chk_eq(validate_msf(write_valid_hdr(c35, 512, 1, 200, 66048, 0, 3), 56, 0), 36, 7000, 12);

fn run_group_5(s:ints) -> ints =
  let b37 = w_le32(w_le32(write_valid_hdr(s, 512, 1, 8, 1024, 0, 3), 1536, 4), 1540, 5) in
  let c37 = chk_ok_eq(validate_msf(b37, 2048, 1), 37, 7007, 2) in
  let c38 = chk_eq(validate_msf(c37, 1540, 1), 38, 7000, 13) in
  let c39 = chk_eq(validate_msf(w_le32(w_le32(c38, 1536, 1), 1540, 5), 2048, 1), 39, 7000, 14) in
  let c40 = chk_eq(validate_msf(w_le32(w_le32(c39, 1536, 4), 1540, 8), 2048, 1), 40, 7000, 15) in
  let c41 = chk_eq(validate_msf(w_le32(w_le32(c40, 1536, 4), 1540, 3), 2048, 1), 41, 7000, 16) in
  chk_eq(validate_msf(w_le32(w_le32(c41, 1536, 4), 1540, 4), 2048, 1), 42, 7000, 17);

fn inc_slot(s:ints, slot:int) -> ints =
  let cur = ints_get(s, slot, 0) in
  ints_set(s, slot, cur + 1);

fn sum_step(s:ints, i:int, _arg:int) -> ints =
  let v = ints_get(s, 7944 + i, 0) in
  (v == 1) ? inc_slot(s, 7936) : inc_slot(s, 7937);

fn finalize(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 7936, 0), 7937, 0) in
  let s2 = iterate(sum_step, 43, s1, 0) in
  let p = ints_get(s2, 7936, 0) in
  let f = ints_get(s2, 7937, 0) in
  let s3 = ints_set(s2, 7938, 43) in
  let s4 = ints_set(s3, 7939, ((p == 43) && (f == 0)) ? 1 : 0) in
  let s5 = ints_set(s4, 7940, 0) in
  let s6 = ints_set(s5, 7941, 0) in
  let s7 = ints_set(s6, 7942, 0) in
  ints_set(s7, 7943, 0);

fn main(s:ints) -> ints =
  let s0 = iterate(clear_seen_init_step, 64, s, 0) in
  let s1 = run_group_1(s0) in
  let s2 = run_group_2(s1) in
  let s3 = run_group_3(s2) in
  let s4 = run_group_4(s3) in
  let s5 = run_group_5(s4) in
  finalize(s5);
