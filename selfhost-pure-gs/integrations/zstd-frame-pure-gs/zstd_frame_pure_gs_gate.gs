// Autonomous deterministic Pure-GS zero-libc RFC 8878 Zstandard frame format guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
// No signed i32 bit-31 shifts; anti-bomb caps checked directly on header bytes.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : is_skippable (1/0)
//   s[1003]       : fhd / skip_len
//   s[1004]       : did_size
//   s[1005]       : fcs_size
//   s[1006]       : has_csum
//   s[1007]       : block_cnt
//   s[1008]       : last_block_seen
//   s[1009]       : pos
//   s[1010..1015] : scratch slots
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: magic_hdr_ok (1..16), 7941: bomb_cap_ok (17..30), 7942: block_csum_ok (31..44)
//     7943: magic (0x5A535444 = 1515409476 "ZSTD")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === Skippable frame (0x184D2A50..0x184D2A5F) ===
fn parse_skippable(s:ints, blen:int) -> ints =
  blen < 8
    ? set_err(s, 3)
    : ((r(s, 7) >= 128 || r(s, 7) != 0 || r(s, 6) > 1 || (r(s, 6) == 1 && (r(s, 5) != 0 || r(s, 4) != 0)))
        ? set_err(s, 3)
        : ((8 + r(s, 4) + (r(s, 5) * 256) + (r(s, 6) * 65536)) != blen
            ? set_err(s, 3)
            : w(w(s, 1002, 1), 1003, r(s, 4) + (r(s, 5) * 256) + (r(s, 6) * 65536))));

// === Block loop & trailing checksum ===
fn __l_blk_hdr(s:ints, pos:int, blen:int) -> ints =
  let b0 = r(s, pos) in
  let b1 = r(s, pos + 1) in
  let b2 = r(s, pos + 2) in
  let last = b0 & 1 in
  let btype = (b0 >> 1) & 3 in
  let bsize = (b0 >> 3) + (b1 * 32) + (b2 * 8192) in
  let wlen = btype == 1 ? 1 : bsize in
  btype == 3
    ? set_err(s, 9)
    : (bsize > 131072
        ? set_err(s, 10)
        : ((pos + 3 + wlen) > blen
            ? set_err(s, 11)
            : w(w(w(s, 1007, r(s, 1007) + 1), 1008, last), 1009, pos + 3 + wlen)));

fn block_step(s:ints, _i:int, blen:int, _u:int) -> ints =
  r(s, 1000) == 0 || r(s, 1008) == 1
    ? s
    : ((r(s, 1009) + 3) > blen
        ? set_err(s, 8)
        : __l_blk_hdr(s, r(s, 1009), blen));

fn __l_after_blocks(s:ints, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1008) == 0
        ? set_err(s, 12)
        : (r(s, 1006) == 1
            ? (blen < (r(s, 1009) + 4)
                ? set_err(s, 13)
                : (blen > (r(s, 1009) + 4)
                    ? set_err(s, 14)
                    : s))
            : (blen > r(s, 1009)
                ? set_err(s, 14)
                : s)));

// === Frame_Content_Size anti-bomb check (<= 16 MB = 0x01000000) ===
fn fcs_gt_16m_4(s:ints, o:int) -> int =
  (r(s, o + 3) > 1 || (r(s, o + 3) == 1 && (r(s, o + 2) != 0 || r(s, o + 1) != 0 || r(s, o) != 0))) ? 1 : 0;

fn fcs_gt_16m_8(s:ints, o:int) -> int =
  (r(s, o + 7) != 0 || r(s, o + 6) != 0 || r(s, o + 5) != 0 || r(s, o + 4) != 0 || fcs_gt_16m_4(s, o) == 1) ? 1 : 0;

fn __l_fcs_chk(s:ints, fcs_off:int, fcs_sz:int, bpos:int, blen:int) -> ints =
  fcs_sz == 4 && fcs_gt_16m_4(s, fcs_off) == 1
    ? set_err(s, 7)
    : (fcs_sz == 8 && fcs_gt_16m_8(s, fcs_off) == 1
        ? set_err(s, 7)
        : __l_after_blocks(iterate(block_step, 16, w(s, 1009, bpos), blen, 0), blen));

// === Window_Descriptor anti-bomb check (<= 8 MB) ===
fn wd_gt_8m(wd:int) -> int =
  let exp = (wd >> 3) & 31 in
  let man = wd & 7 in
  (exp >= 14 || (exp == 13 && man != 0)) ? 1 : 0;

fn __l_hdr_go(s:ints, blen:int, single:int, did_sz:int, fcs_sz:int, has_csum:int) -> ints =
  let wd_sz = single == 1 ? 0 : 1 in
  let hdr_end = 5 + wd_sz + did_sz + fcs_sz in
  let fcs_off = 5 + wd_sz + did_sz in
  blen < hdr_end
    ? set_err(s, 5)
    : (single == 0 && wd_gt_8m(r(s, 5)) == 1
        ? set_err(s, 6)
        : __l_fcs_chk(
            w(w(w(s, 1004, did_sz), 1005, fcs_sz), 1006, has_csum),
            fcs_off, fcs_sz, hdr_end, blen));

fn parse_fhd(s:ints, blen:int, fhd:int) -> ints =
  let fcs_flag = (fhd >> 6) & 3 in
  let single = (fhd >> 5) & 1 in
  let reserved = (fhd >> 3) & 1 in
  let has_csum = (fhd >> 2) & 1 in
  let did_flag = fhd & 3 in
  let did_sz = did_flag == 3 ? 4 : did_flag in
  let fcs_sz = fcs_flag == 0 ? (single == 1 ? 1 : 0) : (fcs_flag == 1 ? 2 : (fcs_flag == 2 ? 4 : 8)) in
  reserved != 0
    ? set_err(w(s, 1003, fhd), 4)
    : __l_hdr_go(w(s, 1003, fhd), blen, single, did_sz, fcs_sz, has_csum);

fn parse_zstd(s:ints, blen:int) -> ints =
  let s0 = reset_st(s) in
  blen < 4
    ? set_err(s0, 1)
    : ((r(s0, 0) == 40 && r(s0, 1) == 181 && r(s0, 2) == 47 && r(s0, 3) == 253)
        ? (blen < 5
            ? set_err(s0, 5)
            : parse_fhd(s0, blen, r(s0, 4)))
        : ((r(s0, 0) >= 80 && r(s0, 0) <= 95 && r(s0, 1) == 42 && r(s0, 2) == 77 && r(s0, 3) == 24)
            ? parse_skippable(s0, blen)
            : set_err(s0, 2)));

// === Test recording (strict single-use linear bindings) ===
fn __l_rec2(s:ints, idx:int, ok:int) -> ints =
  ok == 1
    ? w(s, 7937, r(s, 7937) + 1)
    : (r(s, 7939) == 0 ? w(s, 7939, idx) : s);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn z_ok(s:ints, idx:int, blen:int, exp_skip:int, exp_blks:int) -> ints =
  let s1 = parse_zstd(s, blen) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1002) == exp_skip && r(s1, 1007) == exp_blks) ? 1 : 0);

fn z_err(s:ints, idx:int, blen:int, exp_err:int) -> ints =
  let s1 = parse_zstd(s, blen) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

// Encode 3-byte block header at `o`: last(0/1), type(0=Raw,1=RLE,2=Comp,3=Res), size(0..131072)
fn put_bh(s:ints, o:int, last:int, btype:int, bsize:int) -> ints =
  let v = last + (btype * 2) + (bsize * 8) in
  w(w(w(s, o, v & 255), o + 1, (v >> 8) & 255), o + 2, (v >> 16) & 255);

// Standard minimal Zstd magic + Single_Segment(0x20) + 1B FCS(0) at [0..5]
fn put_zstd_ss(s:ints, fhd:int) -> ints =
  put4(w(s, 4, fhd), 0, 40, 181, 47, 253);

// --- Checks 1..16: Magic, Skippable Frames & FHD Parsing ---
fn run_mh(s:ints) -> ints =
  // 1. Valid minimal Single_Segment Raw block (magic 4B + FHD=0x20 + FCS1=0 + bh(last=1,raw,len=2) + 2B = 11B)
  let c1 = z_ok(put_bh(put_zstd_ss(s, 32), 6, 1, 0, 2), 1, 11, 0, 1) in
  // 2. Valid non-single-segment with WD=0x00 (1 KB window) + Raw block (magic 4B + FHD=0 + WD=0 + bh(last=1,raw,2) + 2B = 11B)
  let c2 = z_ok(put_bh(w(put_zstd_ss(c1, 0), 5, 0), 6, 1, 0, 2), 2, 11, 0, 1) in
  // 3. Valid skippable frame 0x184D2A50 (size=4, total=12B)
  let c3 = z_ok(put8(c2, 0, 80, 42, 77, 24, 4, 0, 0, 0), 3, 12, 1, 0) in
  // 4. Valid skippable frame 0x184D2A5F (size=0, total=8B)
  let c4 = z_ok(put8(c3, 0, 95, 42, 77, 24, 0, 0, 0, 0), 4, 8, 1, 0) in
  // 5. Reject skippable magic truncated < 8B
  let c5 = z_err(put4(c4, 0, 80, 42, 77, 24), 5, 6, 3) in
  // 6. Reject skippable frame trailing garbage (size=4, blen=14)
  let c6 = z_err(put8(c5, 0, 80, 42, 77, 24, 4, 0, 0, 0), 6, 14, 3) in
  // 7. Reject skippable frame size overflow (0x80000004)
  let c7 = z_err(put8(c6, 0, 80, 42, 77, 24, 4, 0, 0, 128), 7, 12, 3) in
  // 8. Reject truncated < 4B
  let c8 = z_err(c7, 8, 3, 1) in
  // 9. Reject bad magic 0xFD2FB529
  let c9 = z_err(put4(c8, 0, 41, 181, 47, 253), 9, 10, 2) in
  // 10. Reject magic with missing FHD (blen=4)
  let c10 = z_err(put4(c9, 0, 40, 181, 47, 253), 10, 4, 5) in
  // 11. Reject FHD reserved bit (bit 3 = 0x08)
  let c11 = z_err(put_zstd_ss(c10, 8), 11, 10, 4) in
  // 12. Valid DID 1B (did_flag=1, fhd=0x21, hdr=7B + bh 3B + 0B = 10B)
  let c12 = z_ok(put_bh(w(put_zstd_ss(c11, 33), 5, 1), 7, 1, 0, 0), 12, 10, 0, 1) in
  // 13. Valid DID 2B (did_flag=2, fhd=0x22, hdr=8B + bh 3B = 11B)
  let c13 = z_ok(put_bh(put_zstd_ss(c12, 34), 8, 1, 0, 0), 13, 11, 0, 1) in
  // 14. Valid DID 4B (did_flag=3, fhd=0x23, hdr=10B + bh 3B = 13B)
  let c14 = z_ok(put_bh(put_zstd_ss(c13, 35), 10, 1, 0, 0), 14, 13, 0, 1) in
  // 15. Reject truncated DID 4B header (blen=8 < 10)
  let c15 = z_err(put_zstd_ss(c14, 35), 15, 8, 5) in
  // 16. Reject truncated Window_Descriptor (fhd=0, blen=5 < 6)
  z_err(put_zstd_ss(c15, 0), 16, 5, 5);

// --- Checks 17..30: Anti-Bomb Caps (Window_Size <= 8MB, FCS <= 16MB) ---
fn run_bomb(s:ints) -> ints =
  // 17. Valid Window_Size exactly 8 MB (exp=13, man=0 -> wd=13<<3=104)
  let c17 = z_ok(put_bh(w(put_zstd_ss(s, 0), 5, 104), 6, 1, 0, 0), 17, 9, 0, 1) in
  // 18. Valid Window_Size 7.5 MB (exp=12, man=7 -> wd=12*8+7=103)
  let c18 = z_ok(put_bh(w(put_zstd_ss(c17, 0), 5, 103), 6, 1, 0, 0), 18, 9, 0, 1) in
  // 19. Reject Window_Size 9 MB (exp=13, man=1 -> wd=105)
  let c19 = z_err(put_bh(w(put_zstd_ss(c18, 0), 5, 105), 6, 1, 0, 0), 19, 9, 6) in
  // 20. Reject Window_Size 16 MB (exp=14, man=0 -> wd=112)
  let c20 = z_err(put_bh(w(put_zstd_ss(c19, 0), 5, 112), 6, 1, 0, 0), 20, 9, 6) in
  // 21. Reject Window_Size 2 GB (exp=21, man=0 -> wd=168)
  let c21 = z_err(put_bh(w(put_zstd_ss(c20, 0), 5, 168), 6, 1, 0, 0), 21, 9, 6) in
  // 22. Valid FCS 2B (fcs_flag=1, single=1 -> fhd=0x60=96, hdr=7B + bh 3B = 10B)
  let c22 = z_ok(put_bh(put_zstd_ss(c21, 96), 7, 1, 0, 0), 22, 10, 0, 1) in
  // 23. Valid FCS 4B exact 16 MB (fcs_flag=2, single=1 -> fhd=0xA0=160, 0x01000000, hdr=9B + bh 3B = 12B)
  let c23 = z_ok(put_bh(put4(put_zstd_ss(c22, 160), 5, 0, 0, 0, 1), 9, 1, 0, 0), 23, 12, 0, 1) in
  // 24. Reject FCS 4B 16 MB + 1 (0x01000001)
  let c24 = z_err(put_bh(put4(put_zstd_ss(c23, 160), 5, 1, 0, 0, 1), 9, 1, 0, 0), 24, 12, 7) in
  // 25. Reject FCS 4B 32 MB (0x02000000)
  let c25 = z_err(put_bh(put4(put_zstd_ss(c24, 160), 5, 0, 0, 0, 2), 9, 1, 0, 0), 25, 12, 7) in
  // 26. Valid FCS 8B exact 16 MB (fcs_flag=3, single=1 -> fhd=0xE0=224, hdr=13B + bh 3B = 16B)
  let c26 = z_ok(put_bh(put8(put_zstd_ss(c25, 224), 5, 0, 0, 0, 1, 0, 0, 0, 0), 13, 1, 0, 0), 26, 16, 0, 1) in
  // 27. Reject FCS 8B high word non-zero (b4=1)
  let c27 = z_err(put_bh(put8(put_zstd_ss(c26, 224), 5, 0, 0, 0, 0, 1, 0, 0, 0), 13, 1, 0, 0), 27, 16, 7) in
  // 28. Reject FCS 8B MSB set (b7=0x80)
  let c28 = z_err(put_bh(put8(put_zstd_ss(c27, 224), 5, 0, 0, 0, 0, 0, 0, 0, 128), 13, 1, 0, 0), 28, 16, 7) in
  // 29. Reject truncated FCS 4B header (blen=8 < 9)
  let c29 = z_err(put_zstd_ss(c28, 160), 29, 8, 5) in
  // 30. Valid FCS 4B with non-single-segment (fhd=0x80=128, WD=0, FCS4=1024, hdr=10B + bh 3B = 13B)
  z_ok(put_bh(put4(w(put_zstd_ss(c29, 128), 5, 0), 6, 0, 4, 0, 0), 10, 1, 0, 0), 30, 13, 0, 1);

// --- Checks 31..44: Block Headers, Checksum & Framing Bounds ---
fn run_blk(s:ints) -> ints =
  // 31. Valid RLE block (type=1, bsize=100, wire_len=1B, total=6+3+1=10B)
  let c31 = z_ok(put_bh(put_zstd_ss(s, 32), 6, 1, 1, 100), 31, 10, 0, 1) in
  // 32. Valid RLE block with exact 128 KB logical size (bsize=131072, wire_len=1B)
  let c32 = z_ok(put_bh(put_zstd_ss(c31, 32), 6, 1, 1, 131072), 32, 10, 0, 1) in
  // 33. Valid Compressed block (type=2, bsize=4, total=6+3+4=13B)
  let c33 = z_ok(put_bh(put_zstd_ss(c32, 32), 6, 1, 2, 4), 33, 13, 0, 1) in
  // 34. Valid 2 blocks (first last=0 raw 2B, second last=1 rle 10 -> total=6+5+4=15B)
  let c34 = z_ok(put_bh(put_bh(put_zstd_ss(c33, 32), 6, 0, 0, 2), 11, 1, 1, 10), 34, 15, 0, 2) in
  // 35. Reject reserved block_type=3
  let c35 = z_err(put_bh(put_zstd_ss(c34, 32), 6, 1, 3, 2), 35, 11, 9) in
  // 36. Reject block_size > 128 KB (131073)
  let c36 = z_err(put_bh(put_zstd_ss(c35, 32), 6, 1, 1, 131073), 36, 10, 10) in
  // 37. Reject truncated block header (blen=8 < 9)
  let c37 = z_err(put_zstd_ss(c36, 32), 37, 8, 8) in
  // 38. Reject truncated raw block payload (blen=10 < 11)
  let c38 = z_err(put_bh(put_zstd_ss(c37, 32), 6, 1, 0, 2), 38, 10, 11) in
  // 39. Reject truncated compressed block payload (blen=12 < 13)
  let c39 = z_err(put_bh(put_zstd_ss(c38, 32), 6, 1, 2, 4), 39, 12, 11) in
  // 40. Reject missing last_block=1 (single block with last=0 -> next iter hits EOF before bh)
  let c40 = z_err(put_bh(put_zstd_ss(c39, 32), 6, 0, 0, 2), 40, 11, 8) in
  // 41. Valid frame with 4-byte XXH64 checksum (fhd=0x24=36, raw 2B + 4B csum = 15B)
  let c41 = z_ok(put_bh(put_zstd_ss(c40, 36), 6, 1, 0, 2), 41, 15, 0, 1) in
  // 42. Reject frame missing 4-byte checksum (blen=14 < 15)
  let c42 = z_err(put_bh(put_zstd_ss(c41, 36), 6, 1, 0, 2), 42, 14, 13) in
  // 43. Reject trailing garbage after checksummed frame (blen=16 > 15)
  let c43 = z_err(put_bh(put_zstd_ss(c42, 36), 6, 1, 0, 2), 43, 16, 14) in
  // 44. Reject trailing garbage after non-checksummed frame (blen=12 > 11)
  z_err(put_bh(put_zstd_ss(c43, 32), 6, 1, 0, 2), 44, 12, 14);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1515409476);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_blk(run_bomb(run_mh(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
