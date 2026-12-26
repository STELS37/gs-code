// Amiga Rigid Disk Block ("RDSK", 256-byte BE) Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input RDB wire bytes (big-endian)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=summed_longs, 1026=host_id, 1027=block_bytes,
//     1028=flags_lo, 1029=cyls_lo, 1030=secs_lo, 1031=heads_lo,
//     1032=rdb_lo, 1033=rdb_hi, 1034=lo_cyl, 1035=hi_cyl,
//     1036=csum_hi, 1037=csum_lo, 1038=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x5244534B)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (BE32 as (hi16, lo16), zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbh16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn rbl16(s:ints, o:int) -> int = u8(s, o + 2) * 256 + u8(s, o + 3);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wbu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);
fn wbu32(s:ints, i:int, hi:int, lo:int) -> ints =
  wbu16(wbu16(s, i, hi), i + 2, lo);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_eq(ah:int, al:int, bh:int, bl:int) -> int = (ah == bh && al == bl) ? 1 : 0;
fn u32_is_zero(h:int, l:int) -> int = (h == 0 && l == 0) ? 1 : 0;
fn u32_is_end(h:int, l:int) -> int = (h == 65535 && l == 65535) ? 1 : 0;
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;
fn u32_le(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al <= bl)) ? 1 : 0;
fn u32_pos_i32(h:int, l:int) -> int =
  (h < 32768 && (h != 0 || l != 0)) ? 1 : 0;

// List pointer rule: 0xFFFFFFFF (end) OR non-zero with bit-31 clear
fn ptr_ok(h:int, l:int) -> int =
  u32_is_end(h, l) != 0 ? 1 :
  (u32_is_zero(h, l) == 0 && h < 32768) ? 1 : 0;

fn blkbytes_ok(h:int, l:int) -> int =
  (h == 0 && (l == 512 || l == 1024 || l == 2048 || l == 4096)) ? 1 : 0;

// ---------------------------------------------------------------------------
// 64-word BE32 mod-2^32 checksum accumulator in s[1036]=hi, s[1037]=lo
// ---------------------------------------------------------------------------
fn csum_step(s:ints, i:int, _d:int) -> ints =
  let o = i * 4 in
  let wh = rbh16(s, o) in
  let wl = rbl16(s, o) in
  let lo0 = r(s, 1037) + wl in
  let c = lo0 >> 16 in
  let lo1 = lo0 & 65535 in
  let hi1 = (r(s, 1036) + wh + c) & 65535 in
  w(w(s, 1036, hi1), 1037, lo1);

fn calc_csum(s:ints) -> ints =
  iterate(csum_step, 64, w(w(s, 1036, 0), 1037, 0), 0);

// ---------------------------------------------------------------------------
// RDB Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 256 B)
//   2  = invalid magic (expected "RDSK" = 0x52 0x44 0x53 0x4B)
//   3  = invalid rdb_SummedLongs (!= 64)
//   4  = invalid 32-bit modular checksum (!= 0)
//   5  = invalid rdb_HostID (> 7)
//   6  = invalid rdb_BlockBytes (not in {512, 1024, 2048, 4096})
//   7  = reserved bits set in rdb_Flags (outside 0x0000007F)
//   8  = invalid CHS geometry (cyls/secs/heads == 0 or negative)
//   9  = invalid rdb_RDBBlocksLo > rdb_RDBBlocksHi
//   10 = invalid rdb_LoCylinder <= rdb_HiCylinder < rdb_Cylinders
//   11 = invalid list pointer (bad_block / partition / fs_header)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_ptrs(s:ints) -> ints =
  let bbh = rbh16(s, 24) in let bbl = rbl16(s, 24) in
  let pth = rbh16(s, 28) in let ptl = rbl16(s, 28) in
  let fsh = rbh16(s, 32) in let fsl = rbl16(s, 32) in
  (ptr_ok(bbh, bbl) == 0 || ptr_ok(pth, ptl) == 0 || ptr_ok(fsh, fsl) == 0)
    ? __l_fail(s, 11)
    : w(s, 1024, 0);

fn __l_check_geom(s:ints) -> ints =
  let ch = rbh16(s, 64) in let cl = rbl16(s, 64) in
  let sh = rbh16(s, 68) in let sl = rbl16(s, 68) in
  let hh = rbh16(s, 72) in let hl = rbl16(s, 72) in
  let rlh = rbh16(s, 128) in let rll = rbl16(s, 128) in
  let rhh = rbh16(s, 132) in let rhl = rbl16(s, 132) in
  let lch = rbh16(s, 136) in let lcl = rbl16(s, 136) in
  let hch = rbh16(s, 140) in let hcl = rbl16(s, 140) in
  let s1 = w(w(w(w(w(w(w(s,
    1029, cl), 1030, sl), 1031, hl),
    1032, rll), 1033, rhl), 1034, lcl), 1035, hcl) in
  (u32_pos_i32(ch, cl) == 0 || u32_pos_i32(sh, sl) == 0 || u32_pos_i32(hh, hl) == 0)
    ? __l_fail(s1, 8) :
  u32_le(rlh, rll, rhh, rhl) == 0 ? __l_fail(s1, 9) :
  (u32_le(lch, lcl, hch, hcl) == 0 || u32_lt(hch, hcl, ch, cl) == 0)
    ? __l_fail(s1, 10) :
  __l_check_ptrs(s1);

fn __l_check_fields(s:ints) -> ints =
  let hid_h = rbh16(s, 12) in let hid_l = rbl16(s, 12) in
  let bb_h  = rbh16(s, 16) in let bb_l  = rbl16(s, 16) in
  let fl_h  = rbh16(s, 20) in let fl_l  = rbl16(s, 20) in
  let s1 = w(w(w(s, 1026, hid_l), 1027, bb_l), 1028, fl_l) in
  (hid_h != 0 || hid_l > 7) ? __l_fail(s1, 5) :
  blkbytes_ok(bb_h, bb_l) == 0 ? __l_fail(s1, 6) :
  // Defined rdb_Flags mask: 0x0000007F -> reserved low mask = 0xFF80 = 65408
  (fl_h != 0 || (fl_l & 65408) != 0) ? __l_fail(s1, 7) :
  __l_check_geom(s1);

fn __l_check_sum(s:ints) -> ints =
  let slh = rbh16(s, 4) in let sll = rbl16(s, 4) in
  let s1 = w(s, 1025, sll) in
  u32_eq(slh, sll, 0, 64) == 0 ? __l_fail(s1, 3) :
  let s2 = calc_csum(s1) in
  (r(s2, 1036) != 0 || r(s2, 1037) != 0) ? __l_fail(s2, 4) :
  __l_check_fields(s2);

fn parse_rdb(s:ints, in_len:int) -> ints =
  let s1 = w(w(s, 1038, in_len), 1024, 0) in
  in_len < 256 ? __l_fail(s1, 1) :
  (u8(s1, 0) == 82 && u8(s1, 1) == 68 && u8(s1, 2) == 83 && u8(s1, 3) == 75)
    ? __l_check_sum(s1)
    : __l_fail(s1, 2);

// ---------------------------------------------------------------------------
// Synthetic RDB builder with exact mod-2^32 checksum sealing
// ---------------------------------------------------------------------------
fn seal_csum(s:ints) -> ints =
  let s1 = calc_csum(wbu32(s, 8, 0, 0)) in
  let sh = r(s1, 1036) in
  let sl = r(s1, 1037) in
  let cl = sl == 0 ? 0 : (65536 - sl) in
  let ch = sl == 0 ? ((65536 - sh) & 65535) : ((65535 - sh) & 65535) in
  wbu32(s1, 8, ch, cl);

fn put_rdb(s:ints, hid:int, bb:int, fl_h:int, fl_l:int,
           cyls:int, secs:int, heads:int,
           rlo:int, rhi:int, lcyl:int, hcyl:int,
           bbp_h:int, bbp_l:int, ptp_h:int, ptp_l:int, fsp_h:int, fsp_l:int) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wb4(s0, 0, 82, 68, 83, 75) in // "RDSK"
  let s2 = wbu32(s1, 4, 0, 64) in
  let s3 = wbu32(s2, 12, 0, hid) in
  let s4 = wbu32(s3, 16, 0, bb) in
  let s5 = wbu32(s4, 20, fl_h, fl_l) in
  let s6 = wbu32(s5, 24, bbp_h, bbp_l) in
  let s7 = wbu32(s6, 28, ptp_h, ptp_l) in
  let s8 = wbu32(s7, 32, fsp_h, fsp_l) in
  let s9 = wbu32(s8, 36, 65535, 65535) in
  let s10 = wbu32(s9, 64, 0, cyls) in
  let s11 = wbu32(s10, 68, 0, secs) in
  let s12 = wbu32(s11, 72, 0, heads) in
  let s13 = wbu32(s12, 128, 0, rlo) in
  let s14 = wbu32(s13, 132, 0, rhi) in
  let s15 = wbu32(s14, 136, 0, lcyl) in
  seal_csum(wbu32(s15, 140, 0, hcyl));

fn put_ok(s:ints) -> ints =
  put_rdb(s, 7, 512, 0, 1, 1000, 63, 16, 0, 2015, 2, 999,
          65535, 65535, 0, 1, 0, 2);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard 512B RDB
  let s0 = chk_eq(parse_rdb(put_ok(s), 256), 0, 1024, 0) in
  // 1: reject truncated buffer (0 B)
  let s1 = chk_eq(parse_rdb(put_ok(s0), 0), 1, 1024, 1) in
  // 2: reject truncated buffer (255 B)
  let s2 = chk_eq(parse_rdb(put_ok(s1), 255), 2, 1024, 1) in
  // 3: accept exact 256 B
  let s3 = chk_eq(parse_rdb(put_ok(s2), 256), 3, 1024, 0) in
  // 4: accept larger buffer 512 B
  let s4 = chk_eq(parse_rdb(put_ok(s3), 512), 4, 1024, 0) in
  // 5: reject wrong magic "PART"
  let s5 = chk_eq(parse_rdb(wb4(put_ok(s4), 0, 80, 65, 82, 84), 256), 5, 1024, 2) in
  // 6: reject zero magic
  let s6 = chk_eq(parse_rdb(wb4(put_ok(s5), 0, 0, 0, 0, 0), 256), 6, 1024, 2) in
  // 7: reject summed_longs == 63
  let s7 = chk_eq(parse_rdb(seal_csum(wbu32(put_ok(s6), 4, 0, 63)), 256), 7, 1024, 3) in
  // 8: reject summed_longs == 65
  let s8 = chk_eq(parse_rdb(seal_csum(wbu32(put_ok(s7), 4, 0, 65)), 256), 8, 1024, 3) in
  // 9: reject summed_longs high word non-zero
  let s9 = chk_eq(parse_rdb(seal_csum(wbu32(put_ok(s8), 4, 1, 64)), 256), 9, 1024, 3) in
  // 10: reject corrupted checksum (flip byte 11)
  chk_eq(parse_rdb(wb1(put_ok(s9), 11, u8(put_ok(s9), 11) ^ 1), 256), 10, 1024, 4);

fn run_h1(s:ints) -> ints =
  // 11: reject corrupted payload byte without resealing checksum
  let s11 = chk_eq(parse_rdb(wb1(put_ok(s), 200, 1), 256), 11, 1024, 4) in
  // 12: accept HostID == 0
  let s12 = chk_eq(parse_rdb(put_rdb(s11, 0, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 12, 1024, 0) in
  // 13: accept HostID == 7
  let s13 = chk_eq(parse_rdb(put_rdb(s12, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 13, 1024, 0) in
  // 14: reject HostID == 8
  let s14 = chk_eq(parse_rdb(put_rdb(s13, 8, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 14, 1024, 5) in
  // 15: accept block_bytes == 1024
  let s15 = chk_eq(parse_rdb(put_rdb(s14, 7, 1024, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 15, 1024, 0) in
  // 16: accept block_bytes == 2048
  let s16 = chk_eq(parse_rdb(put_rdb(s15, 7, 2048, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 16, 1024, 0) in
  // 17: accept block_bytes == 4096
  let s17 = chk_eq(parse_rdb(put_rdb(s16, 7, 4096, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 17, 1024, 0) in
  // 18: reject block_bytes == 256
  let s18 = chk_eq(parse_rdb(put_rdb(s17, 7, 256, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 18, 1024, 6) in
  // 19: reject block_bytes == 1536 (not power of 2)
  let s19 = chk_eq(parse_rdb(put_rdb(s18, 7, 1536, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 19, 1024, 6) in
  // 20: reject block_bytes == 8192
  chk_eq(parse_rdb(put_rdb(s19, 7, 8192, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 20, 1024, 6);

fn run_s0(s:ints) -> ints =
  // 21: accept all defined rdb_Flags bits (0x7F = 127)
  let s21 = chk_eq(parse_rdb(put_rdb(s, 7, 512, 0, 127, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 21, 1024, 0) in
  // 22: reject reserved rdb_Flags bit 0x80 (128)
  let s22 = chk_eq(parse_rdb(put_rdb(s21, 7, 512, 0, 128, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 22, 1024, 7) in
  // 23: reject reserved rdb_Flags high bit 0x80000000
  let s23 = chk_eq(parse_rdb(put_rdb(s22, 7, 512, 32768, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 23, 1024, 7) in
  // 24: reject rdb_Cylinders == 0
  let s24 = chk_eq(parse_rdb(put_rdb(s23, 7, 512, 0, 0, 0, 16, 4, 0, 63, 0, 0, 65535, 65535, 65535, 65535, 65535, 65535), 256), 24, 1024, 8) in
  // 25: reject rdb_Sectors == 0
  let s25 = chk_eq(parse_rdb(put_rdb(s24, 7, 512, 0, 0, 100, 0, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 25, 1024, 8) in
  // 26: reject rdb_Heads == 0
  let s26 = chk_eq(parse_rdb(put_rdb(s25, 7, 512, 0, 0, 100, 16, 0, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 26, 1024, 8) in
  // 27: reject negative rdb_Cylinders (bit 31 set)
  let s27 = chk_eq(parse_rdb(seal_csum(wbu32(put_ok(s26), 64, 32768, 1)), 256), 27, 1024, 8) in
  // 28: reject rdb_RDBBlocksLo > rdb_RDBBlocksHi
  let s28 = chk_eq(parse_rdb(put_rdb(s27, 7, 512, 0, 0, 100, 16, 4, 64, 63, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 28, 1024, 9) in
  // 29: accept rdb_RDBBlocksLo == rdb_RDBBlocksHi
  let s29 = chk_eq(parse_rdb(put_rdb(s28, 7, 512, 0, 0, 100, 16, 4, 16, 16, 1, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 29, 1024, 0) in
  // 30: reject rdb_LoCylinder > rdb_HiCylinder
  chk_eq(parse_rdb(put_rdb(s29, 7, 512, 0, 0, 100, 16, 4, 0, 63, 50, 49, 65535, 65535, 65535, 65535, 65535, 65535), 256), 30, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 31: reject rdb_HiCylinder >= rdb_Cylinders (100 >= 100)
  let s31 = chk_eq(parse_rdb(put_rdb(s, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 100, 65535, 65535, 65535, 65535, 65535, 65535), 256), 31, 1024, 10) in
  // 32: accept rdb_LoCylinder == rdb_HiCylinder == rdb_Cylinders - 1
  let s32 = chk_eq(parse_rdb(put_rdb(s31, 7, 512, 0, 0, 100, 16, 4, 0, 63, 99, 99, 65535, 65535, 65535, 65535, 65535, 65535), 256), 32, 1024, 0) in
  // 33: reject bad_block pointer == 0
  let s33 = chk_eq(parse_rdb(put_rdb(s32, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 0, 0, 65535, 65535, 65535, 65535), 256), 33, 1024, 11) in
  // 34: reject partition pointer == 0
  let s34 = chk_eq(parse_rdb(put_rdb(s33, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 0, 0, 65535, 65535), 256), 34, 1024, 11) in
  // 35: reject fs_header pointer == 0
  let s35 = chk_eq(parse_rdb(put_rdb(s34, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 65535, 65535, 0, 0), 256), 35, 1024, 11) in
  // 36: reject partition pointer with bit 31 set (0x80000001 != 0xFFFFFFFF)
  let s36 = chk_eq(parse_rdb(put_rdb(s35, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 65535, 65535, 32768, 1, 65535, 65535), 256), 36, 1024, 11) in
  // 37: accept all three list pointers as valid non-zero block indices
  let s37 = chk_eq(parse_rdb(put_rdb(s36, 7, 512, 0, 0, 100, 16, 4, 0, 63, 1, 99, 0, 1, 0, 2, 0, 3), 256), 37, 1024, 0) in
  // 38..41: verify parsed fields on valid RDB
  let s38 = chk_eq(parse_rdb(put_ok(s37), 256), 38, 1025, 64) in
  let s39 = chk_eq(s38, 39, 1026, 7) in
  let s40 = chk_eq(s39, 40, 1027, 512) in
  chk_eq(s40, 41, 1029, 1000);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1380209483);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
