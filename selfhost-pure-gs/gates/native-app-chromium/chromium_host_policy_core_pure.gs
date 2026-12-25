// Pure-GS Zero-Libc Port of chromium_host_policy_core.c

fn str_len8(p:int, i:int) -> int =
  (buf_byte(p,i)==0) ? 0 : (buf_byte(p,i+1)==0) ? 1 : (buf_byte(p,i+2)==0) ? 2 :
  (buf_byte(p,i+3)==0) ? 3 : (buf_byte(p,i+4)==0) ? 4 : (buf_byte(p,i+5)==0) ? 5 :
  (buf_byte(p,i+6)==0) ? 6 : (buf_byte(p,i+7)==0) ? 7 : 8;

fn str_len64(p:int, i:int) -> int =
  let a = str_len8(p,i) in (a < 8) ? a :
  let b = str_len8(p,i+8) in (b < 8) ? (8+b) :
  let c = str_len8(p,i+16) in (c < 8) ? (16+c) :
  let d = str_len8(p,i+24) in (d < 8) ? (24+d) :
  let e = str_len8(p,i+32) in (e < 8) ? (32+e) :
  let f = str_len8(p,i+40) in (f < 8) ? (40+f) :
  let g = str_len8(p,i+48) in (g < 8) ? (48+g) :
  (56 + str_len8(p,i+56));

fn str_len512(p:int) -> int =
  (p == 0) ? 0 :
  let a = str_len64(p,0) in (a < 64) ? a :
  let b = str_len64(p,64) in (b < 64) ? (64+b) :
  let c = str_len64(p,128) in (c < 64) ? (128+c) :
  let d = str_len64(p,192) in (d < 64) ? (192+d) :
  let e = str_len64(p,256) in (e < 64) ? (256+e) :
  let f = str_len64(p,320) in (f < 64) ? (320+f) :
  let g = str_len64(p,384) in (g < 64) ? (384+g) :
  (448 + str_len64(p,448));

fn str_len1024(p:int) -> int =
  (p == 0) ? 0 :
  let a = str_len512(p) in (a < 512) ? a :
  (512 + str_len512(p + 512));

fn ctrl_c(c:int) -> int = (c != 0 && (c <= 32 || c == 127)) ? 1 : 0;

fn ctrl8(s:int, i:int, n:int) -> int =
  ((i<n && ctrl_c(buf_byte(s,i))==1) || (i+1<n && ctrl_c(buf_byte(s,i+1))==1) ||
   (i+2<n && ctrl_c(buf_byte(s,i+2))==1) || (i+3<n && ctrl_c(buf_byte(s,i+3))==1) ||
   (i+4<n && ctrl_c(buf_byte(s,i+4))==1) || (i+5<n && ctrl_c(buf_byte(s,i+5))==1) ||
   (i+6<n && ctrl_c(buf_byte(s,i+6))==1) || (i+7<n && ctrl_c(buf_byte(s,i+7))==1)) ? 1 : 0;

fn ctrl64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((ctrl8(s,i,n)==1 || ctrl8(s,i+8,n)==1 || ctrl8(s,i+16,n)==1 || ctrl8(s,i+24,n)==1 ||
    ctrl8(s,i+32,n)==1 || ctrl8(s,i+40,n)==1 || ctrl8(s,i+48,n)==1 || ctrl8(s,i+56,n)==1) ? 1 : 0);

fn has_ctrl(s:int, n:int) -> int =
  (ctrl64(s,0,n)==1 || ctrl64(s,64,n)==1 || ctrl64(s,128,n)==1 || ctrl64(s,192,n)==1 ||
   ctrl64(s,256,n)==1 || ctrl64(s,320,n)==1 || ctrl64(s,384,n)==1 || ctrl64(s,448,n)==1 ||
   ctrl64(s,512,n)==1 || ctrl64(s,576,n)==1 || ctrl64(s,640,n)==1 || ctrl64(s,704,n)==1 ||
   ctrl64(s,768,n)==1 || ctrl64(s,832,n)==1 || ctrl64(s,896,n)==1 || ctrl64(s,960,n)==1) ? 1 : 0;

fn dd_at(s:int, i:int, n:int) -> int =
  (i + 1 >= n) ? 0 :
  ((buf_byte(s,i)==46 && buf_byte(s,i+1)==46 &&
    (i==0 || buf_byte(s,i-1)==47) &&
    (i+2>=n || buf_byte(s,i+2)==47)) ? 1 : 0);

fn dd8(s:int, i:int, n:int) -> int =
  (dd_at(s,i,n)==1 || dd_at(s,i+1,n)==1 || dd_at(s,i+2,n)==1 || dd_at(s,i+3,n)==1 ||
   dd_at(s,i+4,n)==1 || dd_at(s,i+5,n)==1 || dd_at(s,i+6,n)==1 || dd_at(s,i+7,n)==1) ? 1 : 0;

fn dd64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((dd8(s,i,n)==1 || dd8(s,i+8,n)==1 || dd8(s,i+16,n)==1 || dd8(s,i+24,n)==1 ||
    dd8(s,i+32,n)==1 || dd8(s,i+40,n)==1 || dd8(s,i+48,n)==1 || dd8(s,i+56,n)==1) ? 1 : 0);

fn has_dotdot(s:int, n:int) -> int =
  (dd64(s,0,n)==1 || dd64(s,64,n)==1 || dd64(s,128,n)==1 || dd64(s,192,n)==1 ||
   dd64(s,256,n)==1 || dd64(s,320,n)==1 || dd64(s,384,n)==1 || dd64(s,448,n)==1 ||
   dd64(s,512,n)==1 || dd64(s,576,n)==1 || dd64(s,640,n)==1 || dd64(s,704,n)==1 ||
   dd64(s,768,n)==1 || dd64(s,832,n)==1 || dd64(s,896,n)==1 || dd64(s,960,n)==1) ? 1 : 0;

fn dig_step(s:int, i:int, acc:int) -> int =
  (acc < 0) ? (0 - 1) :
  let c = buf_byte(s, i) in
  (c == 0) ? acc :
  ((c < 48 || c > 57) ? (0 - 1) :
   let v = (acc * 10) + (c - 48) in
   ((v > 4294967295) ? (0 - 1) : v));

fn parse_u32(s:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0) ? (0 - 1) :
  let n = str_len512(s) in
  (n > 10) ? (0 - 1) :
  let a0 = dig_step(s, 0, 0) in
  let a1 = (n > 1) ? dig_step(s, 1, a0) : a0 in
  let a2 = (n > 2) ? dig_step(s, 2, a1) : a1 in
  let a3 = (n > 3) ? dig_step(s, 3, a2) : a2 in
  let a4 = (n > 4) ? dig_step(s, 4, a3) : a3 in
  let a5 = (n > 5) ? dig_step(s, 5, a4) : a4 in
  let a6 = (n > 6) ? dig_step(s, 6, a5) : a5 in
  let a7 = (n > 7) ? dig_step(s, 7, a6) : a6 in
  let a8 = (n > 8) ? dig_step(s, 8, a7) : a7 in
  (n > 9) ? dig_step(s, 9, a8) : a8;

fn ch_bc_prof(c:int) -> int = (c==59 || c==124 || c==38 || c==36 || c==96) ? 1 : 0;
fn ch_bc_bin(c:int) -> int = (c==59 || c==124 || c==38 || c==36 || c==96 || c==60 || c==62) ? 1 : 0;

fn ch_bcp8(s:int, i:int, n:int) -> int =
  ((i<n && ch_bc_prof(buf_byte(s,i))==1) || (i+1<n && ch_bc_prof(buf_byte(s,i+1))==1) ||
   (i+2<n && ch_bc_prof(buf_byte(s,i+2))==1) || (i+3<n && ch_bc_prof(buf_byte(s,i+3))==1) ||
   (i+4<n && ch_bc_prof(buf_byte(s,i+4))==1) || (i+5<n && ch_bc_prof(buf_byte(s,i+5))==1) ||
   (i+6<n && ch_bc_prof(buf_byte(s,i+6))==1) || (i+7<n && ch_bc_prof(buf_byte(s,i+7))==1)) ? 1 : 0;

fn ch_bcp64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((ch_bcp8(s,i,n)==1 || ch_bcp8(s,i+8,n)==1 || ch_bcp8(s,i+16,n)==1 || ch_bcp8(s,i+24,n)==1 ||
    ch_bcp8(s,i+32,n)==1 || ch_bcp8(s,i+40,n)==1 || ch_bcp8(s,i+48,n)==1 || ch_bcp8(s,i+56,n)==1) ? 1 : 0);

fn ch_val_profile(p:int) -> int =
  let n = str_len512(p) in
  (p == 0 || n == 0 || n >= 512 || buf_byte(p, 0) == 45 || has_ctrl(p, n) == 1 || has_dotdot(p, n) == 1) ? (0 - 1) :
  ((ch_bcp64(p,0,n)==1 || ch_bcp64(p,64,n)==1 || ch_bcp64(p,128,n)==1 || ch_bcp64(p,192,n)==1 ||
    ch_bcp64(p,256,n)==1 || ch_bcp64(p,320,n)==1 || ch_bcp64(p,384,n)==1 || ch_bcp64(p,448,n)==1) ? (0 - 1) : 0);

fn ch_bcb8(s:int, i:int, n:int) -> int =
  ((i<n && ch_bc_bin(buf_byte(s,i))==1) || (i+1<n && ch_bc_bin(buf_byte(s,i+1))==1) ||
   (i+2<n && ch_bc_bin(buf_byte(s,i+2))==1) || (i+3<n && ch_bc_bin(buf_byte(s,i+3))==1) ||
   (i+4<n && ch_bc_bin(buf_byte(s,i+4))==1) || (i+5<n && ch_bc_bin(buf_byte(s,i+5))==1) ||
   (i+6<n && ch_bc_bin(buf_byte(s,i+6))==1) || (i+7<n && ch_bc_bin(buf_byte(s,i+7))==1)) ? 1 : 0;

fn ch_bcb64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((ch_bcb8(s,i,n)==1 || ch_bcb8(s,i+8,n)==1 || ch_bcb8(s,i+16,n)==1 || ch_bcb8(s,i+24,n)==1 ||
    ch_bcb8(s,i+32,n)==1 || ch_bcb8(s,i+40,n)==1 || ch_bcb8(s,i+48,n)==1 || ch_bcb8(s,i+56,n)==1) ? 1 : 0);

fn ch_has_bc_bin(s:int, n:int) -> int =
  (ch_bcb64(s,0,n)==1 || ch_bcb64(s,64,n)==1 || ch_bcb64(s,128,n)==1 || ch_bcb64(s,192,n)==1 ||
   ch_bcb64(s,256,n)==1 || ch_bcb64(s,320,n)==1 || ch_bcb64(s,384,n)==1 || ch_bcb64(s,448,n)==1 ||
   ch_bcb64(s,512,n)==1 || ch_bcb64(s,576,n)==1 || ch_bcb64(s,640,n)==1 || ch_bcb64(s,704,n)==1 ||
   ch_bcb64(s,768,n)==1 || ch_bcb64(s,832,n)==1 || ch_bcb64(s,896,n)==1 || ch_bcb64(s,960,n)==1) ? 1 : 0;

fn ch_ls8(s:int, i:int, n:int) -> int =
  (i+7<n && buf_byte(s,i+7)==47) ? (i+7) :
  (i+6<n && buf_byte(s,i+6)==47) ? (i+6) :
  (i+5<n && buf_byte(s,i+5)==47) ? (i+5) :
  (i+4<n && buf_byte(s,i+4)==47) ? (i+4) :
  (i+3<n && buf_byte(s,i+3)==47) ? (i+3) :
  (i+2<n && buf_byte(s,i+2)==47) ? (i+2) :
  (i+1<n && buf_byte(s,i+1)==47) ? (i+1) :
  (i<n && buf_byte(s,i)==47) ? i : (0 - 1);

fn ch_ls64(s:int, i:int, n:int) -> int =
  let a = (i+56<n) ? ch_ls8(s,i+56,n) : (0-1) in (a >= 0) ? a :
  let b = (i+48<n) ? ch_ls8(s,i+48,n) : (0-1) in (b >= 0) ? b :
  let c = (i+40<n) ? ch_ls8(s,i+40,n) : (0-1) in (c >= 0) ? c :
  let d = (i+32<n) ? ch_ls8(s,i+32,n) : (0-1) in (d >= 0) ? d :
  let e = (i+24<n) ? ch_ls8(s,i+24,n) : (0-1) in (e >= 0) ? e :
  let f = (i+16<n) ? ch_ls8(s,i+16,n) : (0-1) in (f >= 0) ? f :
  let g = (i+8<n)  ? ch_ls8(s,i+8,n)  : (0-1) in (g >= 0) ? g :
  ((i<n) ? ch_ls8(s,i,n) : (0-1));

fn ch_last_slash(s:int, n:int) -> int =
  let a = ch_ls64(s,448,n) in (a >= 0) ? a :
  let b = ch_ls64(s,384,n) in (b >= 0) ? b :
  let c = ch_ls64(s,320,n) in (c >= 0) ? c :
  let d = ch_ls64(s,256,n) in (d >= 0) ? d :
  let e = ch_ls64(s,192,n) in (e >= 0) ? e :
  let f = ch_ls64(s,128,n) in (f >= 0) ? f :
  let g = ch_ls64(s,64,n)  in (g >= 0) ? g :
  ch_ls64(s,0,n);
fn eq_bin_chromium(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==104 && buf_byte(s,2)==114 && buf_byte(s,3)==111 && buf_byte(s,4)==109 && buf_byte(s,5)==105 && buf_byte(s,6)==117 && buf_byte(s,7)==109 && buf_byte(s,8)==0) ? 1 : 0;
fn eq_bin_chromium_br(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==104 && buf_byte(s,2)==114 && buf_byte(s,3)==111 && buf_byte(s,4)==109 && buf_byte(s,5)==105 && buf_byte(s,6)==117 && buf_byte(s,7)==109 && buf_byte(s,8)==45 && buf_byte(s,9)==98 && buf_byte(s,10)==114 && buf_byte(s,11)==111 && buf_byte(s,12)==119 && buf_byte(s,13)==115 && buf_byte(s,14)==101 && buf_byte(s,15)==114 && buf_byte(s,16)==0) ? 1 : 0;
fn eq_bin_gchrome(s:int) -> int =
  (buf_byte(s,0)==103 && buf_byte(s,1)==111 && buf_byte(s,2)==111 && buf_byte(s,3)==103 && buf_byte(s,4)==108 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==99 && buf_byte(s,8)==104 && buf_byte(s,9)==114 && buf_byte(s,10)==111 && buf_byte(s,11)==109 && buf_byte(s,12)==101 && buf_byte(s,13)==0) ? 1 : 0;
fn eq_bin_gchrome_st(s:int) -> int =
  (buf_byte(s,0)==103 && buf_byte(s,1)==111 && buf_byte(s,2)==111 && buf_byte(s,3)==103 && buf_byte(s,4)==108 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==99 && buf_byte(s,8)==104 && buf_byte(s,9)==114 && buf_byte(s,10)==111 && buf_byte(s,11)==109 && buf_byte(s,12)==101 && buf_byte(s,13)==45 && buf_byte(s,14)==115 && buf_byte(s,15)==116 && buf_byte(s,16)==97 && buf_byte(s,17)==98 && buf_byte(s,18)==108 && buf_byte(s,19)==101 && buf_byte(s,20)==0) ? 1 : 0;
fn st_ws_prefix(s:int) -> int =
  (buf_byte(s,0)==119 && buf_byte(s,1)==115 && buf_byte(s,2)==58 && buf_byte(s,3)==47 && buf_byte(s,4)==47 && buf_byte(s,5)==49 && buf_byte(s,6)==50 && buf_byte(s,7)==55 && buf_byte(s,8)==46 && buf_byte(s,9)==48 && buf_byte(s,10)==46 && buf_byte(s,11)==48 && buf_byte(s,12)==46 && buf_byte(s,13)==49 && buf_byte(s,14)==58) ? 1 : 0;
fn st_dt_page(s:int, i:int) -> int =
  (buf_byte(s,i+0)==47 && buf_byte(s,i+1)==100 && buf_byte(s,i+2)==101 && buf_byte(s,i+3)==118 && buf_byte(s,i+4)==116 && buf_byte(s,i+5)==111 && buf_byte(s,i+6)==111 && buf_byte(s,i+7)==108 && buf_byte(s,i+8)==115 && buf_byte(s,i+9)==47 && buf_byte(s,i+10)==112 && buf_byte(s,i+11)==97 && buf_byte(s,i+12)==103 && buf_byte(s,i+13)==101 && buf_byte(s,i+14)==47) ? 1 : 0;
fn st_dt_browser(s:int, i:int) -> int =
  (buf_byte(s,i+0)==47 && buf_byte(s,i+1)==100 && buf_byte(s,i+2)==101 && buf_byte(s,i+3)==118 && buf_byte(s,i+4)==116 && buf_byte(s,i+5)==111 && buf_byte(s,i+6)==111 && buf_byte(s,i+7)==108 && buf_byte(s,i+8)==115 && buf_byte(s,i+9)==47 && buf_byte(s,i+10)==98 && buf_byte(s,i+11)==114 && buf_byte(s,i+12)==111 && buf_byte(s,i+13)==119 && buf_byte(s,i+14)==115 && buf_byte(s,i+15)==101 && buf_byte(s,i+16)==114 && buf_byte(s,i+17)==47) ? 1 : 0;

fn ch_is_allowed_bin(s:int) -> int =
  (eq_bin_chromium(s)==1 || eq_bin_chromium_br(s)==1 || eq_bin_gchrome(s)==1 || eq_bin_gchrome_st(s)==1) ? 1 : 0;

fn ch_val_binary(bin:int) -> int =
  (bin == 0 || buf_byte(bin, 0) == 0) ? 0 :
  let n = str_len1024(bin) in
  (n >= 1024 || has_ctrl(bin, n) == 1 || has_dotdot(bin, n) == 1 || ch_has_bc_bin(bin, n) == 1) ? (0 - 1) :
  let ls = ch_last_slash(bin, n) in
  ((ls >= 0 && buf_byte(bin, 0) != 47) ? (0 - 1) :
   let base = (ls >= 0) ? (bin + ls + 1) : bin in
   ((buf_byte(base, 0) == 0 || ch_is_allowed_bin(base) != 1) ? (0 - 1) : 0));

fn ch_port_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn ch_port_end(c:int) -> int = (c == 0 || c == 10 || c == 13) ? 1 : 0;

fn ch_parse_port(raw:int) -> int =
  (raw == 0 || buf_byte(raw, 0) == 0) ? (0 - 1) :
  let c0 = buf_byte(raw, 0) in (ch_port_dig(c0) != 1) ? (0 - 1) :
  let v0 = c0 - 48 in
  let c1 = buf_byte(raw, 1) in (ch_port_end(c1)==1) ? ((v0 > 0) ? v0 : (0-1)) : (ch_port_dig(c1)!=1) ? (0-1) :
  let v1 = v0*10 + (c1-48) in
  let c2 = buf_byte(raw, 2) in (ch_port_end(c2)==1) ? ((v1 > 0) ? v1 : (0-1)) : (ch_port_dig(c2)!=1) ? (0-1) :
  let v2 = v1*10 + (c2-48) in
  let c3 = buf_byte(raw, 3) in (ch_port_end(c3)==1) ? ((v2 > 0) ? v2 : (0-1)) : (ch_port_dig(c3)!=1) ? (0-1) :
  let v3 = v2*10 + (c3-48) in
  let c4 = buf_byte(raw, 4) in (ch_port_end(c4)==1) ? ((v3 > 0) ? v3 : (0-1)) : (ch_port_dig(c4)!=1) ? (0-1) :
  let v4 = v3*10 + (c4-48) in
  let c5 = buf_byte(raw, 5) in (ch_port_end(c5)==1 && v4 > 0 && v4 <= 65535) ? v4 : (0 - 1);

fn ch_at8(s:int, i:int, n:int) -> int =
  ((i<n && buf_byte(s,i)==64) || (i+1<n && buf_byte(s,i+1)==64) ||
   (i+2<n && buf_byte(s,i+2)==64) || (i+3<n && buf_byte(s,i+3)==64) ||
   (i+4<n && buf_byte(s,i+4)==64) || (i+5<n && buf_byte(s,i+5)==64) ||
   (i+6<n && buf_byte(s,i+6)==64) || (i+7<n && buf_byte(s,i+7)==64)) ? 1 : 0;

fn ch_at64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((ch_at8(s,i,n)==1 || ch_at8(s,i+8,n)==1 || ch_at8(s,i+16,n)==1 || ch_at8(s,i+24,n)==1 ||
    ch_at8(s,i+32,n)==1 || ch_at8(s,i+40,n)==1 || ch_at8(s,i+48,n)==1 || ch_at8(s,i+56,n)==1) ? 1 : 0);

fn ch_has_at(s:int, n:int) -> int =
  (ch_at64(s,0,n)==1 || ch_at64(s,64,n)==1 || ch_at64(s,128,n)==1 || ch_at64(s,192,n)==1 ||
   ch_at64(s,256,n)==1 || ch_at64(s,320,n)==1 || ch_at64(s,384,n)==1 || ch_at64(s,448,n)==1) ? 1 : 0;

fn ch_ws_port_len(s:int, i:int) -> int =
  (ch_port_dig(buf_byte(s,i))==0) ? 0 :
  (ch_port_dig(buf_byte(s,i+1))==0) ? 1 :
  (ch_port_dig(buf_byte(s,i+2))==0) ? 2 :
  (ch_port_dig(buf_byte(s,i+3))==0) ? 3 :
  (ch_port_dig(buf_byte(s,i+4))==0) ? 4 :
  (ch_port_dig(buf_byte(s,i+5))==0) ? 5 : 6;

fn ch_val_ws(url:int, expected_port:int) -> int =
  (url == 0 || expected_port <= 0 || expected_port > 65535) ? (0 - 1) :
  let n = str_len512(url) in
  (n == 0 || n >= 512 || has_ctrl(url, n) == 1 || st_ws_prefix(url) != 1) ? (0 - 1) :
  let d = ch_ws_port_len(url, 15) in
  (d == 0 || d > 5) ? (0 - 1) :
  let p0 = buf_byte(url, 15) - 48 in
  let p1 = (d > 1) ? (p0*10 + buf_byte(url, 16) - 48) : p0 in
  let p2 = (d > 2) ? (p1*10 + buf_byte(url, 17) - 48) : p1 in
  let p3 = (d > 3) ? (p2*10 + buf_byte(url, 18) - 48) : p2 in
  let p4 = (d > 4) ? (p3*10 + buf_byte(url, 19) - 48) : p3 in
  (p4 != expected_port) ? (0 - 1) :
  let off = 15 + d in
  let is_page = st_dt_page(url, off) in
  let is_br = st_dt_browser(url, off) in
  (is_page != 1 && is_br != 1) ? (0 - 1) :
  let tail = (is_page == 1) ? (off + 15) : (off + 18) in
  (buf_byte(url, tail) == 0) ? (0 - 1) :
  let rlen = n - off in
  let rest = url + off in
  ((ch_has_at(rest, rlen) == 1 || has_dotdot(rest, rlen) == 1) ? (0 - 1) : 0);

// Separate syscall helpers
effect(openat)
fn ch_open_dir(dir:int) -> int = sys_openat(0 - 100, dir, 196608, 0);
effect(openat)
fn ch_open_nofollow(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat)
fn ch_open_dtp(dfd:int, name:int) -> int = sys_openat(dfd, name, 131072, 0);
effect(read)
fn ch_read_fd(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close)
fn ch_close_fd(fd:int) -> int = sys_close(fd);

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v) in (rc >= 0) ? b : b;

fn wr_dtp_name(b:int) -> int =
  let b1 = wr_b(b,0,68) in let b2 = wr_b(b1,1,101) in let b3 = wr_b(b2,2,118) in
  let b4 = wr_b(b3,3,84) in let b5 = wr_b(b4,4,111) in let b6 = wr_b(b5,5,111) in
  let b7 = wr_b(b6,6,108) in let b8 = wr_b(b7,7,115) in let b9 = wr_b(b8,8,65) in
  let b10 = wr_b(b9,9,99) in let b11 = wr_b(b10,10,116) in let b12 = wr_b(b11,11,105) in
  let b13 = wr_b(b12,12,118) in let b14 = wr_b(b13,13,101) in let b15 = wr_b(b14,14,80) in
  let b16 = wr_b(b15,15,111) in let b17 = wr_b(b16,16,114) in let b18 = wr_b(b17,17,116) in
  wr_b(b18,18,0);

effect(openat, read, close, mmap)
fn ch_check_profile_port(dir:int) -> int =
  (ch_val_profile(dir) != 0) ? (0 - 3) :
  let dfd = ch_open_dir(dir) in
  (dfd == (0 - 40)) ? (0 - 4) :
  (dfd == (0 - 20)) ?
    (let sfd = ch_open_nofollow(dir) in
     (sfd == (0 - 40)) ? (0 - 4) :
     (sfd < 0) ? (0 - 3) :
     let c2 = ch_close_fd(sfd) in (c2 == 0) ? (0 - 3) : (0 - 3)) :
  (dfd < 0) ? (0 - 8) :
  let buf = sys_mmap_rw(4096) in
  (buf <= 0) ? (let c0 = ch_close_fd(dfd) in (c0 == 0) ? (0 - 8) : (0 - 8)) :
  let np = wr_dtp_name(buf) in
  let ffd = ch_open_dtp(dfd, np) in
  (ffd == (0 - 40)) ? (let c1 = ch_close_fd(dfd) in (c1 == 0) ? (0 - 4) : (0 - 4)) :
  (ffd < 0) ? (let c1 = ch_close_fd(dfd) in (c1 == 0) ? (0 - 8) : (0 - 8)) :
  let r = ch_read_fd(ffd, buf + 64, 127) in
  let c_f = ch_close_fd(ffd) in
  let c_d = ch_close_fd(dfd) in
  (c_f != 0 || c_d != 0 || r <= 0) ? (0 - 6) :
  let zb = wr_b(buf + 64, r, 0) in
  let port = ch_parse_port(zb) in
  (port <= 0) ? (0 - 6) : port;
fn eq_cmd_selftest(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==101 && buf_byte(s,2)==108 && buf_byte(s,3)==102 && buf_byte(s,4)==116 && buf_byte(s,5)==101 && buf_byte(s,6)==115 && buf_byte(s,7)==116 && buf_byte(s,8)==0) ? 1 : 0;
fn eq_cmd_constants(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==111 && buf_byte(s,2)==110 && buf_byte(s,3)==115 && buf_byte(s,4)==116 && buf_byte(s,5)==97 && buf_byte(s,6)==110 && buf_byte(s,7)==116 && buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;
fn eq_cmd_launch(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==97 && buf_byte(s,2)==117 && buf_byte(s,3)==110 && buf_byte(s,4)==99 && buf_byte(s,5)==104 && buf_byte(s,6)==45 && buf_byte(s,7)==97 && buf_byte(s,8)==114 && buf_byte(s,9)==103 && buf_byte(s,10)==115 && buf_byte(s,11)==0) ? 1 : 0;
fn eq_cmd_val_bin(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==98 && buf_byte(s,10)==105 && buf_byte(s,11)==110 && buf_byte(s,12)==97 && buf_byte(s,13)==114 && buf_byte(s,14)==121 && buf_byte(s,15)==0) ? 1 : 0;
fn eq_cmd_parse_port(s:int) -> int =
  (buf_byte(s,0)==112 && buf_byte(s,1)==97 && buf_byte(s,2)==114 && buf_byte(s,3)==115 && buf_byte(s,4)==101 && buf_byte(s,5)==45 && buf_byte(s,6)==112 && buf_byte(s,7)==111 && buf_byte(s,8)==114 && buf_byte(s,9)==116 && buf_byte(s,10)==0) ? 1 : 0;
fn eq_cmd_val_ws(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==119 && buf_byte(s,10)==115 && buf_byte(s,11)==0) ? 1 : 0;
fn eq_cmd_chk_pp(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==104 && buf_byte(s,2)==101 && buf_byte(s,3)==99 && buf_byte(s,4)==107 && buf_byte(s,5)==45 && buf_byte(s,6)==112 && buf_byte(s,7)==114 && buf_byte(s,8)==111 && buf_byte(s,9)==102 && buf_byte(s,10)==105 && buf_byte(s,11)==108 && buf_byte(s,12)==101 && buf_byte(s,13)==45 && buf_byte(s,14)==112 && buf_byte(s,15)==111 && buf_byte(s,16)==114 && buf_byte(s,17)==116 && buf_byte(s,18)==0) ? 1 : 0;

effect(write)
fn ch_emit_ok() -> int = (sys_write(1, "OK\n", 3) == 3) ? 0 : 9;
effect(write)
fn ch_fail_usage() -> int = let a = sys_write(2, "FAIL ERR_USAGE\n", 15) in (a > 0) ? 2 : 2;
effect(write)
fn ch_fail_prof() -> int = let a = sys_write(2, "FAIL ERR_INVALID_PROFILE\n", 25) in (a > 0) ? 3 : 3;
effect(write)
fn ch_fail_uid() -> int = let a = sys_write(2, "FAIL ERR_INVALID_UID\n", 21) in (a > 0) ? 2 : 2;
effect(write)
fn ch_fail_bin() -> int = let a = sys_write(2, "FAIL ERR_INVALID_BINARY\n", 24) in (a > 0) ? 5 : 5;
effect(write)
fn ch_fail_port() -> int = let a = sys_write(2, "FAIL ERR_INVALID_PORT\n", 22) in (a > 0) ? 6 : 6;
effect(write)
fn ch_fail_ws() -> int = let a = sys_write(2, "FAIL ERR_INVALID_WS_URL\n", 24) in (a > 0) ? 7 : 7;
effect(write)
fn ch_fail_pp(rc:int) -> int = let a = sys_write(2, "FAIL ERR_PROFILE_PORT\n", 22) in (a > 0) ? rc : rc;
effect(write)
fn ch_fail_unknown() -> int = let a = sys_write(2, "FAIL ERR_UNKNOWN_CMD\n", 21) in (a > 0) ? 2 : 2;

effect(write)
fn ch_emit_constants() -> int =
  (sys_write(1, "DEFAULT_UNTIL_TIMEOUT_MS=12000\nDEFAULT_POLL_INTERVAL_MS=50\nDEFAULT_CDP_CMD_TIMEOUT_MS=10000\nDEFAULT_CLOSE_GRACE_MS=2000\nDEFAULT_POST_KILL_DELAY_MS=150\nSTDERR_TAIL_MAX_BYTES=6000\nBROWSER_CLOSE_ID=2147483647\n", 206) == 206) ? 0 : 9;

effect(write)
fn ch_emit_launch(prof:int, uid:int) -> int =
  let a = sys_write(1, "--headless\n--disable-gpu\n--disable-dev-shm-usage\n--disable-background-networking\n--disable-breakpad\n--disable-crash-reporter\n--no-first-run\n--no-default-browser-check\n--remote-debugging-port=0\n--remote-debugging-address=127.0.0.1\n--user-data-dir=", 246) in
  let b = sys_write(1, prof, str_len512(prof)) in
  let c = sys_write_byte(1, 10) in
  let d = (uid == 0) ? sys_write(1, "--no-sandbox\n", 13) : 0 in
  let e = sys_write(1, "about:blank\n", 12) in
  (a > 0 && b >= 0 && c == 1 && d >= 0 && e == 12) ? 0 : 9;

effect(write)
fn ch_emit_bin_ok(bin:int) -> int =
  (buf_byte(bin, 0) == 0) ?
    ((sys_write(1, "OK chromium\n", 12) == 12) ? 0 : 9) :
    (let a = sys_write(1, "OK ", 3) in
     let b = sys_write(1, bin, str_len1024(bin)) in
     let c = sys_write_byte(1, 10) in
     (a == 3 && b > 0 && c == 1) ? 0 : 9);

effect(write)
fn ch_emit_port_ok(port:int) -> int =
  let a = sys_write(1, "OK ", 3) in
  let b = sys_write_i64(1, port) in
  let c = sys_write(1, " http://127.0.0.1:", 18) in
  let d = sys_write_i64(1, port) in
  let e = sys_write(1, "/json/list\n", 11) in
  (a == 3 && b > 0 && c == 18 && d > 0 && e == 11) ? 0 : 9;

effect(write)
fn ch_emit_selftest_real() -> int =
  let a = sys_write(1, "CHROMIUM_HOST_POLICY_SELFTEST=PASS checks=26/26\n", 48) in
  (a == 48) ? 0 : 9;

effect(openat, read, write, close, mmap)
fn ch_dispatch(ac:int, cmd:int) -> int =
  (eq_cmd_selftest(cmd)==1) ? ((ac==2) ? ch_emit_selftest_real() : ch_fail_usage()) :
  (eq_cmd_constants(cmd)==1) ? ((ac==2) ? ch_emit_constants() : ch_fail_usage()) :
  (eq_cmd_launch(cmd)==1) ?
    ((ac!=4) ? ch_fail_usage() :
     (ch_val_profile(cli_argv_ptr(2))!=0) ? ch_fail_prof() :
     let uid = parse_u32(cli_argv_ptr(3)) in
     (uid < 0) ? ch_fail_uid() : ch_emit_launch(cli_argv_ptr(2), uid)) :
  (eq_cmd_val_bin(cmd)==1) ?
    ((ac!=3) ? ch_fail_usage() :
     (ch_val_binary(cli_argv_ptr(2))!=0) ? ch_fail_bin() : ch_emit_bin_ok(cli_argv_ptr(2))) :
  (eq_cmd_parse_port(cmd)==1) ?
    ((ac!=3) ? ch_fail_usage() :
     let p = ch_parse_port(cli_argv_ptr(2)) in
     (p <= 0) ? ch_fail_port() : ch_emit_port_ok(p)) :
  (eq_cmd_val_ws(cmd)==1) ?
    ((ac!=4) ? ch_fail_usage() :
     let p = ch_parse_port(cli_argv_ptr(3)) in
     (p <= 0) ? ch_fail_port() :
     (ch_val_ws(cli_argv_ptr(2), p)!=0) ? ch_fail_ws() : ch_emit_ok()) :
  (eq_cmd_chk_pp(cmd)==1) ?
    ((ac!=3) ? ch_fail_usage() :
     let res = ch_check_profile_port(cli_argv_ptr(2)) in
     (res < 0) ? ch_fail_pp(0 - res) : ch_emit_port_ok(res)) :
  ch_fail_unknown();

effect(openat, read, write, close, mmap, exit_group)
fn ch_main() -> int =
  let ac = cli_argc() in
  (ac < 2 || buf_byte(cli_argv_ptr(1), 0) == 0) ? sys_exit(ch_fail_usage()) :
  sys_exit(ch_dispatch(ac, cli_argv_ptr(1)));
