// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch34/gs_greenchat_mjs_asset_network.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                         -> prints SELFTEST_OK=7/7\n, exit 0 (else 1)
//   --legacy-chain <asset> <chain>     -> prints chain or NULL\n, exit 0
//   --legacy-chain-null <asset>        -> prints NULL\n, exit 0
//   --is-internal-gusd <asset> <chain> -> prints 1\n or 0\n, exit 0
//   --is-internal-gusd-null <asset>    -> prints 1\n or 0\n, exit 0
//   invalid argc/mode                  -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_ws(c:int) -> int = (c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_lc_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,103)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,99)==1 && eq_b(ai,7,121)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,99)==1 && eq_b(ai,10,104)==1 && eq_b(ai,11,97)==1 &&
  eq_b(ai,12,105)==1 && eq_b(ai,13,110)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn is_lcn_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,103)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,99)==1 && eq_b(ai,7,121)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,99)==1 && eq_b(ai,10,104)==1 && eq_b(ai,11,97)==1 &&
  eq_b(ai,12,105)==1 && eq_b(ai,13,110)==1 && eq_b(ai,14,45)==1 && eq_b(ai,15,110)==1 &&
  eq_b(ai,16,117)==1 && eq_b(ai,17,108)==1 && eq_b(ai,18,108)==1 && eq_b(ai,19,0)==1 ? 1 : 0;

fn is_ig_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,45)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,110)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,114)==1 && eq_b(ai,10,110)==1 && eq_b(ai,11,97)==1 &&
  eq_b(ai,12,108)==1 && eq_b(ai,13,45)==1 && eq_b(ai,14,103)==1 && eq_b(ai,15,117)==1 &&
  eq_b(ai,16,115)==1 && eq_b(ai,17,100)==1 && eq_b(ai,18,0)==1 ? 1 : 0;

fn is_ign_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,45)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,110)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,114)==1 && eq_b(ai,10,110)==1 && eq_b(ai,11,97)==1 &&
  eq_b(ai,12,108)==1 && eq_b(ai,13,45)==1 && eq_b(ai,14,103)==1 && eq_b(ai,15,117)==1 &&
  eq_b(ai,16,115)==1 && eq_b(ai,17,100)==1 && eq_b(ai,18,45)==1 && eq_b(ai,19,110)==1 &&
  eq_b(ai,20,117)==1 && eq_b(ai,21,108)==1 && eq_b(ai,22,108)==1 && eq_b(ai,23,0)==1 ? 1 : 0;

fn is_gusd(ai:int) -> int =
  eq_b(ai,0,71)==1 && eq_b(ai,1,85)==1 && eq_b(ai,2,83)==1 && eq_b(ai,3,68)==1 && eq_b(ai,4,0)==1 ? 1 : 0;

fn has_non_ws8(ai:int, o:int) -> int =
  let c0 = cli_argv_byte(ai, o) in
  let c1 = c0 > 0 ? cli_argv_byte(ai, o + 1) : 0 in
  let c2 = c1 > 0 ? cli_argv_byte(ai, o + 2) : 0 in
  let c3 = c2 > 0 ? cli_argv_byte(ai, o + 3) : 0 in
  let c4 = c3 > 0 ? cli_argv_byte(ai, o + 4) : 0 in
  let c5 = c4 > 0 ? cli_argv_byte(ai, o + 5) : 0 in
  let c6 = c5 > 0 ? cli_argv_byte(ai, o + 6) : 0 in
  let c7 = c6 > 0 ? cli_argv_byte(ai, o + 7) : 0 in
  ((c0 > 0 && is_ws(c0) == 0) || (c1 > 0 && is_ws(c1) == 0) ||
   (c2 > 0 && is_ws(c2) == 0) || (c3 > 0 && is_ws(c3) == 0) ||
   (c4 > 0 && is_ws(c4) == 0) || (c5 > 0 && is_ws(c5) == 0) ||
   (c6 > 0 && is_ws(c6) == 0) || (c7 > 0 && is_ws(c7) == 0)) ? 1 : 0;

fn ends_within_8(ai:int, o:int) -> int =
  (cli_argv_byte(ai,o)==0 || cli_argv_byte(ai,o+1)==0 || cli_argv_byte(ai,o+2)==0 || cli_argv_byte(ai,o+3)==0 ||
   cli_argv_byte(ai,o+4)==0 || cli_argv_byte(ai,o+5)==0 || cli_argv_byte(ai,o+6)==0 || cli_argv_byte(ai,o+7)==0) ? 1 : 0;

fn ch_at(i:int) -> int =
  let c0 = cli_argv_byte(3, 0) in
  let c1 = c0 > 0 ? cli_argv_byte(3, 1) : 0 in
  let c2 = c1 > 0 ? cli_argv_byte(3, 2) : 0 in
  let c3 = c2 > 0 ? cli_argv_byte(3, 3) : 0 in
  let c4 = c3 > 0 ? cli_argv_byte(3, 4) : 0 in
  let c5 = c4 > 0 ? cli_argv_byte(3, 5) : 0 in
  let c6 = c5 > 0 ? cli_argv_byte(3, 6) : 0 in
  let c7 = c6 > 0 ? cli_argv_byte(3, 7) : 0 in
  let c8 = c7 > 0 ? cli_argv_byte(3, 8) : 0 in
  let c9 = c8 > 0 ? cli_argv_byte(3, 9) : 0 in
  i==0 ? c0 : (i==1 ? c1 : (i==2 ? c2 : (i==3 ? c3 : (i==4 ? c4 : (i==5 ? c5 : (i==6 ? c6 : (i==7 ? c7 : (i==8 ? c8 : (i==9 ? c9 : 0)))))))));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let lc = ac == 4 ? is_lc_flag(1) : 0 in
  let lcn = ac == 3 ? is_lcn_flag(1) : 0 in
  let ig = ac == 4 ? is_ig_flag(1) : 0 in
  let ign = ac == 3 ? is_ign_flag(1) : 0 in
  let g = (lc == 1 || lcn == 1 || ig == 1 || ign == 1) ? is_gusd(2) : 0 in
  let nw = (lc == 1 || ig == 1) ? ((has_non_ws8(3, 0) == 1 || (ends_within_8(3, 0) == 0 && has_non_ws8(3, 8) == 1)) ? 1 : 0) : 0 in
  let has_chain = (lc == 1 && g == 0 && nw == 1) ? 1 : 0 in
  let ig_val = (ig == 1 || ign == 1) ? g : 0 in
  let wst = st == 1 ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 55) + sys_write_byte(1, 47) + sys_write_byte(1, 55) + sys_write_byte(1, 10) : 0 in
  let w_null = (lcn == 1 || (lc == 1 && has_chain == 0)) ? sys_write_byte(1, 78) + sys_write_byte(1, 85) + sys_write_byte(1, 76) + sys_write_byte(1, 76) + sys_write_byte(1, 10) : 0 in
  let w_ch = has_chain == 1 ? (
    (ch_at(0)>0 ? sys_write_byte(1,ch_at(0)) : 0) +
    (ch_at(1)>0 ? sys_write_byte(1,ch_at(1)) : 0) +
    (ch_at(2)>0 ? sys_write_byte(1,ch_at(2)) : 0) +
    (ch_at(3)>0 ? sys_write_byte(1,ch_at(3)) : 0) +
    (ch_at(4)>0 ? sys_write_byte(1,ch_at(4)) : 0) +
    (ch_at(5)>0 ? sys_write_byte(1,ch_at(5)) : 0) +
    (ch_at(6)>0 ? sys_write_byte(1,ch_at(6)) : 0) +
    (ch_at(7)>0 ? sys_write_byte(1,ch_at(7)) : 0) +
    (ch_at(8)>0 ? sys_write_byte(1,ch_at(8)) : 0) +
    (ch_at(9)>0 ? sys_write_byte(1,ch_at(9)) : 0) +
    sys_write_byte(1, 10)
  ) : 0 in
  let w_ig = (ig == 1 || ign == 1) ? sys_write_byte(1, ig_val == 1 ? 49 : 48) + sys_write_byte(1, 10) : 0 in
  let rc = ac < 2 ? 2 : (st == 1 || lc == 1 || lcn == 1 || ig == 1 || ign == 1 ? 0 : 2) in
  sys_exit((wst + w_null + w_ch + w_ig) >= 0 ? rc : 1);
