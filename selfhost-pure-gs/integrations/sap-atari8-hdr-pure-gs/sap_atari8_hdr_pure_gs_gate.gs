// Standalone Pure-GS Zero-Libc Atari 8-bit SAP Sound Header & 0xFF 0xFF Boundary Guard Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (44)
//   s[16002] = checks_total (44)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (22)
//   s[16005] = group_b_ok (1 = checks 23..44 PASS)
//   s[16006] = magic (5456208 = 0x534150 "SAP")
//   s[4096..4139] = per-check PASS(1)/FAIL(0) flags (checks 1..44)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 512, s);

fn clr_state_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clear_state(s:ints) -> ints =
  iterate(clr_state_step, 32, s);

fn clr_key_step(s:ints, i:int) -> ints =
  ints_set(s, 2048 + i, 0);

fn clear_key(s:ints) -> ints =
  iterate(clr_key_step, 16, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn is_type_tag(klen:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (klen == 4 && c0 == 84 && c1 == 89 && c2 == 80 && c3 == 69) ? 1 : 0;

fn is_name_tag(klen:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (klen == 4 && c0 == 78 && c1 == 65 && c2 == 77 && c3 == 69) ? 3 : 0;

fn is_date_tag(klen:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (klen == 4 && c0 == 68 && c1 == 65 && c2 == 84 && c3 == 69) ? 4 : 0;

fn is_init_tag(klen:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (klen == 4 && c0 == 73 && c1 == 78 && c2 == 73 && c3 == 84) ? 8 : 0;

fn is_songs_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (klen == 5 && c0 == 83 && c1 == 79 && c2 == 78 && c3 == 71 && c4 == 83) ? 5 : 0;

fn is_music_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (klen == 5 && c0 == 77 && c1 == 85 && c2 == 83 && c3 == 73 && c4 == 67) ? 10 : 0;

fn is_author_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (klen == 6 && c0 == 65 && c1 == 85 && c2 == 84 && c3 == 72 && c4 == 79 && c5 == 82) ? 2 : 0;

fn is_player_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (klen == 6 && c0 == 80 && c1 == 76 && c2 == 65 && c3 == 89 && c4 == 69 && c5 == 82) ? 9 : 0;

fn is_defsong_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (klen == 7 && c0 == 68 && c1 == 69 && c2 == 70 && c3 == 83 && c4 == 79 && c5 == 78 && c6 == 71) ? 6 : 0;

fn is_fastplay_tag(klen:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (klen == 8 && c0 == 70 && c1 == 65 && c2 == 83 && c3 == 84 && c4 == 80 && c5 == 76 && c6 == 65 && c7 == 89) ? 7 : 0;

fn classify_key(s:ints, klen:int) -> int =
  let c0 = ints_get(s, 2048, 0) in
  let c1 = ints_get(s, 2049, 0) in
  let c2 = ints_get(s, 2050, 0) in
  let c3 = ints_get(s, 2051, 0) in
  let c4 = ints_get(s, 2052, 0) in
  let c5 = ints_get(s, 2053, 0) in
  let c6 = ints_get(s, 2054, 0) in
  let c7 = ints_get(s, 2055, 0) in
  let t1 = is_type_tag(klen, c0, c1, c2, c3) in
  let t2 = is_name_tag(klen, c0, c1, c2, c3) in
  let t3 = is_date_tag(klen, c0, c1, c2, c3) in
  let t4 = is_init_tag(klen, c0, c1, c2, c3) in
  let t5 = is_songs_tag(klen, c0, c1, c2, c3, c4) in
  let t6 = is_music_tag(klen, c0, c1, c2, c3, c4) in
  let t7 = is_author_tag(klen, c0, c1, c2, c3, c4, c5) in
  let t8 = is_player_tag(klen, c0, c1, c2, c3, c4, c5) in
  let t9 = is_defsong_tag(klen, c0, c1, c2, c3, c4, c5, c6) in
  let t10 = is_fastplay_tag(klen, c0, c1, c2, c3, c4, c5, c6, c7) in
  t1 != 0 ? t1 :
  t2 != 0 ? t2 :
  t3 != 0 ? t3 :
  t4 != 0 ? t4 :
  t5 != 0 ? t5 :
  t6 != 0 ? t6 :
  t7 != 0 ? t7 :
  t8 != 0 ? t8 :
  t9 != 0 ? t9 :
  t10;

fn finalize_type(s:ints, vlen:int, vfch:int) -> ints =
  vlen != 1 ? fail_with(s, 20) :
  (vfch == 66 || vfch == 67 || vfch == 83 || vfch == 68) ?
    ints_set(ints_set(ints_set(s, 19, 1), 20, vfch), 3, 0) :
  fail_with(s, 21);

fn finalize_songs(s:ints, vlen:int, vnum:int, dec_ok:int) -> ints =
  (vlen < 1 || dec_ok == 0 || vnum < 1 || vnum > 64) ? fail_with(s, 22) :
  ints_set(ints_set(ints_set(s, 21, 1), 22, vnum), 3, 0);

fn finalize_defsong(s:ints, vlen:int, vnum:int, dec_ok:int) -> ints =
  (vlen < 1 || dec_ok == 0 || vnum < 0 || vnum > 63) ? fail_with(s, 23) :
  ints_set(ints_set(ints_set(s, 23, 1), 24, vnum), 3, 0);

fn finalize_fastplay(s:ints, vlen:int, vnum:int, dec_ok:int) -> ints =
  (vlen < 1 || dec_ok == 0 || vnum < 1 || vnum > 312) ? fail_with(s, 24) :
  ints_set(ints_set(ints_set(s, 25, 1), 26, vnum), 3, 0);

fn finalize_hex_addr(s:ints, slot:int, vlen:int, hex_ok:int) -> ints =
  (vlen != 4 || hex_ok == 0) ? fail_with(s, 25) :
  ints_set(ints_set(s, slot, 1), 3, 0);

fn finalize_str(s:ints, vlen:int) -> ints =
  (vlen < 1 || vlen > 64) ? fail_with(s, 26) :
  ints_set(s, 3, 0);

fn finalize_tag(s:ints) -> ints =
  let tid = ints_get(s, 18, 0) in
  let vlen = ints_get(s, 13, 0) in
  let vnum = ints_get(s, 14, 0) in
  let dec_ok = ints_get(s, 16, 0) in
  let hex_ok = ints_get(s, 17, 0) in
  let vfch = ints_get(s, 15, 0) in
  tid == 1 ? finalize_type(s, vlen, vfch) :
  tid == 5 ? finalize_songs(s, vlen, vnum, dec_ok) :
  tid == 6 ? finalize_defsong(s, vlen, vnum, dec_ok) :
  tid == 7 ? finalize_fastplay(s, vlen, vnum, dec_ok) :
  tid == 8 ? finalize_hex_addr(s, 27, vlen, hex_ok) :
  tid == 9 ? finalize_hex_addr(s, 28, vlen, hex_ok) :
  tid == 10 ? finalize_hex_addr(s, 29, vlen, hex_ok) :
  (tid == 2 || tid == 3 || tid == 4) ? finalize_str(s, vlen) :
  fail_with(s, 27);

fn step_mode0(s:ints, pos:int, c:int) -> ints =
  c == 13 ? ints_set(ints_set(s, 3, 6), 2, pos + 1) :
  c == 255 ? ints_set(ints_set(s, 3, 4), 2, pos + 1) :
  (c >= 65 && c <= 90) ?
    ints_set(ints_set(ints_set(ints_set(s, 2048, c), 4, 1), 3, 1), 2, pos + 1) :
  fail_with(s, 10);

fn step_mode6(s:ints, pos:int, c:int) -> ints =
  c == 10 ?
    ints_set(ints_set(ints_set(ints_set(s, 30, 1), 31, pos + 1), 3, 5), 2, pos + 1) :
  fail_with(s, 11);

fn step_mode4(s:ints, pos:int, c:int) -> ints =
  c == 255 ?
    ints_set(ints_set(ints_set(ints_set(s, 30, 2), 31, pos + 1), 3, 5), 2, pos + 1) :
  fail_with(s, 12);

fn step_mode1_space(s:ints, pos:int) -> ints =
  let klen = ints_get(s, 4, 0) in
  let tid = classify_key(s, klen) in
  tid == 0 ? fail_with(s, 13) :
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(s, 18, tid),
                13, 0),
              14, 0),
            15, 0),
          16, 1),
        17, 1),
      3, 2),
    2, pos + 1);

fn step_mode1(s:ints, pos:int, c:int) -> ints =
  let klen = ints_get(s, 4, 0) in
  c == 32 ? step_mode1_space(s, pos) :
  (c >= 65 && c <= 90) ?
    (klen >= 12 ? fail_with(s, 14) :
     ints_set(ints_set(ints_set(s, 2048 + klen, c), 4, klen + 1), 2, pos + 1)) :
  fail_with(s, 15);

fn is_dec(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

fn step_mode2_char(s:ints, pos:int, c:int) -> ints =
  let vlen = ints_get(s, 13, 0) in
  let d_ok = ints_get(s, 16, 0) in
  let h_ok = ints_get(s, 17, 0) in
  let vnum = ints_get(s, 14, 0) in
  let vfch = ints_get(s, 15, 0) in
  let cd = is_dec(c) in
  let ch = is_hex(c) in
  let nd = (d_ok == 1 && cd == 1) ? 1 : 0 in
  let nh = (h_ok == 1 && ch == 1) ? 1 : 0 in
  let nnum = (nd == 1 && vlen < 5) ? (vnum * 10 + (c - 48)) : vnum in
  let nfch = vlen == 0 ? c : vfch in
  vlen >= 64 ? fail_with(s, 16) :
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 15, nfch),
            13, vlen + 1),
          14, nnum),
        16, nd),
      17, nh),
    2, pos + 1);

fn step_mode2(s:ints, pos:int, c:int) -> ints =
  c == 13 ? ints_set(ints_set(s, 3, 3), 2, pos + 1) :
  (c >= 32 && c <= 126) ? step_mode2_char(s, pos, c) :
  fail_with(s, 17);

fn step_mode3(s:ints, pos:int, c:int) -> ints =
  c == 10 ?
    let s1 = finalize_tag(s) in
    let err = ints_get(s1, 1, 0) in
    err != 0 ? s1 : ints_set(s1, 2, pos + 1) :
  fail_with(s, 18);

fn sap_step(s:ints, i:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let mode = ints_get(s, 3, 0) in
  let pos = ints_get(s, 2, 0) in
  let blen = ints_get(s, 0, 0) in
  let c = ints_get(s, 64 + pos, 0) in
  (err != 0 || mode == 5 || pos >= blen) ? s :
  mode == 0 ? step_mode0(s, pos, c) :
  mode == 6 ? step_mode6(s, pos, c) :
  mode == 4 ? step_mode4(s, pos, c) :
  mode == 1 ? step_mode1(s, pos, c) :
  mode == 2 ? step_mode2(s, pos, c) :
  mode == 3 ? step_mode3(s, pos, c) :
  fail_with(s, 19);

fn check_bin_block(s:ints, off:int, blen:int) -> ints =
  let sa = ints_get(s, 64 + off, 0) + ints_get(s, 64 + off + 1, 0) * 256 in
  let ea = ints_get(s, 64 + off + 2, 0) + ints_get(s, 64 + off + 3, 0) * 256 in
  off + 4 > blen ? fail_with(s, 34) :
  sa > ea ? fail_with(s, 35) :
  s;

fn check_terminator(s:ints) -> ints =
  let blen = ints_get(s, 0, 0) in
  let tkind = ints_get(s, 30, 0) in
  let boff = ints_get(s, 31, 0) in
  let b0 = ints_get(s, 64 + boff, 0) in
  let b1 = ints_get(s, 64 + boff + 1, 0) in
  tkind == 1 ?
    (boff + 6 > blen ? fail_with(s, 32) :
     (b0 != 255 || b1 != 255) ? fail_with(s, 33) :
     check_bin_block(s, boff + 2, blen)) :
  tkind == 2 ?
    check_bin_block(s, boff, blen) :
  fail_with(s, 31);

fn validate_post(s:ints) -> ints =
  let err = ints_get(s, 1, 0) in
  let mode = ints_get(s, 3, 0) in
  let has_type = ints_get(s, 19, 0) in
  let has_songs = ints_get(s, 21, 0) in
  let songs_v = ints_get(s, 22, 0) in
  let has_def = ints_get(s, 23, 0) in
  let def_v = ints_get(s, 24, 0) in
  err != 0 ? s :
  mode != 5 ? fail_with(s, 28) :
  has_type == 0 ? fail_with(s, 29) :
  (has_def == 1 && (has_songs == 0 || def_v >= songs_v)) ? fail_with(s, 30) :
  check_terminator(s);

fn validate_magic_and_run(s:ints) -> ints =
  let blen = ints_get(s, 0, 0) in
  let m0 = ints_get(s, 64, 0) in
  let m1 = ints_get(s, 65, 0) in
  let m2 = ints_get(s, 66, 0) in
  let m3 = ints_get(s, 67, 0) in
  let m4 = ints_get(s, 68, 0) in
  blen < 7 ? fail_with(s, 1) :
  (m0 != 83 || m1 != 65 || m2 != 80 || m3 != 13 || m4 != 10) ? fail_with(s, 2) :
  validate_post(iterate(sap_step, 512, ints_set(s, 2, 5)));

fn validate_sap(s:ints, blen:int) -> ints =
  validate_magic_and_run(ints_set(clear_key(clear_state(s)), 0, blen));

fn rec_check(s:ints, cid:int, expect_ok:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let ok = expect_ok == 1 ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  ints_set(s, 4096 + cid - 1, ok);

fn w_crlf(s:ints, o:int) -> ints = bset(bset(s, o, 13), o + 1, 10);
fn w_magic(s:ints) -> ints = w_crlf(bset(bset(bset(s, 0, 83), 1, 65), 2, 80), 3);
fn w_bin(s:ints, o:int, sa:int, ea:int) -> ints =
  bset(bset(bset(bset(bset(bset(s, o, 255), o + 1, 255), o + 2, sa & 255), o + 3, (sa / 256) & 255), o + 4, ea & 255), o + 5, (ea / 256) & 255);
fn w_type(s:ints, o:int, ch:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(s, o, 84), o + 1, 89), o + 2, 80), o + 3, 69), o + 4, 32), o + 5, ch), o + 6);
fn w_init(s:ints, o:int, h0:int, h1:int, h2:int, h3:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 73), o + 1, 78), o + 2, 73), o + 3, 84), o + 4, 32), o + 5, h0), o + 6, h1), o + 7, h2), o + 8, h3), o + 9);
fn w_music5(s:ints, o:int, h0:int, h1:int, h2:int, h3:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 77), o + 1, 85), o + 2, 83), o + 3, 73), o + 4, 67), o + 5, 32), o + 6, h0), o + 7, h1), o + 8, h2), o + 9, h3), o + 10);
fn w_player(s:ints, o:int, h0:int, h1:int, h2:int, h3:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 80), o + 1, 76), o + 2, 65), o + 3, 89), o + 4, 69), o + 5, 82), o + 6, 32), o + 7, h0), o + 8, h1), o + 9, h2), o + 10, h3), o + 11);
fn w_songs1(s:ints, o:int, d0:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(s, o, 83), o + 1, 79), o + 2, 78), o + 3, 71), o + 4, 83), o + 5, 32), o + 6, d0), o + 7);
fn w_songs2(s:ints, o:int, d0:int, d1:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 83), o + 1, 79), o + 2, 78), o + 3, 71), o + 4, 83), o + 5, 32), o + 6, d0), o + 7, d1), o + 8);
fn w_defsong1(s:ints, o:int, d0:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 68), o + 1, 69), o + 2, 70), o + 3, 83), o + 4, 79), o + 5, 78), o + 6, 71), o + 7, 32), o + 8, d0), o + 9);
fn w_fp1(s:ints, o:int, d0:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 70), o + 1, 65), o + 2, 83), o + 3, 84), o + 4, 80), o + 5, 76), o + 6, 65), o + 7, 89), o + 8, 32), o + 9, d0), o + 10);
fn w_fp3(s:ints, o:int, d0:int, d1:int, d2:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 70), o + 1, 65), o + 2, 83), o + 3, 84), o + 4, 80), o + 5, 76), o + 6, 65), o + 7, 89), o + 8, 32), o + 9, d0), o + 10, d1), o + 11, d2), o + 12);
fn w_author_x(s:ints, o:int, ch:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(s, o, 65), o + 1, 85), o + 2, 84), o + 3, 72), o + 4, 79), o + 5, 82), o + 6, 32), o + 7, ch), o + 8);
fn w_name_x(s:ints, o:int, ch:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(s, o, 78), o + 1, 65), o + 2, 77), o + 3, 69), o + 4, 32), o + 5, ch), o + 6);
fn w_date_x(s:ints, o:int, ch:int) -> ints =
  w_crlf(bset(bset(bset(bset(bset(bset(s, o, 68), o + 1, 65), o + 2, 84), o + 3, 69), o + 4, 32), o + 5, ch), o + 6);

fn build_min_b(s:ints) -> ints =
  w_bin(w_crlf(w_player(w_init(w_type(w_magic(clear_buf(s)), 5, 66), 13, 50, 48, 48, 48), 24, 50, 48, 48, 51), 37), 39, 8192, 8207);

// Group A (22 checks)
fn test_a1(s:ints) -> ints = rec_check(validate_sap(build_min_b(s), 45), 1, 1);
fn test_a2(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(w_date_x(w_name_x(w_author_x(w_music5(w_type(w_magic(clear_buf(s)), 5, 67), 13, 51, 48, 48, 48), 25, 65), 35, 78), 43, 57), 51), 53, 12288, 12300), 59), 2, 1);
fn test_a3(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_fp3(w_type(w_magic(clear_buf(s)), 5, 83), 13, 51, 49, 50), 27, 4096, 4111), 33), 3, 1);
fn test_a4(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_fp3(w_defsong1(w_songs1(w_type(w_magic(clear_buf(s)), 5, 68), 13, 52), 22, 48), 33, 49, 53, 54), 47, 8192, 8220), 53), 4, 1);
fn test_a5(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_defsong1(w_songs1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 52), 22, 51), 33, 8192, 8199), 39), 5, 1);
fn test_a6(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_songs1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 49), 22, 8192, 8199), 28), 6, 1);
fn test_a7(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_songs2(w_type(w_magic(clear_buf(s)), 5, 66), 13, 54, 52), 23, 8192, 8199), 29), 7, 1);
fn test_a8(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_fp1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 49), 25, 8192, 8199), 31), 8, 1);
fn test_a9(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_init(w_type(w_magic(clear_buf(s)), 5, 66), 13, 50, 97, 51, 102), 24, 8192, 8199), 30), 9, 1);
fn test_a10(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 66), 13, 78), 14, 65), 15, 77), 16, 69), 17, 32), 18, 34), 19, 65), 20), 22, 8192, 8199), 28), 10, 1);
fn test_a11(s:ints) -> ints = rec_check(validate_sap(clear_buf(s), 0), 11, 0);
fn test_a12(s:ints) -> ints = rec_check(validate_sap(w_magic(clear_buf(s)), 4), 12, 0);
fn test_a13(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 0, 88), 45), 13, 0);
fn test_a14(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 3, 10), 45), 14, 0);
fn test_a15(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_init(w_magic(clear_buf(s)), 5, 50, 48, 48, 48), 16, 8192, 8199), 22), 15, 0);
fn test_a16(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 10, 65), 45), 16, 0);
fn test_a17(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 10, 88), 45), 17, 0);
fn test_a18(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(w_magic(clear_buf(s)), 5, 84), 6, 89), 7, 80), 8, 69), 9, 32), 10, 66), 11, 67), 12), 14, 8192, 8199), 20), 18, 0);
fn test_a19(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 5, 116), 45), 19, 0);
fn test_a20(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 66), 13, 70), 14, 79), 15, 79), 16, 32), 17, 65), 18, 66), 19), 21, 8192, 8199), 27), 20, 0);
fn test_a21(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_author_x(w_type(w_magic(clear_buf(s)), 5, 66), 13, 1), 23, 8192, 8199), 29), 21, 0);
fn test_a22(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_name_x(w_type(w_magic(clear_buf(s)), 5, 66), 13, 128), 21, 8192, 8199), 27), 22, 0);

// Group B (22 checks)
fn test_b23(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 66), 13, 65), 14, 85), 15, 84), 16, 72), 17, 79), 18, 82), 19, 32), 20), 22, 8192, 8199), 28), 23, 0);
fn test_b24(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_songs1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 48), 22, 8192, 8199), 28), 24, 0);
fn test_b25(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_songs2(w_type(w_magic(clear_buf(s)), 5, 66), 13, 54, 53), 23, 8192, 8199), 29), 25, 0);
fn test_b26(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_songs2(w_type(w_magic(clear_buf(s)), 5, 66), 13, 50, 65), 23, 8192, 8199), 29), 26, 0);
fn test_b27(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_defsong1(w_songs1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 52), 22, 52), 33, 8192, 8199), 39), 27, 0);
fn test_b28(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_defsong1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 48), 24, 8192, 8199), 30), 28, 0);
fn test_b29(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_fp1(w_type(w_magic(clear_buf(s)), 5, 66), 13, 48), 25, 8192, 8199), 31), 29, 0);
fn test_b30(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_fp3(w_type(w_magic(clear_buf(s)), 5, 66), 13, 51, 49, 51), 27, 8192, 8199), 33), 30, 0);
fn test_b31(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 66), 13, 73), 14, 78), 15, 73), 16, 84), 17, 32), 18, 49), 19, 50), 20, 51), 21), 23, 8192, 8199), 29), 31, 0);
fn test_b32(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 66), 13, 73), 14, 78), 15, 73), 16, 84), 17, 32), 18, 49), 19, 50), 20, 51), 21, 52), 22, 53), 23), 25, 8192, 8199), 31), 32, 0);
fn test_b33(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_init(w_type(w_magic(clear_buf(s)), 5, 66), 13, 49, 50, 71, 52), 24, 8192, 8199), 30), 33, 0);
fn test_b34(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_player(w_type(w_magic(clear_buf(s)), 5, 66), 13, 48, 48, 90, 90), 26, 8192, 8199), 32), 34, 0);
fn test_b35(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_crlf(bset(bset(bset(bset(bset(bset(bset(bset(w_type(w_magic(clear_buf(s)), 5, 67), 13, 77), 14, 85), 15, 83), 16, 73), 17, 67), 18, 32), 19, 49), 20, 50), 21), 23, 8192, 8199), 29), 35, 0);
fn test_b36(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 12, 65), 45), 36, 0);
fn test_b37(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 11, 10), 45), 37, 0);
fn test_b38(s:ints) -> ints = rec_check(validate_sap(build_min_b(s), 37), 38, 0);
fn test_b39(s:ints) -> ints = rec_check(validate_sap(bset(build_min_b(s), 40, 254), 45), 39, 0);
fn test_b40(s:ints) -> ints = rec_check(validate_sap(bset(bset(build_min_b(s), 39, 0), 40, 0), 45), 40, 0);
fn test_b41(s:ints) -> ints = rec_check(validate_sap(build_min_b(s), 43), 41, 0);
fn test_b42(s:ints) -> ints = rec_check(validate_sap(w_bin(w_crlf(w_player(w_init(w_type(w_magic(clear_buf(s)), 5, 66), 13, 50, 48, 48, 48), 24, 50, 48, 48, 51), 37), 39, 9000, 8000), 45), 42, 0);
fn test_b43(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_type(w_magic(clear_buf(s)), 5, 66), 13, 8192, 8192), 19), 43, 1);
fn test_b44(s:ints) -> ints =
  rec_check(validate_sap(w_bin(w_music5(w_player(w_init(w_fp3(w_defsong1(w_songs1(w_date_x(w_name_x(w_author_x(w_type(w_magic(clear_buf(s)), 5, 67), 13, 74), 23, 84), 31, 50), 39, 56), 48, 55), 59, 51, 49, 50), 73, 50, 48, 48, 48), 84, 50, 48, 48, 51), 97, 51, 48, 48, 48), 109, 8192, 12287), 115), 44, 1);

fn run_a(s:ints) -> ints =
  test_a22(test_a21(test_a20(test_a19(test_a18(test_a17(test_a16(test_a15(test_a14(test_a13(test_a12(test_a11(test_a10(test_a9(test_a8(test_a7(test_a6(test_a5(test_a4(test_a3(test_a2(test_a1(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  test_b44(test_b43(test_b42(test_b41(test_b40(test_b39(test_b38(test_b37(test_b36(test_b35(test_b34(test_b33(test_b32(test_b31(test_b30(test_b29(test_b28(test_b27(test_b26(test_b25(test_b24(test_b23(s))))))))))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) in
  let passed = ints_get(s, 16001, 0) in
  let ffail = ints_get(s, 16003, 0) in
  let apass = ints_get(s, 16004, 0) in
  let bpass = ints_get(s, 16005, 0) in
  let n_pass = passed + ok in
  let n_ff = (ffail == 0 && ok == 0) ? (i + 1) : ffail in
  let n_a = i < 22 ? (apass + ok) : apass in
  let n_b = i >= 22 ? (bpass + ok) : bpass in
  ints_set(ints_set(ints_set(ints_set(s, 16001, n_pass), 16003, n_ff), 16004, n_a), 16005, n_b);

fn summarize(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  let passed = ints_get(s2, 16001, 0) in
  let bpass = ints_get(s2, 16005, 0) in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = bpass == 22 ? 1 : 0 in
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 5456208);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
