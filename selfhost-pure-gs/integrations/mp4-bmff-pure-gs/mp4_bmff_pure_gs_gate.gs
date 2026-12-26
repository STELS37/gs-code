// Standalone Pure-GS Zero-Libc ISO/IEC 14496-12 ISOBMFF / MP4 Box Framing & Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/mp4-bmff-pure-gs/mp4_bmff_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints parameter threading (fn __l_*, zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..7]     : summary ABI
//     0: overall_ok (1 iff passed == total && total >= 40)
//     1: passed
//     2: total (44)
//     3: first_fail (0 if none)
//     4: hdr_ok (checks 1..16)
//     5: ftyp_ok (checks 17..28)
//     6: sec_ok (checks 29..44)
//     7: magic (0x4D503442 = 1297101890 "MP4B")
//   s[32..75]   : per-check pass flags (1..44)
//   s[128..143] : parser registers
//     128: ok (1/0), 129: err, 130: box_size, 131: hdr_len
//     132: is_large, 133: is_eof, 134: box_count, 135: seen_ftyp
//     136: seen_moov_mdat, 137: compat_cnt, 138: fb_ver, 139: fb_flags
//   s[256..511] : MP4 byte buffer (one byte per slot)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNC_BOX_HDR (rem < 8)
//   2  = ERR_BAD_BOX_SIZE (size in 2..7)
//   3  = ERR_LARGE_SIZE_TRUNC (size == 1 && rem < 16)
//   4  = ERR_LARGE_SIZE_OVERFLOW (largesize high32 != 0 || low32 < 16 || low32 > rem)
//   5  = ERR_BOX_OVERFLOW (box_size > rem)
//   6  = ERR_BAD_FOURCC (non-printable 4CC byte)
//   7  = ERR_MISSING_FTYP (first box is not ftyp)
//   8  = ERR_LATE_FTYP (ftyp after moov or mdat)
//   9  = ERR_BAD_FTYP_SIZE (ftyp size < 16 || (size-16)%4 != 0 || compat_cnt > 16)
//   10 = ERR_BAD_BRAND (major brand not in isom/mp41/mp42/avc1 or non-printable compat brand)
//   11 = ERR_DEPTH_CAP (nesting depth > 6)
//   12 = ERR_BOX_COUNT_CAP (box count > 64)
//   13 = ERR_BAD_FULLBOX_VER (mvhd/tkhd/mdhd version > 1)
//   14 = ERR_BAD_FULLBOX_FLAGS (truncated FullBox < 12 or disallowed flags)
//   15 = ERR_TRAILING_GARBAGE (unconsumed/unaligned trailing bytes)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 128, 0), 129, code);

fn clear_res_step(s:ints, i:int) -> ints =
  w(s, 128 + i, 0);

fn clear_res(s:ints) -> ints =
  w(iterate(clear_res_step, 16, s), 128, 1);

fn u32_safe_vals(b0:int, b1:int, b2:int, b3:int) -> int =
  b0 >= 64 ? -1 : (b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3;

fn u32_safe(s:ints, off:int) -> int =
  u32_safe_vals(r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3));

fn be32_zero(s:ints, off:int) -> int =
  (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && r(s, off + 3) == 0) ? 1 : 0;

fn printable_byte(b:int) -> int =
  (b >= 32 && b <= 126) ? 1 : 0;

fn check_4cc(s:ints, off:int) -> int =
  (printable_byte(r(s, off)) == 1 && printable_byte(r(s, off + 1)) == 1 &&
   printable_byte(r(s, off + 2)) == 1 && printable_byte(r(s, off + 3)) == 1) ? 1 : 0;

fn eq4cc(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, off) == a && r(s, off + 1) == b && r(s, off + 2) == c && r(s, off + 3) == d) ? 1 : 0;

fn is_ftyp(s:ints, off:int) -> int = eq4cc(s, off, 102, 116, 121, 112);

fn brand_allowed(s:ints, off:int) -> int =
  (eq4cc(s, off, 105, 115, 111, 109) == 1 ||
   eq4cc(s, off, 109, 112, 52, 49) == 1 ||
   eq4cc(s, off, 109, 112, 52, 50) == 1 ||
   eq4cc(s, off, 97, 118, 99, 49) == 1) ? 1 : 0;

// ---------- Single BMFF box header parser ----------

fn __l_parse_large_lsz(s:ints, rem:int, hi_zero:int, lsz:int) -> ints =
  hi_zero == 0 ? set_err(s, 4) :
  (lsz < 16 || lsz > rem) ? set_err(s, 4) :
  w(w(w(w(s, 130, lsz), 131, 16), 132, 1), 133, 0);

fn __l_parse_large(s:ints, off:int, rem:int) -> ints =
  rem < 16 ? set_err(s, 3) :
  __l_parse_large_lsz(s, rem, be32_zero(s, off + 8), u32_safe(s, off + 12));

fn __l_parse_box_sz(s:ints, off:int, rem:int, sz:int, fcc_ok:int) -> ints =
  fcc_ok == 0 ? set_err(s, 6) :
  sz == -1 ? set_err(s, 5) :
  sz == 0 ? w(w(w(w(s, 130, rem), 131, 8), 132, 0), 133, 1) :
  sz == 1 ? __l_parse_large(s, off, rem) :
  (sz >= 2 && sz <= 7) ? set_err(s, 2) :
  sz > rem ? set_err(s, 5) :
  w(w(w(w(s, 130, sz), 131, 8), 132, 0), 133, 0);

fn __l_parse_box_in(s:ints, off:int, rem:int) -> ints =
  rem < 8 ? set_err(s, 1) :
  __l_parse_box_sz(s, off, rem, u32_safe(s, off), check_4cc(s, off + 4));

fn parse_box(s:ints, off:int, rem:int) -> ints =
  __l_parse_box_in(clear_res(s), off, rem);

// ---------- ftyp box validator ----------

fn __l_ftyp_compat_step(s:ints, i:int) -> ints =
  (r(s, 128) == 0 || i >= r(s, 137)) ? s :
  check_4cc(s, 256 + 16 + (i * 4)) == 0 ? set_err(s, 10) : s;

fn __l_ftyp_body(s:ints, off:int, bsz:int) -> ints =
  bsz < 16 ? set_err(s, 9) :
  ((bsz - 16) & 3) != 0 ? set_err(s, 9) :
  ((bsz - 16) / 4) > 16 ? set_err(s, 9) :
  brand_allowed(s, off + 8) == 0 ? set_err(s, 10) :
  iterate(__l_ftyp_compat_step, 16, w(w(s, 137, (bsz - 16) / 4), 135, 1));

fn __l_check_ftyp_after(s:ints, off:int) -> ints =
  r(s, 128) == 0 ? s :
  is_ftyp(s, off + 4) == 0 ? set_err(s, 7) :
  __l_ftyp_body(s, off, r(s, 130));

fn check_ftyp_box(s:ints, off:int, rem:int) -> ints =
  __l_check_ftyp_after(parse_box(s, off, rem), off);

// ---------- FullBox validator (mvhd/tkhd/mdhd: version 0..1, flags bounds) ----------

fn __l_fullbox_vals(s:ints, ver:int, flg:int, max_flags:int) -> ints =
  ver > 1 ? set_err(s, 13) :
  flg > max_flags ? set_err(s, 14) :
  w(w(s, 138, ver), 139, flg);

fn __l_fullbox_in(s:ints, off:int, rem:int, max_flags:int) -> ints =
  rem < 12 ? set_err(s, 14) :
  __l_fullbox_vals(s, r(s, off + 8),
    (r(s, off + 9) * 65536) + (r(s, off + 10) * 256) + r(s, off + 11), max_flags);

fn check_fullbox(s:ints, off:int, rem:int, max_flags:int) -> ints =
  __l_fullbox_in(clear_res(s), off, rem, max_flags);

// ---------- Container policy & ordering guard ----------

fn check_container_guard(s:ints, depth:int, box_cnt:int, first_is_ftyp:int, late_ftyp:int, trailing:int) -> ints =
  depth > 6 ? set_err(clear_res(s), 11) :
  box_cnt > 64 ? set_err(clear_res(s), 12) :
  first_is_ftyp == 0 ? set_err(clear_res(s), 7) :
  late_ftyp == 1 ? set_err(clear_res(s), 8) :
  trailing != 0 ? set_err(clear_res(s), 15) :
  w(clear_res(s), 134, box_cnt);

// ---------- Buffer builders (write into s[256..]) ----------

fn zero_step(s:ints, i:int) -> ints = w(s, 256 + i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 96, s);

fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o+1, b), o+2, c), o+3, d);

fn wr_u32_be(s:ints, o:int, v:int) -> ints =
  p4(s, o, (v / 16777216) & 255, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn wr_box(s:ints, sz:int, a:int, b:int, c:int, d:int) -> ints =
  p4(wr_u32_be(zero_buf(s), 256, sz), 260, a, b, c, d);

fn wr_ftyp(s:ints, sz:int, a:int, b:int, c:int, d:int) -> ints =
  p4(wr_box(s, sz, 102, 116, 121, 112), 264, a, b, c, d);

fn wr_fullbox(s:ints, sz:int, ver:int, flg:int) -> ints =
  w(wr_u32_be(wr_box(s, sz, 109, 118, 104, 100), 264, flg), 264, ver);

// ---------- Gate check helpers ----------

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 32 + (idx - 1), ok), 1, passed + ok), 2, total + 1), 3,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 1), r(s, 2), r(s, 3));

fn __l_ok(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0) ? 1 : 0);

fn __l_ok_sz(s:ints, idx:int, exp_sz:int, exp_hdr:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 130) == exp_sz && r(s, 131) == exp_hdr) ? 1 : 0);

fn __l_ok_eof(s:ints, idx:int, exp_sz:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 130) == exp_sz && r(s, 133) == 1) ? 1 : 0);

fn __l_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 128) == 0 && r(s, 129) == exp_err) ? 1 : 0);

// ---------- Group 1: Box header & size framing (1..16) ----------

fn run_hdr_a(s:ints) -> ints =
  __l_err(parse_box(wr_box(
    __l_err(parse_box(wr_box(
      __l_err(parse_box(wr_box(
        __l_err(parse_box(wr_box(
          __l_err(parse_box(wr_box(
            __l_err(parse_box(wr_box(
              __l_err(parse_box(wr_box(
                __l_err(parse_box(wr_box(s, 8, 102,116,121,112), 256, 7), 1, 1)
              , 8, 102,116,121,112), 256, 0), 2, 1)
            , 2, 102,116,121,112), 256, 8), 3, 2)
          , 7, 102,116,121,112), 256, 8), 4, 2)
        , 4, 102,116,121,112), 256, 8), 5, 2)
      , 1, 109,100,97,116), 256, 15), 6, 3)
    , 1, 109,100,97,116), 256, 8), 7, 3)
  , 1, 109,100,97,116), 256, 12), 8, 3);

fn run_hdr_b(s:ints) -> ints =
  __l_err(parse_box(wr_box(
    __l_err(parse_box(wr_u32_be(wr_box(
      __l_err(parse_box(wr_u32_be(wr_box(
        __l_err(parse_box(w(wr_box(
          __l_ok_sz(parse_box(wr_u32_be(wr_box(
            __l_ok_eof(parse_box(wr_box(
              __l_ok_sz(parse_box(wr_box(
                __l_ok_sz(parse_box(wr_box(s, 8, 102,116,121,112), 256, 8), 9, 8, 8)
              , 16, 109,111,111,118), 256, 32), 10, 16, 8)
            , 0, 109,100,97,116), 256, 40), 11, 40)
          , 1, 109,100,97,116), 268, 24), 256, 24), 12, 24, 16)
        , 1, 109,100,97,116), 264, 1), 256, 24), 13, 4)
      , 1, 109,100,97,116), 268, 15), 256, 24), 14, 4)
    , 1, 109,100,97,116), 268, 32), 256, 24), 15, 4)
  , 20, 109,100,97,116), 256, 16), 16, 5);

fn __l_mark_hdr(s:ints) -> ints =
  w(s, 4, r(s, 1) == 16 ? 1 : 0);

// ---------- Group 2: 4CC & ftyp brand validation (17..28) ----------

fn run_ftyp(s:ints) -> ints =
  __l_err(check_ftyp_box(p4(wr_ftyp(
    __l_ok(check_ftyp_box(p4(wr_ftyp(
      __l_err(check_ftyp_box(wr_ftyp(
        __l_err(check_ftyp_box(wr_ftyp(
          __l_err(check_ftyp_box(wr_ftyp(
            __l_err(check_ftyp_box(wr_ftyp(
              __l_ok(check_ftyp_box(wr_ftyp(
                __l_ok(check_ftyp_box(wr_ftyp(
                  __l_ok(check_ftyp_box(wr_ftyp(
                    __l_ok(check_ftyp_box(wr_ftyp(
                      __l_err(check_ftyp_box(wr_box(
                        __l_err(parse_box(wr_box(s, 8, 102, 1, 121, 112), 256, 8), 17, 6)
                      , 16, 109,111,111,118), 256, 16), 18, 7)
                    , 16, 105,115,111,109), 256, 16), 19)
                  , 16, 109,112,52,49), 256, 16), 20)
                , 16, 109,112,52,50), 256, 16), 21)
              , 16, 97,118,99,49), 256, 16), 22)
            , 16, 120,120,120,120), 256, 16), 23, 10)
          , 12, 105,115,111,109), 256, 12), 24, 9)
        , 18, 105,115,111,109), 256, 18), 25, 9)
      , 84, 105,115,111,109), 256, 84), 26, 9)
    , 20, 105,115,111,109), 272, 109,112,52,49), 256, 20), 27)
  , 20, 105,115,111,109), 272, 1,2,3,4), 256, 20), 28, 10);

fn __l_mark_ftyp(s:ints) -> ints =
  w(s, 5, r(s, 1) == 28 ? 1 : 0);

// ---------- Group 3: Container nesting, box-bomb, FullBox & ordering (29..44) ----------

fn run_sec_a(s:ints) -> ints =
  __l_err(check_container_guard(
    __l_err(check_container_guard(
      __l_err(check_container_guard(
        __l_err(check_container_guard(
          __l_err(check_container_guard(
            __l_ok(check_container_guard(
              __l_ok(check_container_guard(
                __l_err(parse_box(w(wr_box(s, 8, 102,116,121,112), 260, 127), 256, 8), 29, 6)
              , 6, 64, 1, 0, 0), 30)
            , 1, 2, 1, 0, 0), 31)
          , 7, 10, 1, 0, 0), 32, 11)
        , 2, 65, 1, 0, 0), 33, 12)
      , 1, 3, 0, 0, 0), 34, 7)
    , 1, 3, 1, 1, 0), 35, 8)
  , 1, 3, 1, 0, 1), 36, 15);

fn run_sec_b(s:ints) -> ints =
  __l_err(parse_box(wr_box(
    __l_err(parse_box(wr_box(
      __l_ok(check_fullbox(wr_fullbox(
        __l_ok(check_fullbox(wr_fullbox(
          __l_err(check_fullbox(wr_fullbox(
            __l_err(check_fullbox(wr_fullbox(
              __l_err(check_fullbox(wr_fullbox(
                __l_err(check_fullbox(wr_fullbox(s, 12, 0, 0), 256, 11, 7), 37, 14)
              , 12, 2, 0), 256, 12, 7), 38, 13)
            , 12, 255, 0), 256, 12, 7), 39, 13)
          , 12, 0, 8), 256, 12, 7), 40, 14)
        , 12, 0, 7), 256, 12, 7), 41)
      , 12, 1, 0), 256, 12, 7), 42)
    , 64, 109,111,111,118), 256, 63), 43, 5)
  , 3, 109,111,111,118), 256, 8), 44, 2);

fn __l_finalize(s:ints, passed:int, total:int) -> ints =
  w(w(w(s, 6, passed == 44 ? 1 : 0), 0, (passed == total && total >= 40) ? 1 : 0), 7, 1297101890);

fn finalize(s:ints) -> ints =
  __l_finalize(s, r(s, 1), r(s, 2));

fn init_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0);

fn main(s:ints) -> ints =
  finalize(
    run_sec_b(
      run_sec_a(
        __l_mark_ftyp(
          run_ftyp(
            __l_mark_hdr(
              run_hdr_b(
                run_hdr_a(
                  init_summary(s)
                )
              )
            )
          )
        )
      )
    )
  );
