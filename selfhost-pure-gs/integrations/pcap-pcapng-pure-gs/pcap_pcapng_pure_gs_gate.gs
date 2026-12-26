// Standalone Pure-GS Zero-Libc libpcap & pcapng Security Guard Gate
//
// Formats:
//   - libpcap: 24-byte global header (LE/BE/nsec magic, ver 2.4, snaplen 1..65535,
//              linktype allowlist) + 16-byte packet records (incl_len <= orig_len,
//              incl_len <= snaplen, ts_usec/ts_nsec bounds, exact EOF)
//   - pcapng:  SHB (0x0A0D0D0A, BOM 0x1A2B3C4D LE/BE, ver 1.0), IDB (1), SPB (3),
//              EPB (6, cap_len <= orig_len), 4-byte alignment, matching leading/
//              trailing block_total_length, anti-DoS block count cap (<= 32)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only, no bit-31 shifts).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = pcap_ok (1 = checks 1..21 PASS)
//   s[16005] = pcapng_ok (1 = checks 22..42 PASS)
//   s[16006] = magic_ver_ok (1 = checks 1..4, 22..24 PASS)
//   s[16007] = magic (1346588465 = 0x50435031 "PCP1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_MAGIC
//   3  = BAD_VERSION
//   4  = BAD_SNAPLEN
//   5  = BAD_LINKTYPE
//   6  = BAD_TS_FRAC
//   7  = INCL_GT_ORIG
//   8  = INCL_GT_SNAPLEN
//   9  = BAD_BLOCK_ORDER
//   10 = BAD_BLOCK_ALIGN
//   11 = BLOCK_LEN_MISMATCH
//   12 = DOS_LIMIT
//   13 = BAD_BLOCK_TYPE

import std/binary

// ---- Core linear helpers ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

fn w1(s:ints, b:int, i:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn fill_step(s:ints, i:int, b:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn u16_ex(s:ints, idx:int, is_be:int) -> int =
  is_be == 1 ?
    (ints_get(s, idx, 0) * 256) + ints_get(s, idx + 1, 0)
  : ints_get(s, idx, 0) + (ints_get(s, idx + 1, 0) * 256);

fn u32_hi(s:ints, idx:int, is_be:int) -> int =
  is_be == 1 ?
    (ints_get(s, idx, 0) * 256) + ints_get(s, idx + 1, 0)
  : ints_get(s, idx + 2, 0) + (ints_get(s, idx + 3, 0) * 256);

fn u32_lo(s:ints, idx:int, is_be:int) -> int =
  is_be == 1 ?
    (ints_get(s, idx + 2, 0) * 256) + ints_get(s, idx + 3, 0)
  : ints_get(s, idx, 0) + (ints_get(s, idx + 1, 0) * 256);

fn u32_gt(h1:int, l1:int, h2:int, l2:int) -> int =
  h1 > h2 ? 1 : (h1 < h2 ? 0 : (l1 > l2 ? 1 : 0));

fn w32_ex(s:ints, base:int, off:int, val:int, is_be:int) -> ints =
  let b_lo = val % 256 in
  let b_hi = val / 256 in
  is_be == 1 ?
    w1(w1(w1(w1(s, base, off, 0), base, off + 1, 0), base, off + 2, b_hi), base, off + 3, b_lo)
  : w1(w1(w1(w1(s, base, off, b_lo), base, off + 1, b_hi), base, off + 2, 0), base, off + 3, 0);

fn w16_ex(s:ints, base:int, off:int, val:int, is_be:int) -> ints =
  let b_lo = val % 256 in
  let b_hi = val / 256 in
  is_be == 1 ?
    w1(w1(s, base, off, b_hi), base, off + 1, b_lo)
  : w1(w1(s, base, off, b_lo), base, off + 1, b_hi);

// ---- libpcap Validator ----
// Registers:
//   s[0]=ok, s[1]=pkt_count, s[2]=err_code, s[3]=is_be, s[4]=is_nsec,
//   s[5]=snaplen, s[6]=linktype, s[7]=cursor, s[8]=done

fn pcap_magic_class(b0:int, b1:int, b2:int, b3:int) -> int =
  // 1=LE usec, 2=BE usec, 3=LE nsec, 4=BE nsec, 0=invalid
  b0 == 212 && b1 == 195 && b2 == 178 && b3 == 161 ? 1 :
  (b0 == 161 && b1 == 178 && b2 == 195 && b3 == 212 ? 2 :
  (b0 == 77 && b1 == 60 && b2 == 178 && b3 == 161 ? 3 :
  (b0 == 161 && b1 == 178 && b2 == 60 && b3 == 77 ? 4 : 0)));

fn pcap_link_ok(lt:int) -> int =
  lt == 0 || lt == 1 || lt == 101 || lt == 113 || lt == 127 || lt == 228 || lt == 229 || lt == 276 ? 1 : 0;

fn pcap_pkt_step_at(s:ints, base:int, flen:int) -> ints =
  let p = ints_get(s, 7, 0) in
  let is_be = ints_get(s, 3, 0) in
  let is_nsec = ints_get(s, 4, 0) in
  let snap = ints_get(s, 5, 0) in
  p + 16 > flen ? set_err(s, 1) :
  let f_hi = u32_hi(s, base + p + 4, is_be) in
  let f_lo = u32_lo(s, base + p + 4, is_be) in
  let ts_bad = is_nsec == 1 ? u32_gt(f_hi, f_lo, 15258, 51711) : u32_gt(f_hi, f_lo, 15, 16959) in
  ts_bad == 1 ? set_err(s, 6) :
  let ih = u32_hi(s, base + p + 8, is_be) in
  let il = u32_lo(s, base + p + 8, is_be) in
  let oh = u32_hi(s, base + p + 12, is_be) in
  let ol = u32_lo(s, base + p + 12, is_be) in
  u32_gt(ih, il, oh, ol) == 1 ? set_err(s, 7) :
  (ih != 0 || il > snap ? set_err(s, 8) :
  (p + 16 + il > flen ? set_err(s, 1) :
  ints_set(ints_set(s, 7, p + 16 + il), 1, ints_get(s, 1, 0) + 1)));

fn pcap_pkt_step(s:ints, i:int, base:int, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 8, 0) != 0 ? s :
  (ints_get(s, 7, 0) == flen ? ints_set(s, 8, 1) :
  (i >= 16 ? set_err(s, 12) :
  pcap_pkt_step_at(s, base, flen)));

fn pcap_finish(s:ints, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 7, 0) != flen ? set_err(s, 1) : ints_set(s, 0, 1));

fn pcap_validate_hdr(s:ints, base:int, flen:int, mc:int) -> ints =
  let is_be = (mc == 2 || mc == 4) ? 1 : 0 in
  let is_nsec = (mc == 3 || mc == 4) ? 1 : 0 in
  let vmaj = u16_ex(s, base + 4, is_be) in
  let vmin = u16_ex(s, base + 6, is_be) in
  vmaj != 2 || vmin != 4 ? set_err(s, 3) :
  let sh = u32_hi(s, base + 16, is_be) in
  let sl = u32_lo(s, base + 16, is_be) in
  sh != 0 || sl < 1 || sl > 65535 ? set_err(s, 4) :
  let lh = u32_hi(s, base + 20, is_be) in
  let ll = u32_lo(s, base + 20, is_be) in
  lh != 0 || pcap_link_ok(ll) == 0 ? set_err(s, 5) :
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 3, is_be), 4, is_nsec), 5, sl), 6, ll) in
  pcap_finish(iterate(pcap_pkt_step, 17, ints_set(s1, 7, 24), base, flen), flen);

fn pcap_validate_body(s:ints, base:int, flen:int) -> ints =
  let mc = pcap_magic_class(ints_get(s, base, 0), ints_get(s, base + 1, 0), ints_get(s, base + 2, 0), ints_get(s, base + 3, 0)) in
  mc == 0 ? set_err(s, 2) : pcap_validate_hdr(s, base, flen, mc);

fn pcap_validate(s:ints, base:int, flen:int) -> ints =
  let s0 = mem_clear(s, 0, 16) in
  flen < 24 ? set_err(s0, 1) :
  (flen > 2048 ? set_err(s0, 12) :
  pcap_validate_body(s0, base, flen));

// ---- pcapng Validator ----
// Registers:
//   s[0]=ok, s[1]=blk_count, s[2]=err_code, s[3]=is_be, s[4]=shb_count,
//   s[5]=idb_count, s[6]=epb_count, s[7]=cursor, s[8]=done

fn png_is_shb(s:ints, idx:int) -> int =
  ints_get(s, idx, 0) == 10 && ints_get(s, idx + 1, 0) == 13 &&
  ints_get(s, idx + 2, 0) == 13 && ints_get(s, idx + 3, 0) == 10 ? 1 : 0;

fn png_bom_class(s:ints, idx:int) -> int =
  // 1=LE, 2=BE, 0=invalid
  let b0 = ints_get(s, idx, 0) in
  let b1 = ints_get(s, idx + 1, 0) in
  let b2 = ints_get(s, idx + 2, 0) in
  let b3 = ints_get(s, idx + 3, 0) in
  b0 == 77 && b1 == 60 && b2 == 43 && b3 == 26 ? 1 :
  (b0 == 26 && b1 == 43 && b2 == 60 && b3 == 77 ? 2 : 0);

fn png_epb_check(s:ints, base:int, p:int, blen:int, is_be:int) -> ints =
  blen < 32 ? set_err(s, 1) :
  let ch = u32_hi(s, base + p + 20, is_be) in
  let cl = u32_lo(s, base + p + 20, is_be) in
  let oh = u32_hi(s, base + p + 24, is_be) in
  let ol = u32_lo(s, base + p + 24, is_be) in
  u32_gt(ch, cl, oh, ol) == 1 ? set_err(s, 7) :
  (ch != 0 || 28 + cl > blen - 4 ? set_err(s, 1) :
  ints_set(s, 6, ints_get(s, 6, 0) + 1));

fn png_shb_check(s:ints, base:int, p:int, blen:int) -> ints =
  blen < 28 ? set_err(s, 1) :
  let bc = png_bom_class(s, base + p + 8) in
  bc == 0 ? set_err(s, 2) :
  let is_be = bc == 2 ? 1 : 0 in
  let vmaj = u16_ex(s, base + p + 12, is_be) in
  let vmin = u16_ex(s, base + p + 14, is_be) in
  vmaj != 1 || vmin != 0 ? set_err(s, 3) :
  ints_set(ints_set(s, 3, is_be), 4, ints_get(s, 4, 0) + 1);

fn png_blk_dispatch(s:ints, base:int, p:int, blen:int, idx:int) -> ints =
  let is_be = ints_get(s, 3, 0) in
  idx == 0 ?
    (png_is_shb(s, base + p) == 0 ? set_err(s, 9) :
    png_shb_check(s, base, p, blen))
  :
  (png_is_shb(s, base + p) == 1 ? png_shb_check(s, base, p, blen) :
  let th = u32_hi(s, base + p, is_be) in
  let tl = u32_lo(s, base + p, is_be) in
  th != 0 ? set_err(s, 13) :
  (tl == 1 ? (blen < 20 ? set_err(s, 1) : ints_set(s, 5, ints_get(s, 5, 0) + 1)) :
  (tl == 3 ? (blen < 16 ? set_err(s, 1) : s) :
  (tl == 6 ? png_epb_check(s, base, p, blen, is_be) :
  set_err(s, 13)))));

fn png_blk_advance(s:ints, p:int, blen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_set(ints_set(s, 7, p + blen), 1, ints_get(s, 1, 0) + 1);

fn png_blk_after_hdr(s:ints, base:int, flen:int, p:int, idx:int, is_be:int) -> ints =
  let lh = u32_hi(s, base + p + 4, is_be) in
  let ll = u32_lo(s, base + p + 4, is_be) in
  lh != 0 || ll < 12 ? set_err(s, 1) :
  ((ll % 4) != 0 ? set_err(s, 10) :
  (p + ll > flen ? set_err(s, 1) :
  let th = u32_hi(s, base + p + ll - 4, is_be) in
  let tl = u32_lo(s, base + p + ll - 4, is_be) in
  th != lh || tl != ll ? set_err(s, 11) :
  png_blk_advance(png_blk_dispatch(s, base, p, ll, idx), p, ll)));

fn png_blk_step_at(s:ints, base:int, flen:int, idx:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p + 12 > flen ? set_err(s, 1) :
  let is_be = png_is_shb(s, base + p) == 1 ? (png_bom_class(s, base + p + 8) == 2 ? 1 : 0) : ints_get(s, 3, 0) in
  png_blk_after_hdr(s, base, flen, p, idx, is_be);

fn png_blk_step(s:ints, i:int, base:int, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 8, 0) != 0 ? s :
  (ints_get(s, 7, 0) == flen ? ints_set(s, 8, 1) :
  (i >= 32 ? set_err(s, 12) :
  png_blk_step_at(s, base, flen, i)));

fn png_finish(s:ints, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 7, 0) != flen ? set_err(s, 1) : ints_set(s, 0, 1));

fn png_validate(s:ints, base:int, flen:int) -> ints =
  let s0 = mem_clear(s, 0, 16) in
  flen < 28 ? set_err(s0, 1) :
  (flen > 2048 ? set_err(s0, 12) :
  png_finish(iterate(png_blk_step, 33, s0, base, flen), flen));

// ---- Test builders ----

fn mk_pcap_hdr(s:ints, base:int, len:int, is_be:int, is_nsec:int, snap:int, lt:int) -> ints =
  let s0 = iterate(fill_step, len, s, base, 0) in
  let m0 = is_be == 1 ? 161 : (is_nsec == 1 ? 77 : 212) in
  let m1 = is_be == 1 ? 178 : (is_nsec == 1 ? 60 : 195) in
  let m2 = is_be == 1 ? (is_nsec == 1 ? 60 : 195) : 178 in
  let m3 = is_be == 1 ? (is_nsec == 1 ? 77 : 212) : 161 in
  let s1 = w1(w1(w1(w1(s0, base, 0, m0), base, 1, m1), base, 2, m2), base, 3, m3) in
  w32_ex(w32_ex(w16_ex(w16_ex(s1, base, 4, 2, is_be), base, 6, 4, is_be), base, 16, snap, is_be), base, 20, lt, is_be);

fn mk_shb(s:ints, base:int, off:int, blen:int, is_be:int) -> ints =
  let s0 = w1(w1(w1(w1(s, base, off, 10), base, off + 1, 13), base, off + 2, 13), base, off + 3, 10) in
  let s1 = w32_ex(s0, base, off + 4, blen, is_be) in
  let b0 = is_be == 1 ? 26 : 77 in
  let b1 = is_be == 1 ? 43 : 60 in
  let b2 = is_be == 1 ? 60 : 43 in
  let b3 = is_be == 1 ? 77 : 26 in
  let s2 = w1(w1(w1(w1(s1, base, off + 8, b0), base, off + 9, b1), base, off + 10, b2), base, off + 11, b3) in
  let s3 = w16_ex(w16_ex(s2, base, off + 12, 1, is_be), base, off + 14, 0, is_be) in
  w32_ex(s3, base, off + blen - 4, blen, is_be);

fn mk_blk(s:ints, base:int, off:int, btype:int, blen:int, is_be:int) -> ints =
  w32_ex(w32_ex(w32_ex(s, base, off, btype, is_be), base, off + 4, blen, is_be), base, off + blen - 4, blen, is_be);

// ---- Checks 1..21: libpcap ----

fn chk_01_r(s:ints) -> ints = set_chk(s, 1, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 0 && ints_get(s, 4, 0) == 0 ? 1 : 0);
fn chk_01(s:ints) -> ints = chk_01_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 1), 200, 24));

fn chk_02_r(s:ints) -> ints = set_chk(s, 2, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 1 && ints_get(s, 4, 0) == 0 ? 1 : 0);
fn chk_02(s:ints) -> ints = chk_02_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 1, 0, 65535, 1), 200, 24));

fn chk_03_r(s:ints) -> ints = set_chk(s, 3, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 0 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_03(s:ints) -> ints = chk_03_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 1, 1500, 101), 200, 24));

fn chk_04_r(s:ints) -> ints = set_chk(s, 4, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 1 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_04(s:ints) -> ints = chk_04_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 1, 1, 1500, 113), 200, 24));

fn chk_05_r(s:ints) -> ints = set_chk(s, 5, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_05(s:ints) -> ints =
  // Valid LE pcap with 1 packet (incl=4, orig=4)
  let s0 = w32_ex(w32_ex(mk_pcap_hdr(s, 200, 44, 0, 0, 65535, 1), 200, 32, 4, 0), 200, 36, 4, 0) in
  chk_05_r(pcap_validate(s0, 200, 44));

fn chk_06_r(s:ints) -> ints = set_chk(s, 6, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_06(s:ints) -> ints =
  // Valid BE pcap with 1 truncated-by-snaplen packet (incl=4, orig=10)
  let s0 = w32_ex(w32_ex(mk_pcap_hdr(s, 200, 44, 1, 0, 65535, 1), 200, 32, 4, 1), 200, 36, 10, 1) in
  chk_06_r(pcap_validate(s0, 200, 44));

fn chk_07_r(s:ints) -> ints = set_chk(s, 7, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 2 ? 1 : 0);
fn chk_07(s:ints) -> ints =
  // Valid LE pcap with 2 packets
  let s0 = mk_pcap_hdr(s, 200, 60, 0, 0, 65535, 1) in
  let s1 = w32_ex(w32_ex(w32_ex(w32_ex(s0, 200, 32, 2, 0), 200, 36, 2, 0), 200, 50, 2, 0), 200, 54, 2, 0) in
  chk_07_r(pcap_validate(s1, 200, 60));

fn chk_08_r(s:ints) -> ints = set_chk(s, 8, ints_get(s, 0, 0) == 1 && ints_get(s, 6, 0) == 276 ? 1 : 0);
fn chk_08(s:ints) -> ints = chk_08_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 276), 200, 24));

fn chk_09_r(s:ints) -> ints = set_chk(s, 9, ints_get(s, 0, 0) == 1 && ints_get(s, 6, 0) == 0 ? 1 : 0);
fn chk_09(s:ints) -> ints = chk_09_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 0), 200, 24));

fn chk_10_r(s:ints) -> ints = set_chk(s, 10, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_10(s:ints) -> ints = chk_10_r(pcap_validate(mk_pcap_hdr(s, 200, 23, 0, 0, 65535, 1), 200, 23));

fn chk_11_r(s:ints) -> ints = set_chk(s, 11, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_11(s:ints) -> ints = chk_11_r(pcap_validate(w1(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 1), 200, 0, 255), 200, 24));

fn chk_12_r(s:ints) -> ints = set_chk(s, 12, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 3 ? 1 : 0);
fn chk_12(s:ints) -> ints = chk_12_r(pcap_validate(w16_ex(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 1), 200, 6, 5, 0), 200, 24));

fn chk_13_r(s:ints) -> ints = set_chk(s, 13, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 4 ? 1 : 0);
fn chk_13(s:ints) -> ints = chk_13_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 0, 0, 1), 200, 24));

fn chk_14_r(s:ints) -> ints = set_chk(s, 14, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 4 ? 1 : 0);
fn chk_14(s:ints) -> ints =
  // Reject snaplen > 65535 (hi=1)
  chk_14_r(pcap_validate(w1(mk_pcap_hdr(s, 200, 24, 0, 0, 0, 1), 200, 18, 1), 200, 24));

fn chk_15_r(s:ints) -> ints = set_chk(s, 15, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_15(s:ints) -> ints = chk_15_r(pcap_validate(mk_pcap_hdr(s, 200, 24, 0, 0, 65535, 99), 200, 24));

fn chk_16_r(s:ints) -> ints = set_chk(s, 16, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_16(s:ints) -> ints =
  // Reject incl_len (8) > orig_len (4)
  let s0 = w32_ex(w32_ex(mk_pcap_hdr(s, 200, 48, 0, 0, 65535, 1), 200, 32, 8, 0), 200, 36, 4, 0) in
  chk_16_r(pcap_validate(s0, 200, 48));

fn chk_17_r(s:ints) -> ints = set_chk(s, 17, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 8 ? 1 : 0);
fn chk_17(s:ints) -> ints =
  // Reject incl_len (200) > snaplen (100)
  let s0 = w32_ex(w32_ex(mk_pcap_hdr(s, 200, 240, 0, 0, 100, 1), 200, 32, 200, 0), 200, 36, 200, 0) in
  chk_17_r(pcap_validate(s0, 200, 240));

fn chk_18_r(s:ints) -> ints = set_chk(s, 18, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_18(s:ints) -> ints =
  // Reject truncated packet payload (claims 10, only 4 available)
  let s0 = w32_ex(w32_ex(mk_pcap_hdr(s, 200, 44, 0, 0, 65535, 1), 200, 32, 10, 0), 200, 36, 10, 0) in
  chk_18_r(pcap_validate(s0, 200, 44));

fn chk_19_r(s:ints) -> ints = set_chk(s, 19, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_19(s:ints) -> ints =
  // Reject trailing garbage (28 bytes: 24B hdr + 4B incomplete pkt hdr)
  chk_19_r(pcap_validate(mk_pcap_hdr(s, 200, 28, 0, 0, 65535, 1), 200, 28));

fn chk_20_r(s:ints) -> ints = set_chk(s, 20, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 6 ? 1 : 0);
fn chk_20(s:ints) -> ints =
  // Reject ts_usec >= 1,000,000 (hi=16 -> 1048576)
  let s0 = w1(mk_pcap_hdr(s, 200, 40, 0, 0, 65535, 1), 200, 30, 16) in
  chk_20_r(pcap_validate(s0, 200, 40));

fn chk_21_r(s:ints) -> ints = set_chk(s, 21, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 12 ? 1 : 0);
fn chk_21(s:ints) -> ints =
  // Reject 17 zero-length packets (anti-DoS cap = 16)
  chk_21_r(pcap_validate(mk_pcap_hdr(s, 200, 24 + 272, 0, 0, 65535, 1), 200, 24 + 272));

// ---- Checks 22..42: pcapng ----

fn chk_22_r(s:ints) -> ints = set_chk(s, 22, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 0 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_22(s:ints) -> ints = chk_22_r(png_validate(mk_shb(iterate(fill_step, 28, s, 200, 0), 200, 0, 28, 0), 200, 28));

fn chk_23_r(s:ints) -> ints = set_chk(s, 23, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 1 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_23(s:ints) -> ints = chk_23_r(png_validate(mk_shb(iterate(fill_step, 28, s, 200, 0), 200, 0, 28, 1), 200, 28));

fn chk_24_r(s:ints) -> ints = set_chk(s, 24, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 5, 0) == 1 ? 1 : 0);
fn chk_24(s:ints) -> ints =
  // Valid SHB (28) + IDB (20) = 48
  let s0 = mk_blk(mk_shb(iterate(fill_step, 48, s, 200, 0), 200, 0, 28, 0), 200, 28, 1, 20, 0) in
  chk_24_r(png_validate(s0, 200, 48));

fn chk_25_r(s:ints) -> ints = set_chk(s, 25, ints_get(s, 0, 0) == 1 && ints_get(s, 5, 0) == 1 && ints_get(s, 6, 0) == 1 ? 1 : 0);
fn chk_25(s:ints) -> ints =
  // Valid SHB (28) + IDB (20) + EPB (36, cap=4, orig=4) = 84
  let s0 = mk_blk(mk_shb(iterate(fill_step, 84, s, 200, 0), 200, 0, 28, 0), 200, 28, 1, 20, 0) in
  let s1 = w32_ex(w32_ex(mk_blk(s0, 200, 48, 6, 36, 0), 200, 68, 4, 0), 200, 72, 4, 0) in
  chk_25_r(png_validate(s1, 200, 84));

fn chk_26_r(s:ints) -> ints = set_chk(s, 26, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 2 ? 1 : 0);
fn chk_26(s:ints) -> ints =
  // Valid SHB (28) + SPB (16) = 44
  let s0 = mk_blk(mk_shb(iterate(fill_step, 44, s, 200, 0), 200, 0, 28, 0), 200, 28, 3, 16, 0) in
  chk_26_r(png_validate(s0, 200, 44));

fn chk_27_r(s:ints) -> ints = set_chk(s, 27, ints_get(s, 0, 0) == 1 && ints_get(s, 4, 0) == 2 ? 1 : 0);
fn chk_27(s:ints) -> ints =
  // Valid 2 concatenated SHB sections (LE then BE) = 56
  let s0 = mk_shb(mk_shb(iterate(fill_step, 56, s, 200, 0), 200, 0, 28, 0), 200, 28, 28, 1) in
  chk_27_r(png_validate(s0, 200, 56));

fn chk_28_r(s:ints) -> ints = set_chk(s, 28, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_28(s:ints) -> ints = chk_28_r(png_validate(iterate(fill_step, 24, s, 200, 0), 200, 24));

fn chk_29_r(s:ints) -> ints = set_chk(s, 29, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 9 ? 1 : 0);
fn chk_29(s:ints) -> ints =
  // Reject non-SHB first block (IDB first, len=28)
  let s0 = mk_blk(iterate(fill_step, 28, s, 200, 0), 200, 0, 1, 28, 0) in
  chk_29_r(png_validate(s0, 200, 28));

fn chk_30_r(s:ints) -> ints = set_chk(s, 30, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_30(s:ints) -> ints =
  // Reject bad Byte-Order Magic in SHB
  let s0 = w1(mk_shb(iterate(fill_step, 28, s, 200, 0), 200, 0, 28, 0), 200, 8, 99) in
  chk_30_r(png_validate(s0, 200, 28));

fn chk_31_r(s:ints) -> ints = set_chk(s, 31, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 3 ? 1 : 0);
fn chk_31(s:ints) -> ints =
  // Reject SHB major version != 1
  let s0 = w16_ex(mk_shb(iterate(fill_step, 28, s, 200, 0), 200, 0, 28, 0), 200, 12, 2, 0) in
  chk_31_r(png_validate(s0, 200, 28));

fn chk_32_r(s:ints) -> ints = set_chk(s, 32, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 10 ? 1 : 0);
fn chk_32(s:ints) -> ints =
  // Reject SHB block_total_length not multiple of 4 (30)
  let s0 = mk_shb(iterate(fill_step, 30, s, 200, 0), 200, 0, 30, 0) in
  chk_32_r(png_validate(s0, 200, 30));

fn chk_33_r(s:ints) -> ints = set_chk(s, 33, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 11 ? 1 : 0);
fn chk_33(s:ints) -> ints =
  // Reject mismatched trailing block_total_length (lead=28, trail=32)
  let s0 = w32_ex(mk_shb(iterate(fill_step, 28, s, 200, 0), 200, 0, 28, 0), 200, 24, 32, 0) in
  chk_33_r(png_validate(s0, 200, 28));

fn chk_34_r(s:ints) -> ints = set_chk(s, 34, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_34(s:ints) -> ints =
  // Reject block_total_length < 12 on IDB (len=8)
  let s0 = w32_ex(mk_shb(iterate(fill_step, 40, s, 200, 0), 200, 0, 28, 0), 200, 32, 8, 0) in
  chk_34_r(png_validate(s0, 200, 40));

fn chk_35_r(s:ints) -> ints = set_chk(s, 35, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_35(s:ints) -> ints =
  // Reject truncated IDB (< 20 B, len=16)
  let s0 = mk_blk(mk_shb(iterate(fill_step, 44, s, 200, 0), 200, 0, 28, 0), 200, 28, 1, 16, 0) in
  chk_35_r(png_validate(s0, 200, 44));

fn chk_36_r(s:ints) -> ints = set_chk(s, 36, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_36(s:ints) -> ints =
  // Reject truncated EPB (< 32 B, len=28)
  let s0 = mk_blk(mk_shb(iterate(fill_step, 56, s, 200, 0), 200, 0, 28, 0), 200, 28, 6, 28, 0) in
  chk_36_r(png_validate(s0, 200, 56));

fn chk_37_r(s:ints) -> ints = set_chk(s, 37, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_37(s:ints) -> ints =
  // Reject EPB cap_len (8) > orig_len (4)
  let s0 = mk_shb(iterate(fill_step, 68, s, 200, 0), 200, 0, 28, 0) in
  let s1 = w32_ex(w32_ex(mk_blk(s0, 200, 28, 6, 40, 0), 200, 48, 8, 0), 200, 52, 4, 0) in
  chk_37_r(png_validate(s1, 200, 68));

fn chk_38_r(s:ints) -> ints = set_chk(s, 38, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_38(s:ints) -> ints =
  // Reject EPB cap_len overflowing block body (blen=32, cap=8)
  let s0 = mk_shb(iterate(fill_step, 60, s, 200, 0), 200, 0, 28, 0) in
  let s1 = w32_ex(w32_ex(mk_blk(s0, 200, 28, 6, 32, 0), 200, 48, 8, 0), 200, 52, 8, 0) in
  chk_38_r(png_validate(s1, 200, 60));

fn chk_39_r(s:ints) -> ints = set_chk(s, 39, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 13 ? 1 : 0);
fn chk_39(s:ints) -> ints =
  // Reject unknown pcapng block type (99)
  let s0 = mk_blk(mk_shb(iterate(fill_step, 40, s, 200, 0), 200, 0, 28, 0), 200, 28, 99, 12, 0) in
  chk_39_r(png_validate(s0, 200, 40));

fn chk_40_r(s:ints) -> ints = set_chk(s, 40, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_40(s:ints) -> ints =
  // Reject trailing garbage after SHB (32 bytes)
  chk_40_r(png_validate(mk_shb(iterate(fill_step, 32, s, 200, 0), 200, 0, 28, 0), 200, 32));

fn spb_fill_step(s:ints, i:int, base:int) -> ints =
  mk_blk(s, base, 28 + (i * 16), 3, 16, 0);

fn chk_41_r(s:ints) -> ints = set_chk(s, 41, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 32 ? 1 : 0);
fn chk_41(s:ints) -> ints =
  // Accept exact max 32 blocks (1 SHB + 31 SPB = 28 + 496 = 524)
  let s0 = iterate(spb_fill_step, 31, mk_shb(iterate(fill_step, 524, s, 200, 0), 200, 0, 28, 0), 200) in
  chk_41_r(png_validate(s0, 200, 524));

fn chk_42_r(s:ints) -> ints = set_chk(s, 42, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 12 ? 1 : 0);
fn chk_42(s:ints) -> ints =
  // Reject 33 blocks (anti-DoS cap = 32; 1 SHB + 32 SPB = 540)
  let s0 = iterate(spb_fill_step, 32, mk_shb(iterate(fill_step, 540, s, 200, 0), 200, 0, 28, 0), 200) in
  chk_42_r(png_validate(s0, 200, 540));

// ---- Finalize & main ----

fn sum_step_upd(s:ints, i:int, ok:int, passed:int, ff:int) -> ints =
  ok == 0 && ff == 0 ?
    ints_set(ints_set(s, 16001, passed + ok), 16003, i + 1)
  : ints_set(s, 16001, passed + ok);

fn sum_step(s:ints, i:int) -> ints =
  sum_step_upd(s, i, ints_get(s, 4096 + i, 0) == 1 ? 1 : 0, ints_get(s, 16001, 0), ints_get(s, 16003, 0));

fn grp_step(s:ints, i:int, start:int, dst:int) -> ints =
  ints_get(s, 4096 + start + i, 0) == 1 ? s : ints_set(s, dst, 0);

fn finalize_summary(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0), 16007, 1346588465) in
  let s1 = ints_set(ints_set(ints_set(s0, 16004, 1), 16005, 1), 16006, 1) in
  let s2 = iterate(sum_step, 42, s1) in
  let s3 = iterate(grp_step, 21, s2, 0, 16004) in
  let s4 = iterate(grp_step, 21, s3, 21, 16005) in
  let s5 = iterate(grp_step, 4, s4, 0, 16006) in
  let s6 = iterate(grp_step, 3, s5, 21, 16006) in
  ints_set(s6, 16000, ints_get(s6, 16001, 0) == 42 ? 1 : 0);

fn main(s:ints) -> ints =
  let s01 = chk_01(s) in
  let s02 = chk_02(s01) in
  let s03 = chk_03(s02) in
  let s04 = chk_04(s03) in
  let s05 = chk_05(s04) in
  let s06 = chk_06(s05) in
  let s07 = chk_07(s06) in
  let s08 = chk_08(s07) in
  let s09 = chk_09(s08) in
  let s10 = chk_10(s09) in
  let s11 = chk_11(s10) in
  let s12 = chk_12(s11) in
  let s13 = chk_13(s12) in
  let s14 = chk_14(s13) in
  let s15 = chk_15(s14) in
  let s16 = chk_16(s15) in
  let s17 = chk_17(s16) in
  let s18 = chk_18(s17) in
  let s19 = chk_19(s18) in
  let s20 = chk_20(s19) in
  let s21 = chk_21(s20) in
  let s22 = chk_22(s21) in
  let s23 = chk_23(s22) in
  let s24 = chk_24(s23) in
  let s25 = chk_25(s24) in
  let s26 = chk_26(s25) in
  let s27 = chk_27(s26) in
  let s28 = chk_28(s27) in
  let s29 = chk_29(s28) in
  let s30 = chk_30(s29) in
  let s31 = chk_31(s30) in
  let s32 = chk_32(s31) in
  let s33 = chk_33(s32) in
  let s34 = chk_34(s33) in
  let s35 = chk_35(s34) in
  let s36 = chk_36(s35) in
  let s37 = chk_37(s36) in
  let s38 = chk_38(s37) in
  let s39 = chk_39(s38) in
  let s40 = chk_40(s39) in
  let s41 = chk_41(s40) in
  let s42 = chk_42(s41) in
  finalize_summary(s42);
