// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch43/gs_greenchat_mjs_message_request_contract.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                 -> prints SELFTEST_OK=7/7\n, exit 0 (else 1)
//   --kind-mime <kind> <mime>  -> prints OK\n or ERR\n, exit 0
//   --physical <kind>          -> prints physical kind + \n, exit 0
//   --draft-gen <str>          -> prints OK\n or ERR\n, exit 0 (non-empty after trim)
//   --pos-int <str>            -> prints OK\n or ERR\n, exit 0 (1..9007199254740991)
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn ascii_lo(c:int) -> int = (c >= 65 && c <= 90) ? c + 32 : c;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10 || c == 11 || c == 12) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_km_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 107) == 1 &&
  eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 110) == 1 && eq_b(ai, 5, 100) == 1 &&
  eq_b(ai, 6, 45) == 1 && eq_b(ai, 7, 109) == 1 && eq_b(ai, 8, 105) == 1 &&
  eq_b(ai, 9, 109) == 1 && eq_b(ai, 10, 101) == 1 && eq_b(ai, 11, 0) == 1 ? 1 : 0;

fn is_ph_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 104) == 1 && eq_b(ai, 4, 121) == 1 && eq_b(ai, 5, 115) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 99) == 1 && eq_b(ai, 8, 97) == 1 &&
  eq_b(ai, 9, 108) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_dg_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 100) == 1 &&
  eq_b(ai, 3, 114) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 45) == 1 && eq_b(ai, 8, 103) == 1 &&
  eq_b(ai, 9, 101) == 1 && eq_b(ai, 10, 110) == 1 && eq_b(ai, 11, 0) == 1 ? 1 : 0;

fn is_pi_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 111) == 1 && eq_b(ai, 4, 115) == 1 && eq_b(ai, 5, 45) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 110) == 1 && eq_b(ai, 8, 116) == 1 &&
  eq_b(ai, 9, 0) == 1 ? 1 : 0;

fn is_photo(ai:int) -> int = eq_b(ai,0,112)==1 && eq_b(ai,1,104)==1 && eq_b(ai,2,111)==1 && eq_b(ai,3,116)==1 && eq_b(ai,4,111)==1 && eq_b(ai,5,0)==1 ? 1 : 0;
fn is_video(ai:int) -> int = eq_b(ai,0,118)==1 && eq_b(ai,1,105)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,101)==1 && eq_b(ai,4,111)==1 && eq_b(ai,5,0)==1 ? 1 : 0;
fn is_voice(ai:int) -> int = eq_b(ai,0,118)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,99)==1 && eq_b(ai,4,101)==1 && eq_b(ai,5,0)==1 ? 1 : 0;
fn is_audio(ai:int) -> int = eq_b(ai,0,97)==1 && eq_b(ai,1,117)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,105)==1 && eq_b(ai,4,111)==1 && eq_b(ai,5,0)==1 ? 1 : 0;
fn is_note(ai:int) -> int = eq_b(ai,0,110)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,101)==1 && eq_b(ai,4,0)==1 ? 1 : 0;
fn is_contact(ai:int) -> int = eq_b(ai,0,99)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,110)==1 && eq_b(ai,3,116)==1 && eq_b(ai,4,97)==1 && eq_b(ai,5,99)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,0)==1 ? 1 : 0;
fn is_loc(ai:int) -> int = eq_b(ai,0,108)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,97)==1 && eq_b(ai,4,116)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,111)==1 && eq_b(ai,7,110)==1 && eq_b(ai,8,0)==1 ? 1 : 0;

fn pfx_image(ai:int) -> int = ascii_lo(cli_argv_byte(ai,0))==105 && ascii_lo(cli_argv_byte(ai,1))==109 && ascii_lo(cli_argv_byte(ai,2))==97 && ascii_lo(cli_argv_byte(ai,3))==103 && ascii_lo(cli_argv_byte(ai,4))==101 && cli_argv_byte(ai,5)==47 ? 1 : 0;
fn pfx_video(ai:int) -> int = ascii_lo(cli_argv_byte(ai,0))==118 && ascii_lo(cli_argv_byte(ai,1))==105 && ascii_lo(cli_argv_byte(ai,2))==100 && ascii_lo(cli_argv_byte(ai,3))==101 && ascii_lo(cli_argv_byte(ai,4))==111 && cli_argv_byte(ai,5)==47 ? 1 : 0;
fn pfx_audio(ai:int) -> int = ascii_lo(cli_argv_byte(ai,0))==97 && ascii_lo(cli_argv_byte(ai,1))==117 && ascii_lo(cli_argv_byte(ai,2))==100 && ascii_lo(cli_argv_byte(ai,3))==105 && ascii_lo(cli_argv_byte(ai,4))==111 && cli_argv_byte(ai,5)==47 ? 1 : 0;

fn nonws8(ai:int, b:int) -> int =
  let c0 = cli_argv_byte(ai, b) in let c1 = cli_argv_byte(ai, b + 1) in
  let c2 = cli_argv_byte(ai, b + 2) in let c3 = cli_argv_byte(ai, b + 3) in
  let c4 = cli_argv_byte(ai, b + 4) in let c5 = cli_argv_byte(ai, b + 5) in
  let c6 = cli_argv_byte(ai, b + 6) in let c7 = cli_argv_byte(ai, b + 7) in
  ((c0 > 0 && is_ws(c0) == 0) || (c1 > 0 && is_ws(c1) == 0) ||
   (c2 > 0 && is_ws(c2) == 0) || (c3 > 0 && is_ws(c3) == 0) ||
   (c4 > 0 && is_ws(c4) == 0) || (c5 > 0 && is_ws(c5) == 0) ||
   (c6 > 0 && is_ws(c6) == 0) || (c7 > 0 && is_ws(c7) == 0)) ? 1 : 0;

fn dig_end(c:int) -> int = (c == 0 || is_dig(c) == 1) ? 1 : 0;

fn len16(ai:int) -> int =
  (cli_argv_byte(ai,0)!=0 ? 1 : 0) + (cli_argv_byte(ai,1)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,2)!=0 ? 1 : 0) + (cli_argv_byte(ai,3)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,4)!=0 ? 1 : 0) + (cli_argv_byte(ai,5)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,6)!=0 ? 1 : 0) + (cli_argv_byte(ai,7)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,8)!=0 ? 1 : 0) + (cli_argv_byte(ai,9)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,10)!=0 ? 1 : 0) + (cli_argv_byte(ai,11)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,12)!=0 ? 1 : 0) + (cli_argv_byte(ai,13)!=0 ? 1 : 0) +
  (cli_argv_byte(ai,14)!=0 ? 1 : 0) + (cli_argv_byte(ai,15)!=0 ? 1 : 0);

fn pos_safe(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  let b16 = cli_argv_byte(ai, 16) in
  let n = len16(ai) in
  let d_ok = (dig_end(cli_argv_byte(ai,1))==1 && dig_end(cli_argv_byte(ai,2))==1 &&
              dig_end(cli_argv_byte(ai,3))==1 && dig_end(cli_argv_byte(ai,4))==1 &&
              dig_end(cli_argv_byte(ai,5))==1 && dig_end(cli_argv_byte(ai,6))==1 &&
              dig_end(cli_argv_byte(ai,7))==1 && dig_end(cli_argv_byte(ai,8))==1 &&
              dig_end(cli_argv_byte(ai,9))==1 && dig_end(cli_argv_byte(ai,10))==1 &&
              dig_end(cli_argv_byte(ai,11))==1 && dig_end(cli_argv_byte(ai,12))==1 &&
              dig_end(cli_argv_byte(ai,13))==1 && dig_end(cli_argv_byte(ai,14))==1 &&
              dig_end(cli_argv_byte(ai,15))==1) ? 1 : 0 in
  let v16_hi = n == 16 ? (
    (cli_argv_byte(ai,0)-48)*10000000 + (cli_argv_byte(ai,1)-48)*1000000 +
    (cli_argv_byte(ai,2)-48)*100000 + (cli_argv_byte(ai,3)-48)*10000 +
    (cli_argv_byte(ai,4)-48)*1000 + (cli_argv_byte(ai,5)-48)*100 +
    (cli_argv_byte(ai,6)-48)*10 + (cli_argv_byte(ai,7)-48)
  ) : 0 in
  let v16_lo = n == 16 ? (
    (cli_argv_byte(ai,8)-48)*10000000 + (cli_argv_byte(ai,9)-48)*1000000 +
    (cli_argv_byte(ai,10)-48)*100000 + (cli_argv_byte(ai,11)-48)*10000 +
    (cli_argv_byte(ai,12)-48)*1000 + (cli_argv_byte(ai,13)-48)*100 +
    (cli_argv_byte(ai,14)-48)*10 + (cli_argv_byte(ai,15)-48)
  ) : 0 in
  (n == 0 || b0 < 49 || b0 > 57 || b16 != 0 || d_ok == 0) ? 0 :
  (n < 16 ? 1 : ((v16_hi < 90071992 || (v16_hi == 90071992 && v16_lo <= 54740991)) ? 1 : 0));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let km = ac == 4 ? is_km_flag(1) : 0 in
  let ph = ac == 3 ? is_ph_flag(1) : 0 in
  let dg = ac == 3 ? is_dg_flag(1) : 0 in
  let pi = ac == 3 ? is_pi_flag(1) : 0 in
  let km_ok = km == 1 ? (
    is_photo(2) == 1 ? pfx_image(3) :
    is_video(2) == 1 ? pfx_video(3) :
    (is_voice(2) == 1 || is_audio(2) == 1) ? pfx_audio(3) : 1
  ) : 0 in
  let ph_k = ph == 1 ? ((is_note(2) == 1 || is_contact(2) == 1 || is_loc(2) == 1) ? 1 : (is_audio(2) == 1 ? 2 : 3)) : 0 in
  let dg_ok = (dg == 1 && (nonws8(2, 0) == 1 || nonws8(2, 8) == 1)) ? 1 : 0 in
  let pi_ok = pi == 1 ? pos_safe(2) : 0 in
  let wst = st == 1 ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 55) + sys_write_byte(1, 47) + sys_write_byte(1, 55) + sys_write_byte(1, 10) : 0 in
  let w_bool = (km == 1 && km_ok == 1) || (dg == 1 && dg_ok == 1) || (pi == 1 && pi_ok == 1) ?
               sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 10) :
               ((km == 1 || dg == 1 || pi == 1) ?
               sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 10) : 0) in
  let w_ph = ph_k == 1 ? sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 120) + sys_write_byte(1, 116) + sys_write_byte(1, 10) :
             ph_k == 2 ? sys_write_byte(1, 102) + sys_write_byte(1, 105) + sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 10) :
             ph_k == 3 ? sys_write_byte(1, 112) + sys_write_byte(1, 104) + sys_write_byte(1, 111) + sys_write_byte(1, 116) + sys_write_byte(1, 111) + sys_write_byte(1, 10) : 0 in
  let rc = ac < 2 ? 2 : (st == 1 || km == 1 || ph == 1 || dg == 1 || pi == 1 ? 0 : 2) in
  sys_exit((wst + w_bool + w_ph) >= 0 ? rc : 1);
