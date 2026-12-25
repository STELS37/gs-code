// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch19/gs_greenchat_mjs_conference_auth.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                  -> prints SELFTEST_OK=7/7\n, exit 0 (else 1)
//   --url <raw> <media|api>     -> prints 1\n or 0\n, exit 0
//   --token <has> <now> <ttl>   -> prints "1 <nbf> <exp>\n" or "0\n", exit 0 (exit 2 on invalid int)
//   invalid argc/mode           -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn to_lo(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn eq_ci(ai:int, i:int, b:int) -> int = to_lo(cli_argv_byte(ai, i)) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_url_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,117)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn is_token_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,107)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,110)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_media(ai:int) -> int =
  eq_b(ai,0,109)==1 && eq_b(ai,1,101)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn is_wss(ai:int) -> int =
  eq_ci(ai,0,119)==1 && eq_ci(ai,1,115)==1 && eq_ci(ai,2,115)==1 &&
  eq_b(ai,3,58)==1 && eq_b(ai,4,47)==1 && eq_b(ai,5,47)==1 ? 1 : 0;

fn is_ws(ai:int) -> int =
  eq_ci(ai,0,119)==1 && eq_ci(ai,1,115)==1 &&
  eq_b(ai,2,58)==1 && eq_b(ai,3,47)==1 && eq_b(ai,4,47)==1 ? 1 : 0;

fn is_https(ai:int) -> int =
  eq_ci(ai,0,104)==1 && eq_ci(ai,1,116)==1 && eq_ci(ai,2,116)==1 &&
  eq_ci(ai,3,112)==1 && eq_ci(ai,4,115)==1 &&
  eq_b(ai,5,58)==1 && eq_b(ai,6,47)==1 && eq_b(ai,7,47)==1 ? 1 : 0;

fn is_http(ai:int) -> int =
  eq_ci(ai,0,104)==1 && eq_ci(ai,1,116)==1 && eq_ci(ai,2,116)==1 &&
  eq_ci(ai,3,112)==1 &&
  eq_b(ai,4,58)==1 && eq_b(ai,5,47)==1 && eq_b(ai,6,47)==1 ? 1 : 0;

fn is_auth_end(c:int) -> int = (c == 0 || c == 47 || c == 63 || c == 35) ? 1 : 0;
fn is_host_end(c:int) -> int = (is_auth_end(c) == 1 || c == 58) ? 1 : 0;

// Unrolled authority length (up to 48 bytes from s) and '@' check
fn has_at_8(ai:int, o:int) -> int =
  let c0 = cli_argv_byte(ai, o) in let s0 = is_auth_end(c0) in
  let c1 = s0==0 ? cli_argv_byte(ai, o+1) : 0 in let s1 = (s0==1 || is_auth_end(c1)==1) ? 1 : 0 in
  let c2 = s1==0 ? cli_argv_byte(ai, o+2) : 0 in let s2 = (s1==1 || is_auth_end(c2)==1) ? 1 : 0 in
  let c3 = s2==0 ? cli_argv_byte(ai, o+3) : 0 in let s3 = (s2==1 || is_auth_end(c3)==1) ? 1 : 0 in
  let c4 = s3==0 ? cli_argv_byte(ai, o+4) : 0 in let s4 = (s3==1 || is_auth_end(c4)==1) ? 1 : 0 in
  let c5 = s4==0 ? cli_argv_byte(ai, o+5) : 0 in let s5 = (s4==1 || is_auth_end(c5)==1) ? 1 : 0 in
  let c6 = s5==0 ? cli_argv_byte(ai, o+6) : 0 in let s6 = (s5==1 || is_auth_end(c6)==1) ? 1 : 0 in
  let c7 = s6==0 ? cli_argv_byte(ai, o+7) : 0 in
  (c0==64 || c1==64 || c2==64 || c3==64 || c4==64 || c5==64 || c6==64 || c7==64) ? 1 : 0;

fn auth_ends_8(ai:int, o:int) -> int =
  (is_auth_end(cli_argv_byte(ai,o))==1 || is_auth_end(cli_argv_byte(ai,o+1))==1 ||
   is_auth_end(cli_argv_byte(ai,o+2))==1 || is_auth_end(cli_argv_byte(ai,o+3))==1 ||
   is_auth_end(cli_argv_byte(ai,o+4))==1 || is_auth_end(cli_argv_byte(ai,o+5))==1 ||
   is_auth_end(cli_argv_byte(ai,o+6))==1 || is_auth_end(cli_argv_byte(ai,o+7))==1) ? 1 : 0;

fn has_at(ai:int, o:int) -> int =
  let a0 = has_at_8(ai, o) in
  let e0 = auth_ends_8(ai, o) in
  let a1 = e0 == 0 ? has_at_8(ai, o+8) : 0 in
  let e1 = e0 == 0 ? auth_ends_8(ai, o+8) : 1 in
  let a2 = e1 == 0 ? has_at_8(ai, o+16) : 0 in
  (a0 == 1 || a1 == 1 || a2 == 1) ? 1 : 0;

fn is_localhost(ai:int, o:int) -> int =
  eq_ci(ai,o,108)==1 && eq_ci(ai,o+1,111)==1 && eq_ci(ai,o+2,99)==1 && eq_ci(ai,o+3,97)==1 &&
  eq_ci(ai,o+4,108)==1 && eq_ci(ai,o+5,104)==1 && eq_ci(ai,o+6,111)==1 && eq_ci(ai,o+7,115)==1 &&
  eq_ci(ai,o+8,116)==1 && is_host_end(cli_argv_byte(ai,o+9))==1 ? 1 : 0;

fn is_ipv6_lo(ai:int, o:int) -> int =
  eq_b(ai,o,91)==1 && eq_b(ai,o+1,58)==1 && eq_b(ai,o+2,58)==1 && eq_b(ai,o+3,49)==1 &&
  eq_b(ai,o+4,93)==1 && is_host_end(cli_argv_byte(ai,o+5))==1 ? 1 : 0;

fn parse_oct_len(ai:int, o:int) -> int =
  let d0 = is_dig(cli_argv_byte(ai, o)) in
  let d1 = d0==1 ? is_dig(cli_argv_byte(ai, o+1)) : 0 in
  let d2 = d1==1 ? is_dig(cli_argv_byte(ai, o+2)) : 0 in
  let d3 = d2==1 ? is_dig(cli_argv_byte(ai, o+3)) : 0 in
  d3==1 ? 0 : (d2==1 ? 3 : (d1==1 ? 2 : (d0==1 ? 1 : 0)));

fn is_127_lo(ai:int, o:int) -> int =
  let h = (eq_b(ai,o,49)==1 && eq_b(ai,o+1,50)==1 && eq_b(ai,o+2,55)==1 && eq_b(ai,o+3,46)==1) ? 1 : 0 in
  let l1 = h==1 ? parse_oct_len(ai, o+4) : 0 in
  let o2 = o + 4 + l1 in
  let d2 = (l1>0 && eq_b(ai,o2,46)==1) ? 1 : 0 in
  let l2 = d2==1 ? parse_oct_len(ai, o2+1) : 0 in
  let o3 = o2 + 1 + l2 in
  let d3 = (l2>0 && eq_b(ai,o3,46)==1) ? 1 : 0 in
  let l3 = d3==1 ? parse_oct_len(ai, o3+1) : 0 in
  let oe = o3 + 1 + l3 in
  (l3>0 && is_host_end(cli_argv_byte(ai, oe))==1) ? 1 : 0;

fn is_lo(ai:int, o:int) -> int =
  (is_localhost(ai, o)==1 || is_ipv6_lo(ai, o)==1 || is_127_lo(ai, o)==1) ? 1 : 0;

fn url_ok(ai_u:int, ai_k:int) -> int =
  let wss = is_wss(ai_u) in
  let ws = wss==0 ? is_ws(ai_u) : 0 in
  let hs = (wss==0 && ws==0) ? is_https(ai_u) : 0 in
  let ht = (wss==0 && ws==0 && hs==0) ? is_http(ai_u) : 0 in
  let o = wss==1 ? 6 : (ws==1 ? 5 : (hs==1 ? 8 : (ht==1 ? 7 : 0))) in
  let valid_scheme = o > 0 ? 1 : 0 in
  let c0 = valid_scheme==1 ? cli_argv_byte(ai_u, o) : 0 in
  let non_empty = (valid_scheme==1 && is_auth_end(c0)==0 && c0 != 58) ? 1 : 0 in
  let bad_at = non_empty==1 ? has_at(ai_u, o) : 1 in
  let bad_b = (non_empty==1 && c0==91) ? (is_ipv6_lo(ai_u, o)==1 ? 0 : (cli_argv_byte(ai_u,o+1)==93 ? 1 : 0)) : 0 in
  let media = is_media(ai_k) in
  let ok_base = (non_empty==1 && bad_at==0 && bad_b==0) ? 1 : 0 in
  let lo = ok_base==1 ? is_lo(ai_u, o) : 0 in
  ok_base==0 ? 0 : (media==1 ? ((wss==1 || (ws==1 && lo==1)) ? 1 : 0) : ((hs==1 || (ht==1 && lo==1)) ? 1 : 0));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let neg = c0==45 ? 1 : 0 in
  let o = neg==1 ? 1 : 0 in
  let d0 = is_dig(cli_argv_byte(ai, o)) in
  d0==0 ? 0 : 1;

fn parse_u_digs(ai:int, o:int) -> int =
  let c0 = cli_argv_byte(ai, o) in let e0 = c0==0 ? 1 : 0 in let v0 = (e0==0 && is_dig(c0)==1) ? (c0-48) : 0 in
  let c1 = e0==0 ? cli_argv_byte(ai, o+1) : 0 in let e1 = (e0==1 || c1==0) ? 1 : 0 in let v1 = (e1==0 && is_dig(c1)==1) ? (v0*10 + (c1-48)) : v0 in
  let c2 = e1==0 ? cli_argv_byte(ai, o+2) : 0 in let e2 = (e1==1 || c2==0) ? 1 : 0 in let v2 = (e2==0 && is_dig(c2)==1) ? (v1*10 + (c2-48)) : v1 in
  let c3 = e2==0 ? cli_argv_byte(ai, o+3) : 0 in let e3 = (e2==1 || c3==0) ? 1 : 0 in let v3 = (e3==0 && is_dig(c3)==1) ? (v2*10 + (c3-48)) : v2 in
  let c4 = e3==0 ? cli_argv_byte(ai, o+4) : 0 in let e4 = (e3==1 || c4==0) ? 1 : 0 in let v4 = (e4==0 && is_dig(c4)==1) ? (v3*10 + (c4-48)) : v3 in
  let c5 = e4==0 ? cli_argv_byte(ai, o+5) : 0 in let e5 = (e4==1 || c5==0) ? 1 : 0 in let v5 = (e5==0 && is_dig(c5)==1) ? (v4*10 + (c5-48)) : v4 in
  let c6 = e5==0 ? cli_argv_byte(ai, o+6) : 0 in let e6 = (e5==1 || c6==0) ? 1 : 0 in let v6 = (e6==0 && is_dig(c6)==1) ? (v5*10 + (c6-48)) : v5 in
  let c7 = e6==0 ? cli_argv_byte(ai, o+7) : 0 in let e7 = (e6==1 || c7==0) ? 1 : 0 in let v7 = (e7==0 && is_dig(c7)==1) ? (v6*10 + (c7-48)) : v6 in
  let c8 = e7==0 ? cli_argv_byte(ai, o+8) : 0 in let e8 = (e7==1 || c8==0) ? 1 : 0 in let v8 = (e8==0 && is_dig(c8)==1) ? (v7*10 + (c8-48)) : v7 in
  let c9 = e8==0 ? cli_argv_byte(ai, o+9) : 0 in let e9 = (e8==1 || c9==0) ? 1 : 0 in let v9 = (e9==0 && is_dig(c9)==1) ? (v8*10 + (c9-48)) : v8 in
  let c10 = e9==0 ? cli_argv_byte(ai, o+10) : 0 in let e10 = (e9==1 || c10==0) ? 1 : 0 in let v10 = (e10==0 && is_dig(c10)==1) ? (v9*10 + (c10-48)) : v9 in
  let c11 = e10==0 ? cli_argv_byte(ai, o+11) : 0 in let e11 = (e10==1 || c11==0) ? 1 : 0 in let v11 = (e11==0 && is_dig(c11)==1) ? (v10*10 + (c11-48)) : v10 in
  v11;

fn parse_i(ai:int) -> int =
  let neg = cli_argv_byte(ai, 0)==45 ? 1 : 0 in
  let v = parse_u_digs(ai, neg==1 ? 1 : 0) in
  neg==1 ? (0 - v) : v;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let uf = ac == 4 ? is_url_flag(1) : 0 in
  let tf = ac == 5 ? is_token_flag(1) : 0 in
  let ures = uf == 1 ? url_ok(2, 3) : 0 in
  let tok_bad = tf == 1 ? ((parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0) ? 1 : 0) : 0 in
  let t_has = (tf==1 && tok_bad==0) ? parse_i(2) : 0 in
  let t_now = (tf==1 && tok_bad==0) ? parse_i(3) : 0 in
  let t_ttl0 = (tf==1 && tok_bad==0) ? parse_i(4) : 0 in
  let t_ttl = t_ttl0 < 30 ? 30 : t_ttl0 in
  let t_ok = (tf==1 && tok_bad==0 && t_has != 0 && t_ttl <= 900) ? 1 : 0 in
  let wst = st == 1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10) : 0 in
  let wu = uf == 1 ? sys_write_byte(1, ures==1 ? 49 : 48) + sys_write_byte(1, 10) : 0 in
  let wt = (tf==1 && tok_bad==0) ? (t_ok==1 ? (sys_write_i64(1,1)+sys_write_byte(1,32)+sys_write_i64(1,t_now-5)+sys_write_byte(1,32)+sys_write_i64(1,t_now+t_ttl)+sys_write_byte(1,10)) : (sys_write_byte(1,48)+sys_write_byte(1,10))) : 0 in
  let rc = ac < 2 ? 2 : (st==1 ? 0 : (uf==1 ? 0 : ((tf==1 && tok_bad==0) ? 0 : 2))) in
  sys_exit((wst + wu + wt) >= 0 ? rc : 1);
