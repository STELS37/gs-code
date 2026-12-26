// Autonomous deterministic Pure-GS zero-libc JVM .class file header & constant pool verifier gate.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; branchless writes avoid eager-ternary mutation.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input byte buffer (0..255 per cell)
//   s[7900..7913] : parser outputs / state machine
//     7900: err (0=OK)
//     7901: minor_version
//     7902: major_version
//     7903: cp_count
//     7904: cp_slot (1..cp_count)
//     7905: cp_pos (byte offset in 10..buf_len)
//     7906: mode (0=tag, 1/2=utf8len, 3=utf8data, 4=fixed, 5/6=idx1, 7/8=idx2, 9=done, 10=mh_kind, 11/12=indy_bs)
//     7907: rem (remaining bytes in current state)
//     7908: tmp_hi (high byte of u16)
//     7909: slot_inc (1 or 2 for Long/Double)
//     7910: two_idx (1 if second u16 index follows)
//     7911: access_flags
//     7912: this_class
//     7913: super_class
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: hdr_ver_ok (1..16), 7941: cp_tags_ok (17..30), 7942: sec_idx_ok (31..44)
//     7943: magic (0x4A564D43 = 1247169859 "JVMC")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s);

fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr2be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn __l_u16be_b(hi:int, lo:int) -> int = (hi * 256) + lo;
fn __l_u16be_a(hi:int, s:ints, off:int) -> int = __l_u16be_b(hi, r(s, off + 1));
fn rd2be(s:ints, off:int) -> int = __l_u16be_a(r(s, off), s, off);

fn __l_eq4_d(ok:int, a:int, b:int) -> int = (ok != 0 && a == b) ? 1 : 0;
fn __l_eq4_c(s:ints, off:int, ok:int, b2:int, b3:int) -> int =
  __l_eq4_d((ok != 0 && r(s, off + 2) == b2) ? 1 : 0, r(s, off + 3), b3);
fn __l_eq4_b(s:ints, off:int, ok:int, b1:int, b2:int, b3:int) -> int =
  __l_eq4_c(s, off, (ok != 0 && r(s, off + 1) == b1) ? 1 : 0, b2, b3);
fn eq4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  __l_eq4_b(s, off, r(s, off) == b0 ? 1 : 0, b1, b2, b3);

fn reset_out(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0),
    7904, 1), 7905, 10), 7906, 0), 7907, 0),
    7908, 0), 7909, 1), 7910, 0), 7911, 0),
    7912, 0), 7913, 0);

// === Byte-level constant pool state machine (zero nested iterate) ===
fn __l_cp_set(s:ints, err:int, slot:int, pos:int, mode:int, rem:int, hi:int, sinc:int, tidx:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    7900, err), 7904, slot), 7905, pos), 7906, mode),
    7907, rem), 7908, hi), 7909, sinc), 7910, tidx);

fn __l_cp_tag(s:ints, b:int, slot:int, pos:int, cp_cnt:int) -> ints =
  let np = pos + 1 in
  let ok_slot2 = (slot + 2 <= cp_cnt) ? 1 : 0 in
  let err =
    (b == 1 || b == 3 || b == 4 || b == 7 || b == 8 || b == 9 ||
     b == 10 || b == 11 || b == 12 || b == 15 || b == 16 || b == 18) ? 0 :
    ((b == 5 || b == 6) ? (ok_slot2 != 0 ? 0 : 7) : 6) in
  let nmode =
    err != 0 ? 9 :
    (b == 1 ? 1 :
    ((b == 3 || b == 4 || b == 5 || b == 6) ? 4 :
    ((b == 7 || b == 8 || b == 16) ? 5 :
    ((b == 9 || b == 10 || b == 11 || b == 12) ? 5 :
    (b == 15 ? 10 : 11))))) in
  let nrem =
    (b == 3 || b == 4) ? 4 :
    ((b == 5 || b == 6) ? 8 : 0) in
  let sinc = (b == 5 || b == 6) ? 2 : 1 in
  let tidx = (b == 9 || b == 10 || b == 11 || b == 12) ? 1 : 0 in
  __l_cp_set(s, err, slot, np, nmode, nrem, 0, sinc, tidx);

fn __l_cp_adv(s:ints, b:int, mode:int, slot:int, pos:int, rem:int, hi:int, sinc:int, tidx:int, cp_cnt:int) -> ints =
  let np = pos + 1 in
  let u16 = (hi * 256) + b in
  let next_slot = slot + sinc in
  let done_next = (next_slot >= cp_cnt) ? 9 : 0 in
  let idx_ok = (u16 >= 1 && u16 < cp_cnt) ? 1 : 0 in
  let err =
    (mode == 3 && b == 0) ? 8 :
    ((mode == 6 && idx_ok == 0) ? 9 :
    ((mode == 8 && idx_ok == 0) ? 9 :
    ((mode == 10 && (b < 1 || b > 9)) ? 9 : 0))) in
  let nslot =
    (mode == 2 && u16 == 0) ? next_slot :
    ((mode == 3 && rem <= 1) ? next_slot :
    ((mode == 4 && rem <= 1) ? next_slot :
    ((mode == 6 && tidx == 0 && idx_ok != 0) ? next_slot :
    ((mode == 8 && idx_ok != 0) ? next_slot : slot)))) in
  let nmode =
    err != 0 ? 9 :
    (mode == 1 ? 2 :
    (mode == 2 ? (u16 == 0 ? done_next : 3) :
    (mode == 3 ? (rem <= 1 ? done_next : 3) :
    (mode == 4 ? (rem <= 1 ? done_next : 4) :
    (mode == 5 ? 6 :
    (mode == 6 ? (tidx != 0 ? 7 : done_next) :
    (mode == 7 ? 8 :
    (mode == 8 ? done_next :
    (mode == 10 ? 5 :
    (mode == 11 ? 12 : 5)))))))))) in
  let nrem =
    mode == 2 ? u16 :
    ((mode == 3 || mode == 4) ? (rem - 1) : 0) in
  let nhi = (mode == 1 || mode == 5 || mode == 7 || mode == 11) ? b : 0 in
  let nsinc = (nmode == 0) ? 1 : sinc in
  let ntidx = (mode == 10 || mode == 12) ? 0 : (nmode == 0 ? 0 : tidx) in
  __l_cp_set(s, err, nslot, np, nmode, nrem, nhi, nsinc, ntidx);

fn __l_cp_dispatch(s:ints, err:int, mode:int, slot:int, pos:int, rem:int, hi:int, sinc:int, tidx:int, cp_cnt:int, buf_len:int) -> ints =
  (err != 0 || mode == 9) ? s :
  (pos >= buf_len ? w(s, 7900, 7) :
    (mode == 0
      ? __l_cp_tag(s, r(s, pos), slot, pos, cp_cnt)
      : __l_cp_adv(s, r(s, pos), mode, slot, pos, rem, hi, sinc, tidx, cp_cnt)));

fn __l_cp_step(s:ints, i:int, buf_len:int, cp_cnt:int) -> ints =
  __l_cp_dispatch(s, r(s, 7900), r(s, 7906), r(s, 7904), r(s, 7905),
                  r(s, 7907), r(s, 7908), r(s, 7909), r(s, 7910), cp_cnt, buf_len);

// === Footer check (access_flags, this_class, super_class, exact EOF) ===
fn __l_footer2(s:ints, cp_cnt:int, af:int, tc:int, sc:int) -> ints =
  let bad = (tc == 0 || tc >= cp_cnt || sc >= cp_cnt) ? 1 : 0 in
  w(w(w(w(s, 7911, af), 7912, tc), 7913, sc), 7900, bad != 0 ? 11 : 0);

fn __l_footer(s:ints, buf_len:int, cp_cnt:int, err:int, mode:int, pos:int) -> ints =
  err != 0 ? s :
  (mode != 9 ? w(s, 7900, 7) :
  ((pos + 6 != buf_len) ? w(s, 7900, 10) :
    __l_footer2(s, cp_cnt, rd2be(s, pos), rd2be(s, pos + 2), rd2be(s, pos + 4))));

fn __l_after_cp(s:ints, buf_len:int, cp_cnt:int) -> ints =
  __l_footer(s, buf_len, cp_cnt, r(s, 7900), r(s, 7906), r(s, 7905));

fn __l_run_cp(s:ints, buf_len:int, cp_cnt:int) -> ints =
  __l_after_cp(iterate(__l_cp_step, 512, s, buf_len, cp_cnt), buf_len, cp_cnt);

// === Header framing ===
fn __l_hdr_cp2(s:ints, buf_len:int, cp_cnt:int) -> ints =
  let s1 = w(s, 7903, cp_cnt) in
  (cp_cnt < 2 || cp_cnt > 64) ? w(s1, 7900, 5) : __l_run_cp(s1, buf_len, cp_cnt);

fn __l_hdr_ver2(s:ints, buf_len:int, minor:int, major:int) -> ints =
  let err =
    (major < 45 || major > 68) ? 3 :
    ((major >= 56 && minor != 0 && minor != 65535) ? 4 : 0) in
  let s1 = w(w(w(s, 7901, minor), 7902, major), 7900, err) in
  err != 0 ? s1 : __l_hdr_cp2(s1, buf_len, rd2be(s1, 8));

fn __l_hdr_ver(s:ints, buf_len:int) -> ints =
  __l_hdr_ver2(s, buf_len, rd2be(s, 4), rd2be(s, 6));

fn __l_hdr_magic(s:ints, buf_len:int) -> ints =
  eq4b(s, 0, 202, 254, 186, 190) == 0 ? w(s, 7900, 2) : __l_hdr_ver(s, buf_len);

fn parse_class(s:ints, buf_len:int) -> ints =
  let s0 = reset_out(s) in
  buf_len < 16 ? w(s0, 7900, 1) : __l_hdr_magic(s0, buf_len);

// === Fixture builders ===
fn wr_cls_min(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = wr4b(s0, 0, 202, 254, 186, 190) in
  let s2 = wr2be(s1, 4, 0) in
  let s3 = wr2be(s2, 6, 52) in
  let s4 = wr2be(s3, 8, 3) in
  let s5 = wr4b(s4, 10, 1, 0, 1, 65) in
  let s6 = wr1(s5, 14, 7) in
  let s7 = wr2be(s6, 15, 1) in
  let s8 = wr2be(s7, 17, 33) in
  let s9 = wr2be(s8, 19, 2) in
  wr2be(s9, 21, 0);

fn wr_cls_alltags(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = wr4b(s0, 0, 202, 254, 186, 190) in
  let s2 = wr2be(s1, 4, 0) in
  let s3 = wr2be(s2, 6, 61) in
  let s4 = wr2be(s3, 8, 17) in
  let s5 = wr4b(s4, 10, 1, 0, 1, 65) in
  let s6 = wr1(s5, 14, 3) in
  let s7 = wr1(s6, 19, 4) in
  let s8 = wr1(s7, 24, 5) in
  let s9 = wr1(s8, 33, 6) in
  let s10 = wr4b(s9, 42, 7, 0, 1, 8) in
  let s11 = wr2be(s10, 46, 1) in
  let s12 = wr1(s11, 48, 12) in
  let s13 = wr2be(s12, 49, 1) in
  let s14 = wr2be(s13, 51, 1) in
  let s15 = wr1(s14, 53, 9) in
  let s16 = wr2be(s15, 54, 8) in
  let s17 = wr2be(s16, 56, 10) in
  let s18 = wr1(s17, 58, 10) in
  let s19 = wr2be(s18, 59, 8) in
  let s20 = wr2be(s19, 61, 10) in
  let s21 = wr1(s20, 63, 11) in
  let s22 = wr2be(s21, 64, 8) in
  let s23 = wr2be(s22, 66, 10) in
  let s24 = wr4b(s23, 68, 15, 6, 0, 12) in
  let s25 = wr4b(s24, 72, 16, 0, 1, 18) in
  let s26 = wr2be(s25, 76, 0) in
  let s27 = wr2be(s26, 78, 10) in
  let s28 = wr2be(s27, 80, 33) in
  let s29 = wr2be(s28, 82, 8) in
  wr2be(s29, 84, 8);

fn wr_cls_1tag(s:ints, tag:int) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = wr4b(s0, 0, 202, 254, 186, 190) in
  let s2 = wr2be(s1, 4, 0) in
  let s3 = wr2be(s2, 6, 52) in
  let s4 = wr2be(s3, 8, 2) in
  wr1(s4, 10, tag);

// === Result recorders ===
fn __l_rec2(s:ints, idx:int, flag:int, old_pass:int, old_tot:int, old_ff:int) -> ints =
  w(w(w(w(s, 7943 + idx, flag), 7937, old_pass + flag), 7938, old_tot + 1), 7939, (flag == 0 && old_ff == 0) ? idx : old_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(s, idx, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, r(s, 7900) == exp_err ? 1 : 0);

fn chk_ok(s:ints, idx:int, exp_maj:int, exp_cpc:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7902) == exp_maj && r(s, 7903) == exp_cpc) ? 1 : 0);

// === Group 1: magic, version & cp_count (1..16) ===
fn run_g1(s:ints) -> ints =
  let s1 = chk_ok(parse_class(wr_cls_min(s), 23), 1, 52, 3) in
  let s2 = chk_ok(parse_class(wr2be(wr_cls_min(s1), 6, 61), 23), 2, 61, 3) in
  let s3 = chk_ok(parse_class(wr2be(wr2be(wr_cls_min(s2), 4, 65535), 6, 65), 23), 3, 65, 3) in
  let s4 = chk_ok(parse_class(wr2be(wr_cls_min(s3), 6, 68), 23), 4, 68, 3) in
  let s5 = chk_ok(parse_class(wr2be(wr2be(wr_cls_min(s4), 4, 3), 6, 45), 23), 5, 45, 3) in
  let s6 = chk_err(parse_class(wr_cls_min(s5), 15), 6, 1) in
  let s7 = chk_err(parse_class(wr_cls_min(s6), 0), 7, 1) in
  let s8 = chk_err(parse_class(wr1(wr_cls_min(s7), 0, 203), 23), 8, 2) in
  let s9 = chk_err(parse_class(wr1(wr_cls_min(s8), 1, 255), 23), 9, 2) in
  let s10 = chk_err(parse_class(wr1(wr_cls_min(s9), 2, 187), 23), 10, 2) in
  let s11 = chk_err(parse_class(wr1(wr_cls_min(s10), 3, 191), 23), 11, 2) in
  let s12 = chk_err(parse_class(wr2be(wr_cls_min(s11), 6, 44), 23), 12, 3) in
  let s13 = chk_err(parse_class(wr2be(wr_cls_min(s12), 6, 69), 23), 13, 3) in
  let s14 = chk_err(parse_class(wr2be(wr2be(wr_cls_min(s13), 4, 1), 6, 56), 23), 14, 4) in
  let s15 = chk_err(parse_class(wr2be(wr_cls_min(s14), 8, 1), 23), 15, 5) in
  chk_err(parse_class(wr2be(wr_cls_min(s15), 8, 65), 23), 16, 5);

// === Group 2: CP tag allowlist, 2-slot Long/Double & truncation (17..30) ===
fn run_g2(s:ints) -> ints =
  let s1 = chk_ok(parse_class(wr_cls_alltags(s), 86), 17, 61, 17) in
  let s2 = chk_err(parse_class(wr_cls_1tag(s1, 0), 20), 18, 6) in
  let s3 = chk_err(parse_class(wr_cls_1tag(s2, 2), 20), 19, 6) in
  let s4 = chk_err(parse_class(wr_cls_1tag(s3, 13), 20), 20, 6) in
  let s5 = chk_err(parse_class(wr_cls_1tag(s4, 14), 20), 21, 6) in
  let s6 = chk_err(parse_class(wr_cls_1tag(s5, 17), 20), 22, 6) in
  let s7 = chk_err(parse_class(wr_cls_1tag(s6, 19), 20), 23, 6) in
  let s8 = chk_err(parse_class(wr_cls_1tag(s7, 255), 20), 24, 6) in
  let s9 = chk_err(parse_class(wr_cls_1tag(s8, 5), 25), 25, 7) in
  let s10 = chk_err(parse_class(wr_cls_1tag(s9, 6), 25), 26, 7) in
  let s11 = chk_err(parse_class(wr4b(wr4b(wr4b(wr2be(wr_cls_min(s10), 11, 20), 13, 65, 65, 65, 65), 17, 65, 65, 65, 65), 21, 65, 65, 65, 65), 23), 27, 7) in
  let s12 = chk_err(parse_class(wr_cls_alltags(s11), 18), 28, 7) in
  let s13 = chk_err(parse_class(wr_cls_alltags(s12), 32), 29, 7) in
  chk_err(parse_class(wr_cls_alltags(s13), 62), 30, 7);

// === Group 3: Utf8 NUL guard, CP ref bounds, footer & EOF (31..44) ===
fn run_g3(s:ints) -> ints =
  let s1 = chk_err(parse_class(wr1(wr_cls_min(s), 13, 0), 23), 31, 8) in
  let s2 = chk_ok(parse_class(wr2be(wr2be(wr2be(wr2be(wr4b(wr_cls_min(s1), 10, 1, 0, 0, 7), 14, 1), 16, 33), 18, 2), 20, 0), 22), 32, 52, 3) in
  let s3 = chk_err(parse_class(wr2be(wr_cls_min(s2), 15, 0), 23), 33, 9) in
  let s4 = chk_err(parse_class(wr2be(wr_cls_min(s3), 15, 3), 23), 34, 9) in
  let s5 = chk_err(parse_class(wr2be(wr_cls_alltags(s4), 46, 17), 86), 35, 9) in
  let s6 = chk_err(parse_class(wr2be(wr_cls_alltags(s5), 54, 0), 86), 36, 9) in
  let s7 = chk_err(parse_class(wr1(wr_cls_alltags(s6), 69, 0), 86), 37, 9) in
  let s8 = chk_err(parse_class(wr1(wr_cls_alltags(s7), 69, 10), 86), 38, 9) in
  let s9 = chk_err(parse_class(wr_cls_min(s8), 24), 39, 10) in
  let s10 = chk_err(parse_class(wr_cls_min(s9), 22), 40, 10) in
  let s11 = chk_err(parse_class(wr2be(wr_cls_min(s10), 19, 0), 23), 41, 11) in
  let s12 = chk_err(parse_class(wr2be(wr_cls_min(s11), 19, 3), 23), 42, 11) in
  let s13 = chk_ok(parse_class(wr_cls_min(s12), 23), 43, 52, 3) in
  chk_err(parse_class(wr2be(wr_cls_min(s13), 21, 3), 23), 44, 11);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1247169859);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
