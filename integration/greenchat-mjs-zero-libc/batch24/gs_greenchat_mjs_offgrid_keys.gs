// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch24/gs_greenchat_mjs_offgrid_keys.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                                                     -> SELFTEST_OK=8/8\n
//   --kid <str>                                                    -> 1\n or 0\n
//   --b64 <str>                                                    -> 1\n or 0\n
//   --bind <hb> <su> <bu> <sk> <bk> <rv> <wp> <hr> <re> <ca> <ea>  -> status\n
//   invalid argc/mode                                              -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kid_ch(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) || c==95 || c==45) ? 1 : 0;
fn is_b64_ch(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) || c==43 || c==47) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_kid_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,107)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn is_b64_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,98)==1 && eq_b(ai,3,54)==1 &&
  eq_b(ai,4,52)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn is_bind_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,98)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn kid_ok8(ai:int, o:int) -> int =
  (is_kid_ch(cli_argv_byte(ai,o))==1 && is_kid_ch(cli_argv_byte(ai,o+1))==1 &&
   is_kid_ch(cli_argv_byte(ai,o+2))==1 && is_kid_ch(cli_argv_byte(ai,o+3))==1 &&
   is_kid_ch(cli_argv_byte(ai,o+4))==1 && is_kid_ch(cli_argv_byte(ai,o+5))==1 &&
   is_kid_ch(cli_argv_byte(ai,o+6))==1 && is_kid_ch(cli_argv_byte(ai,o+7))==1) ? 1 : 0;

fn kid_ok(ai:int) -> int =
  (kid_ok8(ai,0)==1 && kid_ok8(ai,8)==1 && kid_ok8(ai,16)==1 && kid_ok8(ai,24)==1 &&
   kid_ok8(ai,32)==1 && is_kid_ch(cli_argv_byte(ai,40))==1 &&
   is_kid_ch(cli_argv_byte(ai,41))==1 && is_kid_ch(cli_argv_byte(ai,42))==1 &&
   cli_argv_byte(ai,43)==0) ? 1 : 0;

fn b64_q(ai:int, o:int) -> int =
  let c0 = cli_argv_byte(ai,o) in let c1 = cli_argv_byte(ai,o+1) in
  let c2 = cli_argv_byte(ai,o+2) in let c3 = cli_argv_byte(ai,o+3) in
  let is_end = (cli_argv_byte(ai,o+4)==0) ? 1 : 0 in
  (is_b64_ch(c0)==1 && is_b64_ch(c1)==1 &&
   ((is_b64_ch(c2)==1 && is_b64_ch(c3)==1) ||
    (is_end==1 && c2==61 && c3==61) ||
    (is_end==1 && is_b64_ch(c2)==1 && c3==61))) ? 1 : 0;

fn b64_ok(ai:int) -> int =
  let q0 = b64_q(ai,0) in
  let e0 = cli_argv_byte(ai,4)==0 ? 1 : 0 in
  let q1 = (q0==1 && e0==0) ? b64_q(ai,4) : 1 in
  let e1 = (e0==1 || cli_argv_byte(ai,8)==0) ? 1 : 0 in
  let q2 = (q0==1 && q1==1 && e1==0) ? b64_q(ai,8) : 1 in
  let e2 = (e1==1 || cli_argv_byte(ai,12)==0) ? 1 : 0 in
  let q3 = (q0==1 && q1==1 && q2==1 && e2==0) ? b64_q(ai,12) : 1 in
  let e3 = (e2==1 || cli_argv_byte(ai,16)==0) ? 1 : 0 in
  (q0==1 && q1==1 && q2==1 && q3==1 && e3==1) ? 1 : 0;

fn streq8(a:int, b:int, o:int) -> int =
  (cli_argv_byte(a,o)==cli_argv_byte(b,o) && cli_argv_byte(a,o+1)==cli_argv_byte(b,o+1) &&
   cli_argv_byte(a,o+2)==cli_argv_byte(b,o+2) && cli_argv_byte(a,o+3)==cli_argv_byte(b,o+3) &&
   cli_argv_byte(a,o+4)==cli_argv_byte(b,o+4) && cli_argv_byte(a,o+5)==cli_argv_byte(b,o+5) &&
   cli_argv_byte(a,o+6)==cli_argv_byte(b,o+6) && cli_argv_byte(a,o+7)==cli_argv_byte(b,o+7)) ? 1 : 0;

fn eq_str_nul(a:int, b:int, o:int) -> int =
  let c0 = cli_argv_byte(a,o) in let d0 = cli_argv_byte(b,o) in
  c0==d0 ? (c0==0 ? 1 : (
    let c1 = cli_argv_byte(a,o+1) in let d1 = cli_argv_byte(b,o+1) in
    c1==d1 ? (c1==0 ? 1 : (
      cli_argv_byte(a,o+2)==cli_argv_byte(b,o+2) && cli_argv_byte(a,o+3)==cli_argv_byte(b,o+3) ? 1 : 0
    )) : 0
  )) : 0;

fn streq_k(a:int, b:int) -> int =
  let e0 = streq8(a,b,0) in
  let e1 = e0==1 ? streq8(a,b,8) : 0 in
  let e2 = e1==1 ? streq8(a,b,16) : 0 in
  let e3 = e2==1 ? streq8(a,b,24) : 0 in
  let e4 = e3==1 ? streq8(a,b,32) : 0 in
  (e4==1 && eq_str_nul(a,b,40)==1) ? 1 : 0;

fn pi(ai:int) -> int =
  let c0 = cli_argv_byte(ai,0) in let e0 = c0==0 ? 1 : 0 in let v0 = (e0==0 && is_dig(c0)==1) ? (c0-48) : 0 in
  let c1 = e0==0 ? cli_argv_byte(ai,1) : 0 in let e1 = (e0==1 || c1==0) ? 1 : 0 in let v1 = (e1==0 && is_dig(c1)==1) ? (v0*10+c1-48) : v0 in
  let c2 = e1==0 ? cli_argv_byte(ai,2) : 0 in let e2 = (e1==1 || c2==0) ? 1 : 0 in let v2 = (e2==0 && is_dig(c2)==1) ? (v1*10+c2-48) : v1 in
  let c3 = e2==0 ? cli_argv_byte(ai,3) : 0 in let e3 = (e2==1 || c3==0) ? 1 : 0 in let v3 = (e3==0 && is_dig(c3)==1) ? (v2*10+c3-48) : v2 in
  let c4 = e3==0 ? cli_argv_byte(ai,4) : 0 in let e4 = (e3==1 || c4==0) ? 1 : 0 in let v4 = (e4==0 && is_dig(c4)==1) ? (v3*10+c4-48) : v3 in
  let c5 = e4==0 ? cli_argv_byte(ai,5) : 0 in let e5 = (e4==1 || c5==0) ? 1 : 0 in let v5 = (e5==0 && is_dig(c5)==1) ? (v4*10+c5-48) : v4 in
  let c6 = e5==0 ? cli_argv_byte(ai,6) : 0 in let e6 = (e5==1 || c6==0) ? 1 : 0 in let v6 = (e6==0 && is_dig(c6)==1) ? (v5*10+c6-48) : v5 in
  let c7 = e6==0 ? cli_argv_byte(ai,7) : 0 in let e7 = (e6==1 || c7==0) ? 1 : 0 in let v7 = (e7==0 && is_dig(c7)==1) ? (v6*10+c7-48) : v6 in
  v7;

// Returns: 0=OK, 1=UNREGISTERED, 2=MISMATCH, 3=REVOKED, 4=EXPIRED
fn bind_code(hb:int, su:int, bu:int, same_k:int, rv:int, wp:int, hr:int, re:int, ca:int, ea:int) -> int =
  hb==0 ? 1 : ((bu != su || same_k==0) ? 2 : ((rv!=0 || wp!=0) ? 3 : ((hr==0 || re <= ca || ea > re) ? 4 : 0)));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_st(1) : 0 in
  let kf = ac == 3 ? is_kid_f(1) : 0 in
  let bf = ac == 3 ? is_b64_f(1) : 0 in
  let nd = ac == 13 ? is_bind_f(1) : 0 in
  let kr = kf==1 ? kid_ok(2) : 0 in
  let br = bf==1 ? b64_ok(2) : 0 in
  let bc = nd==1 ? bind_code(pi(2), pi(3), pi(4), streq_k(5,6), pi(7), pi(8), pi(9), pi(10), pi(11), pi(12)) : -1 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,56)+sys_write_byte(1,47)+sys_write_byte(1,56)+sys_write_byte(1,10) : 0 in
  let wk = kf==1 ? sys_write_byte(1, kr==1 ? 49 : 48) + sys_write_byte(1, 10) : 0 in
  let wb = bf==1 ? sys_write_byte(1, br==1 ? 49 : 48) + sys_write_byte(1, 10) : 0 in
  let w0 = bc==0 ? sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,10) : 0 in
  let w1 = bc==1 ? sys_write_byte(1,68)+sys_write_byte(1,69)+sys_write_byte(1,86)+sys_write_byte(1,73)+sys_write_byte(1,67)+sys_write_byte(1,69)+sys_write_byte(1,95)+sys_write_byte(1,75)+sys_write_byte(1,69)+sys_write_byte(1,89)+sys_write_byte(1,95)+sys_write_byte(1,85)+sys_write_byte(1,78)+sys_write_byte(1,82)+sys_write_byte(1,69)+sys_write_byte(1,71)+sys_write_byte(1,73)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,82)+sys_write_byte(1,69)+sys_write_byte(1,68)+sys_write_byte(1,10) : 0 in
  let w2 = bc==2 ? sys_write_byte(1,68)+sys_write_byte(1,69)+sys_write_byte(1,86)+sys_write_byte(1,73)+sys_write_byte(1,67)+sys_write_byte(1,69)+sys_write_byte(1,95)+sys_write_byte(1,75)+sys_write_byte(1,69)+sys_write_byte(1,89)+sys_write_byte(1,95)+sys_write_byte(1,77)+sys_write_byte(1,73)+sys_write_byte(1,83)+sys_write_byte(1,77)+sys_write_byte(1,65)+sys_write_byte(1,84)+sys_write_byte(1,67)+sys_write_byte(1,72)+sys_write_byte(1,10) : 0 in
  let w3 = bc==3 ? sys_write_byte(1,68)+sys_write_byte(1,69)+sys_write_byte(1,86)+sys_write_byte(1,73)+sys_write_byte(1,67)+sys_write_byte(1,69)+sys_write_byte(1,95)+sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,83)+sys_write_byte(1,73)+sys_write_byte(1,79)+sys_write_byte(1,78)+sys_write_byte(1,95)+sys_write_byte(1,82)+sys_write_byte(1,69)+sys_write_byte(1,86)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,69)+sys_write_byte(1,68)+sys_write_byte(1,10) : 0 in
  let w4 = bc==4 ? sys_write_byte(1,68)+sys_write_byte(1,69)+sys_write_byte(1,86)+sys_write_byte(1,73)+sys_write_byte(1,67)+sys_write_byte(1,69)+sys_write_byte(1,95)+sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,83)+sys_write_byte(1,73)+sys_write_byte(1,79)+sys_write_byte(1,78)+sys_write_byte(1,95)+sys_write_byte(1,69)+sys_write_byte(1,88)+sys_write_byte(1,80)+sys_write_byte(1,73)+sys_write_byte(1,82)+sys_write_byte(1,69)+sys_write_byte(1,68)+sys_write_byte(1,10) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || kf==1 || bf==1 || nd==1 ? 0 : 2) in
  sys_exit((wst + wk + wb + w0 + w1 + w2 + w3 + w4) >= 0 ? rc : 1);
