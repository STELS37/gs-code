// grafana_ini_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Grafana /etc/grafana/grafana.ini INI validator.
// Validates allowlisted sections, allowlisted keys, duplicate section/key
// rejection, enum/bool/port/domain/root_url values, # and ; comments, LF/CRLF.
//
// Memory layout in region 0 (8192 ints):
//   0..511      input bytes
//   1024        err (0 = OK)
//   1025        state: 0=line_start, 1=in_comment, 2=in_sec, 3=sec_done,
//                      4=in_key, 5=in_val
//   1026        cur_sec (0=none, 1..10)
//   1027        sec_cnt
//   1028        kv_cnt
//   1029        sec_len
//   1030        key_len
//   1031        val_len
//   1032        val_started (0/1)
//   1033        val_trim_len
//   1034        key_trim_len
//   1035        sec_trim_len
//   1040..1049  sec_seen[0..9] (sec_id - 1)
//   1060..1080  key_seen[0..20] (key_id - 1)
//   1100..1163  sec_buf (max 64 bytes)
//   1200..1263  key_buf (max 64 bytes)
//   1300..1427  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x47524146 "GRAF" = 1196572998)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn sb(s:ints, i:int) -> int = rd(s, 1100 + i);
fn kb(s:ints, i:int) -> int = rd(s, 1200 + i);
fn vb(s:ints, i:int) -> int = rd(s, 1300 + i);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_dom_ch(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

// Clear parser state (not input buffer)
fn clr_sec_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1040 + i, 0);
fn clr_key_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1060 + i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1027, 0) in
  let s5 = wr(s4, 1028, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1030, 0) in
  let s8 = wr(s7, 1031, 0) in
  let s9 = wr(s8, 1032, 0) in
  let s10 = wr(s9, 1033, 0) in
  let s11 = wr(s10, 1034, 0) in
  let s12 = wr(s11, 1035, 0) in
  let s13 = iterate(clr_sec_cb, 10, s12, 0) in
  iterate(clr_key_cb, 21, s13, 0);

fn clear_buf_cb(s:ints, i:int, arg:int) -> ints = wr(s, i, 0);
fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Section matchers (sec_buf[0..l))
fn is_sec_server(s:ints, l:int) -> int =
  (l == 6 && sb(s,0)==115 && sb(s,1)==101 && sb(s,2)==114 && sb(s,3)==118 && sb(s,4)==101 && sb(s,5)==114) ? 1 : 0;

fn is_sec_database(s:ints, l:int) -> int =
  (l == 8 && sb(s,0)==100 && sb(s,1)==97 && sb(s,2)==116 && sb(s,3)==97 && sb(s,4)==98 && sb(s,5)==97 && sb(s,6)==115 && sb(s,7)==101) ? 1 : 0;

fn is_sec_security(s:ints, l:int) -> int =
  (l == 8 && sb(s,0)==115 && sb(s,1)==101 && sb(s,2)==99 && sb(s,3)==117 && sb(s,4)==114 && sb(s,5)==105 && sb(s,6)==116 && sb(s,7)==121) ? 1 : 0;

fn is_sec_log(s:ints, l:int) -> int =
  (l == 3 && sb(s,0)==108 && sb(s,1)==111 && sb(s,2)==103) ? 1 : 0;

fn is_sec_auth_anon(s:ints, l:int) -> int =
  (l == 14 && sb(s,0)==97 && sb(s,1)==117 && sb(s,2)==116 && sb(s,3)==104 && sb(s,4)==46 && sb(s,5)==97 && sb(s,6)==110 && sb(s,7)==111 && sb(s,8)==110 && sb(s,9)==121 && sb(s,10)==109 && sb(s,11)==111 && sb(s,12)==117 && sb(s,13)==115) ? 1 : 0;

fn is_sec_metrics(s:ints, l:int) -> int =
  (l == 7 && sb(s,0)==109 && sb(s,1)==101 && sb(s,2)==116 && sb(s,3)==114 && sb(s,4)==105 && sb(s,5)==99 && sb(s,6)==115) ? 1 : 0;

fn is_sec_paths(s:ints, l:int) -> int =
  (l == 5 && sb(s,0)==112 && sb(s,1)==97 && sb(s,2)==116 && sb(s,3)==104 && sb(s,4)==115) ? 1 : 0;

fn is_sec_analytics(s:ints, l:int) -> int =
  (l == 9 && sb(s,0)==97 && sb(s,1)==110 && sb(s,2)==97 && sb(s,3)==108 && sb(s,4)==121 && sb(s,5)==116 && sb(s,6)==105 && sb(s,7)==99 && sb(s,8)==115) ? 1 : 0;

fn is_sec_smtp(s:ints, l:int) -> int =
  (l == 4 && sb(s,0)==115 && sb(s,1)==109 && sb(s,2)==116 && sb(s,3)==112) ? 1 : 0;

fn is_sec_users(s:ints, l:int) -> int =
  (l == 5 && sb(s,0)==117 && sb(s,1)==115 && sb(s,2)==101 && sb(s,3)==114 && sb(s,4)==115) ? 1 : 0;

fn resolve_sec(s:ints, l:int) -> int =
  is_sec_server(s, l) == 1 ? 1 :
  is_sec_database(s, l) == 1 ? 2 :
  is_sec_security(s, l) == 1 ? 3 :
  is_sec_log(s, l) == 1 ? 4 :
  is_sec_auth_anon(s, l) == 1 ? 5 :
  is_sec_metrics(s, l) == 1 ? 6 :
  is_sec_paths(s, l) == 1 ? 7 :
  is_sec_analytics(s, l) == 1 ? 8 :
  is_sec_smtp(s, l) == 1 ? 9 :
  is_sec_users(s, l) == 1 ? 10 : 0;

// Key matchers (key_buf[0..l))
fn k_protocol(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==112 && kb(s,1)==114 && kb(s,2)==111 && kb(s,3)==116 && kb(s,4)==111 && kb(s,5)==99 && kb(s,6)==111 && kb(s,7)==108) ? 1 : 0;

fn k_http_port(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==104 && kb(s,1)==116 && kb(s,2)==116 && kb(s,3)==112 && kb(s,4)==95 && kb(s,5)==112 && kb(s,6)==111 && kb(s,7)==114 && kb(s,8)==116) ? 1 : 0;

fn k_domain(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==100 && kb(s,1)==111 && kb(s,2)==109 && kb(s,3)==97 && kb(s,4)==105 && kb(s,5)==110) ? 1 : 0;

fn k_root_url(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==114 && kb(s,1)==111 && kb(s,2)==111 && kb(s,3)==116 && kb(s,4)==95 && kb(s,5)==117 && kb(s,6)==114 && kb(s,7)==108) ? 1 : 0;

fn k_type(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==116 && kb(s,1)==121 && kb(s,2)==112 && kb(s,3)==101) ? 1 : 0;

fn k_host(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==104 && kb(s,1)==111 && kb(s,2)==115 && kb(s,3)==116) ? 1 : 0;

fn k_name(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==110 && kb(s,1)==97 && kb(s,2)==109 && kb(s,3)==101) ? 1 : 0;

fn k_admin_user(s:ints, l:int) -> int =
  (l==10 && kb(s,0)==97 && kb(s,1)==100 && kb(s,2)==109 && kb(s,3)==105 && kb(s,4)==110 && kb(s,5)==95 && kb(s,6)==117 && kb(s,7)==115 && kb(s,8)==101 && kb(s,9)==114) ? 1 : 0;

fn k_cookie_secure(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==99 && kb(s,1)==111 && kb(s,2)==111 && kb(s,3)==107 && kb(s,4)==105 && kb(s,5)==101 && kb(s,6)==95 && kb(s,7)==115 && kb(s,8)==101 && kb(s,9)==99 && kb(s,10)==117 && kb(s,11)==114 && kb(s,12)==101) ? 1 : 0;

fn k_mode(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==109 && kb(s,1)==111 && kb(s,2)==100 && kb(s,3)==101) ? 1 : 0;

fn k_level(s:ints, l:int) -> int =
  (l==5 && kb(s,0)==108 && kb(s,1)==101 && kb(s,2)==118 && kb(s,3)==101 && kb(s,4)==108) ? 1 : 0;

fn k_enabled(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==101 && kb(s,1)==110 && kb(s,2)==97 && kb(s,3)==98 && kb(s,4)==108 && kb(s,5)==101 && kb(s,6)==100) ? 1 : 0;

fn k_org_name(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==111 && kb(s,1)==114 && kb(s,2)==103 && kb(s,3)==95 && kb(s,4)==110 && kb(s,5)==97 && kb(s,6)==109 && kb(s,7)==101) ? 1 : 0;

fn k_interval_seconds(s:ints, l:int) -> int =
  (l==16 && kb(s,0)==105 && kb(s,1)==110 && kb(s,2)==116 && kb(s,3)==101 && kb(s,4)==114 && kb(s,5)==118 && kb(s,6)==97 && kb(s,7)==108 && kb(s,8)==95 && kb(s,9)==115 && kb(s,10)==101 && kb(s,11)==99 && kb(s,12)==111 && kb(s,13)==110 && kb(s,14)==100 && kb(s,15)==115) ? 1 : 0;

fn k_data(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==100 && kb(s,1)==97 && kb(s,2)==116 && kb(s,3)==97) ? 1 : 0;

fn k_logs(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==108 && kb(s,1)==111 && kb(s,2)==103 && kb(s,3)==115) ? 1 : 0;

fn k_reporting_enabled(s:ints, l:int) -> int =
  (l==17 && kb(s,0)==114 && kb(s,1)==101 && kb(s,2)==112 && kb(s,3)==111 && kb(s,4)==114 && kb(s,5)==116 && kb(s,6)==105 && kb(s,7)==110 && kb(s,8)==103 && kb(s,9)==95 && kb(s,10)==101 && kb(s,11)==110 && kb(s,12)==97 && kb(s,13)==98 && kb(s,14)==108 && kb(s,15)==101 && kb(s,16)==100) ? 1 : 0;

fn k_allow_sign_up(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==97 && kb(s,1)==108 && kb(s,2)==108 && kb(s,3)==111 && kb(s,4)==119 && kb(s,5)==95 && kb(s,6)==115 && kb(s,7)==105 && kb(s,8)==103 && kb(s,9)==110 && kb(s,10)==95 && kb(s,11)==117 && kb(s,12)==112) ? 1 : 0;

fn resolve_key(s:ints, sec:int, kl:int) -> int =
  sec == 1 ? (k_protocol(s, kl)==1 ? 1 : k_http_port(s, kl)==1 ? 2 : k_domain(s, kl)==1 ? 3 : k_root_url(s, kl)==1 ? 4 : 0) :
  sec == 2 ? (k_type(s, kl)==1 ? 5 : k_host(s, kl)==1 ? 6 : k_name(s, kl)==1 ? 7 : 0) :
  sec == 3 ? (k_admin_user(s, kl)==1 ? 8 : k_cookie_secure(s, kl)==1 ? 9 : 0) :
  sec == 4 ? (k_mode(s, kl)==1 ? 10 : k_level(s, kl)==1 ? 11 : 0) :
  sec == 5 ? (k_enabled(s, kl)==1 ? 12 : k_org_name(s, kl)==1 ? 13 : 0) :
  sec == 6 ? (k_enabled(s, kl)==1 ? 14 : k_interval_seconds(s, kl)==1 ? 15 : 0) :
  sec == 7 ? (k_data(s, kl)==1 ? 16 : k_logs(s, kl)==1 ? 17 : 0) :
  sec == 8 ? (k_reporting_enabled(s, kl)==1 ? 18 : 0) :
  sec == 9 ? (k_enabled(s, kl)==1 ? 19 : k_host(s, kl)==1 ? 20 : 0) :
  sec == 10 ? (k_allow_sign_up(s, kl)==1 ? 21 : 0) : 0;

// Value validators (val_buf[0..l))
fn is_bool(s:ints, l:int) -> int =
  ((l==4 && vb(s,0)==116 && vb(s,1)==114 && vb(s,2)==117 && vb(s,3)==101)
   || (l==5 && vb(s,0)==102 && vb(s,1)==97 && vb(s,2)==108 && vb(s,3)==115 && vb(s,4)==101)) ? 1 : 0;

fn is_protocol(s:ints, l:int) -> int =
  ((l==4 && vb(s,0)==104 && vb(s,1)==116 && vb(s,2)==116 && vb(s,3)==112)
   || (l==5 && vb(s,0)==104 && vb(s,1)==116 && vb(s,2)==116 && vb(s,3)==112 && vb(s,4)==115)
   || (l==2 && vb(s,0)==104 && vb(s,1)==50)
   || (l==6 && vb(s,0)==115 && vb(s,1)==111 && vb(s,2)==99 && vb(s,3)==107 && vb(s,4)==101 && vb(s,5)==116)) ? 1 : 0;

fn is_db_type(s:ints, l:int) -> int =
  ((l==7 && vb(s,0)==115 && vb(s,1)==113 && vb(s,2)==108 && vb(s,3)==105 && vb(s,4)==116 && vb(s,5)==101 && vb(s,6)==51)
   || (l==5 && vb(s,0)==109 && vb(s,1)==121 && vb(s,2)==115 && vb(s,3)==113 && vb(s,4)==108)
   || (l==8 && vb(s,0)==112 && vb(s,1)==111 && vb(s,2)==115 && vb(s,3)==116 && vb(s,4)==103 && vb(s,5)==114 && vb(s,6)==101 && vb(s,7)==115)) ? 1 : 0;

fn is_log_mode(s:ints, l:int) -> int =
  ((l==7 && vb(s,0)==99 && vb(s,1)==111 && vb(s,2)==110 && vb(s,3)==115 && vb(s,4)==111 && vb(s,5)==108 && vb(s,6)==101)
   || (l==4 && vb(s,0)==102 && vb(s,1)==105 && vb(s,2)==108 && vb(s,3)==101)
   || (l==6 && vb(s,0)==115 && vb(s,1)==121 && vb(s,2)==115 && vb(s,3)==108 && vb(s,4)==111 && vb(s,5)==103)) ? 1 : 0;

fn is_log_level(s:ints, l:int) -> int =
  ((l==5 && vb(s,0)==100 && vb(s,1)==101 && vb(s,2)==98 && vb(s,3)==117 && vb(s,4)==103)
   || (l==4 && vb(s,0)==105 && vb(s,1)==110 && vb(s,2)==102 && vb(s,3)==111)
   || (l==4 && vb(s,0)==119 && vb(s,1)==97 && vb(s,2)==114 && vb(s,3)==110)
   || (l==5 && vb(s,0)==101 && vb(s,1)==114 && vb(s,2)==114 && vb(s,3)==111 && vb(s,4)==114)
   || (l==8 && vb(s,0)==99 && vb(s,1)==114 && vb(s,2)==105 && vb(s,3)==116 && vb(s,4)==105 && vb(s,5)==99 && vb(s,6)==97 && vb(s,7)==108)) ? 1 : 0;

fn dg(s:ints, i:int) -> int = vb(s, i) - 48;

fn is_port_1_65535(s:ints, l:int) -> int =
  l == 1 ? ((is_digit(vb(s,0))==1 && dg(s,0)>=1) ? 1 : 0) :
  l == 2 ? ((is_digit(vb(s,0))==1 && is_digit(vb(s,1))==1 && (dg(s,0)*10+dg(s,1))>=1) ? 1 : 0) :
  l == 3 ? ((is_digit(vb(s,0))==1 && is_digit(vb(s,1))==1 && is_digit(vb(s,2))==1) ? 1 : 0) :
  l == 4 ? ((is_digit(vb(s,0))==1 && is_digit(vb(s,1))==1 && is_digit(vb(s,2))==1 && is_digit(vb(s,3))==1) ? 1 : 0) :
  l == 5 ? ((is_digit(vb(s,0))==1 && is_digit(vb(s,1))==1 && is_digit(vb(s,2))==1 && is_digit(vb(s,3))==1 && is_digit(vb(s,4))==1 && (dg(s,0)*10000+dg(s,1)*1000+dg(s,2)*100+dg(s,3)*10+dg(s,4))<=65535) ? 1 : 0) : 0;

fn is_root_url(s:ints, l:int) -> int =
  l < 1 ? 0 :
  (vb(s, 0) == 37 ? 1 :
   (l >= 7 && vb(s,0)==104 && vb(s,1)==116 && vb(s,2)==116 && vb(s,3)==112 && vb(s,4)==58 && vb(s,5)==47 && vb(s,6)==47) ? 1 :
   (l >= 8 && vb(s,0)==104 && vb(s,1)==116 && vb(s,2)==116 && vb(s,3)==112 && vb(s,4)==115 && vb(s,5)==58 && vb(s,6)==47 && vb(s,7)==47) ? 1 : 0);

fn is_val_ok(s:ints, kid:int, vl:int) -> int =
  kid == 1 ? is_protocol(s, vl) :
  kid == 2 ? is_port_1_65535(s, vl) :
  kid == 3 ? (vl >= 1 ? 1 : 0) :
  kid == 4 ? is_root_url(s, vl) :
  kid == 5 ? is_db_type(s, vl) :
  kid == 9 ? is_bool(s, vl) :
  kid == 10 ? is_log_mode(s, vl) :
  kid == 11 ? is_log_level(s, vl) :
  kid == 12 ? is_bool(s, vl) :
  kid == 14 ? is_bool(s, vl) :
  kid == 15 ? is_port_1_65535(s, vl) :
  kid == 18 ? is_bool(s, vl) :
  kid == 19 ? is_bool(s, vl) :
  kid == 21 ? is_bool(s, vl) :
  (vl >= 1 ? 1 : 0);

fn commit_sec(s:ints) -> ints =
  let sl = rd(s, 1035) in
  let sid = resolve_sec(s, sl) in
  sid == 0 ? wr(s, 1024, 3) :
  rd(s, 1040 + (sid - 1)) == 1 ? wr(s, 1024, 4) :
  let s1 = wr(s, 1040 + (sid - 1), 1) in
  let s2 = wr(s1, 1026, sid) in
  let cnt = rd(s2, 1027) in
  let s3 = wr(s2, 1027, cnt + 1) in
  wr(s3, 1025, 3);

fn commit_kv(s:ints) -> ints =
  let sec = rd(s, 1026) in
  let kl = rd(s, 1034) in
  let vl = rd(s, 1033) in
  sec == 0 ? wr(s, 1024, 5) :
  (kl == 0 || vl == 0) ? wr(s, 1024, 7) :
  let kid = resolve_key(s, sec, kl) in
  kid == 0 ? wr(s, 1024, 8) :
  rd(s, 1060 + (kid - 1)) == 1 ? wr(s, 1024, 9) :
  let vok = is_val_ok(s, kid, vl) in
  vok == 0 ? wr(s, 1024, 10) :
  let s1 = wr(s, 1060 + (kid - 1), 1) in
  let cnt = rd(s1, 1028) in
  wr(s1, 1028, cnt + 1);

fn finish_line(s:ints) -> ints =
  let st = rd(s, 1025) in
  let s1 = st == 2 ? wr(s, 1024, 2) :
           st == 4 ? wr(s, 1024, 6) :
           st == 5 ? commit_kv(s) : s in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1029, 0) in
  let s4 = wr(s3, 1030, 0) in
  let s5 = wr(s4, 1031, 0) in
  let s6 = wr(s5, 1032, 0) in
  let s7 = wr(s6, 1033, 0) in
  let s8 = wr(s7, 1034, 0) in
  wr(s8, 1035, 0);

fn step_byte(s:ints, c:int) -> ints =
  let st = rd(s, 1025) in
  is_bad_ctrl(c) == 1 ? wr(s, 1024, 12) :
  c == 13 ? s :
  c == 10 ? finish_line(s) :
  st == 1 ? s :
  st == 0 ? (
    is_ws(c) == 1 ? s :
    (c == 35 || c == 59) ? wr(s, 1025, 1) :
    c == 91 ? wr(s, 1025, 2) :
    c == 61 ? wr(s, 1024, 7) :
    let s1 = wr(s, 1200, c) in
    let s2 = wr(s1, 1030, 1) in
    let s3 = wr(s2, 1034, 1) in
    wr(s3, 1025, 4)
  ) :
  st == 2 ? (
    c == 93 ? commit_sec(s) :
    let sl = rd(s, 1029) in
    sl >= 64 ? wr(s, 1024, 2) :
    let s1 = wr(s, 1100 + sl, c) in
    let s2 = wr(s1, 1029, sl + 1) in
    is_ws(c) == 1 ? s2 : wr(s2, 1035, sl + 1)
  ) :
  st == 3 ? (is_ws(c) == 1 ? s : wr(s, 1024, 2)) :
  st == 4 ? (
    c == 61 ? wr(s, 1025, 5) :
    let kl = rd(s, 1030) in
    kl >= 64 ? wr(s, 1024, 8) :
    let s1 = wr(s, 1200 + kl, c) in
    let s2 = wr(s1, 1030, kl + 1) in
    is_ws(c) == 1 ? s2 : wr(s2, 1034, kl + 1)
  ) :
  // st == 5 (in_val)
  let started = rd(s, 1032) in
  (started == 0 && is_ws(c) == 1) ? s :
  let vl = rd(s, 1031) in
  vl >= 128 ? wr(s, 1024, 10) :
  let s1 = wr(s, 1032, 1) in
  let s2 = wr(s1, 1300 + vl, c) in
  let s3 = wr(s2, 1031, vl + 1) in
  is_ws(c) == 1 ? s3 : wr(s3, 1033, vl + 1);

fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
  i == n ? finish_line(s) :
  step_byte(s, rd(s, i));

fn validate_buf(s:ints, n:int) -> ints =
  n <= 0 ? wr(s, 1099, 0) :
  n > 512 ? wr(s, 1099, 0) :
  let s1 = reset_state(s) in
  let s2 = iterate(scan_cb, n + 1, s1, n) in
  let res = (rd(s2, 1024) == 0 && rd(s2, 1027) >= 1) ? 1 : 0 in
  wr(s2, 1099, res);

// Byte emitters
fn p1(s:ints, o:int, a:int) -> ints = wr(s, o, a);
fn p2(s:ints, o:int, a:int, b:int) -> ints = wr(wr(s, o, a), o+1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = wr(p2(s, o, a, b), o+2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = wr(p3(s, o, a, b, c), o+3, d);
fn p5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = wr(p4(s, o, a, b, c, d), o+4, e);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = wr(p5(s, o, a, b, c, d, e), o+5, f);
fn p7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = wr(p6(s, o, a, b, c, d, e, f), o+6, g);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = wr(p7(s, o, a, b, c, d, e, f, g), o+7, h);

// Common section emitters
// "[server]\n" = 9
fn put_sec_server(s:ints, o:int) -> ints =
  p2(p7(s, o, 91, 115, 101, 114, 118, 101, 114), o+7, 93, 10);
// "[database]\n" = 11
fn put_sec_db(s:ints, o:int) -> ints =
  p4(p7(s, o, 91, 100, 97, 116, 97, 98, 97), o+7, 115, 101, 93, 10);
// "[security]\n" = 11
fn put_sec_sec(s:ints, o:int) -> ints =
  p4(p7(s, o, 91, 115, 101, 99, 117, 114, 105), o+7, 116, 121, 93, 10);
// "[log]\n" = 6
fn put_sec_log(s:ints, o:int) -> ints =
  p6(s, o, 91, 108, 111, 103, 93, 10);
// "[auth.anonymous]\n" = 17
fn put_sec_anon(s:ints, o:int) -> ints =
  p3(p7(p7(s, o, 91, 97, 117, 116, 104, 46, 97), o+7, 110, 111, 110, 121, 109, 111, 117), o+14, 115, 93, 10);
// "[metrics]\n" = 10
fn put_sec_metrics(s:ints, o:int) -> ints =
  p3(p7(s, o, 91, 109, 101, 116, 114, 105, 99), o+7, 115, 93, 10);
// "[paths]\n" = 8
fn put_sec_paths(s:ints, o:int) -> ints =
  p8(s, o, 91, 112, 97, 116, 104, 115, 93, 10);
// "[analytics]\n" = 12
fn put_sec_analytics(s:ints, o:int) -> ints =
  p5(p7(s, o, 91, 97, 110, 97, 108, 121, 116), o+7, 105, 99, 115, 93, 10);
// "[smtp]\n" = 7
fn put_sec_smtp(s:ints, o:int) -> ints =
  p7(s, o, 91, 115, 109, 116, 112, 93, 10);
// "[users]\n" = 8
fn put_sec_users(s:ints, o:int) -> ints =
  p8(s, o, 91, 117, 115, 101, 114, 115, 93, 10);

// Common key prefixes
// "protocol=" = 9
fn put_k_proto(s:ints, o:int) -> ints =
  p2(p7(s, o, 112, 114, 111, 116, 111, 99, 111), o+7, 108, 61);
// "http_port=" = 10
fn put_k_port(s:ints, o:int) -> ints =
  p3(p7(s, o, 104, 116, 116, 112, 95, 112, 111), o+7, 114, 116, 61);
// "domain=" = 7
fn put_k_domain(s:ints, o:int) -> ints =
  p7(s, o, 100, 111, 109, 97, 105, 110, 61);
// "root_url=" = 9
fn put_k_root_url(s:ints, o:int) -> ints =
  p2(p7(s, o, 114, 111, 111, 116, 95, 117, 114), o+7, 108, 61);
// "type=" = 5
fn put_k_type(s:ints, o:int) -> ints = p5(s, o, 116, 121, 112, 101, 61);
// "host=" = 5
fn put_k_host(s:ints, o:int) -> ints = p5(s, o, 104, 111, 115, 116, 61);
// "name=" = 5
fn put_k_name(s:ints, o:int) -> ints = p5(s, o, 110, 97, 109, 101, 61);
// "mode=" = 5
fn put_k_mode(s:ints, o:int) -> ints = p5(s, o, 109, 111, 100, 101, 61);
// "level=" = 6
fn put_k_level(s:ints, o:int) -> ints = p6(s, o, 108, 101, 118, 101, 108, 61);
// "enabled=" = 8
fn put_k_enabled(s:ints, o:int) -> ints = p8(s, o, 101, 110, 97, 98, 108, 101, 100, 61);
// "true\n" = 5
fn put_true_lf(s:ints, o:int) -> ints = p5(s, o, 116, 114, 117, 101, 10);
// "false\n" = 6
fn put_false_lf(s:ints, o:int) -> ints = p6(s, o, 102, 97, 108, 115, 101, 10);

fn eval_case(s:ints, tid:int, n:int, expect:int) -> ints =
  let s0 = validate_buf(s, n) in
  let got = rd(s0, 1099) in
  let ok = got == expect ? 1 : 0 in
  let s1 = wr(s0, 7000 + tid, ok) in
  let prev = rd(s1, 7937) in
  let s2 = wr(s1, 7937, prev + ok) in
  (ok == 0 && rd(s2, 7939) == 999) ? wr(s2, 7939, tid) : s2;

// 01: valid [server] only (9)
fn t01(s:ints) -> ints = eval_case(put_sec_server(clear_all(s), 0), 0, 9, 1);

// 02: valid [server] protocol=http (23)
fn t02(s:ints) -> ints =
  let s1 = put_k_proto(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p5(s1, 18, 104, 116, 116, 112, 10), 1, 23, 1);

// 03: valid [server] protocol=https (24)
fn t03(s:ints) -> ints =
  let s1 = put_k_proto(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p6(s1, 18, 104, 116, 116, 112, 115, 10), 2, 24, 1);

// 04: valid [server] protocol=h2 (21)
fn t04(s:ints) -> ints =
  let s1 = put_k_proto(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p3(s1, 18, 104, 50, 10), 3, 21, 1);

// 05: valid [server] protocol=socket (25)
fn t05(s:ints) -> ints =
  let s1 = put_k_proto(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p7(s1, 18, 115, 111, 99, 107, 101, 116, 10), 4, 25, 1);

// 06: valid [server] http_port=3000 (24)
fn t06(s:ints) -> ints =
  let s1 = put_k_port(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p5(s1, 19, 51, 48, 48, 48, 10), 5, 24, 1);

// 07: valid [server] http_port=1 (21)
fn t07(s:ints) -> ints =
  let s1 = put_k_port(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p2(s1, 19, 49, 10), 6, 21, 1);

// 08: valid [server] http_port=65535 (25)
fn t08(s:ints) -> ints =
  let s1 = put_k_port(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p6(s1, 19, 54, 53, 53, 51, 53, 10), 7, 25, 1);

// 09: valid [server] domain=a.b (20)
fn t09(s:ints) -> ints =
  let s1 = put_k_domain(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p4(s1, 16, 97, 46, 98, 10), 8, 20, 1);

// 10: valid [server] root_url=http://a (26)
fn t10(s:ints) -> ints =
  let s1 = put_k_root_url(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p2(p7(s1, 18, 104, 116, 116, 112, 58, 47, 47), 25, 97, 10), 9, 27, 1);

// 11: valid [server] root_url=https://a (28)
fn t11(s:ints) -> ints =
  let s1 = put_k_root_url(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p2(p8(s1, 18, 104, 116, 116, 112, 115, 58, 47, 47), 26, 97, 10), 10, 28, 1);

// 12: valid [database] type=sqlite3 (24)
fn t12(s:ints) -> ints =
  let s1 = put_k_type(put_sec_db(clear_all(s), 0), 11) in
  eval_case(p8(s1, 16, 115, 113, 108, 105, 116, 101, 51, 10), 11, 24, 1);

// 13: valid [database] type=mysql (22)
fn t13(s:ints) -> ints =
  let s1 = put_k_type(put_sec_db(clear_all(s), 0), 11) in
  eval_case(p6(s1, 16, 109, 121, 115, 113, 108, 10), 12, 22, 1);

// 14: valid [database] type=postgres (25)
fn t14(s:ints) -> ints =
  let s1 = put_k_type(put_sec_db(clear_all(s), 0), 11) in
  eval_case(p2(p7(s1, 16, 112, 111, 115, 116, 103, 114, 101), 23, 115, 10), 13, 25, 1);

// 15: valid [database] host=db\nname=g\n (26)
fn t15(s:ints) -> ints =
  let s1 = put_k_host(put_sec_db(clear_all(s), 0), 11) in
  let s2 = put_k_name(p3(s1, 16, 100, 98, 10), 19) in
  eval_case(p2(s2, 24, 103, 10), 14, 26, 1);

// 16: valid [security] cookie_secure=true (30)
fn t16(s:ints) -> ints =
  let s1 = p7(put_sec_sec(clear_all(s), 0), 11, 99, 111, 111, 107, 105, 101, 95) in
  let s2 = p7(s1, 18, 115, 101, 99, 117, 114, 101, 61) in
  eval_case(put_true_lf(s2, 25), 15, 30, 1);

// 17: valid [log] mode=console (19)
fn t17(s:ints) -> ints =
  let s1 = put_k_mode(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p8(s1, 11, 99, 111, 110, 115, 111, 108, 101, 10), 16, 19, 1);

// 18: valid [log] mode=file (16)
fn t18(s:ints) -> ints =
  let s1 = put_k_mode(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p5(s1, 11, 102, 105, 108, 101, 10), 17, 16, 1);

// 19: valid [log] mode=syslog (18)
fn t19(s:ints) -> ints =
  let s1 = put_k_mode(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p7(s1, 11, 115, 121, 115, 108, 111, 103, 10), 18, 18, 1);

// 20: valid [log] level=info (17)
fn t20(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p5(s1, 12, 105, 110, 102, 111, 10), 19, 17, 1);

// 21: valid [log] level=debug (18)
fn t21(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p6(s1, 12, 100, 101, 98, 117, 103, 10), 20, 18, 1);

// 22: valid [log] level=warn (17)
fn t22(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p5(s1, 12, 119, 97, 114, 110, 10), 21, 17, 1);

// 23: valid [log] level=error (18)
fn t23(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p6(s1, 12, 101, 114, 114, 111, 114, 10), 22, 18, 1);

// 24: valid [log] level=critical (21)
fn t24(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p2(p7(s1, 12, 99, 114, 105, 116, 105, 99, 97), 19, 108, 10), 23, 21, 1);

// 25: valid [auth.anonymous] enabled=false (31)
fn t25(s:ints) -> ints =
  let s1 = put_k_enabled(put_sec_anon(clear_all(s), 0), 17) in
  eval_case(put_false_lf(s1, 25), 24, 31, 1);

// 26: valid [metrics] enabled=true (23)
fn t26(s:ints) -> ints =
  let s1 = put_k_enabled(put_sec_metrics(clear_all(s), 0), 10) in
  eval_case(put_true_lf(s1, 18), 25, 23, 1);

// 27: valid [paths] data=/var (18)
fn t27(s:ints) -> ints =
  let s1 = p5(put_sec_paths(clear_all(s), 0), 8, 100, 97, 116, 97, 61) in
  eval_case(p5(s1, 13, 47, 118, 97, 114, 10), 26, 18, 1);

// 28: valid [analytics] reporting_enabled=false (36)
fn t28(s:ints) -> ints =
  let s1 = p7(put_sec_analytics(clear_all(s), 0), 12, 114, 101, 112, 111, 114, 116, 105) in
  let s2 = p7(s1, 19, 110, 103, 95, 101, 110, 97, 98) in
  let s3 = p4(s2, 26, 108, 101, 100, 61) in
  eval_case(put_false_lf(s3, 30), 27, 36, 1);

// 29: valid [smtp] enabled=true (20)
fn t29(s:ints) -> ints =
  let s1 = put_k_enabled(put_sec_smtp(clear_all(s), 0), 7) in
  eval_case(put_true_lf(s1, 15), 28, 20, 1);

// 30: valid [users] allow_sign_up=false (28)
fn t30(s:ints) -> ints =
  let s1 = p7(put_sec_users(clear_all(s), 0), 8, 97, 108, 108, 111, 119, 95, 115) in
  let s2 = p7(s1, 15, 105, 103, 110, 95, 117, 112, 61) in
  eval_case(put_false_lf(s2, 22), 29, 28, 1);

// 31: valid # comment + ; comment + CRLF + [server] (18)
fn t31(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 13, 10) in
  let s2 = p4(s1, 4, 59, 98, 13, 10) in
  let s3 = put_sec_server(s2, 8) in
  eval_case(p2(s3, 16, 13, 10), 30, 18, 1);

// 32: valid spaces around = : [log]\nmode = file\n (18)
fn t32(s:ints) -> ints =
  let s1 = p7(put_sec_log(clear_all(s), 0), 6, 109, 111, 100, 101, 32, 61, 32) in
  eval_case(p5(s1, 13, 102, 105, 108, 101, 10), 31, 18, 1);

// 33: valid multiple sections [server]\nprotocol=http\n[log]\nmode=file\n (39)
fn t33(s:ints) -> ints =
  let s1 = p5(put_k_proto(put_sec_server(clear_all(s), 0), 9), 18, 104, 116, 116, 112, 10) in
  let s2 = put_k_mode(put_sec_log(s1, 23), 29) in
  eval_case(p5(s2, 34, 102, 105, 108, 101, 10), 32, 39, 1);

// 34: invalid empty input (0)
fn t34(s:ints) -> ints = eval_case(clear_all(s), 33, 0, 0);

// 35: invalid unclosed section [server\n (8)
fn t35(s:ints) -> ints = eval_case(p8(clear_all(s), 0, 91, 115, 101, 114, 118, 101, 114, 10), 34, 8, 0);

// 36: invalid unknown section [bogus]\n (8)
fn t36(s:ints) -> ints = eval_case(p8(clear_all(s), 0, 91, 98, 111, 103, 117, 115, 93, 10), 35, 8, 0);

// 37: invalid duplicate section [server]\n[server]\n (18)
fn t37(s:ints) -> ints =
  eval_case(put_sec_server(put_sec_server(clear_all(s), 0), 9), 36, 18, 0);

// 38: invalid key before section mode=file\n (10)
fn t38(s:ints) -> ints =
  eval_case(p5(put_k_mode(clear_all(s), 0), 5, 102, 105, 108, 101, 10), 37, 10, 0);

// 39: invalid duplicate key [log]\nmode=file\nmode=syslog\n (28)
fn t39(s:ints) -> ints =
  let s1 = p5(put_k_mode(put_sec_log(clear_all(s), 0), 6), 11, 102, 105, 108, 101, 10) in
  let s2 = put_k_mode(s1, 16) in
  eval_case(p7(s2, 21, 115, 121, 115, 108, 111, 103, 10), 38, 28, 0);

// 40: invalid protocol [server]\nprotocol=ftp\n (22)
fn t40(s:ints) -> ints =
  let s1 = put_k_proto(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p4(s1, 18, 102, 116, 112, 10), 39, 22, 0);

// 41: invalid http_port=0 (21)
fn t41(s:ints) -> ints =
  let s1 = put_k_port(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p2(s1, 19, 48, 10), 40, 21, 0);

// 42: invalid http_port=65536 (25)
fn t42(s:ints) -> ints =
  let s1 = put_k_port(put_sec_server(clear_all(s), 0), 9) in
  eval_case(p6(s1, 19, 54, 53, 53, 51, 54, 10), 41, 25, 0);

// 43: invalid log level=trace (18)
fn t43(s:ints) -> ints =
  let s1 = put_k_level(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p6(s1, 12, 116, 114, 97, 99, 101, 10), 42, 18, 0);

// 44: invalid control byte 0x01 in [log]\nmode=f\x01ile\n (17)
fn t44(s:ints) -> ints =
  let s1 = put_k_mode(put_sec_log(clear_all(s), 0), 6) in
  eval_case(p6(s1, 11, 102, 1, 105, 108, 101, 10), 43, 17, 0);

fn run_part1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_part2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_part3(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_part4(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1196572998) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
