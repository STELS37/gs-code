// Pure-GS W1 multi-mode CLI: batch23/gs_greenchat_mjs_social_content.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch23/gs_greenchat_mjs_social_content.c
// Modes:
//   --selftest                                      -> exit 0 if 7/7 checks pass (else 1)
//   --media <kind> <fid> <w> <h> <dur> <pos> <mode> -> exit 0=OK, 1..11=error code
//   --audience <aud> <oid> <vid> <fol> <blk>        -> exit 1=allowed, 0=denied
//   --ttl <ts>                                      -> exit 1=valid ts (non-neg), 0=ERR
//   invalid argc/mode                               -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_media_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 109) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 100) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 97) == 1 && eq_b(ai, 7, 0) == 1 ? 1 : 0;

fn is_aud_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 97) == 1 &&
  eq_b(ai, 3, 117) == 1 && eq_b(ai, 4, 100) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 101) == 1 && eq_b(ai, 7, 110) == 1 && eq_b(ai, 8, 99) == 1 &&
  eq_b(ai, 9, 101) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_ttl_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 116) == 1 &&
  eq_b(ai, 3, 116) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 0) == 1 ? 1 : 0;

fn parse_i64_7(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  c0 == 45 ? -1 :
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? 0 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 : v5 * 10 + (c6 - 48)))))));

// kind: 1=photo, 2=video, 0=invalid
fn parse_kind(ai:int) -> int =
  (eq_b(ai, 0, 112) == 1 && eq_b(ai, 1, 104) == 1 && eq_b(ai, 2, 111) == 1 &&
   eq_b(ai, 3, 116) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 0) == 1) ? 1 :
  (eq_b(ai, 0, 118) == 1 && eq_b(ai, 1, 105) == 1 && eq_b(ai, 2, 100) == 1 &&
   eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 0) == 1) ? 2 : 0;

// mode: 1=reel, 2=story, 0=norm/other
fn parse_mode(ai:int) -> int =
  (eq_b(ai, 0, 114) == 1 && eq_b(ai, 1, 101) == 1 && eq_b(ai, 2, 101) == 1 &&
   eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 0) == 1) ? 1 :
  (eq_b(ai, 0, 115) == 1 && eq_b(ai, 1, 116) == 1 && eq_b(ai, 2, 111) == 1 &&
   eq_b(ai, 3, 114) == 1 && eq_b(ai, 4, 121) == 1 && eq_b(ai, 5, 0) == 1) ? 2 : 0;

// aud: 1=public, 2=followers, 0=invalid
fn parse_aud(ai:int) -> int =
  (eq_b(ai, 0, 112) == 1 && eq_b(ai, 1, 117) == 1 && eq_b(ai, 2, 98) == 1 &&
   eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 105) == 1 && eq_b(ai, 5, 99) == 1 &&
   eq_b(ai, 6, 0) == 1) ? 1 :
  (eq_b(ai, 0, 102) == 1 && eq_b(ai, 1, 111) == 1 && eq_b(ai, 2, 108) == 1 &&
   eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 119) == 1 &&
   eq_b(ai, 6, 101) == 1 && eq_b(ai, 7, 114) == 1 && eq_b(ai, 8, 115) == 1 &&
   eq_b(ai, 9, 0) == 1) ? 2 : 0;

// 0=OK, 1=invalid_media_kind, 2=invalid_file_id, 3=invalid_width, 4=invalid_height,
// 5=invalid_aspect_ratio, 6=invalid_duration_ms, 7=photo_cannot_have_duration,
// 8=photo_cannot_have_poster, 9=invalid_poster_file_id, 10=reel_err, 11=story_video_too_long
fn check_media(k:int, fid:int, w:int, h:int, dur:int, pos:int, m:int) -> int =
  k == 0 ? 1 :
  fid <= 0 ? 2 :
  (w <= 0 || w > 16384) ? 3 :
  (h <= 0 || h > 16384) ? 4 :
  (w * 20 < h || w > h * 20) ? 5 :
  (k == 2 && dur <= 0) ? 6 :
  (k == 1 && dur >= 0) ? 7 :
  (k == 1 && pos >= 0) ? 8 :
  (k == 2 && pos == 0) ? 9 :
  (m == 1 && (k != 2 || dur > 180000 || pos <= 0)) ? 10 :
  (m == 2 && k == 2 && dur > 60000) ? 11 : 0;

fn can_view(aud:int, oid:int, vid:int, fol:int, blk:int) -> int =
  (oid <= 0 || vid <= 0 || aud == 0 || (fol != 0 && fol != 1) || blk != 0) ? 0 :
  (oid == vid || aud == 1 || fol == 1) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = check_media(1, 1, 100, 2000, -1, -1, 0) == 0 ? 1 : 0 in
  let c2 = check_media(1, 1, 99, 2000, -1, -1, 0) == 5 ? 1 : 0 in
  let c3 = check_media(2, 10, 1080, 1920, 180000, 11, 1) == 0 ? 1 : 0 in
  let c4 = check_media(2, 10, 1080, 1920, 180001, 11, 1) == 10 ? 1 : 0 in
  let c5 = check_media(2, 10, 1080, 1920, 60001, -1, 2) == 11 ? 1 : 0 in
  let c6 = (can_view(2, 1, 2, 1, 0) == 1 && can_view(1, 1, 2, 0, 1) == 0) ? 1 : 0 in
  let c7 = can_view(0, 1, 1, 1, 0) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let mf = ac == 9 ? is_media_flag(1) : 0 in
  let af = ac == 7 ? is_aud_flag(1) : 0 in
  let tf = ac == 3 ? is_ttl_flag(1) : 0 in
  let k = mf == 1 ? parse_kind(2) : 0 in
  let aud = af == 1 ? parse_aud(2) : 0 in
  let a3 = (mf == 1 || af == 1) ? parse_i64_7(3) : 0 in
  let a4 = (mf == 1 || af == 1) ? parse_i64_7(4) : 0 in
  let a5 = (mf == 1 || af == 1) ? parse_i64_7(5) : 0 in
  let a6 = (mf == 1 || af == 1) ? parse_i64_7(6) : 0 in
  let a7 = mf == 1 ? parse_i64_7(7) : 0 in
  let md = mf == 1 ? parse_mode(8) : 0 in
  let ts = tf == 1 ? parse_i64_7(2) : -1 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (mf == 1 ? check_media(k, a3, a4, a5, a6, a7, md) :
    (af == 1 ? can_view(aud, a3, a4, a5, a6) :
    (tf == 1 ? (ts >= 0 ? 1 : 0) : 2)))));
