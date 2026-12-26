// Autonomous deterministic Pure-GS zero-libc Erlang/OTP BEAM container verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; branchless writes avoid eager-ternary mutation.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : active input byte buffer (0..255 per cell)
//   s[1000..1071] : minimal valid 72-byte BEAM template
//   s[7900..7907] : parser outputs
//     7900: err (0=OK)
//     7901: form_size
//     7902: chunk_cnt
//     7903: seen_mask (bit0=Atom/AtU8, bit1=Code, bit2=ExpT, bit3=ImpT -> 15)
//     7904: cur_off
//     7905: code_sub_size
//     7906: atom_kind (1=AtU8, 2=Atom)
//     7907: buf_len
//   s[7910..7914] : walker state (7910=off, 7911=cnt, 7912=err, 7913=seen_mask, 7914=done)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: container_ok (1..16), 7941: chunk_bounds_ok (17..30), 7942: mandatory_sec_ok (31..44)
//     7943: magic (0x4245414D = 1111834957 "BEAM")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);
fn wr4be(s:ints, off:int, v:int) -> ints =
  wr4b(s, off, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn __l_clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s);
fn __l_cp_step(s:ints, i:int, src:int) -> ints = w(s, i, r(s, src + i));
fn load_tpl(s:ints, src:int, n:int) -> ints = iterate(__l_cp_step, n, s, src);

fn be32_safe(b0:int, b1:int, b2:int, b3:int) -> int =
  b0 >= 128 ? -1 : ((b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3);

fn rd_be32(s:ints, off:int) -> int =
  be32_safe(r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3));

fn ascii_ok(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn id_eq(c0:int, c1:int, c2:int, c3:int, t0:int, t1:int, t2:int, t3:int) -> int =
  (c0 == t0 && c1 == t1 && c2 == t2 && c3 == t3) ? 1 : 0;

fn id_is_4(s:ints, off:int, t0:int, t1:int, t2:int, t3:int) -> int =
  id_eq(r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3), t0, t1, t2, t3);

fn reset_out(s:ints, buf_len:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0),
    7904, 0), 7905, 0), 7906, 0), 7907, buf_len),
    7910, 12), 7911, 0), 7912, 0), 7913, 0), 7914, 0);

fn pad4(sz:int) -> int =
  let rem = sz & 3 in
  rem == 0 ? sz : (sz + (4 - rem));

fn pad_nz(s:ints, base:int, sz:int, pad_len:int) -> int =
  let b0 = (pad_len >= 1 && r(s, base + sz) != 0) ? 1 : 0 in
  let b1 = (pad_len >= 2 && r(s, base + sz + 1) != 0) ? 1 : 0 in
  let b2 = (pad_len >= 3 && r(s, base + sz + 2) != 0) ? 1 : 0 in
  (b0 != 0 || b1 != 0 || b2 != 0) ? 1 : 0;

fn __l_step_commit(s:ints, err:int, next_off:int, next_cnt:int, next_seen:int, sub_sz:int, ak:int) -> ints =
  let cur_sub = r(s, 7905) in
  let cur_ak = r(s, 7906) in
  let s1 = w(w(w(w(s, 7910, next_off), 7911, next_cnt), 7912, err), 7913, next_seen) in
  w(w(w(s1, 7905, sub_sz >= 0 ? sub_sz : cur_sub), 7906, ak > 0 ? ak : cur_ak), 7914, err != 0 ? 1 : 0);

fn __l_step_eval(s:ints, off:int, cnt:int, seen:int, buf_len:int) -> ints =
  let hdr_bad = off + 8 > buf_len ? 1 : 0 in
  let id_ok = hdr_bad != 0 ? 0 : (
    (ascii_ok(r(s, off)) != 0 && ascii_ok(r(s, off + 1)) != 0 &&
     ascii_ok(r(s, off + 2)) != 0 && ascii_ok(r(s, off + 3)) != 0) ? 1 : 0) in
  let csz = hdr_bad != 0 ? -1 : rd_be32(s, off + 4) in
  let rem = buf_len - (off + 8) in
  let sz_bad = (hdr_bad != 0 || csz < 0 || csz > rem) ? 1 : 0 in
  let psz = sz_bad != 0 ? 0 : pad4(csz) in
  let pad_oob = (sz_bad != 0 || psz > rem) ? 1 : 0 in
  let pad_bad = pad_oob != 0 ? 0 : pad_nz(s, off + 8, csz, psz - csz) in
  let is_atu8 = id_is_4(s, off, 65, 116, 85, 56) in
  let is_atom = id_is_4(s, off, 65, 116, 111, 109) in
  let is_code = id_is_4(s, off, 67, 111, 100, 101) in
  let is_expt = id_is_4(s, off, 69, 120, 112, 84) in
  let is_impt = id_is_4(s, off, 73, 109, 112, 84) in
  let is_at = (is_atu8 != 0 || is_atom != 0) ? 1 : 0 in
  let mbit = is_at != 0 ? 1 : (is_code != 0 ? 2 : (is_expt != 0 ? 4 : (is_impt != 0 ? 8 : 0))) in
  let dup = (mbit != 0 && (seen & mbit) != 0) ? 1 : 0 in
  let sub_sz = (is_code != 0 && sz_bad == 0 && csz >= 16) ? rd_be32(s, off + 8) : -1 in
  let code_bad = (is_code != 0 && (csz < 16 || sub_sz < 16)) ? 1 : 0 in
  let tbl_bad = ((is_expt != 0 || is_impt != 0) && csz < 4) ? 1 : 0 in
  let cap_bad = cnt >= 32 ? 1 : 0 in
  let err = cap_bad != 0 ? 11 :
    (hdr_bad != 0 ? 5 :
    (id_ok == 0 ? 6 :
    ((sz_bad != 0 || pad_oob != 0) ? 7 :
    (pad_bad != 0 ? 8 :
    (dup != 0 ? 10 :
    ((code_bad != 0 || tbl_bad != 0) ? 9 : 0)))))) in
  let ak = is_atu8 != 0 ? 1 : (is_atom != 0 ? 2 : 0) in
  __l_step_commit(s, err, err == 0 ? (off + 8 + psz) : off, err == 0 ? (cnt + 1) : cnt, err == 0 ? (seen | mbit) : seen, sub_sz, ak);

fn __l_walk_step(s:ints, i:int, buf_len:int) -> ints =
  let done = r(s, 7914) in
  let off = r(s, 7910) in
  let cnt = r(s, 7911) in
  let seen = r(s, 7913) in
  (done != 0 || off == buf_len) ? w(s, 7914, 1) : __l_step_eval(s, off, cnt, seen, buf_len);

fn __l_walk_done(s:ints, buf_len:int) -> ints =
  let werr = r(s, 7912) in
  let off = r(s, 7910) in
  let cnt = r(s, 7911) in
  let seen = r(s, 7913) in
  let err = werr != 0 ? werr : (off != buf_len ? 7 : (seen != 15 ? 12 : 0)) in
  w(w(w(w(s, 7900, err), 7902, cnt), 7903, seen), 7904, off);

fn __l_chk_hdr(s:ints, buf_len:int) -> ints =
  let for_ok = id_is_4(s, 0, 70, 79, 82, 49) in
  let fsz = rd_be32(s, 4) in
  let fsz_ok = (fsz >= 4 && fsz == buf_len - 8) ? 1 : 0 in
  let beam_ok = id_is_4(s, 8, 66, 69, 65, 77) in
  let err = for_ok == 0 ? 2 : (fsz_ok == 0 ? 3 : (beam_ok == 0 ? 4 : 0)) in
  let s1 = w(w(s, 7901, fsz), 7900, err) in
  err != 0 ? s1 : __l_walk_done(iterate(__l_walk_step, 33, s1, buf_len), buf_len);

fn parse_beam(s:ints, buf_len:int) -> ints =
  let s0 = reset_out(s, buf_len) in
  buf_len < 12 ? w(s0, 7900, 1) : __l_chk_hdr(s0, buf_len);

fn init_tpl(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = wr4b(wr4be(wr4b(s0, 1000, 70, 79, 82, 49), 1004, 64), 1008, 66, 69, 65, 77) in
  let s2 = wr4b(wr4be(wr4b(s1, 1012, 65, 116, 85, 56), 1016, 4), 1020, 0, 0, 0, 0) in
  let s3 = wr4b(wr4be(wr4b(s2, 1024, 67, 111, 100, 101), 1028, 16), 1032, 0, 0, 0, 16) in
  let s4 = wr4b(wr4b(wr4b(s3, 1036, 0, 0, 0, 0), 1040, 0, 0, 0, 0), 1044, 0, 0, 0, 0) in
  let s5 = wr4b(wr4be(wr4b(s4, 1048, 69, 120, 112, 84), 1052, 4), 1056, 0, 0, 0, 0) in
  wr4b(wr4be(wr4b(s5, 1060, 73, 109, 112, 84), 1064, 4), 1068, 0, 0, 0, 0);

fn __l_strt_step(s:ints, i:int, base:int) -> ints =
  wr4be(wr4b(s, base + (i * 8), 83, 116, 114, 84), base + (i * 8) + 4, 0);

fn add_strt_chunks(s:ints, n:int) -> ints =
  let s1 = load_tpl(s, 1000, 72) in
  let s2 = iterate(__l_strt_step, n, s1, 72) in
  wr4be(s2, 4, 64 + (n * 8));

fn __l_rec(s:ints, id:int, ok:int, p:int, tot:int, ff:int) -> ints =
  w(w(w(w(s, 7943 + id, ok), 7937, p + ok), 7938, tot + 1), 7939, (ok == 0 && ff == 0) ? id : ff);
fn rec(s:ints, id:int, ok:int) -> ints =
  __l_rec(s, id, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));
fn chk_err(s:ints, id:int, want:int) -> ints = rec(s, id, r(s, 7900) == want ? 1 : 0);
fn chk_ok(s:ints, id:int, cnt:int, ak:int) -> ints =
  rec(s, id, (r(s, 7900) == 0 && r(s, 7902) == cnt && r(s, 7903) == 15 && r(s, 7906) == ak) ? 1 : 0);

fn t_mut_err(s:ints, id:int, len:int, off:int, val:int, want:int) -> ints =
  chk_err(parse_beam(off < 0 ? load_tpl(s, 1000, 72) : wr1(load_tpl(s, 1000, 72), off, val), len), id, want);

fn run_g1(s:ints) -> ints =
  let s1 = chk_ok(parse_beam(load_tpl(s, 1000, 72), 72), 1, 4, 1) in
  let s2 = chk_ok(parse_beam(wr4b(load_tpl(s1, 1000, 72), 12, 65, 116, 111, 109), 72), 2, 4, 2) in
  let s3 = t_mut_err(s2, 3, 0, -1, 0, 1) in
  let s4 = t_mut_err(s3, 4, 11, -1, 0, 1) in
  let s5 = t_mut_err(s4, 5, 1, -1, 0, 1) in
  let s6 = t_mut_err(s5, 6, 72, 0, 69, 2) in
  let s7 = t_mut_err(s6, 7, 72, 1, 80, 2) in
  let s8 = t_mut_err(s7, 8, 72, 2, 83, 2) in
  let s9 = t_mut_err(s8, 9, 72, 3, 50, 2) in
  let s10 = t_mut_err(s9, 10, 72, 7, 63, 3) in
  let s11 = t_mut_err(s10, 11, 72, 7, 65, 3) in
  let s12 = t_mut_err(s11, 12, 72, 4, 128, 3) in
  let s13 = t_mut_err(s12, 13, 72, 8, 67, 4) in
  let s14 = t_mut_err(s13, 14, 72, 9, 70, 4) in
  let s15 = t_mut_err(s14, 15, 72, 10, 66, 4) in
  t_mut_err(s15, 16, 72, 11, 78, 4);

fn run_g2(s:ints) -> ints =
  let s1 = chk_err(parse_beam(wr4be(load_tpl(s, 1000, 72), 4, 68), 76), 17, 5) in
  let s2 = t_mut_err(s1, 18, 72, 12, 31, 6) in
  let s3 = t_mut_err(s2, 19, 72, 13, 127, 6) in
  let s4 = t_mut_err(s3, 20, 72, 14, 0, 6) in
  let s5 = t_mut_err(s4, 21, 72, 15, 255, 6) in
  let s6 = t_mut_err(s5, 22, 72, 16, 128, 7) in
  let s7 = t_mut_err(s6, 23, 72, 67, 5, 7) in
  let s8 = t_mut_err(s7, 24, 72, 19, 60, 7) in
  let s9 = chk_ok(parse_beam(wr4b(wr4be(wr4be(load_tpl(s8, 1000, 72), 4, 76), 76, 1), 72, 83, 116, 114, 84), 84), 25, 5, 1) in
  let s10 = chk_err(parse_beam(wr1(wr4b(wr4be(wr4be(load_tpl(s9, 1000, 72), 4, 76), 76, 1), 72, 83, 116, 114, 84), 81, 1), 84), 26, 8) in
  let s11 = chk_err(parse_beam(wr1(wr4b(wr4be(wr4be(load_tpl(s10, 1000, 72), 4, 76), 76, 1), 72, 83, 116, 114, 84), 83, 2), 84), 27, 8) in
  let s12 = chk_ok(parse_beam(add_strt_chunks(s11, 28), 72 + (28 * 8)), 28, 32, 1) in
  let s13 = chk_err(parse_beam(add_strt_chunks(s12, 29), 72 + (29 * 8)), 29, 11) in
  chk_err(parse_beam(wr4b(wr4be(wr4be(load_tpl(s13, 1000, 72), 4, 72), 76, 5), 72, 83, 116, 114, 84), 80), 30, 7);

fn run_g3(s:ints) -> ints =
  let s1 = chk_err(parse_beam(wr4be(load_tpl(s, 1000, 72), 28, 12), 72), 31, 9) in
  let s2 = t_mut_err(s1, 32, 72, 35, 15, 9) in
  let s3 = t_mut_err(s2, 33, 72, 35, 0, 9) in
  let s4 = t_mut_err(s3, 34, 72, 32, 128, 9) in
  let s5 = chk_err(parse_beam(wr4be(load_tpl(s4, 1000, 72), 52, 0), 72), 35, 9) in
  let s6 = chk_err(parse_beam(wr4be(load_tpl(s5, 1000, 72), 64, 0), 72), 36, 9) in
  let s7 = chk_err(parse_beam(wr4b(load_tpl(s6, 1000, 72), 12, 83, 116, 114, 84), 72), 37, 12) in
  let s8 = chk_err(parse_beam(wr4b(load_tpl(s7, 1000, 72), 24, 83, 116, 114, 84), 72), 38, 12) in
  let s9 = chk_err(parse_beam(wr4b(load_tpl(s8, 1000, 72), 48, 83, 116, 114, 84), 72), 39, 12) in
  let s10 = chk_err(parse_beam(wr4b(load_tpl(s9, 1000, 72), 60, 83, 116, 114, 84), 72), 40, 12) in
  let s11 = chk_err(parse_beam(wr4b(load_tpl(s10, 1000, 72), 48, 65, 116, 85, 56), 72), 41, 10) in
  let s12 = chk_err(parse_beam(wr4b(load_tpl(s11, 1000, 72), 48, 65, 116, 111, 109), 72), 42, 10) in
  let s13 = chk_err(parse_beam(wr4b(wr4be(load_tpl(s12, 1000, 72), 52, 16), 48, 67, 111, 100, 101), 72), 43, 10) in
  chk_err(parse_beam(wr4be(load_tpl(s13, 1000, 72), 4, 4), 12), 44, 12);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1111834957);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = init_tpl(w(w(w(s, 7937, 0), 7938, 0), 7939, 0)) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
