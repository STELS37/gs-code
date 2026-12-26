// Unbound DNS resolver unbound.conf validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// All state writes are eager-safe (no conditional wr() in nested ternaries).
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x554E4244 ("UNBD" = 1431192132), 46 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_cmt(c:int) -> int = (c == 35) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;
fn is_dom_char(c:int) -> int =
  ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 45) || (c == 46)) ? 1 : 0;

fn kb(s:ints, k:int) -> int = rd(s, 7700 + k);
fn vb(s:ints, k:int) -> int = rd(s, 7740 + k);

// Section names
fn is_k_server(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)) ? 1 : 0;
fn is_k_forward_zone(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==102)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==119)&&(kb(s,4)==97)&&(kb(s,5)==114)&&(kb(s,6)==100)&&(kb(s,7)==45)&&(kb(s,8)==122)&&(kb(s,9)==111)&&(kb(s,10)==110)&&(kb(s,11)==101)) ? 1 : 0;
fn is_k_stub_zone(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==117)&&(kb(s,3)==98)&&(kb(s,4)==45)&&(kb(s,5)==122)&&(kb(s,6)==111)&&(kb(s,7)==110)&&(kb(s,8)==101)) ? 1 : 0;
fn is_k_remote_control(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==114)&&(kb(s,1)==101)&&(kb(s,2)==109)&&(kb(s,3)==111)&&(kb(s,4)==116)&&(kb(s,5)==101)&&(kb(s,6)==45)&&(kb(s,7)==99)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==116)&&(kb(s,11)==114)&&(kb(s,12)==111)&&(kb(s,13)==108)) ? 1 : 0;

// Directive names
fn is_k_interface(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==105)&&(kb(s,1)==110)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==114)&&(kb(s,5)==102)&&(kb(s,6)==97)&&(kb(s,7)==99)&&(kb(s,8)==101)) ? 1 : 0;
fn is_k_port(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==112)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==116)) ? 1 : 0;
fn is_k_access_control(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==97)&&(kb(s,1)==99)&&(kb(s,2)==99)&&(kb(s,3)==101)&&(kb(s,4)==115)&&(kb(s,5)==115)&&(kb(s,6)==45)&&(kb(s,7)==99)&&(kb(s,8)==111)&&(kb(s,9)==110)&&(kb(s,10)==116)&&(kb(s,11)==114)&&(kb(s,12)==111)&&(kb(s,13)==108)) ? 1 : 0;
fn is_k_do_ip4(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==105)&&(kb(s,4)==112)&&(kb(s,5)==52)) ? 1 : 0;
fn is_k_do_ip6(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==105)&&(kb(s,4)==112)&&(kb(s,5)==54)) ? 1 : 0;
fn is_k_do_udp(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==117)&&(kb(s,4)==100)&&(kb(s,5)==112)) ? 1 : 0;
fn is_k_do_tcp(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==116)&&(kb(s,4)==99)&&(kb(s,5)==112)) ? 1 : 0;
fn is_k_prefetch(s:ints, kl:int) -> int =
  ((kl == 8) && (kb(s,0)==112)&&(kb(s,1)==114)&&(kb(s,2)==101)&&(kb(s,3)==102)&&(kb(s,4)==101)&&(kb(s,5)==116)&&(kb(s,6)==99)&&(kb(s,7)==104)) ? 1 : 0;
fn is_k_qname_min(s:ints, kl:int) -> int =
  ((kl == 18) && (kb(s,0)==113)&&(kb(s,1)==110)&&(kb(s,2)==97)&&(kb(s,3)==109)&&(kb(s,4)==101)&&(kb(s,5)==45)&&(kb(s,6)==109)&&(kb(s,7)==105)&&(kb(s,8)==110)&&(kb(s,9)==105)&&(kb(s,10)==109)&&(kb(s,11)==105)&&(kb(s,12)==115)&&(kb(s,13)==97)&&(kb(s,14)==116)&&(kb(s,15)==105)&&(kb(s,16)==111)&&(kb(s,17)==110)) ? 1 : 0;
fn is_k_name(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==110)&&(kb(s,1)==97)&&(kb(s,2)==109)&&(kb(s,3)==101)) ? 1 : 0;
fn is_k_forward_addr(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==102)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==119)&&(kb(s,4)==97)&&(kb(s,5)==114)&&(kb(s,6)==100)&&(kb(s,7)==45)&&(kb(s,8)==97)&&(kb(s,9)==100)&&(kb(s,10)==100)&&(kb(s,11)==114)) ? 1 : 0;
fn is_k_stub_addr(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==115)&&(kb(s,1)==116)&&(kb(s,2)==117)&&(kb(s,3)==98)&&(kb(s,4)==45)&&(kb(s,5)==97)&&(kb(s,6)==100)&&(kb(s,7)==100)&&(kb(s,8)==114)) ? 1 : 0;
fn is_k_ctrl_enable(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==116)&&(kb(s,4)==114)&&(kb(s,5)==111)&&(kb(s,6)==108)&&(kb(s,7)==45)&&(kb(s,8)==101)&&(kb(s,9)==110)&&(kb(s,10)==97)&&(kb(s,11)==98)&&(kb(s,12)==108)&&(kb(s,13)==101)) ? 1 : 0;
fn is_k_ctrl_iface(s:ints, kl:int) -> int =
  ((kl == 17) && (kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==116)&&(kb(s,4)==114)&&(kb(s,5)==111)&&(kb(s,6)==108)&&(kb(s,7)==45)&&(kb(s,8)==105)&&(kb(s,9)==110)&&(kb(s,10)==116)&&(kb(s,11)==101)&&(kb(s,12)==114)&&(kb(s,13)==102)&&(kb(s,14)==97)&&(kb(s,15)==99)&&(kb(s,16)==101)) ? 1 : 0;
fn is_k_ctrl_port(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==110)&&(kb(s,3)==116)&&(kb(s,4)==114)&&(kb(s,5)==111)&&(kb(s,6)==108)&&(kb(s,7)==45)&&(kb(s,8)==112)&&(kb(s,9)==111)&&(kb(s,10)==114)&&(kb(s,11)==116)) ? 1 : 0;

fn classify_section(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_k_server(s, kl) == 1) ? 1 :
  ((is_k_forward_zone(s, kl) == 1) ? 2 :
  ((is_k_stub_zone(s, kl) == 1) ? 3 :
  ((is_k_remote_control(s, kl) == 1) ? 4 : 0)));

fn classify_dir(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_k_interface(s, kl) == 1) ? 10 :
  ((is_k_port(s, kl) == 1) ? 11 :
  ((is_k_access_control(s, kl) == 1) ? 12 :
  ((is_k_do_ip4(s, kl) == 1) ? 13 :
  ((is_k_do_ip6(s, kl) == 1) ? 14 :
  ((is_k_do_udp(s, kl) == 1) ? 15 :
  ((is_k_do_tcp(s, kl) == 1) ? 16 :
  ((is_k_prefetch(s, kl) == 1) ? 17 :
  ((is_k_qname_min(s, kl) == 1) ? 18 :
  ((is_k_name(s, kl) == 1) ? 20 :
  ((is_k_forward_addr(s, kl) == 1) ? 21 :
  ((is_k_stub_addr(s, kl) == 1) ? 31 :
  ((is_k_ctrl_enable(s, kl) == 1) ? 40 :
  ((is_k_ctrl_iface(s, kl) == 1) ? 41 :
  ((is_k_ctrl_port(s, kl) == 1) ? 42 : 0))))))))))))));

fn is_bool_val(s:ints, vl:int) -> int =
  (((vl == 3) && (vb(s,0)==121) && (vb(s,1)==101) && (vb(s,2)==115)) ||
   ((vl == 2) && (vb(s,0)==110) && (vb(s,1)==111))) ? 1 : 0;

fn parse_port_val(s:ints, vl:int) -> int =
  ((vl < 1) || (vl > 5)) ? 0 :
  let d0 = vb(s, 0) - 48 in
  let d1 = (vl >= 2) ? (vb(s, 1) - 48) : 0 in
  let d2 = (vl >= 3) ? (vb(s, 2) - 48) : 0 in
  let d3 = (vl >= 4) ? (vb(s, 3) - 48) : 0 in
  let d4 = (vl >= 5) ? (vb(s, 4) - 48) : 0 in
  let ok0 = ((d0 >= 0) && (d0 <= 9)) ? 1 : 0 in
  let ok1 = ((vl < 2) || ((d1 >= 0) && (d1 <= 9))) ? 1 : 0 in
  let ok2 = ((vl < 3) || ((d2 >= 0) && (d2 <= 9))) ? 1 : 0 in
  let ok3 = ((vl < 4) || ((d3 >= 0) && (d3 <= 9))) ? 1 : 0 in
  let ok4 = ((vl < 5) || ((d4 >= 0) && (d4 <= 9))) ? 1 : 0 in
  let val = (vl == 1) ? d0 :
            ((vl == 2) ? (d0 * 10 + d1) :
            ((vl == 3) ? (d0 * 100 + d1 * 10 + d2) :
            ((vl == 4) ? (d0 * 1000 + d1 * 100 + d2 * 10 + d3) :
             (d0 * 10000 + d1 * 1000 + d2 * 100 + d3 * 10 + d4)))) in
  (((ok0 == 1) && (ok1 == 1) && (ok2 == 1) && (ok3 == 1) && (ok4 == 1) && (val >= 1) && (val <= 65535)) ? val : 0);

fn parse_oct_at(s:ints, pos:int, end:int) -> int =
  let c0 = (pos < end) ? vb(s, pos) : -1 in
  (is_digit(c0) == 0) ? -1 :
  let c1 = ((pos + 1) < end) ? vb(s, pos + 1) : -1 in
  (is_digit(c1) == 0) ? (pos + 1) :
  let c2 = ((pos + 2) < end) ? vb(s, pos + 2) : -1 in
  let v2 = (c0 - 48) * 10 + (c1 - 48) in
  (is_digit(c2) == 0) ? ((v2 <= 255) ? (pos + 2) : -1) :
  let v3 = v2 * 10 + (c2 - 48) in
  ((v3 <= 255) ? (pos + 3) : -1);

fn parse_ipv4_end(s:ints, pos:int, end:int) -> int =
  let p1 = parse_oct_at(s, pos, end) in
  ((p1 < 0) || (p1 >= end) || (vb(s, p1) != 46)) ? -1 :
  let p2 = parse_oct_at(s, p1 + 1, end) in
  ((p2 < 0) || (p2 >= end) || (vb(s, p2) != 46)) ? -1 :
  let p3 = parse_oct_at(s, p2 + 1, end) in
  ((p3 < 0) || (p3 >= end) || (vb(s, p3) != 46)) ? -1 :
  parse_oct_at(s, p3 + 1, end);

fn is_ipv4_exact(s:ints, vl:int) -> int =
  (parse_ipv4_end(s, 0, vl) == vl) ? 1 : 0;

fn parse_cidr_end(s:ints, pos:int, end:int) -> int =
  let c0 = (pos < end) ? vb(s, pos) : -1 in
  (is_digit(c0) == 0) ? -1 :
  let c1 = ((pos + 1) < end) ? vb(s, pos + 1) : -1 in
  (is_digit(c1) == 0) ? (pos + 1) :
  let v = (c0 - 48) * 10 + (c1 - 48) in
  (v <= 32) ? (pos + 2) : -1;

fn is_ac_action(s:ints, p:int, vl:int) -> int =
  let al = vl - p in
  (((al == 5) && (vb(s,p)==97)&&(vb(s,p+1)==108)&&(vb(s,p+2)==108)&&(vb(s,p+3)==111)&&(vb(s,p+4)==119)) ||
   ((al == 4) && (vb(s,p)==100)&&(vb(s,p+1)==101)&&(vb(s,p+2)==110)&&(vb(s,p+3)==121)) ||
   ((al == 6) && (vb(s,p)==114)&&(vb(s,p+1)==101)&&(vb(s,p+2)==102)&&(vb(s,p+3)==117)&&(vb(s,p+4)==115)&&(vb(s,p+5)==101)) ||
   ((al == 11) && (vb(s,p)==97)&&(vb(s,p+1)==108)&&(vb(s,p+2)==108)&&(vb(s,p+3)==111)&&(vb(s,p+4)==119)&&(vb(s,p+5)==95)&&(vb(s,p+6)==115)&&(vb(s,p+7)==110)&&(vb(s,p+8)==111)&&(vb(s,p+9)==111)&&(vb(s,p+10)==112)) ||
   ((al == 14) && (vb(s,p)==100)&&(vb(s,p+1)==101)&&(vb(s,p+2)==110)&&(vb(s,p+3)==121)&&(vb(s,p+4)==95)&&(vb(s,p+5)==110)&&(vb(s,p+6)==111)&&(vb(s,p+7)==110)&&(vb(s,p+8)==95)&&(vb(s,p+9)==108)&&(vb(s,p+10)==111)&&(vb(s,p+11)==99)&&(vb(s,p+12)==97)&&(vb(s,p+13)==108)) ||
   ((al == 16) && (vb(s,p)==114)&&(vb(s,p+1)==101)&&(vb(s,p+2)==102)&&(vb(s,p+3)==117)&&(vb(s,p+4)==115)&&(vb(s,p+5)==101)&&(vb(s,p+6)==95)&&(vb(s,p+7)==110)&&(vb(s,p+8)==111)&&(vb(s,p+9)==110)&&(vb(s,p+10)==95)&&(vb(s,p+11)==108)&&(vb(s,p+12)==111)&&(vb(s,p+13)==99)&&(vb(s,p+14)==97)&&(vb(s,p+15)==108))) ? 1 : 0;

fn is_access_control_val(s:ints, vl:int) -> int =
  let ip_end = parse_ipv4_end(s, 0, vl) in
  ((ip_end < 0) || (ip_end >= vl) || (vb(s, ip_end) != 47)) ? 0 :
  let cidr_end = parse_cidr_end(s, ip_end + 1, vl) in
  ((cidr_end < 0) || (cidr_end >= vl) || (is_ws(vb(s, cidr_end)) == 0)) ? 0 :
  is_ac_action(s, cidr_end + 1, vl);

fn is_dom_val_ok(s:ints, vl:int) -> int =
  (vl == 0) ? 0 :
  (((vl == 1) && (vb(s, 0) == 46)) ? 1 :
  let ok_first = ((is_alpha(vb(s,0)) == 1) || (is_digit(vb(s,0)) == 1)) ? 1 : 0 in
  let ok_last = ((is_alpha(vb(s,vl-1)) == 1) || (is_digit(vb(s,vl-1)) == 1) || (vb(s,vl-1) == 46)) ? 1 : 0 in
  let c_ok = (rd(s, 7913) == 1) ? 1 : 0 in
  ((ok_first == 1) && (ok_last == 1) && (c_ok == 1)) ? 1 : 0);

// Eager-safe finalize_line: computes all new register values as ints, then writes each slot once.
fn finalize_line_do(s:ints, active:int) -> ints =
  let err = rd(s, 7900) in
  let ph = rd(s, 7901) in
  let cur_sec = rd(s, 7903) in
  let sc = rd(s, 7908) in
  let dc = rd(s, 7909) in
  let lp = rd(s, 7910) in
  let ac = rd(s, 7911) in
  let bc = rd(s, 7912) in
  let vl = rd(s, 7905) in
  let do_eval = ((active == 1) && (err == 0)) ? 1 : 0 in
  let is_sec = ((do_eval == 1) && (ph == 2)) ? 1 : 0 in
  let is_dir = ((do_eval == 1) && (ph == 3)) ? 1 : 0 in
  let is_bad_ph1 = ((do_eval == 1) && (ph == 1)) ? 1 : 0 in
  let sec = (is_sec == 1) ? classify_section(s) : 0 in
  let d = (is_dir == 1) ? classify_dir(s) : 0 in
  let pv = ((is_dir == 1) && ((d == 11) || (d == 42))) ? parse_port_val(s, vl) : 0 in
  let dir_ok =
    (is_dir == 0) ? 1 :
    ((cur_sec == 0) ? 0 :
    (((cur_sec == 1) && (d == 10)) ? is_ipv4_exact(s, vl) :
    (((cur_sec == 1) && (d == 11)) ? ((pv > 0) ? 1 : 0) :
    (((cur_sec == 1) && (d == 12)) ? is_access_control_val(s, vl) :
    (((cur_sec == 1) && (d >= 13) && (d <= 18)) ? is_bool_val(s, vl) :
    (((cur_sec == 2) && (d == 20)) ? is_dom_val_ok(s, vl) :
    (((cur_sec == 2) && (d == 21)) ? is_ipv4_exact(s, vl) :
    (((cur_sec == 3) && (d == 20)) ? is_dom_val_ok(s, vl) :
    (((cur_sec == 3) && (d == 31)) ? is_ipv4_exact(s, vl) :
    (((cur_sec == 4) && (d == 40)) ? is_bool_val(s, vl) :
    (((cur_sec == 4) && (d == 41)) ? is_ipv4_exact(s, vl) :
    (((cur_sec == 4) && (d == 42)) ? ((pv > 0) ? 1 : 0) : 0)))))))))))) in
  let new_err = (err != 0) ? err :
                (((is_bad_ph1 == 1) || ((is_sec == 1) && (sec == 0)) || ((is_dir == 1) && (dir_ok == 0))) ? 1 : 0) in
  let new_sec = ((is_sec == 1) && (sec > 0)) ? sec : cur_sec in
  let new_sc  = ((is_sec == 1) && (sec > 0)) ? (sc + 1) : sc in
  let new_dc  = ((is_dir == 1) && (dir_ok == 1)) ? (dc + 1) : dc in
  let new_lp  = ((is_dir == 1) && (dir_ok == 1) && (pv > 0)) ? pv : lp in
  let new_ac  = ((is_dir == 1) && (dir_ok == 1) && (d == 12)) ? (ac + 1) : ac in
  let new_bc  = ((is_dir == 1) && (dir_ok == 1) && (((d >= 13) && (d <= 18)) || (d == 40))) ? (bc + 1) : bc in
  let s1 = wr(s, 7900, new_err) in
  let s2 = wr(s1, 7903, new_sec) in
  let s3 = wr(s2, 7908, new_sc) in
  let s4 = wr(s3, 7909, new_dc) in
  let s5 = wr(s4, 7910, new_lp) in
  let s6 = wr(s5, 7911, new_ac) in
  let s7 = wr(s6, 7912, new_bc) in
  let s8 = wr(s7, 7901, (active == 1) ? 0 : ph) in
  let s9 = wr(s8, 7904, (active == 1) ? 0 : rd(s8, 7904)) in
  let s10 = wr(s9, 7905, (active == 1) ? 0 : vl) in
  let s11 = wr(s10, 7906, (active == 1) ? 0 : rd(s10, 7906)) in
  wr(s11, 7913, (active == 1) ? 1 : rd(s11, 7913));

fn trim_val_once(s:ints, active:int) -> ints =
  let vl = rd(s, 7905) in
  let do_t = ((active == 1) && (vl > 0) && (is_ws(vb(s, vl - 1)) == 1)) ? 1 : 0 in
  wr(s, 7905, (do_t == 1) ? (vl - 1) : vl);

fn trim_val_4(s:ints, active:int) -> ints =
  trim_val_once(trim_val_once(trim_val_once(trim_val_once(s, active), active), active), active);

// Eager-safe single-pass byte step: zero conditional wr() calls inside ternaries.
fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err = rd(s, 7900) in
  let c = (i < ln) ? rd(s, i) : 0 in
  let pcr = rd(s, 7902) in
  let ph = rd(s, 7901) in
  let kl = rd(s, 7904) in
  let vl = rd(s, 7905) in
  let saw_c = rd(s, 7906) in
  let dok = rd(s, 7913) in
  let active = ((err == 0) && (i < ln)) ? 1 : 0 in

  let bad_byte = ((active == 1) && ((is_valid_byte(c) == 0) || ((pcr == 1) && (c != 10)))) ? 1 : 0 in
  let is_cr = ((active == 1) && (bad_byte == 0) && (c == 13)) ? 1 : 0 in
  let is_nl = ((active == 1) && (bad_byte == 0) && (c == 10)) ? 1 : 0 in
  let norm  = ((active == 1) && (bad_byte == 0) && (c != 13) && (c != 10)) ? 1 : 0 in
  let ws    = is_ws(c) in
  let cmt   = is_cmt(c) in
  let col   = (c == 58) ? 1 : 0 in

  // Phase transitions for normal (non-CR, non-LF) bytes
  let do_sk = ((norm == 1) && (((ph == 0) && (ws == 0) && (cmt == 0) && (col == 0)) ||
                               ((ph == 1) && (ws == 0) && (cmt == 0) && (col == 0)))) ? 1 : 0 in
  let do_sv = ((norm == 1) && (((ph == 2) && (ws == 0) && (cmt == 0)) ||
                               ((ph == 3) && (cmt == 0)))) ? 1 : 0 in
  let ph_err = ((norm == 1) && (((ph == 0) && (col == 1)) ||
                                ((ph == 1) && ((ws == 1) || (cmt == 1))))) ? 1 : 0 in
  let k_ovf = ((do_sk == 1) && (kl >= 32)) ? 1 : 0 in
  let v_ovf = ((do_sv == 1) && (vl >= 64)) ? 1 : 0 in

  let next_ph =
    (norm == 0) ? ph :
    ((ph == 4) ? 4 :
    ((ph == 0) ? ((ws == 1) ? 0 : ((cmt == 1) ? 4 : 1)) :
    ((ph == 1) ? ((col == 1) ? 2 : 1) :
    ((ph == 2) ? ((ws == 1) ? 2 : ((cmt == 1) ? 4 : 3)) :
    ((ph == 3) ? ((cmt == 1) ? 4 : 3) : ph))))) in

  let next_saw_c = ((norm == 1) && (ph == 1) && (col == 1)) ? 1 : saw_c in
  let next_pcr = (active == 1) ? ((c == 13) ? 1 : 0) : pcr in
  let next_err = (err != 0) ? err : (((bad_byte == 1) || (ph_err == 1) || (k_ovf == 1) || (v_ovf == 1)) ? 1 : 0) in

  let k_idx = 7700 + (((do_sk == 1) && (kl < 32)) ? kl : 0) in
  let k_val = ((do_sk == 1) && (kl < 32)) ? c : rd(s, k_idx) in
  let next_kl = ((do_sk == 1) && (kl < 32)) ? (kl + 1) : kl in

  let sv_byte = ((ph == 3) && (ws == 1)) ? 32 : c in
  let v_idx = 7740 + (((do_sv == 1) && (vl < 64)) ? vl : 0) in
  let v_val = ((do_sv == 1) && (vl < 64)) ? sv_byte : rd(s, v_idx) in
  let next_vl = ((do_sv == 1) && (vl < 64)) ? (vl + 1) : vl in
  let next_dok = ((do_sv == 1) && (vl < 64) && (dok == 1) && (is_dom_char(sv_byte) == 0)) ? 0 : dok in

  let s1 = wr(s, 7900, next_err) in
  let s2 = wr(s1, 7902, next_pcr) in
  let s3 = wr(s2, 7901, next_ph) in
  let s4 = wr(s3, 7906, next_saw_c) in
  let s5 = wr(s4, k_idx, k_val) in
  let s6 = wr(s5, 7904, next_kl) in
  let s7 = wr(s6, v_idx, v_val) in
  let s8 = wr(s7, 7905, next_vl) in
  let s9 = wr(s8, 7913, next_dok) in

  // Trim trailing whitespace from val buffer before newline or inline comment
  let do_trim = (((is_nl == 1) || ((norm == 1) && (cmt == 1))) && (ph == 3)) ? 1 : 0 in
  let s10 = trim_val_4(s9, do_trim) in
  finalize_line_do(s10, is_nl);

fn validate(s:ints, ln:int) -> ints =
  let s0 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0), 7904, 0), 7905, 0),
    7906, 0), 7907, ln), 7908, 0), 7909, 0), 7910, 0), 7911, 0), 7912, 0) in
  let s1 = wr(s0, 7913, 1) in
  let bad_len = ((ln <= 0) || (ln > 4096)) ? 1 : 0 in
  let s2 = wr(s1, 7900, bad_len) in
  let run_ln = (bad_len == 0) ? ln : 0 in
  let sa = iterate(scan_step, run_ln, s2, ln) in
  let pcr_end = rd(sa, 7902) in
  let err_end = rd(sa, 7900) in
  let sb = wr(sa, 7900, ((err_end == 0) && (pcr_end == 1)) ? 1 : err_end) in
  let sc = trim_val_4(sb, (rd(sb, 7901) == 3) ? 1 : 0) in
  finalize_line_do(sc, (bad_len == 0) ? 1 : 0);

fn wb(s:ints, pos:int, b:int) -> ints = wr(s, pos, b);

// Writers for test vectors
fn w_server_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s,p,115),p+1,101),p+2,114),p+3,118),p+4,101),p+5,114),p+6,58),p+7,10);

fn w_port53(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,53),p+9,51),p+10,10);

fn w_port1(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,49),p+9,10);

fn w_port65535(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,54),p+9,53),p+10,53),p+11,51),p+12,53),p+13,10);

fn w_port5353(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,53),p+9,51),p+10,53),p+11,51),p+12,10);

fn w_port0(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,48),p+9,10);

fn w_port65536(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,111),p+4,114),p+5,116),p+6,58),p+7,32),p+8,54),p+9,53),p+10,53),p+11,51),p+12,54),p+13,10);

fn w_iface_lo(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,105),p+3,110),p+4,116),p+5,101),p+6,114),p+7,102),p+8,97),p+9,99),p+10,101),p+11,58) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+12,32),p+13,49),p+14,50),p+15,55),p+16,46),p+17,48),p+18,46),p+19,48),p+20,46),p+21,49),p+22,10);

fn w_ac_prefix(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,97),p+3,99),p+4,99),p+5,101),p+6,115),p+7,115),p+8,45),p+9,99) in
  wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,111),p+11,110),p+12,116),p+13,114),p+14,111),p+15,108),p+16,58),p+17,32);

fn w_ac_allow(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,49),p+19,50),p+20,55),p+21,46),p+22,48),p+23,46),p+24,48),p+25,46),p+26,48),p+27,47),p+28,56) in
  wb(wb(wb(wb(wb(wb(wb(b,p+29,32),p+30,97),p+31,108),p+32,108),p+33,111),p+34,119),p+35,10);

fn w_ac_refuse(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,48),p+19,46),p+20,48),p+21,46),p+22,48),p+23,46),p+24,48),p+25,47),p+26,48) in
  wb(wb(wb(wb(wb(wb(wb(wb(b,p+27,32),p+28,114),p+29,101),p+30,102),p+31,117),p+32,115),p+33,101),p+34,10);

fn w_ac_deny(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,49),p+19,48),p+20,46),p+21,48),p+22,46),p+23,48),p+24,46),p+25,48),p+26,47),p+27,56) in
  wb(wb(wb(wb(wb(wb(b,p+28,32),p+29,100),p+30,101),p+31,110),p+32,121),p+33,10);

fn w_ac_snoop(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,49),p+19,48),p+20,46),p+21,48),p+22,46),p+23,48),p+24,46),p+25,48),p+26,47),p+27,56) in
  let c = wb(wb(wb(wb(wb(wb(b,p+28,32),p+29,97),p+30,108),p+31,108),p+32,111),p+33,119) in
  wb(wb(wb(wb(wb(wb(wb(c,p+34,95),p+35,115),p+36,110),p+37,111),p+38,111),p+39,112),p+40,10);

fn w_ac_dnl(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,49),p+19,48),p+20,46),p+21,48),p+22,46),p+23,48),p+24,46),p+25,48),p+26,47),p+27,56) in
  let c = wb(wb(wb(wb(wb(wb(wb(wb(b,p+28,32),p+29,100),p+30,101),p+31,110),p+32,121),p+33,95),p+34,110),p+35,111) in
  wb(wb(wb(wb(wb(wb(wb(wb(c,p+36,110),p+37,95),p+38,108),p+39,111),p+40,99),p+41,97),p+42,108),p+43,10);

fn w_ac_rnl(s:ints, p:int) -> ints =
  let a = w_ac_prefix(s, p) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+18,49),p+19,48),p+20,46),p+21,48),p+22,46),p+23,48),p+24,46),p+25,48),p+26,47),p+27,56) in
  let c = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(b,p+28,32),p+29,114),p+30,101),p+31,102),p+32,117),p+33,115),p+34,101),p+35,95),p+36,110),p+37,111) in
  wb(wb(wb(wb(wb(wb(wb(wb(c,p+38,110),p+39,95),p+40,108),p+41,111),p+42,99),p+43,97),p+44,108),p+45,10);

fn w_do_ip4_yes(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,100),p+3,111),p+4,45),p+5,105),p+6,112),p+7,52),p+8,58) in
  wb(wb(wb(wb(wb(a,p+9,32),p+10,121),p+11,101),p+12,115),p+13,10);

fn w_do_ip6_no(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,100),p+3,111),p+4,45),p+5,105),p+6,112),p+7,54),p+8,58) in
  wb(wb(wb(wb(a,p+9,32),p+10,110),p+11,111),p+12,10);

fn w_do_udp_yes(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,100),p+3,111),p+4,45),p+5,117),p+6,100),p+7,112),p+8,58) in
  wb(wb(wb(wb(wb(a,p+9,32),p+10,121),p+11,101),p+12,115),p+13,10);

fn w_do_tcp_yes(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,100),p+3,111),p+4,45),p+5,116),p+6,99),p+7,112),p+8,58) in
  wb(wb(wb(wb(wb(a,p+9,32),p+10,121),p+11,101),p+12,115),p+13,10);

fn w_prefetch_yes(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,112),p+3,114),p+4,101),p+5,102),p+6,101),p+7,116),p+8,99),p+9,104),p+10,58) in
  wb(wb(wb(wb(wb(a,p+11,32),p+12,121),p+13,101),p+14,115),p+15,10);

fn w_qname_yes(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,113),p+3,110),p+4,97),p+5,109),p+6,101),p+7,45),p+8,109),p+9,105) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,110),p+11,105),p+12,109),p+13,105),p+14,115),p+15,97),p+16,116),p+17,105),p+18,111),p+19,110) in
  wb(wb(wb(wb(wb(wb(b,p+20,58),p+21,32),p+22,121),p+23,101),p+24,115),p+25,10);

fn w_fwd_hdr(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,102),p+1,111),p+2,114),p+3,119),p+4,97),p+5,114),p+6,100),p+7,45) in
  wb(wb(wb(wb(wb(wb(a,p+8,122),p+9,111),p+10,110),p+11,101),p+12,58),p+13,10);

fn w_name_root(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,110),p+3,97),p+4,109),p+5,101),p+6,58),p+7,32),p+8,46),p+9,10);

fn w_name_lan(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,110),p+3,97),p+4,109),p+5,101),p+6,58),p+7,32) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+8,108),p+9,97),p+10,110),p+11,46),p+12,108),p+13,111),p+14,99),p+15,97),p+16,108),p+17,10);

fn w_fwd_addr(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,102),p+3,111),p+4,114),p+5,119),p+6,97),p+7,114),p+8,100),p+9,45) in
  let b = wb(wb(wb(wb(wb(wb(a,p+10,97),p+11,100),p+12,100),p+13,114),p+14,58),p+15,32) in
  wb(wb(wb(wb(wb(wb(wb(wb(b,p+16,49),p+17,46),p+18,49),p+19,46),p+20,49),p+21,46),p+22,49),p+23,10);

fn w_stub_hdr(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,115),p+1,116),p+2,117),p+3,98),p+4,45),p+5,122),p+6,111),p+7,110),p+8,101),p+9,58),p+10,10);

fn w_stub_addr(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,115),p+3,116),p+4,117),p+5,98),p+6,45),p+7,97),p+8,100),p+9,100),p+10,114),p+11,58),p+12,32) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+13,49),p+14,57),p+15,50),p+16,46),p+17,49),p+18,54),p+19,56),p+20,46),p+21,49),p+22,46),p+23,53),p+24,51),p+25,10);

fn w_rc_hdr(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s,p,114),p+1,101),p+2,109),p+3,111),p+4,116),p+5,101),p+6,45),p+7,99) in
  wb(wb(wb(wb(wb(wb(wb(wb(a,p+8,111),p+9,110),p+10,116),p+11,114),p+12,111),p+13,108),p+14,58),p+15,10);

fn w_rc_en(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,99),p+3,111),p+4,110),p+5,116),p+6,114),p+7,111),p+8,108),p+9,45) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,101),p+11,110),p+12,97),p+13,98),p+14,108),p+15,101),p+16,58),p+17,32),p+18,121),p+19,101),p+20,115),p+21,10);

fn w_rc_if(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,99),p+3,111),p+4,110),p+5,116),p+6,114),p+7,111),p+8,108),p+9,45) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,105),p+11,110),p+12,116),p+13,101),p+14,114),p+15,102),p+16,97),p+17,99),p+18,101),p+19,58),p+20,32) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(b,p+21,49),p+22,50),p+23,55),p+24,46),p+25,48),p+26,46),p+27,48),p+28,46),p+29,49),p+30,10);

fn w_rc_port(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s,p,32),p+1,32),p+2,99),p+3,111),p+4,110),p+5,116),p+6,114),p+7,111),p+8,108),p+9,45) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a,p+10,112),p+11,111),p+12,114),p+13,116),p+14,58),p+15,32),p+16,56),p+17,57),p+18,53),p+19,51),p+20,10);

fn w_cmt(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(s,p,35),p+1,32),p+2,104),p+3,100),p+4,114),p+5,10);

fn run_case(s:ints, id:int, ln:int, exp_ok:int) -> ints =
  let s1 = validate(s, ln) in
  let got_ok = (rd(s1, 7900) == 0) ? 1 : 0 in
  let pass = (got_ok == exp_ok) ? 1 : 0 in
  wr(s1, 8000 + id, pass);

fn sum46(s:ints) -> int =
  rd(s,8000)+rd(s,8001)+rd(s,8002)+rd(s,8003)+rd(s,8004)+rd(s,8005)+rd(s,8006)+rd(s,8007)+rd(s,8008)+rd(s,8009)+
  rd(s,8010)+rd(s,8011)+rd(s,8012)+rd(s,8013)+rd(s,8014)+rd(s,8015)+rd(s,8016)+rd(s,8017)+rd(s,8018)+rd(s,8019)+
  rd(s,8020)+rd(s,8021)+rd(s,8022)+rd(s,8023)+rd(s,8024)+rd(s,8025)+rd(s,8026)+rd(s,8027)+rd(s,8028)+rd(s,8029)+
  rd(s,8030)+rd(s,8031)+rd(s,8032)+rd(s,8033)+rd(s,8034)+rd(s,8035)+rd(s,8036)+rd(s,8037)+rd(s,8038)+rd(s,8039)+
  rd(s,8040)+rd(s,8041)+rd(s,8042)+rd(s,8043)+rd(s,8044)+rd(s,8045);

fn run_tests(s:ints) -> ints =
  let t0  = run_case(w_port53(w_server_hdr(s, 0), 8), 0, 19, 1) in
  let t1  = run_case(w_iface_lo(w_server_hdr(t0, 0), 8), 1, 31, 1) in
  let t2  = run_case(w_port1(w_server_hdr(t1, 0), 8), 2, 18, 1) in
  let t3  = run_case(w_port65535(w_server_hdr(t2, 0), 8), 3, 22, 1) in
  let t4  = run_case(w_port5353(w_server_hdr(t3, 0), 8), 4, 21, 1) in
  let t5  = run_case(w_ac_allow(w_server_hdr(t4, 0), 8), 5, 44, 1) in
  let t6  = run_case(w_ac_refuse(w_server_hdr(t5, 0), 8), 6, 43, 1) in
  let t7  = run_case(w_ac_deny(w_server_hdr(t6, 0), 8), 7, 42, 1) in
  let t8  = run_case(w_ac_snoop(w_server_hdr(t7, 0), 8), 8, 49, 1) in
  let t9  = run_case(w_ac_dnl(w_server_hdr(t8, 0), 8), 9, 52, 1) in
  let t10 = run_case(w_ac_rnl(w_server_hdr(t9, 0), 8), 10, 54, 1) in
  let t11 = run_case(w_do_ip6_no(w_do_ip4_yes(w_server_hdr(t10, 0), 8), 22), 11, 35, 1) in
  let t12 = run_case(w_do_tcp_yes(w_do_udp_yes(w_server_hdr(t11, 0), 8), 22), 12, 36, 1) in
  let t13 = run_case(w_qname_yes(w_prefetch_yes(w_server_hdr(t12, 0), 8), 24), 13, 50, 1) in
  let t14 = run_case(w_fwd_addr(w_name_root(w_fwd_hdr(t13, 0), 14), 24), 14, 48, 1) in
  let t15 = run_case(w_fwd_addr(w_name_lan(w_fwd_hdr(t14, 0), 14), 32), 15, 56, 1) in
  let t16 = run_case(w_stub_addr(w_name_lan(w_stub_hdr(t15, 0), 11), 29), 16, 55, 1) in
  let t17 = run_case(w_rc_port(w_rc_if(w_rc_en(w_rc_hdr(t16, 0), 16), 38), 69), 17, 90, 1) in
  let s18 = wb(w_port53(wb(w_server_hdr(t17, 0), 7, 13), 9), 8, 10) in
  let s18b = wb(wb(s18, 19, 13), 20, 10) in
  let t18 = run_case(s18b, 18, 21, 1) in
  let s19 = w_cmt(t18, 0) in
  let s19b = w_server_hdr(s19, 6) in
  let s19c = w_port53(s19b, 14) in
  let s19d = wb(wb(wb(s19c, 24, 32), 25, 35), 26, 10) in
  let t19 = run_case(s19d, 19, 27, 1) in
  let s20 = wb(w_server_hdr(t19, 0), 8, 10) in
  let s20b = wb(w_port53(s20, 9), 9, 9) in
  let t20 = run_case(s20b, 20, 20, 1) in
  let s21 = w_server_hdr(t20, 0) in
  let s21a = w_ac_allow(w_port53(s21, 8), 19) in
  let s21b = w_fwd_addr(w_name_root(w_fwd_hdr(s21a, 55), 69), 79) in
  let s21c = w_stub_addr(w_name_lan(w_stub_hdr(s21b, 103), 114), 132) in
  let s21d = w_rc_port(w_rc_en(w_rc_hdr(s21c, 158), 174), 196) in
  let t21 = run_case(s21d, 21, 217, 1) in
  let sv_sec = rd(t21, 7908) in
  let sv_dir = rd(t21, 7909) in
  let sv_prt = rd(t21, 7910) in
  let sv_ac  = rd(t21, 7911) in

  let t22 = run_case(t21, 22, 0, 0) in
  let t23 = run_case(t22, 23, 4097, 0) in
  let t24 = run_case(wb(w_port53(w_server_hdr(t23, 0), 8), 10, 1), 24, 19, 0) in
  let t25 = run_case(wb(w_server_hdr(t24, 0), 7, 13), 25, 8, 0) in
  let t26 = run_case(wb(w_port53(w_server_hdr(t25, 0), 8), 10, 128), 26, 19, 0) in
  let t27 = run_case(w_port53(t26, 0), 27, 11, 0) in
  let t28 = run_case(wb(wb(wb(wb(wb(wb(wb(t27,0,99),1,97),2,99),3,104),4,101),5,58),6,10), 28, 7, 0) in
  let s29 = w_server_hdr(t28, 0) in
  let t29 = run_case(wb(wb(wb(wb(wb(wb(wb(wb(wb(s29,8,102),9,111),10,111),11,58),12,32),13,98),14,97),15,114),16,10), 29, 17, 0) in
  let t30 = run_case(w_fwd_addr(w_server_hdr(t29, 0), 8), 30, 32, 0) in
  let t31 = run_case(w_stub_addr(w_fwd_hdr(t30, 0), 14), 31, 40, 0) in
  let t32 = run_case(w_port0(w_server_hdr(t31, 0), 8), 32, 18, 0) in
  let t33 = run_case(w_port65536(w_server_hdr(t32, 0), 8), 33, 22, 0) in
  let s34 = wb(wb(wb(w_port53(w_server_hdr(t33, 0), 8), 16, 97), 17, 98), 18, 99) in
  let t34 = run_case(wb(s34, 19, 10), 34, 20, 0) in
  let s35 = wb(wb(wb(w_rc_port(w_rc_hdr(t34, 0), 16), 32, 48), 33, 10), 34, 10) in
  let t35 = run_case(s35, 35, 34, 0) in
  let s36 = wb(wb(wb(wb(w_do_ip4_yes(w_server_hdr(t35, 0), 8), 18, 116), 19, 114), 20, 117), 21, 101) in
  let t36 = run_case(wb(s36, 22, 10), 36, 23, 0) in
  let t37 = run_case(wb(w_prefetch_yes(w_server_hdr(t36, 0), 8), 20, 109), 37, 24, 0) in
  let t38 = run_case(wb(w_qname_yes(w_server_hdr(t37, 0), 8), 30, 49), 38, 34, 0) in
  let t39 = run_case(wb(w_rc_en(w_rc_hdr(t38, 0), 16), 34, 111), 39, 38, 0) in
  let s40 = wb(wb(wb(w_iface_lo(w_server_hdr(t39, 0), 8), 21, 50), 22, 53), 23, 54) in
  let t40 = run_case(s40, 40, 31, 0) in
  let t41 = run_case(wb(w_iface_lo(w_server_hdr(t40, 0), 8), 28, 10), 41, 29, 0) in
  let s42 = wb(wb(wb(wb(wb(wb(wb(wb(w_ac_allow(w_server_hdr(t41, 0), 8), 36, 51), 37, 51), 38, 32), 39, 97), 40, 108), 41, 108), 42, 111), 43, 119) in
  let t42 = run_case(wb(s42, 44, 10), 42, 45, 0) in
  let t43 = run_case(wb(w_ac_allow(w_server_hdr(t42, 0), 8), 40, 120), 43, 44, 0) in
  let t44 = run_case(wb(w_ac_allow(w_server_hdr(t43, 0), 8), 37, 10), 44, 38, 0) in
  let t45 = run_case(wb(w_server_hdr(t44, 0), 6, 10), 45, 7, 0) in

  let total = 46 in
  let passed = sum46(t45) in
  let failed = total - passed in
  let r0 = wr(t45, 7936, 1431192132) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, sv_sec) in
  let r5 = wr(r4, 7941, sv_dir) in
  let r6 = wr(r5, 7942, sv_prt) in
  wr(r6, 7943, sv_ac);

fn main(s:ints) -> ints = run_tests(s);
