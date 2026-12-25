// Pure-GS Zero-Libc Port of desktop_host_policy_core.c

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

fn dk_bc(c:int) -> int = (c==59 || c==124 || c==38 || c==36 || c==96 || c==60 || c==62) ? 1 : 0;
fn dk_bc8(s:int, i:int, n:int) -> int =
  ((i<n && dk_bc(buf_byte(s,i))==1) || (i+1<n && dk_bc(buf_byte(s,i+1))==1) ||
   (i+2<n && dk_bc(buf_byte(s,i+2))==1) || (i+3<n && dk_bc(buf_byte(s,i+3))==1) ||
   (i+4<n && dk_bc(buf_byte(s,i+4))==1) || (i+5<n && dk_bc(buf_byte(s,i+5))==1) ||
   (i+6<n && dk_bc(buf_byte(s,i+6))==1) || (i+7<n && dk_bc(buf_byte(s,i+7))==1)) ? 1 : 0;
fn dk_bc64(s:int, i:int, n:int) -> int =
  (i >= n) ? 0 :
  ((dk_bc8(s,i,n)==1 || dk_bc8(s,i+8,n)==1 || dk_bc8(s,i+16,n)==1 || dk_bc8(s,i+24,n)==1 ||
    dk_bc8(s,i+32,n)==1 || dk_bc8(s,i+40,n)==1 || dk_bc8(s,i+48,n)==1 || dk_bc8(s,i+56,n)==1) ? 1 : 0);

fn dk_val_path(p:int) -> int =
  let n = str_len512(p) in
  (p == 0 || n == 0 || n >= 512 || buf_byte(p, 0) == 45 || has_ctrl(p, n) == 1 || has_dotdot(p, n) == 1) ? (0 - 1) :
  ((dk_bc64(p,0,n)==1 || dk_bc64(p,64,n)==1 || dk_bc64(p,128,n)==1 || dk_bc64(p,192,n)==1 ||
    dk_bc64(p,256,n)==1 || dk_bc64(p,320,n)==1 || dk_bc64(p,384,n)==1 || dk_bc64(p,448,n)==1) ? (0 - 1) : 0);

fn dk_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn dk_dig_len(s:int, i:int) -> int =
  (dk_dig(buf_byte(s,i))==0) ? 0 : (dk_dig(buf_byte(s,i+1))==0) ? 1 :
  (dk_dig(buf_byte(s,i+2))==0) ? 2 : (dk_dig(buf_byte(s,i+3))==0) ? 3 :
  (dk_dig(buf_byte(s,i+4))==0) ? 4 : (dk_dig(buf_byte(s,i+5))==0) ? 5 : 6;

fn dk_val_display(d:int) -> int =
  (d == 0 || buf_byte(d, 0) != 58) ? (0 - 1) :
  let l1 = dk_dig_len(d, 1) in
  (l1 == 0 || l1 > 5) ? (0 - 1) :
  let c = buf_byte(d, 1 + l1) in
  (c == 0) ? 0 :
  (c != 46) ? (0 - 1) :
  let l2 = dk_dig_len(d, 2 + l1) in
  ((l2 > 0 && l2 <= 3 && buf_byte(d, 2 + l1 + l2) == 0) ? 0 : (0 - 1));

fn dk_val_geom(w:int, h:int) -> int =
  (w < 64 || w > 7680 || h < 64 || h > 4320) ? (0 - 1) : 0;
fn eq_dtgt_0(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==0) ? 1 : 0;
fn eq_drarg_0(s:int) -> int =
  (buf_byte(s,0)==100 && buf_byte(s,1)==101 && buf_byte(s,2)==102 && buf_byte(s,3)==97 && buf_byte(s,4)==117 && buf_byte(s,5)==108 && buf_byte(s,6)==116 && buf_byte(s,7)==0) ? 1 : 0;
fn eq_dexp_0(s:int) -> int =
  (buf_byte(s,0)==98 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==97 && buf_byte(s,4)==110 && buf_byte(s,5)==99 && buf_byte(s,6)==101 && buf_byte(s,7)==61 && buf_byte(s,8)==49 && buf_byte(s,9)==49 && buf_byte(s,10)==55 && buf_byte(s,11)==48 && buf_byte(s,12)==48 && buf_byte(s,13)==48 && buf_byte(s,14)==44 && buf_byte(s,15)==115 && buf_byte(s,16)==97 && buf_byte(s,17)==118 && buf_byte(s,18)==105 && buf_byte(s,19)==110 && buf_byte(s,20)==103 && buf_byte(s,21)==115 && buf_byte(s,22)==61 && buf_byte(s,23)==56 && buf_byte(s,24)==51 && buf_byte(s,25)==48 && buf_byte(s,26)==48 && buf_byte(s,27)==48 && buf_byte(s,28)==44 && buf_byte(s,29)==102 && buf_byte(s,30)==114 && buf_byte(s,31)==111 && buf_byte(s,32)==122 && buf_byte(s,33)==101 && buf_byte(s,34)==110 && buf_byte(s,35)==61 && buf_byte(s,36)==102 && buf_byte(s,37)==97 && buf_byte(s,38)==108 && buf_byte(s,39)==115 && buf_byte(s,40)==101 && buf_byte(s,41)==0) ? 1 : 0;
fn eq_dtgt_1(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==118 && buf_byte(s,11)==101 && buf_byte(s,12)==99 && buf_byte(s,13)==116 && buf_byte(s,14)==111 && buf_byte(s,15)==114 && buf_byte(s,16)==0) ? 1 : 0;
fn eq_drarg_1(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==101 && buf_byte(s,2)==99 && buf_byte(s,3)==116 && buf_byte(s,4)==111 && buf_byte(s,5)==114 && buf_byte(s,6)==0) ? 1 : 0;
fn eq_dexp_1(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==101 && buf_byte(s,2)==118 && buf_byte(s,3)==101 && buf_byte(s,4)==108 && buf_byte(s,5)==61 && buf_byte(s,6)==49 && buf_byte(s,7)==48 && buf_byte(s,8)==48 && buf_byte(s,9)==44 && buf_byte(s,10)==108 && buf_byte(s,11)==105 && buf_byte(s,12)==118 && buf_byte(s,13)==101 && buf_byte(s,14)==61 && buf_byte(s,15)==116 && buf_byte(s,16)==114 && buf_byte(s,17)==117 && buf_byte(s,18)==101 && buf_byte(s,19)==0) ? 1 : 0;
fn eq_dtgt_2(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==97 && buf_byte(s,11)==102 && buf_byte(s,12)==102 && buf_byte(s,13)==105 && buf_byte(s,14)==110 && buf_byte(s,15)==101 && buf_byte(s,16)==0) ? 1 : 0;
fn eq_drarg_2(s:int) -> int =
  (buf_byte(s,0)==97 && buf_byte(s,1)==102 && buf_byte(s,2)==102 && buf_byte(s,3)==105 && buf_byte(s,4)==110 && buf_byte(s,5)==101 && buf_byte(s,6)==0) ? 1 : 0;
fn eq_dexp_2(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==104 && buf_byte(s,2)==105 && buf_byte(s,3)==102 && buf_byte(s,4)==116 && buf_byte(s,5)==61 && buf_byte(s,6)==49 && buf_byte(s,7)==48 && buf_byte(s,8)==48 && buf_byte(s,9)==44 && buf_byte(s,10)==114 && buf_byte(s,11)==101 && buf_byte(s,12)==97 && buf_byte(s,13)==99 && buf_byte(s,14)==104 && buf_byte(s,15)==61 && buf_byte(s,16)==49 && buf_byte(s,17)==50 && buf_byte(s,18)==48 && buf_byte(s,19)==44 && buf_byte(s,20)==114 && buf_byte(s,21)==101 && buf_byte(s,22)==102 && buf_byte(s,23)==108 && buf_byte(s,24)==101 && buf_byte(s,25)==99 && buf_byte(s,26)==116 && buf_byte(s,27)==101 && buf_byte(s,28)==100 && buf_byte(s,29)==61 && buf_byte(s,30)==116 && buf_byte(s,31)==114 && buf_byte(s,32)==117 && buf_byte(s,33)==101 && buf_byte(s,34)==0) ? 1 : 0;
fn eq_dtgt_3(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==109 && buf_byte(s,11)==97 && buf_byte(s,12)==116 && buf_byte(s,13)==101 && buf_byte(s,14)==114 && buf_byte(s,15)==105 && buf_byte(s,16)==97 && buf_byte(s,17)==108 && buf_byte(s,18)==0) ? 1 : 0;
fn eq_drarg_3(s:int) -> int =
  (buf_byte(s,0)==109 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==101 && buf_byte(s,4)==114 && buf_byte(s,5)==105 && buf_byte(s,6)==97 && buf_byte(s,7)==108 && buf_byte(s,8)==0) ? 1 : 0;
fn eq_dexp_3(s:int) -> int =
  (buf_byte(s,0)==97 && buf_byte(s,1)==108 && buf_byte(s,2)==112 && buf_byte(s,3)==104 && buf_byte(s,4)==97 && buf_byte(s,5)==61 && buf_byte(s,6)==57 && buf_byte(s,7)==57 && buf_byte(s,8)==57 && buf_byte(s,9)==44 && buf_byte(s,10)==101 && buf_byte(s,11)==110 && buf_byte(s,12)==100 && buf_byte(s,13)==112 && buf_byte(s,14)==111 && buf_byte(s,15)==105 && buf_byte(s,16)==110 && buf_byte(s,17)==116 && buf_byte(s,18)==61 && buf_byte(s,19)==52 && buf_byte(s,20)==48 && buf_byte(s,21)==44 && buf_byte(s,22)==114 && buf_byte(s,23)==101 && buf_byte(s,24)==97 && buf_byte(s,25)==99 && buf_byte(s,26)==104 && buf_byte(s,27)==61 && buf_byte(s,28)==49 && buf_byte(s,29)==54 && buf_byte(s,30)==48 && buf_byte(s,31)==0) ? 1 : 0;
fn eq_dtgt_4(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==99 && buf_byte(s,11)==117 && buf_byte(s,12)==114 && buf_byte(s,13)==118 && buf_byte(s,14)==101 && buf_byte(s,15)==0) ? 1 : 0;
fn eq_drarg_4(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==117 && buf_byte(s,2)==114 && buf_byte(s,3)==118 && buf_byte(s,4)==101 && buf_byte(s,5)==0) ? 1 : 0;
fn eq_dexp_4(s:int) -> int =
  (buf_byte(s,0)==114 && buf_byte(s,1)==101 && buf_byte(s,2)==97 && buf_byte(s,3)==99 && buf_byte(s,4)==104 && buf_byte(s,5)==61 && buf_byte(s,6)==49 && buf_byte(s,7)==56 && buf_byte(s,8)==48 && buf_byte(s,9)==44 && buf_byte(s,10)==112 && buf_byte(s,11)==111 && buf_byte(s,12)==115 && buf_byte(s,13)==101 && buf_byte(s,14)==61 && buf_byte(s,15)==50 && buf_byte(s,16)==48 && buf_byte(s,17)==44 && buf_byte(s,18)==97 && buf_byte(s,19)==108 && buf_byte(s,20)==112 && buf_byte(s,21)==104 && buf_byte(s,22)==97 && buf_byte(s,23)==61 && buf_byte(s,24)==49 && buf_byte(s,25)==50 && buf_byte(s,26)==56 && buf_byte(s,27)==0) ? 1 : 0;
fn eq_dtgt_5(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==112 && buf_byte(s,11)==97 && buf_byte(s,12)==116 && buf_byte(s,13)==104 && buf_byte(s,14)==0) ? 1 : 0;
fn eq_drarg_5(s:int) -> int =
  (buf_byte(s,0)==112 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==104 && buf_byte(s,4)==0) ? 1 : 0;
fn eq_dexp_5(s:int) -> int =
  (buf_byte(s,0)==98 && buf_byte(s,1)==101 && buf_byte(s,2)==110 && buf_byte(s,3)==100 && buf_byte(s,4)==61 && buf_byte(s,5)==49 && buf_byte(s,6)==56 && buf_byte(s,7)==48 && buf_byte(s,8)==44 && buf_byte(s,9)==97 && buf_byte(s,10)==108 && buf_byte(s,11)==112 && buf_byte(s,12)==104 && buf_byte(s,13)==97 && buf_byte(s,14)==61 && buf_byte(s,15)==49 && buf_byte(s,16)==50 && buf_byte(s,17)==56 && buf_byte(s,18)==44 && buf_byte(s,19)==115 && buf_byte(s,20)==104 && buf_byte(s,21)==105 && buf_byte(s,22)==102 && buf_byte(s,23)==116 && buf_byte(s,24)==61 && buf_byte(s,25)==56 && buf_byte(s,26)==0) ? 1 : 0;
fn eq_dtgt_6(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==102 && buf_byte(s,11)==108 && buf_byte(s,12)==111 && buf_byte(s,13)==119 && buf_byte(s,14)==0) ? 1 : 0;
fn eq_drarg_6(s:int) -> int =
  (buf_byte(s,0)==102 && buf_byte(s,1)==108 && buf_byte(s,2)==111 && buf_byte(s,3)==119 && buf_byte(s,4)==0) ? 1 : 0;
fn eq_dexp_6(s:int) -> int =
  (buf_byte(s,0)==98 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==97 && buf_byte(s,4)==110 && buf_byte(s,5)==99 && buf_byte(s,6)==101 && buf_byte(s,7)==61 && buf_byte(s,8)==49 && buf_byte(s,9)==49 && buf_byte(s,10)==55 && buf_byte(s,11)==53 && buf_byte(s,12)==48 && buf_byte(s,13)==48 && buf_byte(s,14)==44 && buf_byte(s,15)==115 && buf_byte(s,16)==97 && buf_byte(s,17)==118 && buf_byte(s,18)==105 && buf_byte(s,19)==110 && buf_byte(s,20)==103 && buf_byte(s,21)==115 && buf_byte(s,22)==61 && buf_byte(s,23)==56 && buf_byte(s,24)==50 && buf_byte(s,25)==53 && buf_byte(s,26)==48 && buf_byte(s,27)==48 && buf_byte(s,28)==44 && buf_byte(s,29)==102 && buf_byte(s,30)==114 && buf_byte(s,31)==111 && buf_byte(s,32)==122 && buf_byte(s,33)==101 && buf_byte(s,34)==110 && buf_byte(s,35)==61 && buf_byte(s,36)==102 && buf_byte(s,37)==97 && buf_byte(s,38)==108 && buf_byte(s,39)==115 && buf_byte(s,40)==101 && buf_byte(s,41)==0) ? 1 : 0;
fn eq_dtgt_7(s:int) -> int =
  (buf_byte(s,0)==110 && buf_byte(s,1)==97 && buf_byte(s,2)==116 && buf_byte(s,3)==105 && buf_byte(s,4)==118 && buf_byte(s,5)==101 && buf_byte(s,6)==45 && buf_byte(s,7)==116 && buf_byte(s,8)==107 && buf_byte(s,9)==45 && buf_byte(s,10)==115 && buf_byte(s,11)==121 && buf_byte(s,12)==110 && buf_byte(s,13)==116 && buf_byte(s,14)==104 && buf_byte(s,15)==101 && buf_byte(s,16)==115 && buf_byte(s,17)==105 && buf_byte(s,18)==115 && buf_byte(s,19)==0) ? 1 : 0;
fn eq_drarg_7(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==121 && buf_byte(s,2)==110 && buf_byte(s,3)==116 && buf_byte(s,4)==104 && buf_byte(s,5)==101 && buf_byte(s,6)==115 && buf_byte(s,7)==105 && buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;
fn eq_dexp_7(s:int) -> int =
  (buf_byte(s,0)==98 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==97 && buf_byte(s,4)==110 && buf_byte(s,5)==99 && buf_byte(s,6)==101 && buf_byte(s,7)==61 && buf_byte(s,8)==49 && buf_byte(s,9)==49 && buf_byte(s,10)==55 && buf_byte(s,11)==53 && buf_byte(s,12)==48 && buf_byte(s,13)==48 && buf_byte(s,14)==44 && buf_byte(s,15)==115 && buf_byte(s,16)==97 && buf_byte(s,17)==118 && buf_byte(s,18)==105 && buf_byte(s,19)==110 && buf_byte(s,20)==103 && buf_byte(s,21)==115 && buf_byte(s,22)==61 && buf_byte(s,23)==56 && buf_byte(s,24)==50 && buf_byte(s,25)==53 && buf_byte(s,26)==48 && buf_byte(s,27)==48 && buf_byte(s,28)==44 && buf_byte(s,29)==102 && buf_byte(s,30)==114 && buf_byte(s,31)==111 && buf_byte(s,32)==122 && buf_byte(s,33)==101 && buf_byte(s,34)==110 && buf_byte(s,35)==61 && buf_byte(s,36)==102 && buf_byte(s,37)==97 && buf_byte(s,38)==108 && buf_byte(s,39)==115 && buf_byte(s,40)==101 && buf_byte(s,41)==0) ? 1 : 0;
fn dk_val_rarg(a:int) -> int =
  (a == 0 || buf_byte(a,0) == 0) ? 0 :
  ((eq_drarg_0(a)==1 || eq_drarg_1(a)==1 || eq_drarg_2(a)==1 || eq_drarg_3(a)==1 || eq_drarg_4(a)==1 || eq_drarg_5(a)==1 || eq_drarg_6(a)==1 || eq_drarg_7(a)==1) ? 0 : (0 - 1));
fn dk_find_sc(t:int) -> int =
  (eq_dtgt_0(t)==1) ? 0 :
  (eq_dtgt_1(t)==1) ? 1 :
  (eq_dtgt_2(t)==1) ? 2 :
  (eq_dtgt_3(t)==1) ? 3 :
  (eq_dtgt_4(t)==1) ? 4 :
  (eq_dtgt_5(t)==1) ? 5 :
  (eq_dtgt_6(t)==1) ? 6 :
  (eq_dtgt_7(t)==1) ? 7 :
  (0 - 1);
fn dk_rev_of(idx:int) -> int =
  (idx==0) ? 3 :
  (idx==1) ? 9 :
  (idx==2) ? 7 :
  (idx==3) ? 4 :
  (idx==4) ? 3 :
  (idx==5) ? 3 :
  (idx==6) ? 3 :
  3;
fn dk_exp_match(idx:int, kv:int) -> int =
  (idx==0) ? eq_dexp_0(kv) :
  (idx==1) ? eq_dexp_1(kv) :
  (idx==2) ? eq_dexp_2(kv) :
  (idx==3) ? eq_dexp_3(kv) :
  (idx==4) ? eq_dexp_4(kv) :
  (idx==5) ? eq_dexp_5(kv) :
  (idx==6) ? eq_dexp_6(kv) :
  eq_dexp_7(kv);

fn dk_verify_sc(t:int, rev:int, kv:int) -> int =
  let idx = dk_find_sc(t) in
  (idx < 0) ? 5 :
  (dk_rev_of(idx) != rev) ? 6 :
  (dk_exp_match(idx, kv) != 1) ? 7 : 0;

effect(openat)
fn dk_open_dir(dir:int) -> int = sys_openat(0 - 100, dir, 196608, 0);
effect(openat)
fn dk_open_nofollow(dir:int) -> int = sys_openat(0 - 100, dir, 131072, 0);
effect(close)
fn dk_close_fd(fd:int) -> int = sys_close(fd);

effect(openat, close)
fn dk_check_store_dir(dir:int) -> int =
  (dk_val_path(dir) != 0) ? 3 :
  let dfd = dk_open_dir(dir) in
  (dfd == (0 - 40)) ? 4 :
  (dfd == (0 - 20)) ?
    (let sfd = dk_open_nofollow(dir) in
     (sfd == (0 - 40)) ? 4 :
     (sfd < 0) ? 3 :
     let c2 = dk_close_fd(sfd) in (c2 == 0) ? 3 : 3) :
  (dfd < 0) ? 8 :
  let c1 = dk_close_fd(dfd) in (c1 == 0) ? 0 : 8;
fn eq_cmd_selftest(s:int) -> int =
  (buf_byte(s,0)==115 && buf_byte(s,1)==101 && buf_byte(s,2)==108 && buf_byte(s,3)==102 && buf_byte(s,4)==116 && buf_byte(s,5)==101 && buf_byte(s,6)==115 && buf_byte(s,7)==116 && buf_byte(s,8)==0) ? 1 : 0;
fn eq_cmd_list(s:int) -> int =
  (buf_byte(s,0)==108 && buf_byte(s,1)==105 && buf_byte(s,2)==115 && buf_byte(s,3)==116 && buf_byte(s,4)==45 && buf_byte(s,5)==115 && buf_byte(s,6)==99 && buf_byte(s,7)==101 && buf_byte(s,8)==110 && buf_byte(s,9)==97 && buf_byte(s,10)==114 && buf_byte(s,11)==105 && buf_byte(s,12)==111 && buf_byte(s,13)==115 && buf_byte(s,14)==0) ? 1 : 0;
fn eq_cmd_constants(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==111 && buf_byte(s,2)==110 && buf_byte(s,3)==115 && buf_byte(s,4)==116 && buf_byte(s,5)==97 && buf_byte(s,6)==110 && buf_byte(s,7)==116 && buf_byte(s,8)==115 && buf_byte(s,9)==0) ? 1 : 0;
fn eq_cmd_rarg(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==114 && buf_byte(s,10)==101 && buf_byte(s,11)==110 && buf_byte(s,12)==100 && buf_byte(s,13)==101 && buf_byte(s,14)==114 && buf_byte(s,15)==101 && buf_byte(s,16)==114 && buf_byte(s,17)==45 && buf_byte(s,18)==97 && buf_byte(s,19)==114 && buf_byte(s,20)==103 && buf_byte(s,21)==0) ? 1 : 0;
fn eq_cmd_path(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==112 && buf_byte(s,10)==97 && buf_byte(s,11)==116 && buf_byte(s,12)==104 && buf_byte(s,13)==0) ? 1 : 0;
fn eq_cmd_disp(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==100 && buf_byte(s,10)==105 && buf_byte(s,11)==115 && buf_byte(s,12)==112 && buf_byte(s,13)==108 && buf_byte(s,14)==97 && buf_byte(s,15)==121 && buf_byte(s,16)==0) ? 1 : 0;
fn eq_cmd_geom(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==97 && buf_byte(s,2)==108 && buf_byte(s,3)==105 && buf_byte(s,4)==100 && buf_byte(s,5)==97 && buf_byte(s,6)==116 && buf_byte(s,7)==101 && buf_byte(s,8)==45 && buf_byte(s,9)==103 && buf_byte(s,10)==101 && buf_byte(s,11)==111 && buf_byte(s,12)==109 && buf_byte(s,13)==101 && buf_byte(s,14)==116 && buf_byte(s,15)==114 && buf_byte(s,16)==121 && buf_byte(s,17)==0) ? 1 : 0;
fn eq_cmd_vsc(s:int) -> int =
  (buf_byte(s,0)==118 && buf_byte(s,1)==101 && buf_byte(s,2)==114 && buf_byte(s,3)==105 && buf_byte(s,4)==102 && buf_byte(s,5)==121 && buf_byte(s,6)==45 && buf_byte(s,7)==115 && buf_byte(s,8)==99 && buf_byte(s,9)==101 && buf_byte(s,10)==110 && buf_byte(s,11)==97 && buf_byte(s,12)==114 && buf_byte(s,13)==105 && buf_byte(s,14)==111 && buf_byte(s,15)==0) ? 1 : 0;
fn eq_cmd_chk_dir(s:int) -> int =
  (buf_byte(s,0)==99 && buf_byte(s,1)==104 && buf_byte(s,2)==101 && buf_byte(s,3)==99 && buf_byte(s,4)==107 && buf_byte(s,5)==45 && buf_byte(s,6)==115 && buf_byte(s,7)==116 && buf_byte(s,8)==111 && buf_byte(s,9)==114 && buf_byte(s,10)==101 && buf_byte(s,11)==45 && buf_byte(s,12)==100 && buf_byte(s,13)==105 && buf_byte(s,14)==114 && buf_byte(s,15)==0) ? 1 : 0;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v) in (rc >= 0) ? b : b;
fn dw_t0(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,0) in
  w9;

fn dw_e0(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,108) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,110) in
  let w5 = wr_b(w4,5,99) in
  let w6 = wr_b(w5,6,101) in
  let w7 = wr_b(w6,7,61) in
  let w8 = wr_b(w7,8,49) in
  let w9 = wr_b(w8,9,49) in
  let w10 = wr_b(w9,10,55) in
  let w11 = wr_b(w10,11,48) in
  let w12 = wr_b(w11,12,48) in
  let w13 = wr_b(w12,13,48) in
  let w14 = wr_b(w13,14,44) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,118) in
  let w18 = wr_b(w17,18,105) in
  let w19 = wr_b(w18,19,110) in
  let w20 = wr_b(w19,20,103) in
  let w21 = wr_b(w20,21,115) in
  let w22 = wr_b(w21,22,61) in
  let w23 = wr_b(w22,23,56) in
  let w24 = wr_b(w23,24,51) in
  let w25 = wr_b(w24,25,48) in
  let w26 = wr_b(w25,26,48) in
  let w27 = wr_b(w26,27,48) in
  let w28 = wr_b(w27,28,44) in
  let w29 = wr_b(w28,29,102) in
  let w30 = wr_b(w29,30,114) in
  let w31 = wr_b(w30,31,111) in
  let w32 = wr_b(w31,32,122) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,110) in
  let w35 = wr_b(w34,35,61) in
  let w36 = wr_b(w35,36,102) in
  let w37 = wr_b(w36,37,97) in
  let w38 = wr_b(w37,38,108) in
  let w39 = wr_b(w38,39,115) in
  let w40 = wr_b(w39,40,101) in
  let w41 = wr_b(w40,41,0) in
  w41;

fn dw_t1(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,118) in
  let w11 = wr_b(w10,11,101) in
  let w12 = wr_b(w11,12,99) in
  let w13 = wr_b(w12,13,116) in
  let w14 = wr_b(w13,14,111) in
  let w15 = wr_b(w14,15,114) in
  let w16 = wr_b(w15,16,0) in
  w16;

fn dw_e1(b:int) -> int =
  let w0 = wr_b(b,0,108) in
  let w1 = wr_b(w0,1,101) in
  let w2 = wr_b(w1,2,118) in
  let w3 = wr_b(w2,3,101) in
  let w4 = wr_b(w3,4,108) in
  let w5 = wr_b(w4,5,61) in
  let w6 = wr_b(w5,6,49) in
  let w7 = wr_b(w6,7,48) in
  let w8 = wr_b(w7,8,48) in
  let w9 = wr_b(w8,9,44) in
  let w10 = wr_b(w9,10,108) in
  let w11 = wr_b(w10,11,105) in
  let w12 = wr_b(w11,12,118) in
  let w13 = wr_b(w12,13,101) in
  let w14 = wr_b(w13,14,61) in
  let w15 = wr_b(w14,15,116) in
  let w16 = wr_b(w15,16,114) in
  let w17 = wr_b(w16,17,117) in
  let w18 = wr_b(w17,18,101) in
  let w19 = wr_b(w18,19,0) in
  w19;

fn dw_t2(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,97) in
  let w11 = wr_b(w10,11,102) in
  let w12 = wr_b(w11,12,102) in
  let w13 = wr_b(w12,13,105) in
  let w14 = wr_b(w13,14,110) in
  let w15 = wr_b(w14,15,101) in
  let w16 = wr_b(w15,16,0) in
  w16;

fn dw_e2(b:int) -> int =
  let w0 = wr_b(b,0,115) in
  let w1 = wr_b(w0,1,104) in
  let w2 = wr_b(w1,2,105) in
  let w3 = wr_b(w2,3,102) in
  let w4 = wr_b(w3,4,116) in
  let w5 = wr_b(w4,5,61) in
  let w6 = wr_b(w5,6,49) in
  let w7 = wr_b(w6,7,48) in
  let w8 = wr_b(w7,8,48) in
  let w9 = wr_b(w8,9,44) in
  let w10 = wr_b(w9,10,114) in
  let w11 = wr_b(w10,11,101) in
  let w12 = wr_b(w11,12,97) in
  let w13 = wr_b(w12,13,99) in
  let w14 = wr_b(w13,14,104) in
  let w15 = wr_b(w14,15,61) in
  let w16 = wr_b(w15,16,49) in
  let w17 = wr_b(w16,17,50) in
  let w18 = wr_b(w17,18,48) in
  let w19 = wr_b(w18,19,44) in
  let w20 = wr_b(w19,20,114) in
  let w21 = wr_b(w20,21,101) in
  let w22 = wr_b(w21,22,102) in
  let w23 = wr_b(w22,23,108) in
  let w24 = wr_b(w23,24,101) in
  let w25 = wr_b(w24,25,99) in
  let w26 = wr_b(w25,26,116) in
  let w27 = wr_b(w26,27,101) in
  let w28 = wr_b(w27,28,100) in
  let w29 = wr_b(w28,29,61) in
  let w30 = wr_b(w29,30,116) in
  let w31 = wr_b(w30,31,114) in
  let w32 = wr_b(w31,32,117) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,0) in
  w34;

fn dw_t3(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,109) in
  let w11 = wr_b(w10,11,97) in
  let w12 = wr_b(w11,12,116) in
  let w13 = wr_b(w12,13,101) in
  let w14 = wr_b(w13,14,114) in
  let w15 = wr_b(w14,15,105) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,108) in
  let w18 = wr_b(w17,18,0) in
  w18;

fn dw_e3(b:int) -> int =
  let w0 = wr_b(b,0,97) in
  let w1 = wr_b(w0,1,108) in
  let w2 = wr_b(w1,2,112) in
  let w3 = wr_b(w2,3,104) in
  let w4 = wr_b(w3,4,97) in
  let w5 = wr_b(w4,5,61) in
  let w6 = wr_b(w5,6,57) in
  let w7 = wr_b(w6,7,57) in
  let w8 = wr_b(w7,8,57) in
  let w9 = wr_b(w8,9,44) in
  let w10 = wr_b(w9,10,101) in
  let w11 = wr_b(w10,11,110) in
  let w12 = wr_b(w11,12,100) in
  let w13 = wr_b(w12,13,112) in
  let w14 = wr_b(w13,14,111) in
  let w15 = wr_b(w14,15,105) in
  let w16 = wr_b(w15,16,110) in
  let w17 = wr_b(w16,17,116) in
  let w18 = wr_b(w17,18,61) in
  let w19 = wr_b(w18,19,52) in
  let w20 = wr_b(w19,20,48) in
  let w21 = wr_b(w20,21,44) in
  let w22 = wr_b(w21,22,114) in
  let w23 = wr_b(w22,23,101) in
  let w24 = wr_b(w23,24,97) in
  let w25 = wr_b(w24,25,99) in
  let w26 = wr_b(w25,26,104) in
  let w27 = wr_b(w26,27,61) in
  let w28 = wr_b(w27,28,49) in
  let w29 = wr_b(w28,29,54) in
  let w30 = wr_b(w29,30,48) in
  let w31 = wr_b(w30,31,0) in
  w31;

fn dw_t4(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,99) in
  let w11 = wr_b(w10,11,117) in
  let w12 = wr_b(w11,12,114) in
  let w13 = wr_b(w12,13,118) in
  let w14 = wr_b(w13,14,101) in
  let w15 = wr_b(w14,15,0) in
  w15;

fn dw_e4(b:int) -> int =
  let w0 = wr_b(b,0,114) in
  let w1 = wr_b(w0,1,101) in
  let w2 = wr_b(w1,2,97) in
  let w3 = wr_b(w2,3,99) in
  let w4 = wr_b(w3,4,104) in
  let w5 = wr_b(w4,5,61) in
  let w6 = wr_b(w5,6,49) in
  let w7 = wr_b(w6,7,56) in
  let w8 = wr_b(w7,8,48) in
  let w9 = wr_b(w8,9,44) in
  let w10 = wr_b(w9,10,112) in
  let w11 = wr_b(w10,11,111) in
  let w12 = wr_b(w11,12,115) in
  let w13 = wr_b(w12,13,101) in
  let w14 = wr_b(w13,14,61) in
  let w15 = wr_b(w14,15,50) in
  let w16 = wr_b(w15,16,48) in
  let w17 = wr_b(w16,17,44) in
  let w18 = wr_b(w17,18,97) in
  let w19 = wr_b(w18,19,108) in
  let w20 = wr_b(w19,20,112) in
  let w21 = wr_b(w20,21,104) in
  let w22 = wr_b(w21,22,97) in
  let w23 = wr_b(w22,23,61) in
  let w24 = wr_b(w23,24,49) in
  let w25 = wr_b(w24,25,50) in
  let w26 = wr_b(w25,26,56) in
  let w27 = wr_b(w26,27,0) in
  w27;

fn dw_t5(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,112) in
  let w11 = wr_b(w10,11,97) in
  let w12 = wr_b(w11,12,116) in
  let w13 = wr_b(w12,13,104) in
  let w14 = wr_b(w13,14,0) in
  w14;

fn dw_e5(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,101) in
  let w2 = wr_b(w1,2,110) in
  let w3 = wr_b(w2,3,100) in
  let w4 = wr_b(w3,4,61) in
  let w5 = wr_b(w4,5,49) in
  let w6 = wr_b(w5,6,56) in
  let w7 = wr_b(w6,7,48) in
  let w8 = wr_b(w7,8,44) in
  let w9 = wr_b(w8,9,97) in
  let w10 = wr_b(w9,10,108) in
  let w11 = wr_b(w10,11,112) in
  let w12 = wr_b(w11,12,104) in
  let w13 = wr_b(w12,13,97) in
  let w14 = wr_b(w13,14,61) in
  let w15 = wr_b(w14,15,49) in
  let w16 = wr_b(w15,16,50) in
  let w17 = wr_b(w16,17,56) in
  let w18 = wr_b(w17,18,44) in
  let w19 = wr_b(w18,19,115) in
  let w20 = wr_b(w19,20,104) in
  let w21 = wr_b(w20,21,105) in
  let w22 = wr_b(w21,22,102) in
  let w23 = wr_b(w22,23,116) in
  let w24 = wr_b(w23,24,61) in
  let w25 = wr_b(w24,25,56) in
  let w26 = wr_b(w25,26,0) in
  w26;

fn dw_t6(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,102) in
  let w11 = wr_b(w10,11,108) in
  let w12 = wr_b(w11,12,111) in
  let w13 = wr_b(w12,13,119) in
  let w14 = wr_b(w13,14,0) in
  w14;

fn dw_e6(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,108) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,110) in
  let w5 = wr_b(w4,5,99) in
  let w6 = wr_b(w5,6,101) in
  let w7 = wr_b(w6,7,61) in
  let w8 = wr_b(w7,8,49) in
  let w9 = wr_b(w8,9,49) in
  let w10 = wr_b(w9,10,55) in
  let w11 = wr_b(w10,11,53) in
  let w12 = wr_b(w11,12,48) in
  let w13 = wr_b(w12,13,48) in
  let w14 = wr_b(w13,14,44) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,118) in
  let w18 = wr_b(w17,18,105) in
  let w19 = wr_b(w18,19,110) in
  let w20 = wr_b(w19,20,103) in
  let w21 = wr_b(w20,21,115) in
  let w22 = wr_b(w21,22,61) in
  let w23 = wr_b(w22,23,56) in
  let w24 = wr_b(w23,24,50) in
  let w25 = wr_b(w24,25,53) in
  let w26 = wr_b(w25,26,48) in
  let w27 = wr_b(w26,27,48) in
  let w28 = wr_b(w27,28,44) in
  let w29 = wr_b(w28,29,102) in
  let w30 = wr_b(w29,30,114) in
  let w31 = wr_b(w30,31,111) in
  let w32 = wr_b(w31,32,122) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,110) in
  let w35 = wr_b(w34,35,61) in
  let w36 = wr_b(w35,36,102) in
  let w37 = wr_b(w36,37,97) in
  let w38 = wr_b(w37,38,108) in
  let w39 = wr_b(w38,39,115) in
  let w40 = wr_b(w39,40,101) in
  let w41 = wr_b(w40,41,0) in
  w41;

fn dw_t7(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,115) in
  let w11 = wr_b(w10,11,121) in
  let w12 = wr_b(w11,12,110) in
  let w13 = wr_b(w12,13,116) in
  let w14 = wr_b(w13,14,104) in
  let w15 = wr_b(w14,15,101) in
  let w16 = wr_b(w15,16,115) in
  let w17 = wr_b(w16,17,105) in
  let w18 = wr_b(w17,18,115) in
  let w19 = wr_b(w18,19,0) in
  w19;

fn dw_e7(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,108) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,110) in
  let w5 = wr_b(w4,5,99) in
  let w6 = wr_b(w5,6,101) in
  let w7 = wr_b(w6,7,61) in
  let w8 = wr_b(w7,8,49) in
  let w9 = wr_b(w8,9,49) in
  let w10 = wr_b(w9,10,55) in
  let w11 = wr_b(w10,11,53) in
  let w12 = wr_b(w11,12,48) in
  let w13 = wr_b(w12,13,48) in
  let w14 = wr_b(w13,14,44) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,118) in
  let w18 = wr_b(w17,18,105) in
  let w19 = wr_b(w18,19,110) in
  let w20 = wr_b(w19,20,103) in
  let w21 = wr_b(w20,21,115) in
  let w22 = wr_b(w21,22,61) in
  let w23 = wr_b(w22,23,56) in
  let w24 = wr_b(w23,24,50) in
  let w25 = wr_b(w24,25,53) in
  let w26 = wr_b(w25,26,48) in
  let w27 = wr_b(w26,27,48) in
  let w28 = wr_b(w27,28,44) in
  let w29 = wr_b(w28,29,102) in
  let w30 = wr_b(w29,30,114) in
  let w31 = wr_b(w30,31,111) in
  let w32 = wr_b(w31,32,122) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,110) in
  let w35 = wr_b(w34,35,61) in
  let w36 = wr_b(w35,36,102) in
  let w37 = wr_b(w36,37,97) in
  let w38 = wr_b(w37,38,108) in
  let w39 = wr_b(w38,39,115) in
  let w40 = wr_b(w39,40,101) in
  let w41 = wr_b(w40,41,0) in
  w41;

fn dw_n_unk_t(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,45) in
  let w10 = wr_b(w9,10,117) in
  let w11 = wr_b(w10,11,110) in
  let w12 = wr_b(w11,12,107) in
  let w13 = wr_b(w12,13,110) in
  let w14 = wr_b(w13,14,111) in
  let w15 = wr_b(w14,15,119) in
  let w16 = wr_b(w15,16,110) in
  let w17 = wr_b(w16,17,0) in
  w17;

fn dw_n_unk_k(b:int) -> int =
  let w0 = wr_b(b,0,0) in
  w0;

fn dw_n_rev_t(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,0) in
  w9;

fn dw_n_rev_k(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,108) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,110) in
  let w5 = wr_b(w4,5,99) in
  let w6 = wr_b(w5,6,101) in
  let w7 = wr_b(w6,7,61) in
  let w8 = wr_b(w7,8,49) in
  let w9 = wr_b(w8,9,49) in
  let w10 = wr_b(w9,10,55) in
  let w11 = wr_b(w10,11,48) in
  let w12 = wr_b(w11,12,48) in
  let w13 = wr_b(w12,13,48) in
  let w14 = wr_b(w13,14,44) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,118) in
  let w18 = wr_b(w17,18,105) in
  let w19 = wr_b(w18,19,110) in
  let w20 = wr_b(w19,20,103) in
  let w21 = wr_b(w20,21,115) in
  let w22 = wr_b(w21,22,61) in
  let w23 = wr_b(w22,23,56) in
  let w24 = wr_b(w23,24,51) in
  let w25 = wr_b(w24,25,48) in
  let w26 = wr_b(w25,26,48) in
  let w27 = wr_b(w26,27,48) in
  let w28 = wr_b(w27,28,44) in
  let w29 = wr_b(w28,29,102) in
  let w30 = wr_b(w29,30,114) in
  let w31 = wr_b(w30,31,111) in
  let w32 = wr_b(w31,32,122) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,110) in
  let w35 = wr_b(w34,35,61) in
  let w36 = wr_b(w35,36,102) in
  let w37 = wr_b(w36,37,97) in
  let w38 = wr_b(w37,38,108) in
  let w39 = wr_b(w38,39,115) in
  let w40 = wr_b(w39,40,101) in
  let w41 = wr_b(w40,41,0) in
  w41;

fn dw_n_kv_t(b:int) -> int =
  let w0 = wr_b(b,0,110) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,116) in
  let w3 = wr_b(w2,3,105) in
  let w4 = wr_b(w3,4,118) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,45) in
  let w7 = wr_b(w6,7,116) in
  let w8 = wr_b(w7,8,107) in
  let w9 = wr_b(w8,9,0) in
  w9;

fn dw_n_kv_k(b:int) -> int =
  let w0 = wr_b(b,0,98) in
  let w1 = wr_b(w0,1,97) in
  let w2 = wr_b(w1,2,108) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,110) in
  let w5 = wr_b(w4,5,99) in
  let w6 = wr_b(w5,6,101) in
  let w7 = wr_b(w6,7,61) in
  let w8 = wr_b(w7,8,49) in
  let w9 = wr_b(w8,9,50) in
  let w10 = wr_b(w9,10,48) in
  let w11 = wr_b(w10,11,48) in
  let w12 = wr_b(w11,12,48) in
  let w13 = wr_b(w12,13,48) in
  let w14 = wr_b(w13,14,44) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,118) in
  let w18 = wr_b(w17,18,105) in
  let w19 = wr_b(w18,19,110) in
  let w20 = wr_b(w19,20,103) in
  let w21 = wr_b(w20,21,115) in
  let w22 = wr_b(w21,22,61) in
  let w23 = wr_b(w22,23,56) in
  let w24 = wr_b(w23,24,48) in
  let w25 = wr_b(w24,25,48) in
  let w26 = wr_b(w25,26,48) in
  let w27 = wr_b(w26,27,48) in
  let w28 = wr_b(w27,28,44) in
  let w29 = wr_b(w28,29,102) in
  let w30 = wr_b(w29,30,114) in
  let w31 = wr_b(w30,31,111) in
  let w32 = wr_b(w31,32,122) in
  let w33 = wr_b(w32,33,101) in
  let w34 = wr_b(w33,34,110) in
  let w35 = wr_b(w34,35,61) in
  let w36 = wr_b(w35,36,102) in
  let w37 = wr_b(w36,37,97) in
  let w38 = wr_b(w37,38,108) in
  let w39 = wr_b(w38,39,115) in
  let w40 = wr_b(w39,40,101) in
  let w41 = wr_b(w40,41,0) in
  w41;

fn dw_r_emp(b:int) -> int =
  let w0 = wr_b(b,0,0) in
  w0;

fn dw_r_def(b:int) -> int =
  let w0 = wr_b(b,0,100) in
  let w1 = wr_b(w0,1,101) in
  let w2 = wr_b(w1,2,102) in
  let w3 = wr_b(w2,3,97) in
  let w4 = wr_b(w3,4,117) in
  let w5 = wr_b(w4,5,108) in
  let w6 = wr_b(w5,6,116) in
  let w7 = wr_b(w6,7,0) in
  w7;

fn dw_r_vec(b:int) -> int =
  let w0 = wr_b(b,0,118) in
  let w1 = wr_b(w0,1,101) in
  let w2 = wr_b(w1,2,99) in
  let w3 = wr_b(w2,3,116) in
  let w4 = wr_b(w3,4,111) in
  let w5 = wr_b(w4,5,114) in
  let w6 = wr_b(w5,6,0) in
  w6;

fn dw_r_syn(b:int) -> int =
  let w0 = wr_b(b,0,115) in
  let w1 = wr_b(w0,1,121) in
  let w2 = wr_b(w1,2,110) in
  let w3 = wr_b(w2,3,116) in
  let w4 = wr_b(w3,4,104) in
  let w5 = wr_b(w4,5,101) in
  let w6 = wr_b(w5,6,115) in
  let w7 = wr_b(w6,7,105) in
  let w8 = wr_b(w7,8,115) in
  let w9 = wr_b(w8,9,0) in
  w9;

fn dw_r_sh(b:int) -> int =
  let w0 = wr_b(b,0,45) in
  let w1 = wr_b(w0,1,45) in
  let w2 = wr_b(w1,2,115) in
  let w3 = wr_b(w2,3,104) in
  let w4 = wr_b(w3,4,101) in
  let w5 = wr_b(w4,5,108) in
  let w6 = wr_b(w5,6,108) in
  let w7 = wr_b(w6,7,0) in
  w7;

fn dw_r_ev(b:int) -> int =
  let w0 = wr_b(b,0,101) in
  let w1 = wr_b(w0,1,118) in
  let w2 = wr_b(w1,2,105) in
  let w3 = wr_b(w2,3,108) in
  let w4 = wr_b(w3,4,0) in
  w4;

fn dw_p_ok(b:int) -> int =
  let w0 = wr_b(b,0,47) in
  let w1 = wr_b(w0,1,116) in
  let w2 = wr_b(w1,2,109) in
  let w3 = wr_b(w2,3,112) in
  let w4 = wr_b(w3,4,47) in
  let w5 = wr_b(w4,5,103) in
  let w6 = wr_b(w5,6,115) in
  let w7 = wr_b(w6,7,45) in
  let w8 = wr_b(w7,8,100) in
  let w9 = wr_b(w8,9,101) in
  let w10 = wr_b(w9,10,115) in
  let w11 = wr_b(w10,11,107) in
  let w12 = wr_b(w11,12,116) in
  let w13 = wr_b(w12,13,111) in
  let w14 = wr_b(w13,14,112) in
  let w15 = wr_b(w14,15,45) in
  let w16 = wr_b(w15,16,97) in
  let w17 = wr_b(w16,17,98) in
  let w18 = wr_b(w17,18,99) in
  let w19 = wr_b(w18,19,47) in
  let w20 = wr_b(w19,20,115) in
  let w21 = wr_b(w20,21,116) in
  let w22 = wr_b(w21,22,97) in
  let w23 = wr_b(w22,23,116) in
  let w24 = wr_b(w23,24,101) in
  let w25 = wr_b(w24,25,46) in
  let w26 = wr_b(w25,26,115) in
  let w27 = wr_b(w26,27,113) in
  let w28 = wr_b(w27,28,108) in
  let w29 = wr_b(w28,29,105) in
  let w30 = wr_b(w29,30,116) in
  let w31 = wr_b(w30,31,101) in
  let w32 = wr_b(w31,32,0) in
  w32;

fn dw_p_emp(b:int) -> int =
  let w0 = wr_b(b,0,0) in
  w0;

fn dw_p_rf(b:int) -> int =
  let w0 = wr_b(b,0,45) in
  let w1 = wr_b(w0,1,114) in
  let w2 = wr_b(w1,2,102) in
  let w3 = wr_b(w2,3,0) in
  w3;

fn dw_p_dd(b:int) -> int =
  let w0 = wr_b(b,0,47) in
  let w1 = wr_b(w0,1,116) in
  let w2 = wr_b(w1,2,109) in
  let w3 = wr_b(w2,3,112) in
  let w4 = wr_b(w3,4,47) in
  let w5 = wr_b(w4,5,46) in
  let w6 = wr_b(w5,6,46) in
  let w7 = wr_b(w6,7,47) in
  let w8 = wr_b(w7,8,101) in
  let w9 = wr_b(w8,9,116) in
  let w10 = wr_b(w9,10,99) in
  let w11 = wr_b(w10,11,47) in
  let w12 = wr_b(w11,12,112) in
  let w13 = wr_b(w12,13,97) in
  let w14 = wr_b(w13,14,115) in
  let w15 = wr_b(w14,15,115) in
  let w16 = wr_b(w15,16,119) in
  let w17 = wr_b(w16,17,100) in
  let w18 = wr_b(w17,18,0) in
  w18;

fn dw_p_sc(b:int) -> int =
  let w0 = wr_b(b,0,47) in
  let w1 = wr_b(w0,1,116) in
  let w2 = wr_b(w1,2,109) in
  let w3 = wr_b(w2,3,112) in
  let w4 = wr_b(w3,4,47) in
  let w5 = wr_b(w4,5,97) in
  let w6 = wr_b(w5,6,59) in
  let w7 = wr_b(w6,7,105) in
  let w8 = wr_b(w7,8,100) in
  let w9 = wr_b(w8,9,0) in
  w9;

fn dw_p_sp(b:int) -> int =
  let w0 = wr_b(b,0,47) in
  let w1 = wr_b(w0,1,116) in
  let w2 = wr_b(w1,2,109) in
  let w3 = wr_b(w2,3,112) in
  let w4 = wr_b(w3,4,47) in
  let w5 = wr_b(w4,5,97) in
  let w6 = wr_b(w5,6,32) in
  let w7 = wr_b(w6,7,98) in
  let w8 = wr_b(w7,8,0) in
  w8;

fn dw_d_0(b:int) -> int =
  let w0 = wr_b(b,0,58) in
  let w1 = wr_b(w0,1,48) in
  let w2 = wr_b(w1,2,0) in
  w2;

fn dw_d_99(b:int) -> int =
  let w0 = wr_b(b,0,58) in
  let w1 = wr_b(w0,1,57) in
  let w2 = wr_b(w1,2,57) in
  let w3 = wr_b(w2,3,46) in
  let w4 = wr_b(w3,4,48) in
  let w5 = wr_b(w4,5,0) in
  w5;

fn dw_d_ev(b:int) -> int =
  let w0 = wr_b(b,0,101) in
  let w1 = wr_b(w0,1,118) in
  let w2 = wr_b(w1,2,105) in
  let w3 = wr_b(w2,3,108) in
  let w4 = wr_b(w3,4,58) in
  let w5 = wr_b(w4,5,48) in
  let w6 = wr_b(w5,6,0) in
  w6;

fn dw_d_col(b:int) -> int =
  let w0 = wr_b(b,0,58) in
  let w1 = wr_b(w0,1,0) in
  w1;

fn dw_d_dot(b:int) -> int =
  let w0 = wr_b(b,0,58) in
  let w1 = wr_b(w0,1,48) in
  let w2 = wr_b(w1,2,46) in
  let w3 = wr_b(w2,3,0) in
  w3;

fn dk_st_p1(b:int) -> int =
  ((dk_verify_sc(dw_t0(b), 3, dw_e0(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t1(b), 9, dw_e1(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t2(b), 7, dw_e2(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t3(b), 4, dw_e3(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t4(b), 3, dw_e4(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t5(b), 3, dw_e5(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t6(b), 3, dw_e6(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_t7(b), 3, dw_e7(b+128)) == 0) ? 1 : 0) + ((dk_verify_sc(dw_n_unk_t(b), 3, dw_n_unk_k(b+128)) == 5) ? 1 : 0) + ((dk_verify_sc(dw_n_rev_t(b), 4, dw_n_rev_k(b+128)) == 6) ? 1 : 0) + ((dk_verify_sc(dw_n_kv_t(b), 3, dw_n_kv_k(b+128)) == 7) ? 1 : 0);

fn dk_st_p2(b:int) -> int =
  ((dk_val_rarg(dw_r_emp(b)) == 0) ? 1 : 0) + ((dk_val_rarg(dw_r_def(b)) == 0) ? 1 : 0) + ((dk_val_rarg(dw_r_vec(b)) == 0) ? 1 : 0) + ((dk_val_rarg(dw_r_syn(b)) == 0) ? 1 : 0) + ((dk_val_rarg(dw_r_sh(b)) != 0) ? 1 : 0) + ((dk_val_rarg(dw_r_ev(b)) != 0) ? 1 : 0) + ((dk_val_path(dw_p_ok(b)) == 0) ? 1 : 0) + ((dk_val_path(dw_p_emp(b)) != 0) ? 1 : 0) + ((dk_val_path(dw_p_rf(b)) != 0) ? 1 : 0) + ((dk_val_path(dw_p_dd(b)) != 0) ? 1 : 0) + ((dk_val_path(dw_p_sc(b)) != 0) ? 1 : 0) + ((dk_val_path(dw_p_sp(b)) != 0) ? 1 : 0) + ((dk_val_display(dw_d_0(b)) == 0) ? 1 : 0) + ((dk_val_display(dw_d_99(b)) == 0) ? 1 : 0) + ((dk_val_display(dw_d_ev(b)) != 0) ? 1 : 0) + ((dk_val_display(dw_d_col(b)) != 0) ? 1 : 0) + ((dk_val_display(dw_d_dot(b)) != 0) ? 1 : 0) + ((dk_val_geom(800, 600) == 0) ? 1 : 0) + ((dk_val_geom(64, 64) == 0) ? 1 : 0) + ((dk_val_geom(32, 600) != 0) ? 1 : 0) + ((dk_val_geom(800, 9999) != 0) ? 1 : 0);

effect(write)
fn dk_emit_ok() -> int = (sys_write(1, "OK\n", 3) == 3) ? 0 : 9;
effect(write)
fn dk_fail_usage() -> int = let a = sys_write(2, "FAIL ERR_USAGE\n", 15) in (a > 0) ? 2 : 2;
effect(write)
fn dk_fail_rarg() -> int = let a = sys_write(2, "FAIL ERR_INVALID_RENDERER_ARG\n", 30) in (a > 0) ? 5 : 5;
effect(write)
fn dk_fail_path() -> int = let a = sys_write(2, "FAIL ERR_INVALID_PATH\n", 22) in (a > 0) ? 3 : 3;
effect(write)
fn dk_fail_disp() -> int = let a = sys_write(2, "FAIL ERR_INVALID_DISPLAY\n", 25) in (a > 0) ? 5 : 5;
effect(write)
fn dk_fail_dim() -> int = let a = sys_write(2, "FAIL ERR_INVALID_DIM\n", 21) in (a > 0) ? 2 : 2;
effect(write)
fn dk_fail_geom() -> int = let a = sys_write(2, "FAIL ERR_INVALID_GEOMETRY\n", 26) in (a > 0) ? 5 : 5;
effect(write)
fn dk_fail_rev() -> int = let a = sys_write(2, "FAIL ERR_INVALID_REV\n", 21) in (a > 0) ? 2 : 2;
effect(write)
fn dk_fail_sc(rc:int) -> int = let a = sys_write(2, "FAIL ERR_SCENARIO_MISMATCH\n", 27) in (a > 0) ? rc : rc;
effect(write)
fn dk_fail_dir(rc:int) -> int = let a = sys_write(2, "FAIL ERR_STORE_DIR\n", 19) in (a > 0) ? rc : rc;
effect(write)
fn dk_fail_unknown() -> int = let a = sys_write(2, "FAIL ERR_UNKNOWN_CMD\n", 21) in (a > 0) ? 2 : 2;

effect(write, mmap)
fn dk_emit_selftest() -> int =
  let b = sys_mmap_rw(4096) in (b <= 0) ? 9 :
  let p = dk_st_p1(b) + dk_st_p2(b) in
  let ok = (p == 32) ? 1 : 0 in
  let a = (ok == 1) ? sys_write(1, "DESKTOP_HOST_POLICY_SELFTEST=PASS checks=", 41) : sys_write(1, "DESKTOP_HOST_POLICY_SELFTEST=FAIL checks=", 41) in
  let c = sys_write_i64(1, p) in
  let d = sys_write(1, "/32\n", 4) in
  (ok == 1 && a == 41 && c > 0 && d == 4) ? 0 : 9;

effect(write)
fn dk_emit_list() -> int = (sys_write(1, "native-tk rev=3 arg=default store=state.sqlite model=examples/native-ledger-app.gs\nnative-tk-vector rev=9 arg=vector store=vector.sqlite model=examples/native-vector-app.gs\nnative-tk-affine rev=7 arg=affine store=affine.sqlite model=examples/native-affine-app.gs\nnative-tk-material rev=4 arg=material store=material.sqlite model=examples/native-material-app.gs\nnative-tk-curve rev=3 arg=curve store=curve.sqlite model=examples/native-curve-app.gs\nnative-tk-path rev=3 arg=path store=path.sqlite model=examples/native-path-app.gs\nnative-tk-flow rev=3 arg=flow store=flow.sqlite model=examples/native-ledger-flow.gs\nnative-tk-synthesis rev=3 arg=synthesis store=synthesis.sqlite model=examples/native-ledger-synthesis.gs\n", 719) == 719) ? 0 : 9;
effect(write)
fn dk_emit_constants() -> int = (sys_write(1, "NUM_SCENARIOS=8\nMIN_WIN_DIM=64\nMAX_WIN_W=7680\nMAX_WIN_H=4320\nDEFAULT_STEP_TIMEOUT_MS=10000\n", 91) == 91) ? 0 : 9;

effect(openat, write, close, mmap)
fn dk_dispatch(ac:int, cmd:int) -> int =
  (eq_cmd_selftest(cmd)==1) ? ((ac==2) ? dk_emit_selftest() : dk_fail_usage()) :
  (eq_cmd_list(cmd)==1) ? ((ac==2) ? dk_emit_list() : dk_fail_usage()) :
  (eq_cmd_constants(cmd)==1) ? ((ac==2) ? dk_emit_constants() : dk_fail_usage()) :
  (eq_cmd_rarg(cmd)==1) ? ((ac!=3) ? dk_fail_usage() : (dk_val_rarg(cli_argv_ptr(2))!=0) ? dk_fail_rarg() : dk_emit_ok()) :
  (eq_cmd_path(cmd)==1) ? ((ac!=3) ? dk_fail_usage() : (dk_val_path(cli_argv_ptr(2))!=0) ? dk_fail_path() : dk_emit_ok()) :
  (eq_cmd_disp(cmd)==1) ? ((ac!=3) ? dk_fail_usage() : (dk_val_display(cli_argv_ptr(2))!=0) ? dk_fail_disp() : dk_emit_ok()) :
  (eq_cmd_geom(cmd)==1) ?
    ((ac!=4) ? dk_fail_usage() :
     let w = parse_u32(cli_argv_ptr(2)) in
     let h = parse_u32(cli_argv_ptr(3)) in
     (w < 0 || h < 0) ? dk_fail_dim() :
     (dk_val_geom(w, h)!=0) ? dk_fail_geom() : dk_emit_ok()) :
  (eq_cmd_vsc(cmd)==1) ?
    ((ac!=5) ? dk_fail_usage() :
     let rev = parse_u32(cli_argv_ptr(3)) in
     (rev < 0) ? dk_fail_rev() :
     let rc = dk_verify_sc(cli_argv_ptr(2), rev, cli_argv_ptr(4)) in
     (rc != 0) ? dk_fail_sc(rc) : dk_emit_ok()) :
  (eq_cmd_chk_dir(cmd)==1) ?
    ((ac!=3) ? dk_fail_usage() :
     let rc = dk_check_store_dir(cli_argv_ptr(2)) in
     (rc != 0) ? dk_fail_dir(rc) : dk_emit_ok()) :
  dk_fail_unknown();

effect(openat, write, close, mmap, exit_group)
fn dk_main() -> int =
  let ac = cli_argc() in
  (ac < 2 || buf_byte(cli_argv_ptr(1), 0) == 0) ? sys_exit(dk_fail_usage()) :
  sys_exit(dk_dispatch(ac, cli_argv_ptr(1)));
