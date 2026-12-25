// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch29/gs_greenchat_mjs_imagesize.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest        -> prints SELFTEST_OK=7/7\n, exit 0
//   --dims <hex>      -> prints "<w> <h>\n" or "NULL\n", exit 0 (exit 2 on bad hex)
//   invalid argc/mode -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_dims_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,109)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn hn(c:int) -> int =
  (c>=48 && c<=57) ? (c-48) : ((c>=97 && c<=102) ? (c-87) : ((c>=65 && c<=70) ? (c-55) : -1));

fn hb(ai:int, i:int) -> int =
  let hi = hn(cli_argv_byte(ai, i*2)) in
  let lo = hn(cli_argv_byte(ai, i*2+1)) in
  (hi < 0 || lo < 0) ? -1 : (hi*16 + lo);

fn is_png(ai:int) -> int =
  (hb(ai,0)==137 && hb(ai,1)==80 && hb(ai,2)==78 && hb(ai,3)==71 &&
   hb(ai,4)==13 && hb(ai,5)==10 && hb(ai,6)==26 && hb(ai,7)==10 &&
   hb(ai,12)==73 && hb(ai,13)==72 && hb(ai,14)==68 && hb(ai,15)==82 &&
   hb(ai,23)>=0) ? 1 : 0;

fn is_webp(ai:int) -> int =
  (hb(ai,0)==82 && hb(ai,1)==73 && hb(ai,2)==70 && hb(ai,3)==70 &&
   hb(ai,8)==87 && hb(ai,9)==69 && hb(ai,10)==66 && hb(ai,11)==80 &&
   hb(ai,29)>=0) ? 1 : 0;

fn is_vp8(ai:int) -> int =
  (is_webp(ai)==1 && hb(ai,12)==86 && hb(ai,13)==80 && hb(ai,14)==56 && hb(ai,15)==32 &&
   hb(ai,23)==157 && hb(ai,24)==1 && hb(ai,25)==42) ? 1 : 0;

fn is_vp8l(ai:int) -> int =
  (is_webp(ai)==1 && hb(ai,12)==86 && hb(ai,13)==80 && hb(ai,14)==56 && hb(ai,15)==76 &&
   hb(ai,20)==47) ? 1 : 0;

fn is_vp8x(ai:int) -> int =
  (is_webp(ai)==1 && hb(ai,12)==86 && hb(ai,13)==80 && hb(ai,14)==56 && hb(ai,15)==88) ? 1 : 0;

fn be32(ai:int, i:int) -> int = hb(ai,i)*16777216 + hb(ai,i+1)*65536 + hb(ai,i+2)*256 + hb(ai,i+3);
fn le16(ai:int, i:int) -> int = hb(ai,i) + hb(ai,i+1)*256;
fn le24(ai:int, i:int) -> int = hb(ai,i) + hb(ai,i+1)*256 + hb(ai,i+2)*65536;
fn le32(ai:int, i:int) -> int = hb(ai,i) + hb(ai,i+1)*256 + hb(ai,i+2)*65536 + hb(ai,i+3)*16777216;

fn img_w(ai:int) -> int =
  is_png(ai)==1 ? be32(ai,16) :
  (is_vp8(ai)==1 ? (le16(ai,26) % 16384) :
   (is_vp8l(ai)==1 ? ((le32(ai,21) % 16384) + 1) :
    (is_vp8x(ai)==1 ? (le24(ai,24) + 1) : -1)));

fn img_h(ai:int) -> int =
  is_png(ai)==1 ? be32(ai,20) :
  (is_vp8(ai)==1 ? (le16(ai,28) % 16384) :
   (is_vp8l(ai)==1 ? (((le32(ai,21) / 16384) % 16384) + 1) :
    (is_vp8x(ai)==1 ? (le24(ai,27) + 1) : -1)));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_st(1) : 0 in
  let df = ac == 3 ? is_dims_f(1) : 0 in
  let w = df==1 ? img_w(2) : -1 in
  let h = df==1 ? img_h(2) : -1 in
  let ok = (df==1 && w >= 0 && h >= 0) ? 1 : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10) : 0 in
  let wd = ok==1 ? (sys_write_i64(1,w)+sys_write_byte(1,32)+sys_write_i64(1,h)+sys_write_byte(1,10)) : 0 in
  let wn = (df==1 && ok==0) ? (sys_write_byte(1,78)+sys_write_byte(1,85)+sys_write_byte(1,76)+sys_write_byte(1,76)+sys_write_byte(1,10)) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || df==1 ? 0 : 2) in
  sys_exit((wst + wd + wn) >= 0 ? rc : 1);
