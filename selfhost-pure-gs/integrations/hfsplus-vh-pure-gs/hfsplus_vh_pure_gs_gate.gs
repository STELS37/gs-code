// Pure-GS zero-libc Apple HFS+ Volume Header & fork/extent security guard gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : HFS+ Volume Header bytes (1 byte per word, & 255)
//   s[1024]       : err code (0=OK, 1..11)
//   s[1025]       : blockSize
//   s[1026]       : totalBlocks
//   s[1027]       : fork_sum_blocks (current fork)
//   s[1100..1131] : global non-empty extent startBlock (max 32 across 4 forks)
//   s[1132..1163] : global non-empty extent blockCount
//   s[1200]       : global extent count (0..32)
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1212568363)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, e:int) -> ints =
  (r(s, 1024) == 0) ? w(s, 1024, e) : s;

fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn rbe16(s:ints, off:int) -> int = rb(s, off) * 256 + rb(s, off + 1);

// Safe BE32 decoder returning -1 if bit 31 is set (avoids signed overflow).
fn rbe32_pos(s:ints, off:int) -> int =
  (rb(s, off) >= 128)
    ? -1
    : rb(s, off) * 16777216 + rb(s, off + 1) * 65536 + rb(s, off + 2) * 256 + rb(s, off + 3);

fn rbe32_is_zero(s:ints, off:int) -> int =
  (rb(s, off) == 0 && rb(s, off + 1) == 0 && rb(s, off + 2) == 0 && rb(s, off + 3) == 0) ? 1 : 0;

fn is_valid_bsize(bs:int) -> int =
  (bs >= 512 && bs <= 1048576 && (bs & (bs - 1)) == 0) ? 1 : 0;

// Check new extent (st, cnt) against previously stored global extent j
fn chk_one_ext(s:ints, j:int, gcnt:int, st:int, cnt:int) -> ints =
  (j >= gcnt || r(s, 1024) != 0)
    ? s
    : (((st < r(s, 1100 + j) + r(s, 1132 + j)) && (r(s, 1100 + j) < st + cnt))
      ? set_err(s, 11)
      : s);

fn chk_ext_0(s:ints, g:int, st:int, c:int) -> ints =
  chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(
    chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(s, 0, g, st, c), 1, g, st, c), 2, g, st, c), 3, g, st, c),
    4, g, st, c), 5, g, st, c), 6, g, st, c), 7, g, st, c);

fn chk_ext_1(s:ints, g:int, st:int, c:int) -> ints =
  chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(
    chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(s, 8, g, st, c), 9, g, st, c), 10, g, st, c), 11, g, st, c),
    12, g, st, c), 13, g, st, c), 14, g, st, c), 15, g, st, c);

fn chk_ext_2(s:ints, g:int, st:int, c:int) -> ints =
  chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(
    chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(s, 16, g, st, c), 17, g, st, c), 18, g, st, c), 19, g, st, c),
    20, g, st, c), 21, g, st, c), 22, g, st, c), 23, g, st, c);

fn chk_ext_3(s:ints, g:int, st:int, c:int) -> ints =
  chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(
    chk_one_ext(chk_one_ext(chk_one_ext(chk_one_ext(s, 24, g, st, c), 25, g, st, c), 26, g, st, c), 27, g, st, c),
    28, g, st, c), 29, g, st, c), 30, g, st, c), 31, g, st, c);

fn chk_ext_all(s:ints, g:int, st:int, c:int) -> ints =
  chk_ext_3(chk_ext_2(chk_ext_1(chk_ext_0(s, g, st, c), g, st, c), g, st, c), g, st, c);

fn add_ext(s:ints, st:int, cnt:int) -> ints =
  let g = r(s, 1200) in
  let fsum = r(s, 1027) in
  w(w(w(w(chk_ext_all(s, g, st, cnt), 1100 + g, st), 1132 + g, cnt), 1200, g + 1), 1027, fsum + cnt);

fn verify_one_ext(s:ints, i:int, fbase:int) -> ints =
  let eoff = fbase + 16 + i * 8 in
  let st = rbe32_pos(s, eoff) in
  let cnt = rbe32_pos(s, eoff + 4) in
  let tblk = r(s, 1026) in
  (r(s, 1024) != 0)
    ? s
    : ((st < 0 || cnt < 0 || cnt > tblk || st > tblk - cnt)
      ? set_err(s, 10)
      : ((cnt == 0) ? s : add_ext(s, st, cnt)));

fn verify_exts(s:ints, fbase:int) -> ints =
  verify_one_ext(verify_one_ext(verify_one_ext(verify_one_ext(
    verify_one_ext(verify_one_ext(verify_one_ext(verify_one_ext(
      w(s, 1027, 0), 0, fbase), 1, fbase), 2, fbase), 3, fbase),
    4, fbase), 5, fbase), 6, fbase), 7, fbase);

fn verify_fork_sum(s:ints, fbase:int, lsz:int) -> ints =
  let ftb = rbe32_pos(s, fbase + 12) in
  let fsum = r(s, 1027) in
  (r(s, 1024) != 0)
    ? s
    : ((ftb < 0 || fsum != ftb || (lsz > 0 && fsum == 0))
      ? set_err(s, 9)
      : s);

fn verify_fork(s:ints, fbase:int, req_clump:int) -> ints =
  let bs = r(s, 1025) in
  let tblk = r(s, 1026) in
  let lhi_ok = rbe32_is_zero(s, fbase) in
  let lsz = rbe32_pos(s, fbase + 4) in
  let clump = rbe32_pos(s, fbase + 8) in
  (r(s, 1024) != 0)
    ? s
    : (((clump < 0 || (req_clump == 1 && clump <= 0) || (lsz > 0 && clump <= 0) || (clump % bs) != 0))
      ? set_err(s, 7)
      : ((lhi_ok == 0 || lsz < 0 || ((lsz + bs - 1) / bs) > tblk)
        ? set_err(s, 8)
        : verify_fork_sum(verify_exts(s, fbase), fbase, lsz)));

fn verify_all_forks(s:ints) -> ints =
  verify_fork(verify_fork(verify_fork(verify_fork(
    w(s, 1200, 0), 112, 1), 192, 1), 272, 1), 352, 0);

fn verify_vh_params(s:ints) -> ints =
  let bs = rbe32_pos(s, 40) in
  let tblk = rbe32_pos(s, 44) in
  let fblk = rbe32_pos(s, 48) in
  let rc = rbe32_pos(s, 56) in
  let dc = rbe32_pos(s, 60) in
  (is_valid_bsize(bs) == 0) ? set_err(s, 3) :
  ((tblk <= 0) ? set_err(s, 4) :
  ((fblk < 0 || fblk > tblk) ? set_err(s, 5) :
  ((rc < 0 || dc < 0 || (rc % bs) != 0 || (dc % bs) != 0) ? set_err(s, 6) :
  verify_all_forks(w(w(s, 1025, bs), 1026, tblk)))));

fn verify_vh(s:ints) -> ints =
  let s0 = w(s, 1024, 0) in
  let b0 = rb(s0, 0) in
  let b1 = rb(s0, 1) in
  let ver = rbe16(s0, 2) in
  let is_hplus = (b0 == 72 && b1 == 43) ? 1 : 0 in
  let is_hx = (b0 == 72 && b1 == 88) ? 1 : 0 in
  (is_hplus == 0 && is_hx == 0) ? set_err(s0, 1) :
  (((is_hplus == 1 && ver != 4) || (is_hx == 1 && ver != 5)) ? set_err(s0, 2) :
  verify_vh_params(s0));

// ---------------------------------------------------------------------------
// Recording helpers
// ---------------------------------------------------------------------------
fn rec_res(s:ints, idx:int, ok:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7938, r(s, 7938) + 1),
      7937, r(s, 7937) + ok),
    7939, (ok == 0) ? idx : r(s, 7939));

fn rec_zero(s:ints, idx:int) -> ints = rec_res(s, idx, (r(s, 1024) == 0) ? 1 : 0);
fn rec_err(s:ints, idx:int, exp:int) -> ints = rec_res(s, idx, (r(s, 1024) == exp) ? 1 : 0);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn wbe32(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v / 16777216) & 127), off + 1, (v / 65536) & 255), off + 2, (v / 256) & 255), off + 3, v & 255);

fn set_ext(s:ints, fbase:int, idx:int, st:int, cnt:int) -> ints =
  wbe32(wbe32(s, fbase + 16 + idx * 8, st), fbase + 20 + idx * 8, cnt);

fn set_fork(s:ints, fbase:int, lsz:int, clump:int, ftb:int, st:int, cnt:int) -> ints =
  set_ext(wbe32(wbe32(wbe32(s, fbase + 4, lsz), fbase + 8, clump), fbase + 12, ftb), fbase, 0, st, cnt);

// Standard valid H+ v4: bs=4096, tblk=1000, fblk=500, 3 req forks non-overlapping
fn mk_std(s:ints) -> ints =
  set_fork(
    set_fork(
      set_fork(
        wbe32(wbe32(wbe32(wbe32(wbe32(
          w(w(w(w(zero_range(s, 0, 512), 0, 72), 1, 43), 2, 0), 3, 4),
          40, 4096), 44, 1000), 48, 500), 56, 4096), 60, 8192),
        112, 4096, 4096, 1, 1, 1),
      192, 8192, 4096, 2, 10, 2),
    272, 16384, 4096, 4, 20, 4);

fn mk_std_bs(s:ints, bs:int) -> ints =
  set_fork(
    set_fork(
      set_fork(
        wbe32(wbe32(wbe32(wbe32(wbe32(
          w(w(w(w(zero_range(s, 0, 512), 0, 72), 1, 43), 2, 0), 3, 4),
          40, bs), 44, 1000), 48, 500), 56, bs), 60, bs),
        112, bs, bs, 1, 1, 1),
      192, bs, bs, 1, 10, 1),
    272, bs, bs, 1, 20, 1);

fn fill_8ext_step(s:ints, i:int, unused:int) -> ints =
  set_ext(s, 352, i, 100 + i * 2, 1);

fn mk_8ext(s:ints) -> ints =
  iterate(fill_8ext_step, 8, wbe32(wbe32(wbe32(mk_std(s), 356, 32768), 360, 4096), 364, 8), 0);

// ---------------------------------------------------------------------------
// 42 Checks (1..16 valid, 17..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_vh(mk_std(s)), 1);
fn t02(s:ints) -> ints = rec_zero(verify_vh(w(w(mk_std(s), 1, 88), 3, 5)), 2);                         // HX v5
fn t03(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 512)), 3);
fn t04(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 1024)), 4);
fn t05(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 2048)), 5);
fn t06(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 8192)), 6);
fn t07(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 65536)), 7);
fn t08(s:ints) -> ints = rec_zero(verify_vh(mk_std_bs(s, 1048576)), 8);
fn t09(s:ints) -> ints = rec_zero(verify_vh(wbe32(mk_std(s), 48, 0)), 9);                             // free=0
fn t10(s:ints) -> ints = rec_zero(verify_vh(wbe32(mk_std(s), 48, 1000)), 10);                         // free=total
fn t11(s:ints) -> ints = rec_zero(verify_vh(set_fork(mk_std(s), 352, 4096, 4096, 1, 50, 1)), 11);     // attrs fork
fn t12(s:ints) -> ints = rec_zero(verify_vh(set_ext(set_fork(mk_std(s), 352, 8192, 4096, 2, 50, 1), 352, 1, 60, 1)), 12); // 2 exts
fn t13(s:ints) -> ints = rec_zero(verify_vh(mk_8ext(s)), 13);                                         // 8 exts max
fn t14(s:ints) -> ints = rec_zero(verify_vh(wbe32(wbe32(mk_std(s), 56, 0), 60, 0)), 14);              // clump 0
fn t15(s:ints) -> ints = rec_zero(verify_vh(wbe32(wbe32(mk_std(s), 56, 16384), 60, 32768)), 15);      // clump 4x/8x
fn t16(s:ints) -> ints = rec_zero(verify_vh(set_fork(mk_std(s), 352, 4096, 4096, 1, 999, 1)), 16);    // exact end

// Rejects 17..18: bad signature (err 1)
fn t17(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 1, 90)), 17, 1);                              // "HZ"
fn t18(s:ints) -> ints = rec_err(verify_vh(w(w(mk_std(s), 0, 0), 1, 0)), 18, 1);

// Rejects 19..21: version mismatch (err 2)
fn t19(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 3, 5)), 19, 2);                               // H+ v5
fn t20(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 1, 88)), 20, 2);                              // HX v4
fn t21(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 3, 3)), 21, 2);                               // H+ v3

// Rejects 22..24: bad blockSize (err 3)
fn t22(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 40, 256)), 22, 3);
fn t23(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 40, 2097152)), 23, 3);
fn t24(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 40, 3000)), 24, 3);

// Rejects 25..26: bad totalBlocks (err 4)
fn t25(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 44, 0)), 25, 4);
fn t26(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 44, 128)), 26, 4);

// Reject 27: freeBlocks > totalBlocks (err 5)
fn t27(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 48, 1001)), 27, 5);

// Rejects 28..29: rsrcClumpSize / dataClumpSize not multiple of blockSize (err 6)
fn t28(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 56, 4097)), 28, 6);
fn t29(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 60, 100)), 29, 6);

// Rejects 30..33: bad fork clumpSize (err 7)
fn t30(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 120, 0)), 30, 7);
fn t31(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 200, 4095)), 31, 7);
fn t32(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 280, 0)), 32, 7);
fn t33(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 360, 500)), 33, 7);

// Rejects 34..35: fork logicalSize overflow (err 8)
fn t34(s:ints) -> ints = rec_err(verify_vh(w(mk_std(s), 115, 1)), 34, 8);                             // hi32 != 0
fn t35(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 116, 4096001)), 35, 8);                   // > 1000*4096

// Rejects 36..37: zero-block non-empty fork / totalBlocks mismatch (err 9)
fn t36(s:ints) -> ints = rec_err(verify_vh(set_fork(mk_std(s), 112, 4096, 4096, 0, 0, 0)), 36, 9);
fn t37(s:ints) -> ints = rec_err(verify_vh(wbe32(mk_std(s), 124, 2)), 37, 9);

// Rejects 38..40: extent descriptor out-of-bounds / bit-31 overflow (err 10)
fn t38(s:ints) -> ints = rec_err(verify_vh(set_fork(mk_std(s), 352, 4096, 4096, 1, 1000, 1)), 38, 10);
fn t39(s:ints) -> ints = rec_err(verify_vh(set_fork(mk_std(s), 352, 4096, 4096, 2, 999, 2)), 39, 10);
fn t40(s:ints) -> ints = rec_err(verify_vh(w(set_fork(mk_std(s), 352, 4096, 4096, 1, 50, 1), 372, 128)), 40, 10);

// Rejects 41..42: overlapping extents (err 11)
fn t41(s:ints) -> ints = rec_err(verify_vh(set_ext(set_fork(mk_std(s), 352, 16384, 4096, 4, 50, 2), 352, 1, 51, 2)), 41, 11);
fn t42(s:ints) -> ints = rec_err(verify_vh(set_fork(mk_std(s), 352, 4096, 4096, 1, 20, 1)), 42, 11);

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1212568363);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
