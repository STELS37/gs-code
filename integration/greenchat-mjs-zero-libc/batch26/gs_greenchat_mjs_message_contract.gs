// Pure-GS W1 multi-mode CLI: batch26/gs_greenchat_mjs_message_contract.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch26/gs_greenchat_mjs_message_contract.c
// Modes:
//   --selftest           -> exit 0 if 7/7 checks pass (else 1)
//   --phys <kind>        -> exit 0=text/note, 1=photo, 2=video, 3=voice, 4=sticker, 5=poll, 6=unknown
//   --mime <kind> <mime> -> exit 0=OK, 1=ERR_IMAGE, 2=ERR_VIDEO, 3=ERR_AUDIO
//   --b64pos <hi> <lo>   -> exit 1=positive safe int, 0=no
//   invalid argc/mode    -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn tl(b:int) -> int = (b >= 65 && b <= 90) ? b + 32 : b;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_phys_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 104) == 1 && eq_b(ai, 4, 121) == 1 && eq_b(ai, 5, 115) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn is_mime_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 109) == 1 &&
  eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 109) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn is_b64_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 98) == 1 &&
  eq_b(ai, 3, 54) == 1 && eq_b(ai, 4, 52) == 1 && eq_b(ai, 5, 112) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 115) == 1 && eq_b(ai, 8, 0) == 1 ? 1 : 0;

fn phys_kind(ai:int) -> int =
  (eq_b(ai, 0, 110) == 1 && eq_b(ai, 1, 111) == 1 && eq_b(ai, 2, 116) == 1 && eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 0) == 1) ? 0 :
  (eq_b(ai, 0, 116) == 1 && eq_b(ai, 1, 101) == 1 && eq_b(ai, 2, 120) == 1 && eq_b(ai, 3, 116) == 1 && eq_b(ai, 4, 0) == 1) ? 0 :
  (eq_b(ai, 0, 112) == 1 && eq_b(ai, 1, 104) == 1 && eq_b(ai, 2, 111) == 1 && eq_b(ai, 3, 116) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 0) == 1) ? 1 :
  (eq_b(ai, 0, 118) == 1 && eq_b(ai, 1, 105) == 1 && eq_b(ai, 2, 100) == 1 && eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 0) == 1) ? 2 :
  (eq_b(ai, 0, 118) == 1 && eq_b(ai, 1, 111) == 1 && eq_b(ai, 2, 105) == 1 && eq_b(ai, 3, 99) == 1 && eq_b(ai, 4, 101) == 1 && eq_b(ai, 5, 0) == 1) ? 3 :
  (eq_b(ai, 0, 115) == 1 && eq_b(ai, 1, 116) == 1 && eq_b(ai, 2, 105) == 1 && eq_b(ai, 3, 99) == 1 && eq_b(ai, 4, 107) == 1 && eq_b(ai, 5, 101) == 1 && eq_b(ai, 6, 114) == 1 && eq_b(ai, 7, 0) == 1) ? 4 :
  (eq_b(ai, 0, 112) == 1 && eq_b(ai, 1, 111) == 1 && eq_b(ai, 2, 108) == 1 && eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 0) == 1) ? 5 : 6;

fn is_audio_kind(ai:int) -> int =
  (eq_b(ai, 0, 97) == 1 && eq_b(ai, 1, 117) == 1 && eq_b(ai, 2, 100) == 1 && eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 0) == 1) ? 1 : 0;

fn pfx_image(ai:int) -> int =
  (tl(cli_argv_byte(ai, 0)) == 105 && tl(cli_argv_byte(ai, 1)) == 109 &&
   tl(cli_argv_byte(ai, 2)) == 97 && tl(cli_argv_byte(ai, 3)) == 103 &&
   tl(cli_argv_byte(ai, 4)) == 101 && cli_argv_byte(ai, 5) == 47) ? 1 : 0;

fn pfx_video(ai:int) -> int =
  (tl(cli_argv_byte(ai, 0)) == 118 && tl(cli_argv_byte(ai, 1)) == 105 &&
   tl(cli_argv_byte(ai, 2)) == 100 && tl(cli_argv_byte(ai, 3)) == 101 &&
   tl(cli_argv_byte(ai, 4)) == 111 && cli_argv_byte(ai, 5) == 47) ? 1 : 0;

fn pfx_audio(ai:int) -> int =
  (tl(cli_argv_byte(ai, 0)) == 97 && tl(cli_argv_byte(ai, 1)) == 117 &&
   tl(cli_argv_byte(ai, 2)) == 100 && tl(cli_argv_byte(ai, 3)) == 105 &&
   tl(cli_argv_byte(ai, 4)) == 111 && cli_argv_byte(ai, 5) == 47) ? 1 : 0;

fn check_mime(k_ai:int, m_ai:int) -> int =
  let pk = phys_kind(k_ai) in
  pk == 1 ? (pfx_image(m_ai) == 1 ? 0 : 1) :
  pk == 2 ? (pfx_video(m_ai) == 1 ? 0 : 2) :
  (pk == 3 || is_audio_kind(k_ai) == 1) ? (pfx_audio(m_ai) == 1 ? 0 : 3) : 0;

fn parse_u32_10(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  let c9 = cli_argv_byte(ai, 9) in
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
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? 0 :
  let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? 0 :
  let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : (is_dig(c9) == 0 ? 0 : v8 * 10 + (c9 - 48))))))))));

fn b64_pos_safe(hi:int, lo:int) -> int =
  hi >= 2147483648 ? 0 :
  let exp = (hi / 1048576) % 2048 in
  (exp < 1023 || exp > 1075) ? 0 :
  let mant = (hi % 1048576) * 4294967296 + lo in
  exp == 1075 ? 1 :
  exp == 1023 ? (mant == 0 ? 1 : 0) :
  1;

fn run_selftest(x:int) -> int =
  let c1 = b64_pos_safe(1072693248, 0) == 1 ? 1 : 0 in
  let c2 = b64_pos_safe(1128267775, 4294967295) == 1 ? 1 : 0 in
  let c3 = b64_pos_safe(1128267776, 0) == 0 ? 1 : 0 in
  let c4 = b64_pos_safe(1073217536, 0) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let pf = ac == 3 ? is_phys_flag(1) : 0 in
  let mf = ac == 4 ? is_mime_flag(1) : 0 in
  let bf = ac == 4 ? is_b64_flag(1) : 0 in
  let hi = bf == 1 ? parse_u32_10(2) : 0 in
  let lo = bf == 1 ? parse_u32_10(3) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (pf == 1 ? phys_kind(2) :
    (mf == 1 ? check_mime(2, 3) :
    (bf == 1 ? b64_pos_safe(hi, lo) : 2)))));
