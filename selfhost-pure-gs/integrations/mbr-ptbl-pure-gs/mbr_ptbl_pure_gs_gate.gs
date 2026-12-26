// Master Boot Record (MBR) 512-byte Sector & Partition Table Security Verifier
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input MBR 512-byte sector
//   s[1024..1033] : parser state & outputs
//     1024=err, 1025=active_count, 1026=nonempty_count, 1027=gpt_prot,
//     1028=copy_prot, 1029=in_len, 1030..1033=entry types p0..p3
//   s[1040..1055] : parsed (sh, sl, nh, nl) for entries 0..3
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, geo_ok, abi_ver=1, magic=0x4D425231)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16_le(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wb2(wb2(s, i, lo & 255, (lo >> 8) & 255), i + 2, hi & 255, (hi >> 8) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Unsigned 32-bit helpers over (hi16, lo16) pairs
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;

fn u32_add_ovf(ah:int, al:int, bh:int, bl:int) -> int =
  let lo = al + bl in
  let c = lo >= 65536 ? 1 : 0 in
  (ah + bh + c > 65536 || (ah + bh + c == 65536 && (lo & 65535) > 0)) ? 1 : 0;

// True if s + n > o (unsigned 32-bit, assuming s <= o and s+n <= 2^32)
fn u32_end_gt(sh:int, sl:int, nh:int, nl:int, oh:int, ol:int) -> int =
  let lo = sl + nl in
  let c = lo >= 65536 ? 1 : 0 in
  let el = lo & 65535 in
  let eh = sh + nh + c in
  eh >= 65536 ? 1 : u32_lt(oh, ol, eh, el);

// ---------------------------------------------------------------------------
// MBR Parser & Security Guards (strict single-use linear s:ints)
// Error codes:
//   0  = OK
//   1  = bad sector length (expected 512)
//   2  = bad boot signature (expected 0x55 0xAA at 510..511)
//   3  = bad reserved/copy-protect marker at 444..445 (expected 0x0000 or 0x5A5A)
//   4  = invalid status byte (expected 0x00 or 0x80)
//   5  = empty entry (type==0x00) has non-zero status, lba_start, or num_sectors
//   6  = non-empty entry has lba_start==0 or num_sectors==0
//   7  = LBA end overflow (lba_start + num_sectors > 2^32)
//   8  = >1 active bootable (0x80) partition
//   9  = protective GPT (0xEE) exclusivity rule violation
//   10 = pairwise overlapping LBA ranges
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_ov_pair(s:ints, i:int, j:int) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1030 + i) == 0 || r(s, 1030 + j) == 0) ? s :
  let bi = 1040 + i * 4 in
  let bj = 1040 + j * 4 in
  let shi = r(s, bi) in
  let sli = r(s, bi + 1) in
  let nhi = r(s, bi + 2) in
  let nli = r(s, bi + 3) in
  let shj = r(s, bj) in
  let slj = r(s, bj + 1) in
  let nhj = r(s, bj + 2) in
  let nlj = r(s, bj + 3) in
  let ov = u32_lt(shi, sli, shj, slj) == 1
    ? u32_end_gt(shi, sli, nhi, nli, shj, slj)
    : u32_end_gt(shj, slj, nhj, nlj, shi, sli) in
  ov == 1 ? __l_fail(s, 10) : s;

fn __l_check_overlaps(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1027) > 0 && r(s, 1026) != 1) ? __l_fail(s, 9) :
  __l_ov_pair(__l_ov_pair(__l_ov_pair(__l_ov_pair(__l_ov_pair(__l_ov_pair(
    s, 0, 1), 0, 2), 0, 3), 1, 2), 1, 3), 2, 3);

fn __l_ent(s:ints, idx:int) -> ints =
  r(s, 1024) != 0 ? s :
  let base = 446 + idx * 16 in
  let st = u8(s, base) in
  let ty = u8(s, base + 4) in
  let sl = rlo16(s, base + 8) in
  let sh = rhi16(s, base + 8) in
  let nl = rlo16(s, base + 12) in
  let nh = rhi16(s, base + 12) in
  let eb = 1040 + idx * 4 in
  let s1 = w(w(w(w(w(s, 1030 + idx, ty), eb, sh), eb + 1, sl), eb + 2, nh), eb + 3, nl) in
  (st != 0 && st != 128) ? __l_fail(s1, 4) :
  ty == 0 ? (
    (st != 0 || sh != 0 || sl != 0 || nh != 0 || nl != 0) ? __l_fail(s1, 5) : s1
  ) : (
    ((sh == 0 && sl == 0) || (nh == 0 && nl == 0)) ? __l_fail(s1, 6) :
    u32_add_ovf(sh, sl, nh, nl) == 1 ? __l_fail(s1, 7) :
    let act = r(s1, 1025) + (st == 128 ? 1 : 0) in
    let ne = r(s1, 1026) + 1 in
    let gp = r(s1, 1027) + (ty == 238 ? 1 : 0) in
    act > 1 ? __l_fail(s1, 8) :
    (ty == 238 && (sh != 0 || sl != 1)) ? __l_fail(s1, 9) :
    w(w(w(s1, 1025, act), 1026, ne), 1027, gp)
  );

fn __l_parse_hdr(s:ints) -> ints =
  (u8(s, 510) != 85 || u8(s, 511) != 170) ? __l_fail(s, 2) :
  let mk = ru16_le(s, 444) in
  (mk != 0 && mk != 23130) ? __l_fail(s, 3) : // 0x5A5A = 23130
  let s1 = w(s, 1028, mk == 23130 ? 1 : 0) in
  __l_check_overlaps(__l_ent(__l_ent(__l_ent(__l_ent(s1, 0), 1), 2), 3));

fn parse_mbr(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(zero_range(s, 1024, 10), 1040, 16), 1029, in_len) in
  in_len != 512 ? __l_fail(s0, 1) : __l_parse_hdr(s0);

// ---------------------------------------------------------------------------
// Synthetic MBR builder helpers (strictly linear)
// ---------------------------------------------------------------------------
fn new_mbr(s:ints) -> ints = wb2(zero_range(s, 0, 512), 510, 85, 170);

fn set_ent(s:ints, idx:int, st:int, ty:int, sh:int, sl:int, nh:int, nl:int) -> ints =
  let b = 446 + idx * 16 in
  wu32_lh(wu32_lh(wb1(wb1(s, b, st), b + 4, ty), b + 8, sh, sl), b + 12, nh, nl);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid empty MBR (all 4 entries empty, 0x0000 marker, 0x55 0xAA sig)
  let s0 = chk_eq(parse_mbr(new_mbr(s), 512), 0, 1024, 0) in
  // 1: valid copy-protected MBR (0x5A5A marker at 444..445)
  let s1 = chk_eq(parse_mbr(wb2(new_mbr(s0), 444, 90, 90), 512), 1, 1024, 0) in
  // 2: copy_prot flag == 1
  let s2 = chk_eq(s1, 2, 1028, 1) in
  // 3: valid single active Linux partition (0x80, 0x83, LBA 2048, len 4096)
  let s3 = chk_eq(parse_mbr(set_ent(new_mbr(s2), 0, 128, 131, 0, 2048, 0, 4096), 512), 3, 1024, 0) in
  // 4: active_count == 1
  let s4 = chk_eq(s3, 4, 1025, 1) in
  // 5: nonempty_count == 1
  let s5 = chk_eq(s4, 5, 1026, 1) in
  // 6: valid 4 adjacent non-overlapping partitions
  let s6 = chk_eq(parse_mbr(
    set_ent(set_ent(set_ent(set_ent(new_mbr(s5),
      0, 128, 131, 0, 2048, 0, 2048),
      1, 0, 130, 0, 4096, 0, 2048),
      2, 0, 131, 0, 6144, 0, 2048),
      3, 0, 7, 0, 8192, 0, 4096), 512), 6, 1024, 0) in
  // 7: valid protective GPT (0xEE, LBA start == 1, max 0xFFFFFFFF sectors)
  let s7 = chk_eq(parse_mbr(set_ent(new_mbr(s6), 0, 0, 238, 0, 1, 65535, 65535), 512), 7, 1024, 0) in
  // 8: gpt_prot flag == 1
  let s8 = chk_eq(s7, 8, 1027, 1) in
  // 9: valid protective GPT at slot 3
  let s9 = chk_eq(parse_mbr(set_ent(new_mbr(s8), 3, 0, 238, 0, 1, 16, 0), 512), 9, 1024, 0) in
  // 10: valid exact 2^32 end (lba_start=0xFFFF0000, num=0x00010000)
  chk_eq(parse_mbr(set_ent(new_mbr(s9), 0, 0, 131, 65535, 0, 1, 0), 512), 10, 1024, 0);

fn run_h1(s:ints) -> ints =
  // 11: reject length 511
  let s11 = chk_eq(parse_mbr(new_mbr(s), 511), 11, 1024, 1) in
  // 12: reject length 513
  let s12 = chk_eq(parse_mbr(new_mbr(s11), 513), 12, 1024, 1) in
  // 13: reject length 0
  let s13 = chk_eq(parse_mbr(new_mbr(s12), 0), 13, 1024, 1) in
  // 14: reject bad boot signature byte 510
  let s14 = chk_eq(parse_mbr(wb1(new_mbr(s13), 510, 84), 512), 14, 1024, 2) in
  // 15: reject bad boot signature byte 511
  let s15 = chk_eq(parse_mbr(wb1(new_mbr(s14), 511, 171), 512), 15, 1024, 2) in
  // 16: reject bad boot signature 0x00 0x00
  let s16 = chk_eq(parse_mbr(wb2(new_mbr(s15), 510, 0, 0), 512), 16, 1024, 2) in
  // 17: reject invalid reserved marker 0x0001
  let s17 = chk_eq(parse_mbr(wb2(new_mbr(s16), 444, 1, 0), 512), 17, 1024, 3) in
  // 18: reject invalid reserved marker 0x5A5B
  let s18 = chk_eq(parse_mbr(wb2(new_mbr(s17), 444, 91, 90), 512), 18, 1024, 3) in
  // 19: reject invalid reserved marker 0xFFFF
  let s19 = chk_eq(parse_mbr(wb2(new_mbr(s18), 444, 255, 255), 512), 19, 1024, 3) in
  // 20: reject invalid status byte 0x01 on entry 0
  let s20 = chk_eq(parse_mbr(set_ent(new_mbr(s19), 0, 1, 131, 0, 2048, 0, 100), 512), 20, 1024, 4) in
  // 21: reject invalid status byte 0x81 on entry 2
  chk_eq(parse_mbr(set_ent(new_mbr(s20), 2, 129, 131, 0, 2048, 0, 100), 512), 21, 1024, 4);

fn run_g0(s:ints) -> ints =
  // 22: reject empty entry (type==0) with active status 0x80
  let s22 = chk_eq(parse_mbr(set_ent(new_mbr(s), 0, 128, 0, 0, 0, 0, 0), 512), 22, 1024, 5) in
  // 23: reject empty entry with non-zero lba_start
  let s23 = chk_eq(parse_mbr(set_ent(new_mbr(s22), 1, 0, 0, 0, 1, 0, 0), 512), 23, 1024, 5) in
  // 24: reject empty entry with non-zero num_sectors
  let s24 = chk_eq(parse_mbr(set_ent(new_mbr(s23), 3, 0, 0, 0, 0, 0, 1), 512), 24, 1024, 5) in
  // 25: reject non-empty entry with lba_start == 0
  let s25 = chk_eq(parse_mbr(set_ent(new_mbr(s24), 0, 0, 131, 0, 0, 0, 2048), 512), 25, 1024, 6) in
  // 26: reject non-empty entry with num_sectors == 0
  let s26 = chk_eq(parse_mbr(set_ent(new_mbr(s25), 0, 0, 131, 0, 2048, 0, 0), 512), 26, 1024, 6) in
  // 27: reject LBA end overflow (0xFFFF0000 + 0x00010001 > 2^32)
  let s27 = chk_eq(parse_mbr(set_ent(new_mbr(s26), 0, 0, 131, 65535, 0, 1, 1), 512), 27, 1024, 7) in
  // 28: reject LBA end overflow (0x80000000 + 0x80000001 > 2^32)
  let s28 = chk_eq(parse_mbr(set_ent(new_mbr(s27), 0, 0, 131, 32768, 0, 32768, 1), 512), 28, 1024, 7) in
  // 29: reject 2 active bootable (0x80) entries (0 and 1)
  let s29 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s28), 0, 128, 131, 0, 2048, 0, 1024),
            1, 128, 7, 0, 4096, 0, 1024), 512), 29, 1024, 8) in
  // 30: reject 2 active bootable entries (1 and 3)
  let s30 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s29), 1, 128, 131, 0, 2048, 0, 1024),
            3, 128, 131, 0, 4096, 0, 1024), 512), 30, 1024, 8) in
  // 31: reject protective GPT (0xEE) with lba_start == 2
  chk_eq(parse_mbr(set_ent(new_mbr(s30), 0, 0, 238, 0, 2, 0, 1024), 512), 31, 1024, 9);

fn run_g1(s:ints) -> ints =
  // 32: reject protective GPT (0xEE) with another non-empty entry
  let s32 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s), 0, 0, 238, 0, 1, 0, 1024),
            1, 0, 131, 0, 2048, 0, 1024), 512), 32, 1024, 9) in
  // 33: reject duplicate protective GPT (0xEE) entries
  let s33 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s32), 0, 0, 238, 0, 1, 0, 100),
            2, 0, 238, 0, 1, 0, 100), 512), 33, 1024, 9) in
  // 34: reject partial overlap (0: 2048..4095, 1: 4095..6143)
  let s34 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s33), 0, 0, 131, 0, 2048, 0, 2048),
            1, 0, 131, 0, 4095, 0, 2048), 512), 34, 1024, 10) in
  // 35: reject reversed-order overlap (0: 4096..6143, 1: 2048..4096)
  let s35 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s34), 0, 0, 131, 0, 4096, 0, 2048),
            1, 0, 131, 0, 2048, 0, 2049), 512), 35, 1024, 10) in
  // 36: reject nested overlap (0: 100..500, 3: 200..300)
  let s36 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s35), 0, 0, 131, 0, 100, 0, 400),
            3, 0, 131, 0, 200, 0, 100), 512), 36, 1024, 10) in
  // 37: reject high-bit (>2^31) LBA overlap (0: 0x80000000+1000, 1: 0x80000100+500)
  let s37 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s36), 0, 0, 131, 32768, 0, 0, 1000),
            1, 0, 131, 32768, 256, 0, 500), 512), 37, 1024, 10) in
  // 38: accept high-bit (>2^31) adjacent non-overlapping entries
  let s38 = chk_eq(parse_mbr(
    set_ent(set_ent(new_mbr(s37), 0, 0, 131, 32768, 0, 0, 1000),
            1, 0, 131, 32768, 1000, 0, 500), 512), 38, 1024, 0) in
  // 39: verify copy_prot == 0 on 0x0000 marker
  let s39 = chk_eq(s38, 39, 1028, 0) in
  // 40: verify parsed p0_type == 131 (0x83)
  let s40 = chk_eq(s39, 40, 1030, 131) in
  // 41: verify nonempty_count == 2
  chk_eq(s40, 41, 1026, 2);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1296192049);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
