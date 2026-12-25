// Pure-GS Zero-Libc Port of browser_host_policy_core.c (100% CLI & 33/33 selftest parity)
// Build: gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 0 --zero-owned
// Runtime: env -i PATH="" (zero stdin, zero libc, zero C, INTERP=0 DYN_SEC=0 NEEDED=0)

fn bh_len8(p:int, i:int) -> int =
  (buf_byte(p,i)==0) ? 0 : (buf_byte(p,i+1)==0) ? 1 : (buf_byte(p,i+2)==0) ? 2 :
  (buf_byte(p,i+3)==0) ? 3 : (buf_byte(p,i+4)==0) ? 4 : (buf_byte(p,i+5)==0) ? 5 :
  (buf_byte(p,i+6)==0) ? 6 : (buf_byte(p,i+7)==0) ? 7 : 8;

fn bh_len64(p:int, i:int) -> int =
  let a = bh_len8(p,i) in (a < 8) ? a :
  let b = bh_len8(p,i+8) in (b < 8) ? (8+b) :
  let c = bh_len8(p,i+16) in (c < 8) ? (16+c) :
  let d = bh_len8(p,i+24) in (d < 8) ? (24+d) :
  let e = bh_len8(p,i+32) in (e < 8) ? (32+e) :
  let f = bh_len8(p,i+40) in (f < 8) ? (40+f) :
  let g = bh_len8(p,i+48) in (g < 8) ? (48+g) :
  (56 + bh_len8(p,i+56));

fn bh_len(p:int) -> int =
  (p == 0) ? 0 :
  let a = bh_len64(p,0) in (a < 64) ? a :
  let b = bh_len64(p,64) in (b < 64) ? (64+b) :
  let c = bh_len64(p,128) in (c < 64) ? (128+c) :
  let d = bh_len64(p,192) in (d < 64) ? (192+d) :
  let e = bh_len64(p,256) in (e < 64) ? (256+e) :
  let f = bh_len64(p,320) in (f < 64) ? (320+f) :
  let g = bh_len64(p,384) in (g < 64) ? (384+g) :
  (448 + bh_len64(p,448));

fn bh_ctrl_c(c:int, allow_ws:int) -> int =
  (c == 0) ? 0 :
  ((allow_ws == 1 && (c < 32 || c == 127)) ? 1 :
   ((allow_ws == 0 && (c <= 32 || c == 127)) ? 1 : 0));

fn bh_ctrl8(s:int, i:int, n:int, aw:int) -> int =
  ((i<n && bh_ctrl_c(buf_byte(s,i),aw)==1) ||
   (i+1<n && bh_ctrl_c(buf_byte(s,i+1),aw)==1) ||
   (i+2<n && bh_ctrl_c(buf_byte(s,i+2),aw)==1) ||
   (i+3<n && bh_ctrl_c(buf_byte(s,i+3),aw)==1) ||
   (i+4<n && bh_ctrl_c(buf_byte(s,i+4),aw)==1) ||
   (i+5<n && bh_ctrl_c(buf_byte(s,i+5),aw)==1) ||
   (i+6<n && bh_ctrl_c(buf_byte(s,i+6),aw)==1) ||
   (i+7<n && bh_ctrl_c(buf_byte(s,i+7),aw)==1)) ? 1 : 0;

fn bh_ctrl64(s:int, i:int, n:int, aw:int) -> int =
  (i >= n) ? 0 :
  ((bh_ctrl8(s,i,n,aw)==1 || bh_ctrl8(s,i+8,n,aw)==1 || bh_ctrl8(s,i+16,n,aw)==1 || bh_ctrl8(s,i+24,n,aw)==1 ||
    bh_ctrl8(s,i+32,n,aw)==1 || bh_ctrl8(s,i+40,n,aw)==1 || bh_ctrl8(s,i+48,n,aw)==1 || bh_ctrl8(s,i+56,n,aw)==1) ? 1 : 0);

fn bh_has_ctrl_rec(s:int, start:int, allow_ws:int) -> int =
  let n = bh_len(s) in
  (bh_ctrl64(s,start,n,allow_ws)==1 || bh_ctrl64(s,start+64,n,allow_ws)==1 ||
   bh_ctrl64(s,start+128,n,allow_ws)==1 || bh_ctrl64(s,start+192,n,allow_ws)==1 ||
   bh_ctrl64(s,start+256,n,allow_ws)==1 || bh_ctrl64(s,start+320,n,allow_ws)==1 ||
   bh_ctrl64(s,start+384,n,allow_ws)==1 || bh_ctrl64(s,start+448,n,allow_ws)==1) ? 1 : 0;

fn bh_dd_at(s:int, i:int, n:int) -> int =
  (i + 1 >= n) ? 0 :
  ((buf_byte(s,i)==46 && buf_byte(s,i+1)==46 &&
    (i==0 || buf_byte(s,i-1)==47) &&
    (i+2>=n || buf_byte(s,i+2)==47)) ? 1 : 0);

fn bh_dd8(s:int, i:int, n:int) -> int =
  (bh_dd_at(s,i,n)==1 || bh_dd_at(s,i+1,n)==1 || bh_dd_at(s,i+2,n)==1 || bh_dd_at(s,i+3,n)==1 ||
   bh_dd_at(s,i+4,n)==1 || bh_dd_at(s,i+5,n)==1 || bh_dd_at(s,i+6,n)==1 || bh_dd_at(s,i+7,n)==1) ? 1 : 0;

fn bh_dd64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((bh_dd8(s,i,n)==1 || bh_dd8(s,i+8,n)==1 || bh_dd8(s,i+16,n)==1 || bh_dd8(s,i+24,n)==1 ||
    bh_dd8(s,i+32,n)==1 || bh_dd8(s,i+40,n)==1 || bh_dd8(s,i+48,n)==1 || bh_dd8(s,i+56,n)==1) ? 1 : 0);

fn bh_has_dotdot_rec(s:int, start:int, n:int) -> int =
  (bh_dd64(s,start,n)==1 || bh_dd64(s,start+64,n)==1 || bh_dd64(s,start+128,n)==1 || bh_dd64(s,start+192,n)==1 ||
   bh_dd64(s,start+256,n)==1 || bh_dd64(s,start+320,n)==1 || bh_dd64(s,start+384,n)==1 || bh_dd64(s,start+448,n)==1) ? 1 : 0;

fn bh_dig_step(s:int, i:int, acc:int) -> int =
  (acc < 0) ? (0 - 1) :
  let c = buf_byte(s, i) in
  (c == 0) ? acc :
  ((c < 48 || c > 57) ? (0 - 1) :
   let v = (acc * 10) + (c - 48) in
   ((v > 4294967295) ? (0 - 1) : v));

fn bh_parse_u32(s:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0) ? (0 - 1) :
  let n = bh_len(s) in
  (n > 10) ? (0 - 1) :
  let a0 = bh_dig_step(s, 0, 0) in
  let a1 = (n > 1) ? bh_dig_step(s, 1, a0) : a0 in
  let a2 = (n > 2) ? bh_dig_step(s, 2, a1) : a1 in
  let a3 = (n > 3) ? bh_dig_step(s, 3, a2) : a2 in
  let a4 = (n > 4) ? bh_dig_step(s, 4, a3) : a3 in
  let a5 = (n > 5) ? bh_dig_step(s, 5, a4) : a4 in
  let a6 = (n > 6) ? bh_dig_step(s, 6, a5) : a5 in
  let a7 = (n > 7) ? bh_dig_step(s, 7, a6) : a6 in
  let a8 = (n > 8) ? bh_dig_step(s, 8, a7) : a7 in
  (n > 9) ? bh_dig_step(s, 9, a8) : a8;

// Exact byte-match helpers for the 11 apps
fn eq_adaptive(s:int) -> int =
  (buf_byte(s,0)==97 && buf_byte(s,1)==100 && buf_byte(s,2)==97 && buf_byte(s,3)==112 &&
   buf_byte(s,4)==116 && buf_byte(s,5)==105 && buf_byte(s,6)==118 && buf_byte(s,7)==101 && buf_byte(s,8)==0) ? 1 : 0;

fn eq_affine(s:int) -> int =
  (buf_byte(s,0)==97 && buf_byte(s,1)==102 && buf_byte(s,2)==102 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==110 && buf_byte(s,5)==101 && buf_byte(s,6)==0) ? 1 : 0;

fn eq_compound(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==111 && buf_byte(s,2)==109 && buf_byte(s,3)==112 &&
   buf_byte(s,4)==111 && buf_byte(s,5)==117 && buf_byte(s,6)==110 && buf_byte(s,7)==100 && buf_byte(s,8)==0) ? 1 : 0;

fn eq_curve(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==117 && buf_byte(s,2)==114 && buf_byte(s,3)==118 &&
   buf_byte(s,4)==101 && buf_byte(s,5)==0) ? 1 : 0;

fn eq_designed_ledger(s:int) -> int =
  (buf_byte(s,0)==100 && buf_byte(s,1)==101 && buf_byte(s,2)==115 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==103 && buf_byte(s,5)==110 && buf_byte(s,6)==101 && buf_byte(s,7)==100 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==108 && buf_byte(s,10)==101 && buf_byte(s,11)==100 &&
   buf_byte(s,12)==103 && buf_byte(s,13)==101 && buf_byte(s,14)==114 && buf_byte(s,15)==0) ? 1 : 0;

fn eq_flow(s:int) -> int =
  (buf_byte(s,0)==102 && buf_byte(s,1)==108 && buf_byte(s,2)==111 && buf_byte(s,3)==119 && buf_byte(s,4)==0) ? 1 : 0;

fn eq_ledger(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==101 && buf_byte(s,2)==100 && buf_byte(s,3)==103 &&
   buf_byte(s,4)==101 && buf_byte(s,5)==114 && buf_byte(s,6)==0) ? 1 : 0;

fn eq_material(s:int) -> int =
  (buf_byte(s,0)==109 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==101 &&
   buf_byte(s,4)==114 && buf_byte(s,5)==105 && buf_byte(s,6)==97 && buf_byte(s,7)==108 && buf_byte(s,8)==0) ? 1 : 0;

fn eq_raster(s:int) -> int =
  (buf_byte(s,0)==114 && buf_byte(s,1)==97 && buf_byte(s,2)==115 && buf_byte(s,3)==116 &&
   buf_byte(s,4)==101 && buf_byte(s,5)==114 && buf_byte(s,6)==0) ? 1 : 0;

fn eq_synthesis(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==121 && buf_byte(s,2)==110 && buf_byte(s,3)==116 &&
   buf_byte(s,4)==104 && buf_byte(s,5)==101 && buf_byte(s,6)==115 && buf_byte(s,7)==105 &&
   buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;

fn eq_vector(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==101 && buf_byte(s,2)==99 && buf_byte(s,3)==116 &&
   buf_byte(s,4)==111 && buf_byte(s,5)==114 && buf_byte(s,6)==0) ? 1 : 0;

fn bh_val_app(s:int) -> int =
  (s == 0) ? (0 - 1) :
  ((eq_adaptive(s)==1 || eq_affine(s)==1 || eq_compound(s)==1 || eq_curve(s)==1 ||
    eq_designed_ledger(s)==1 || eq_flow(s)==1 || eq_ledger(s)==1 || eq_material(s)==1 ||
    eq_raster(s)==1 || eq_synthesis(s)==1 || eq_vector(s)==1) ? 0 : (0 - 1));

// Exact byte-match helpers for the 6 allowed CDP methods
fn eq_cdp_nav(s:int) -> int =
  (buf_byte(s,0)==80 && buf_byte(s,1)==97 && buf_byte(s,2)==103 && buf_byte(s,3)==101 &&
   buf_byte(s,4)==46 && buf_byte(s,5)==110 && buf_byte(s,6)==97 && buf_byte(s,7)==118 &&
   buf_byte(s,8)==105 && buf_byte(s,9)==103 && buf_byte(s,10)==97 && buf_byte(s,11)==116 &&
   buf_byte(s,12)==101 && buf_byte(s,13)==0) ? 1 : 0;

fn eq_cdp_shot(s:int) -> int =
  (buf_byte(s,0)==80 && buf_byte(s,1)==97 && buf_byte(s,2)==103 && buf_byte(s,3)==101 &&
   buf_byte(s,4)==46 && buf_byte(s,5)==99 && buf_byte(s,6)==97 && buf_byte(s,7)==112 &&
   buf_byte(s,8)==116 && buf_byte(s,9)==117 && buf_byte(s,10)==114 && buf_byte(s,11)==101 &&
   buf_byte(s,12)==83 && buf_byte(s,13)==99 && buf_byte(s,14)==114 && buf_byte(s,15)==101 &&
   buf_byte(s,16)==101 && buf_byte(s,17)==110 && buf_byte(s,18)==115 && buf_byte(s,19)==104 &&
   buf_byte(s,20)==111 && buf_byte(s,21)==116 && buf_byte(s,22)==0) ? 1 : 0;

fn eq_cdp_dmo(s:int) -> int =
  (buf_byte(s,0)==69 && buf_byte(s,1)==109 && buf_byte(s,2)==117 && buf_byte(s,3)==108 &&
   buf_byte(s,4)==97 && buf_byte(s,5)==116 && buf_byte(s,6)==105 && buf_byte(s,7)==111 &&
   buf_byte(s,8)==110 && buf_byte(s,9)==46 && buf_byte(s,10)==115 && buf_byte(s,11)==101 &&
   buf_byte(s,12)==116 && buf_byte(s,13)==68 && buf_byte(s,14)==101 && buf_byte(s,15)==118 &&
   buf_byte(s,16)==105 && buf_byte(s,17)==99 && buf_byte(s,18)==101 && buf_byte(s,19)==77 &&
   buf_byte(s,20)==101 && buf_byte(s,21)==116 && buf_byte(s,22)==114 && buf_byte(s,23)==105 &&
   buf_byte(s,24)==99 && buf_byte(s,25)==115 && buf_byte(s,26)==79 && buf_byte(s,27)==118 &&
   buf_byte(s,28)==101 && buf_byte(s,29)==114 && buf_byte(s,30)==114 && buf_byte(s,31)==105 &&
   buf_byte(s,32)==100 && buf_byte(s,33)==101 && buf_byte(s,34)==0) ? 1 : 0;

fn eq_cdp_media(s:int) -> int =
  (buf_byte(s,0)==69 && buf_byte(s,1)==109 && buf_byte(s,2)==117 && buf_byte(s,3)==108 &&
   buf_byte(s,4)==97 && buf_byte(s,5)==116 && buf_byte(s,6)==105 && buf_byte(s,7)==111 &&
   buf_byte(s,8)==110 && buf_byte(s,9)==46 && buf_byte(s,10)==115 && buf_byte(s,11)==101 &&
   buf_byte(s,12)==116 && buf_byte(s,13)==69 && buf_byte(s,14)==109 && buf_byte(s,15)==117 &&
   buf_byte(s,16)==108 && buf_byte(s,17)==97 && buf_byte(s,18)==116 && buf_byte(s,19)==101 &&
   buf_byte(s,20)==100 && buf_byte(s,21)==77 && buf_byte(s,22)==101 && buf_byte(s,23)==100 &&
   buf_byte(s,24)==105 && buf_byte(s,25)==97 && buf_byte(s,26)==0) ? 1 : 0;

fn eq_cdp_eval(s:int) -> int =
  (buf_byte(s,0)==82 && buf_byte(s,1)==117 && buf_byte(s,2)==110 && buf_byte(s,3)==116 &&
   buf_byte(s,4)==105 && buf_byte(s,5)==109 && buf_byte(s,6)==101 && buf_byte(s,7)==46 &&
   buf_byte(s,8)==101 && buf_byte(s,9)==118 && buf_byte(s,10)==97 && buf_byte(s,11)==108 &&
   buf_byte(s,12)==117 && buf_byte(s,13)==97 && buf_byte(s,14)==116 && buf_byte(s,15)==101 &&
   buf_byte(s,16)==0) ? 1 : 0;

fn eq_cdp_close(s:int) -> int =
  (buf_byte(s,0)==66 && buf_byte(s,1)==114 && buf_byte(s,2)==111 && buf_byte(s,3)==119 &&
   buf_byte(s,4)==115 && buf_byte(s,5)==101 && buf_byte(s,6)==114 && buf_byte(s,7)==46 &&
   buf_byte(s,8)==99 && buf_byte(s,9)==108 && buf_byte(s,10)==111 && buf_byte(s,11)==115 &&
   buf_byte(s,12)==101 && buf_byte(s,13)==0) ? 1 : 0;

fn bh_val_cdp(s:int) -> int =
  (s == 0) ? (0 - 1) :
  ((eq_cdp_nav(s)==1 || eq_cdp_shot(s)==1 || eq_cdp_dmo(s)==1 ||
    eq_cdp_media(s)==1 || eq_cdp_eval(s)==1 || eq_cdp_close(s)==1) ? 0 : (0 - 1));

// Origin validation: http://127.0.0.1:<1..65535>[/]
fn starts_loopback_http(s:int) -> int =
  (buf_byte(s,0)==104 && buf_byte(s,1)==116 && buf_byte(s,2)==116 && buf_byte(s,3)==112 &&
   buf_byte(s,4)==58 && buf_byte(s,5)==47 && buf_byte(s,6)==47 && buf_byte(s,7)==49 &&
   buf_byte(s,8)==50 && buf_byte(s,9)==55 && buf_byte(s,10)==46 && buf_byte(s,11)==48 &&
   buf_byte(s,12)==46 && buf_byte(s,13)==48 && buf_byte(s,14)==46 && buf_byte(s,15)==49 &&
   buf_byte(s,16)==58) ? 1 : 0;

fn bh_port_step(s:int, i:int, acc:int) -> int =
  (acc < 0) ? (0 - 1) :
  let c = buf_byte(s, i) in
  (c >= 48 && c <= 57) ?
    (let v = (acc * 10) + (c - 48) in (v > 65535) ? (0 - 1) : v) :
  acc;

fn bh_port_len8(s:int, i:int) -> int =
  let c0 = buf_byte(s,i) in (c0 < 48 || c0 > 57) ? 0 :
  let c1 = buf_byte(s,i+1) in (c1 < 48 || c1 > 57) ? 1 :
  let c2 = buf_byte(s,i+2) in (c2 < 48 || c2 > 57) ? 2 :
  let c3 = buf_byte(s,i+3) in (c3 < 48 || c3 > 57) ? 3 :
  let c4 = buf_byte(s,i+4) in (c4 < 48 || c4 > 57) ? 4 :
  let c5 = buf_byte(s,i+5) in (c5 < 48 || c5 > 57) ? 5 : 6;

fn bh_origin_port_rec(s:int, i:int, acc:int, digits:int) -> int =
  let d = bh_port_len8(s, i) in
  (d == 0 || d > 5) ? (0 - 1) :
  let p0 = bh_port_step(s, i, 0) in
  let p1 = (d > 1) ? bh_port_step(s, i+1, p0) : p0 in
  let p2 = (d > 2) ? bh_port_step(s, i+2, p1) : p1 in
  let p3 = (d > 3) ? bh_port_step(s, i+3, p2) : p2 in
  let p4 = (d > 4) ? bh_port_step(s, i+4, p3) : p3 in
  (p4 <= 0 || p4 > 65535) ? (0 - 1) :
  let endc = buf_byte(s, i + d) in
  ((endc == 0) ? 0 :
   ((endc == 47 && buf_byte(s, i + d + 1) == 0) ? 0 : (0 - 1)));

fn bh_val_origin(s:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0 || bh_has_ctrl_rec(s, 0, 0) == 1) ? (0 - 1) :
  ((starts_loopback_http(s) != 1) ? (0 - 1) :
   bh_origin_port_rec(s, 17, 0, 0));

// Selector validation (reject bad chars, "javascript:", "data:", "<script")
fn sel_at_js(s:int, i:int) -> int =
  (buf_byte(s,i)==106 && buf_byte(s,i+1)==97 && buf_byte(s,i+2)==118 && buf_byte(s,i+3)==97 &&
   buf_byte(s,i+4)==115 && buf_byte(s,i+5)==99 && buf_byte(s,i+6)==114 && buf_byte(s,i+7)==105 &&
   buf_byte(s,i+8)==112 && buf_byte(s,i+9)==116 && buf_byte(s,i+10)==58) ? 1 : 0;

fn sel_at_data(s:int, i:int) -> int =
  (buf_byte(s,i)==100 && buf_byte(s,i+1)==97 && buf_byte(s,i+2)==116 && buf_byte(s,i+3)==97 &&
   buf_byte(s,i+4)==58) ? 1 : 0;

fn sel_at_script(s:int, i:int) -> int =
  (buf_byte(s,i)==60 && buf_byte(s,i+1)==115 && buf_byte(s,i+2)==99 && buf_byte(s,i+3)==114 &&
   buf_byte(s,i+4)==105 && buf_byte(s,i+5)==112 && buf_byte(s,i+6)==116) ? 1 : 0;

fn bh_sel_at(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  let c = buf_byte(s, i) in
  ((c == 59 || c == 96 || c == 36 || c == 60 || c == 92) ? 1 :
   ((i + 11 <= n && sel_at_js(s, i) == 1) ? 1 :
    ((i + 5 <= n && sel_at_data(s, i) == 1) ? 1 :
     ((i + 7 <= n && sel_at_script(s, i) == 1) ? 1 : 0))));

fn bh_sel8(s:int, i:int, n:int) -> int =
  (bh_sel_at(s,i,n)==1 || bh_sel_at(s,i+1,n)==1 || bh_sel_at(s,i+2,n)==1 || bh_sel_at(s,i+3,n)==1 ||
   bh_sel_at(s,i+4,n)==1 || bh_sel_at(s,i+5,n)==1 || bh_sel_at(s,i+6,n)==1 || bh_sel_at(s,i+7,n)==1) ? 1 : 0;

fn bh_sel64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((bh_sel8(s,i,n)==1 || bh_sel8(s,i+8,n)==1 || bh_sel8(s,i+16,n)==1 || bh_sel8(s,i+24,n)==1 ||
    bh_sel8(s,i+32,n)==1 || bh_sel8(s,i+40,n)==1 || bh_sel8(s,i+48,n)==1 || bh_sel8(s,i+56,n)==1) ? 1 : 0);

fn bh_sel_scan_rec(s:int, start:int, n:int) -> int =
  (bh_sel64(s,start,n)==1 || bh_sel64(s,start+64,n)==1 ||
   bh_sel64(s,start+128,n)==1 || bh_sel64(s,start+192,n)==1) ? 1 : 0;

fn bh_val_selector(s:int) -> int =
  let n = bh_len(s) in
  (n == 0 || n >= 256 || bh_has_ctrl_rec(s, 0, 1) == 1) ? (0 - 1) :
  ((bh_sel_scan_rec(s, 0, n) == 1) ? (0 - 1) : 0);

// Media emulation validation
fn eq_pcs(s:int) -> int =
  (buf_byte(s,0)==112 && buf_byte(s,1)==114 && buf_byte(s,2)==101 && buf_byte(s,3)==102 &&
   buf_byte(s,4)==101 && buf_byte(s,5)==114 && buf_byte(s,6)==115 && buf_byte(s,7)==45 &&
   buf_byte(s,8)==99 && buf_byte(s,9)==111 && buf_byte(s,10)==108 && buf_byte(s,11)==111 &&
   buf_byte(s,12)==114 && buf_byte(s,13)==45 && buf_byte(s,14)==115 && buf_byte(s,15)==99 &&
   buf_byte(s,16)==104 && buf_byte(s,17)==101 && buf_byte(s,18)==109 && buf_byte(s,19)==101 &&
   buf_byte(s,20)==0) ? 1 : 0;

fn eq_prm(s:int) -> int =
  (buf_byte(s,0)==112 && buf_byte(s,1)==114 && buf_byte(s,2)==101 && buf_byte(s,3)==102 &&
   buf_byte(s,4)==101 && buf_byte(s,5)==114 && buf_byte(s,6)==115 && buf_byte(s,7)==45 &&
   buf_byte(s,8)==114 && buf_byte(s,9)==101 && buf_byte(s,10)==100 && buf_byte(s,11)==117 &&
   buf_byte(s,12)==99 && buf_byte(s,13)==101 && buf_byte(s,14)==100 && buf_byte(s,15)==45 &&
   buf_byte(s,16)==109 && buf_byte(s,17)==111 && buf_byte(s,18)==116 && buf_byte(s,19)==105 &&
   buf_byte(s,20)==111 && buf_byte(s,21)==110 && buf_byte(s,22)==0) ? 1 : 0;

fn eq_dark(s:int) -> int =
  (buf_byte(s,0)==100 && buf_byte(s,1)==97 && buf_byte(s,2)==114 && buf_byte(s,3)==107 && buf_byte(s,4)==0) ? 1 : 0;

fn eq_light(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==105 && buf_byte(s,2)==103 && buf_byte(s,3)==104 && buf_byte(s,4)==116 && buf_byte(s,5)==0) ? 1 : 0;

fn eq_reduce(s:int) -> int =
  (buf_byte(s,0)==114 && buf_byte(s,1)==101 && buf_byte(s,2)==100 && buf_byte(s,3)==117 && buf_byte(s,4)==99 && buf_byte(s,5)==101 && buf_byte(s,6)==0) ? 1 : 0;

fn eq_nopref(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==111 && buf_byte(s,2)==45 && buf_byte(s,3)==112 &&
   buf_byte(s,4)==114 && buf_byte(s,5)==101 && buf_byte(s,6)==102 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==114 && buf_byte(s,9)==101 && buf_byte(s,10)==110 && buf_byte(s,11)==99 &&
   buf_byte(s,12)==101 && buf_byte(s,13)==0) ? 1 : 0;

fn bh_val_media(name:int, val:int) -> int =
  (name == 0 || val == 0) ? (0 - 1) :
  ((eq_pcs(name) == 1) ? ((eq_dark(val) == 1 || eq_light(val) == 1) ? 0 : (0 - 1)) :
   ((eq_prm(name) == 1) ? ((eq_reduce(val) == 1 || eq_nopref(val) == 1) ? 0 : (0 - 1)) :
    (0 - 1)));

fn bh_val_viewport(w:int, h:int, dpr:int) -> int =
  (w < 100 || w > 7680 || h < 100 || h > 4320 || dpr < 1 || dpr > 4) ? (0 - 1) : 0;

fn bh_pbc_at(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  let c = buf_byte(s, i) in
  ((c == 59 || c == 124 || c == 38 || c == 36 || c == 96) ? 1 : 0);

fn bh_pbc8(s:int, i:int, n:int) -> int =
  (bh_pbc_at(s,i,n)==1 || bh_pbc_at(s,i+1,n)==1 || bh_pbc_at(s,i+2,n)==1 || bh_pbc_at(s,i+3,n)==1 ||
   bh_pbc_at(s,i+4,n)==1 || bh_pbc_at(s,i+5,n)==1 || bh_pbc_at(s,i+6,n)==1 || bh_pbc_at(s,i+7,n)==1) ? 1 : 0;

fn bh_pbc64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((bh_pbc8(s,i,n)==1 || bh_pbc8(s,i+8,n)==1 || bh_pbc8(s,i+16,n)==1 || bh_pbc8(s,i+24,n)==1 ||
    bh_pbc8(s,i+32,n)==1 || bh_pbc8(s,i+40,n)==1 || bh_pbc8(s,i+48,n)==1 || bh_pbc8(s,i+56,n)==1) ? 1 : 0);

fn bh_path_badchar_rec(s:int, start:int, n:int) -> int =
  (bh_pbc64(s,start,n)==1 || bh_pbc64(s,start+64,n)==1 || bh_pbc64(s,start+128,n)==1 || bh_pbc64(s,start+192,n)==1 ||
   bh_pbc64(s,start+256,n)==1 || bh_pbc64(s,start+320,n)==1 || bh_pbc64(s,start+384,n)==1 || bh_pbc64(s,start+448,n)==1) ? 1 : 0;

fn bh_val_safe_path(p:int) -> int =
  let n = bh_len(p) in
  (n == 0 || n >= 512 || buf_byte(p, 0) == 45 || bh_has_ctrl_rec(p, 0, 0) == 1 || bh_has_dotdot_rec(p, 0, n) == 1) ? (0 - 1) :
  ((bh_path_badchar_rec(p, 0, n) == 1) ? (0 - 1) : 0);

// Separate syscall helpers around openat / close (O_RDONLY | O_DIRECTORY | O_NOFOLLOW = 196608)
effect(openat)
fn bh_open_dir_nofollow(dir:int) -> int =
  sys_openat(0 - 100, dir, 196608, 0);

effect(close)
fn bh_close_fd(fd:int) -> int =
  sys_close(fd);

effect(openat)
fn bh_open_nofollow(dir:int) -> int =
  sys_openat(0 - 100, dir, 131072, 0);

effect(openat, close)
fn bh_check_profile_dir(dir:int) -> int =
  (bh_val_safe_path(dir) != 0) ? 3 :
  let dfd = bh_open_dir_nofollow(dir) in
  (dfd == (0 - 40)) ? 4 :
  (dfd == (0 - 20)) ?
    (let sfd = bh_open_nofollow(dir) in
     (sfd == (0 - 40)) ? 4 :
     (sfd < 0) ? 3 :
     let cl2 = bh_close_fd(sfd) in (cl2 == 0) ? 3 : 3) :
  (dfd < 0) ? 8 :
  let cl = bh_close_fd(dfd) in
  (cl == 0) ? 0 : 8;

// CLI command name matchers
fn eq_cmd_selftest(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==101 && buf_byte(s,2)==108 && buf_byte(s,3)==102 &&
   buf_byte(s,4)==116 && buf_byte(s,5)==101 && buf_byte(s,6)==115 && buf_byte(s,7)==116 && buf_byte(s,8)==0) ? 1 : 0;

fn eq_cmd_list_apps(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==105 && buf_byte(s,2)==115 && buf_byte(s,3)==116 &&
   buf_byte(s,4)==45 && buf_byte(s,5)==97 && buf_byte(s,6)==112 && buf_byte(s,7)==112 && buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;

fn eq_cmd_constants(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==111 && buf_byte(s,2)==110 && buf_byte(s,3)==115 &&
   buf_byte(s,4)==116 && buf_byte(s,5)==97 && buf_byte(s,6)==110 && buf_byte(s,7)==116 && buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;

fn eq_cmd_val_app(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==97 && buf_byte(s,10)==112 && buf_byte(s,11)==112 && buf_byte(s,12)==0) ? 1 : 0;

fn eq_cmd_val_cdp(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==99 && buf_byte(s,10)==100 && buf_byte(s,11)==112 &&
   buf_byte(s,12)==45 && buf_byte(s,13)==109 && buf_byte(s,14)==101 && buf_byte(s,15)==116 &&
   buf_byte(s,16)==104 && buf_byte(s,17)==111 && buf_byte(s,18)==100 && buf_byte(s,19)==0) ? 1 : 0;

fn eq_cmd_val_origin(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==111 && buf_byte(s,10)==114 && buf_byte(s,11)==105 &&
   buf_byte(s,12)==103 && buf_byte(s,13)==105 && buf_byte(s,14)==110 && buf_byte(s,15)==0) ? 1 : 0;

fn eq_cmd_val_sel(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==115 && buf_byte(s,10)==101 && buf_byte(s,11)==108 &&
   buf_byte(s,12)==101 && buf_byte(s,13)==99 && buf_byte(s,14)==116 && buf_byte(s,15)==111 &&
   buf_byte(s,16)==114 && buf_byte(s,17)==0) ? 1 : 0;

fn eq_cmd_val_media(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==109 && buf_byte(s,10)==101 && buf_byte(s,11)==100 &&
   buf_byte(s,12)==105 && buf_byte(s,13)==97 && buf_byte(s,14)==0) ? 1 : 0;

fn eq_cmd_val_vp(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 &&
   buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 &&
   buf_byte(s,8)==45 && buf_byte(s,9)==118 && buf_byte(s,10)==105 && buf_byte(s,11)==101 &&
   buf_byte(s,12)==119 && buf_byte(s,13)==112 && buf_byte(s,14)==111 && buf_byte(s,15)==114 &&
   buf_byte(s,16)==116 && buf_byte(s,17)==0) ? 1 : 0;

fn eq_cmd_chk_dir(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==104 && buf_byte(s,2)==101 && buf_byte(s,3)==99 &&
   buf_byte(s,4)==107 && buf_byte(s,5)==45 && buf_byte(s,6)==112 && buf_byte(s,7)==114 &&
   buf_byte(s,8)==111 && buf_byte(s,9)==102 && buf_byte(s,10)==105 && buf_byte(s,11)==108 &&
   buf_byte(s,12)==101 && buf_byte(s,13)==45 && buf_byte(s,14)==100 && buf_byte(s,15)==105 &&
   buf_byte(s,16)==114 && buf_byte(s,17)==0) ? 1 : 0;

// In-memory selftest runner (verifies all 33 checks against real bh_val_* functions)
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v) in (rc >= 0) ? b : b;

fn st_w_str(b:int, i:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let b1 = wr_b(b, i, v0) in
  let b2 = wr_b(b1, i+1, v1) in
  let b3 = wr_b(b2, i+2, v2) in
  let b4 = wr_b(b3, i+3, v3) in
  let b5 = wr_b(b4, i+4, v4) in
  let b6 = wr_b(b5, i+5, v5) in
  let b7 = wr_b(b6, i+6, v6) in
  wr_b(b7, i+7, v7);

fn st_chk_apps(b:int) -> int =
  let r1 = (bh_val_app(wr_b(st_w_str(b,0,97,100,97,112,116,105,118,101),8,0)) == 0) ? 1 : 0 in
  let r2 = (bh_val_app(st_w_str(b,0,97,102,102,105,110,101,0,0)) == 0) ? 1 : 0 in
  let r3 = (bh_val_app(wr_b(st_w_str(b,0,99,111,109,112,111,117,110,100),8,0)) == 0) ? 1 : 0 in
  let r4 = (bh_val_app(st_w_str(b,0,99,117,114,118,101,0,0,0)) == 0) ? 1 : 0 in
  let d1 = st_w_str(b,0,100,101,115,105,103,110,101,100) in
  let r5 = (bh_val_app(st_w_str(d1,8,45,108,101,100,103,101,114,0)) == 0) ? 1 : 0 in
  let r6 = (bh_val_app(st_w_str(b,0,102,108,111,119,0,0,0,0)) == 0) ? 1 : 0 in
  let r7 = (bh_val_app(st_w_str(b,0,108,101,100,103,101,114,0,0)) == 1 - 1) ? 1 : 0 in
  let r8 = (bh_val_app(wr_b(st_w_str(b,0,109,97,116,101,114,105,97,108),8,0)) == 0) ? 1 : 0 in
  let r9 = (bh_val_app(st_w_str(b,0,114,97,115,116,101,114,0,0)) == 0) ? 1 : 0 in
  let s1 = st_w_str(b,0,115,121,110,116,104,101,115,105) in
  let r10 = (bh_val_app(wr_b(wr_b(s1,8,115),9,0)) == 0) ? 1 : 0 in
  let r11 = (bh_val_app(st_w_str(b,0,118,101,99,116,111,114,0,0)) == 0) ? 1 : 0 in
  let r12 = (bh_val_app(st_w_str(b,0,120,120,120,0,0,0,0,0)) != 0) ? 1 : 0 in
  r1+r2+r3+r4+r5+r6+r7+r8+r9+r10+r11+r12;

fn st_chk_cdp(b:int) -> int =
  let c1 = st_w_str(b,0,80,97,103,101,46,110,97,118) in
  let r1 = (bh_val_cdp(st_w_str(c1,8,105,103,97,116,101,0,0,0)) == 0) ? 1 : 0 in
  let c2 = st_w_str(b,0,80,97,103,101,46,99,97,112) in
  let c2b = st_w_str(c2,8,116,117,114,101,83,99,114,101) in
  let r2 = (bh_val_cdp(st_w_str(c2b,16,101,110,115,104,111,116,0,0)) == 0) ? 1 : 0 in
  let c3 = st_w_str(b,0,69,109,117,108,97,116,105,111) in
  let c3b = st_w_str(c3,8,110,46,115,101,116,68,101,118) in
  let c3c = st_w_str(c3b,16,105,99,101,77,101,116,114,105) in
  let c3d = st_w_str(c3c,24,99,115,79,118,101,114,114,105) in
  let r3 = (bh_val_cdp(st_w_str(c3d,32,100,101,0,0,0,0,0,0)) == 0) ? 1 : 0 in
  let c4 = st_w_str(b,0,69,109,117,108,97,116,105,111) in
  let c4b = st_w_str(c4,8,110,46,115,101,116,69,109,117) in
  let c4c = st_w_str(c4b,16,108,97,116,101,100,77,101,100) in
  let r4 = (bh_val_cdp(st_w_str(c4c,24,105,97,0,0,0,0,0,0)) == 0) ? 1 : 0 in
  let c5 = st_w_str(b,0,82,117,110,116,105,109,101,46) in
  let c5b = st_w_str(c5,8,101,118,97,108,117,97,116,101) in
  let r5 = (bh_val_cdp(wr_b(c5b,16,0)) == 0) ? 1 : 0 in
  let r6 = (bh_val_cdp(st_w_str(b,0,84,97,114,103,101,116,0,0)) != 0) ? 1 : 0 in
  r1+r2+r3+r4+r5+r6;

fn st_chk_orig_sel_med_vp(b:int) -> int =
  // Origin: "http://127.0.0.1:8080"
  let o1 = st_w_str(b,0,104,116,116,112,58,47,47,49) in
  let o2 = st_w_str(o1,8,50,55,46,48,46,48,46,49) in
  let o3 = st_w_str(o2,16,58,56,48,56,48,0,0,0) in
  let r1 = (bh_val_origin(o3) == 0) ? 1 : 0 in
  let r2 = (bh_val_origin(st_w_str(o2,16,58,52,51,50,49,48,47,0)) == 0) ? 1 : 0 in
  let r3 = (bh_val_origin(st_w_str(o1,8,48,46,48,46,48,58,56,48)) != 0) ? 1 : 0 in
  let r4 = (bh_val_origin(wr_b(o3,4,115)) != 0) ? 1 : 0 in
  let r5 = (bh_val_origin(st_w_str(o2,16,58,48,0,0,0,0,0,0)) != 0) ? 1 : 0 in
  let r6 = (bh_val_origin(st_w_str(o2,16,58,56,48,56,48,47,101,0)) != 0) ? 1 : 0 in
  // Selectors
  let r7 = (bh_val_selector(st_w_str(b,0,115,112,97,110,0,0,0,0)) == 0) ? 1 : 0 in
  let r8 = (bh_val_selector(st_w_str(b,0,99,97,110,118,97,115,0,0)) == 0) ? 1 : 0 in
  let s1 = st_w_str(b,0,106,97,118,97,115,99,114,105) in
  let r9 = (bh_val_selector(st_w_str(s1,8,112,116,58,49,0,0,0,0)) != 0) ? 1 : 0 in
  let r10 = (bh_val_selector(st_w_str(b,0,97,59,98,0,0,0,0,0)) != 0) ? 1 : 0 in
  // Media (use b+0 for name, b+64 for val)
  let m1 = st_w_str(b,0,112,114,101,102,101,114,115,45) in
  let m2 = st_w_str(m1,8,99,111,108,111,114,45,115,99) in
  let mn = st_w_str(m2,16,104,101,109,101,0,0,0,0) in
  let mv = st_w_str(b,64,100,97,114,107,0,0,0,0) in
  let r11 = (bh_val_media(mn, mv + 64) == 0) ? 1 : 0 in
  let mv2 = st_w_str(b,64,110,101,111,110,0,0,0,0) in
  let r12 = (bh_val_media(mn, mv2 + 64) != 0) ? 1 : 0 in
  let p2 = st_w_str(m1,8,114,101,100,117,99,101,100,45) in
  let pn = st_w_str(p2,16,109,111,116,105,111,110,0,0) in
  let pv = st_w_str(b,64,114,101,100,117,99,101,0,0) in
  let r13 = (bh_val_media(pn, pv + 64) == 0) ? 1 : 0 in
  // Viewport
  let r14 = (bh_val_viewport(1280, 720, 2) == 0) ? 1 : 0 in
  let r15 = (bh_val_viewport(50, 720, 1) != 0) ? 1 : 0 in
  r1+r2+r3+r4+r5+r6+r7+r8+r9+r10+r11+r12+r13+r14+r15;

effect(write)
fn bh_emit_ok() -> int =
  (sys_write(1, "OK\n", 3) == 3) ? 0 : 9;

effect(write)
fn bh_fail_usage() -> int =
  let a = sys_write(2, "FAIL ERR_USAGE\n", 15) in (a > 0) ? 2 : 2;

effect(write)
fn bh_fail_app() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_APP\n", 21) in (a > 0) ? 5 : 5;

effect(write)
fn bh_fail_cdp() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_CDP_METHOD\n", 28) in (a > 0) ? 5 : 5;

effect(write)
fn bh_fail_origin() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_ORIGIN\n", 24) in (a > 0) ? 6 : 6;

effect(write)
fn bh_fail_sel() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_SELECTOR\n", 26) in (a > 0) ? 7 : 7;

effect(write)
fn bh_fail_media() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_MEDIA\n", 23) in (a > 0) ? 5 : 5;

effect(write)
fn bh_fail_num() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_NUM\n", 21) in (a > 0) ? 2 : 2;

effect(write)
fn bh_fail_vp() -> int =
  let a = sys_write(2, "FAIL ERR_INVALID_VIEWPORT\n", 26) in (a > 0) ? 5 : 5;

effect(write)
fn bh_fail_dir(rc:int) -> int =
  let a = sys_write(2, "FAIL ERR_PROFILE_DIR\n", 21) in (a > 0) ? rc : rc;

effect(write)
fn bh_fail_unknown() -> int =
  let a = sys_write(2, "FAIL ERR_UNKNOWN_CMD\n", 21) in (a > 0) ? 2 : 2;

effect(write, mmap)
fn bh_emit_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  (b <= 0) ? 9 :
  let p = st_chk_apps(b) + st_chk_cdp(b) + st_chk_orig_sel_med_vp(b) in
  let ok = (p == 33) ? 1 : 0 in
  let a = (ok == 1) ? sys_write(1, "BROWSER_HOST_POLICY_SELFTEST=PASS checks=", 41) : sys_write(1, "BROWSER_HOST_POLICY_SELFTEST=FAIL checks=", 41) in
  let c = sys_write_i64(1, p) in
  let d = sys_write(1, "/33\n", 4) in
  (ok == 1 && a == 41 && c > 0 && d == 4) ? 0 : 9;

effect(write)
fn bh_emit_apps() -> int =
  (sys_write(1, "adaptive\naffine\ncompound\ncurve\ndesigned-ledger\nflow\nledger\nmaterial\nraster\nsynthesis\nvector\n", 92) == 92) ? 0 : 9;

effect(write)
fn bh_emit_constants() -> int =
  (sys_write(1, "NUM_APPS=11\nDEFAULT_WAIT_TIMEOUT_MS=12000\nDEFAULT_RETRY_DELAY_MS=50\nMAX_VP_W=7680\nMAX_VP_H=4320\n", 96) == 96) ? 0 : 9;

effect(openat, write, close, mmap)
fn bh_dispatch(ac:int, cmd:int) -> int =
  (eq_cmd_selftest(cmd) == 1) ? ((ac == 2) ? bh_emit_selftest() : bh_fail_usage()) :
  (eq_cmd_list_apps(cmd) == 1) ? ((ac == 2) ? bh_emit_apps() : bh_fail_usage()) :
  (eq_cmd_constants(cmd) == 1) ? ((ac == 2) ? bh_emit_constants() : bh_fail_usage()) :
  (eq_cmd_val_app(cmd) == 1) ? ((ac != 3) ? bh_fail_usage() : ((bh_val_app(cli_argv_ptr(2)) == 0) ? bh_emit_ok() : bh_fail_app())) :
  (eq_cmd_val_cdp(cmd) == 1) ? ((ac != 3) ? bh_fail_usage() : ((bh_val_cdp(cli_argv_ptr(2)) == 0) ? bh_emit_ok() : bh_fail_cdp())) :
  (eq_cmd_val_origin(cmd) == 1) ? ((ac != 3) ? bh_fail_usage() : ((bh_val_origin(cli_argv_ptr(2)) == 0) ? bh_emit_ok() : bh_fail_origin())) :
  (eq_cmd_val_sel(cmd) == 1) ? ((ac != 3) ? bh_fail_usage() : ((bh_val_selector(cli_argv_ptr(2)) == 0) ? bh_emit_ok() : bh_fail_sel())) :
  (eq_cmd_val_media(cmd) == 1) ? ((ac != 4) ? bh_fail_usage() : ((bh_val_media(cli_argv_ptr(2), cli_argv_ptr(3)) == 0) ? bh_emit_ok() : bh_fail_media())) :
  (eq_cmd_val_vp(cmd) == 1) ?
    ((ac != 5) ? bh_fail_usage() :
     let w = bh_parse_u32(cli_argv_ptr(2)) in
     let h = bh_parse_u32(cli_argv_ptr(3)) in
     let d = bh_parse_u32(cli_argv_ptr(4)) in
     ((w < 0 || h < 0 || d < 0) ? bh_fail_num() :
      ((bh_val_viewport(w, h, d) == 0) ? bh_emit_ok() : bh_fail_vp()))) :
  (eq_cmd_chk_dir(cmd) == 1) ?
    ((ac != 3) ? bh_fail_usage() :
     let rc = bh_check_profile_dir(cli_argv_ptr(2)) in
     ((rc == 0) ? bh_emit_ok() : bh_fail_dir(rc))) :
  bh_fail_unknown();

effect(openat, write, close, mmap, exit_group)
fn bh_main() -> int =
  let ac = cli_argc() in
  (ac < 2) ? sys_exit(bh_fail_usage()) :
  sys_exit(bh_dispatch(ac, cli_argv_ptr(1)));
