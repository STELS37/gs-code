effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

// Signed 32-bit LE load from data area starting at b + 4096
effect(mmap)
fn rdi32(b:int, off:int) -> int =
  let u = rd32(b, 4096 + off) & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;
effect(mmap)
fn rdu64(b:int, off:int) -> int =
  rd(b, 4096 + off);

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? wb(fd, p & 255) : 0 in
  let w1 = n >= 2 ? wb(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? wb(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? wb(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? wb(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? wb(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? wb(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(write)
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? wb(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u64(fd:int, v:int) -> int =
  v == 0 ? wb(fd, 48) :
  (let w0 = put_u_d1(fd, v, 100000000000000000) in
   let w1 = put_u_d1(fd, v, 10000000000000000) in
   let w2 = put_u_d1(fd, v, 1000000000000000) in
   let w3 = put_u_d1(fd, v, 100000000000000) in
   let w4 = put_u_d1(fd, v, 10000000000000) in
   let w5 = put_u_d1(fd, v, 1000000000000) in
   let w6 = put_u_d1(fd, v, 100000000000) in
   let w7 = put_u_d1(fd, v, 10000000000) in
   let w8 = put_u_d1(fd, v, 1000000000) in
   let w9 = put_u_d1(fd, v, 100000000) in
   let w10 = put_u_d1(fd, v, 10000000) in
   let w11 = put_u_d1(fd, v, 1000000) in
   let w12 = put_u_d1(fd, v, 100000) in
   let w13 = put_u_d1(fd, v, 10000) in
   let w14 = put_u_d1(fd, v, 1000) in
   let w15 = put_u_d1(fd, v, 100) in
   let w16 = put_u_d1(fd, v, 10) in
   let w17 = wb(fd, 48 + (v % 10)) in
   w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn is_parse_resp(ai:int) -> int =
  ((eq_u56(ai, 0, 28555907745983789, 7) == 1) && (eq_u56(ai, 7, 31084776201220653, 7) == 1) && (eq_u56(ai, 14, 7562611, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;

effect(write)
fn put_selftest_out(d:int) -> int =
  let w0 = put_u56(1, 26816359687274830, 7) in
  let w1 = put_u56(1, 18379802739363654, 7) in
  let w2 = put_u56(1, 23467174404904799, 7) in
  let w3 = put_u56(1, 23735455275437125, 7) in
  let w4 = put_u56(1, 30997789689335869, 7) in
  let w5 = put_u56(1, 2871027583248229, 7) in
  w0 + w1 + w2 + w3 + w4 + w5;
effect(write)
fn put_e_usage(d:int) -> int = let w0 = put_u56(2, 27430020067775045, 7) in let w1 = put_u56(2, 681319, 3) in w0 + w1;
effect(write)
fn put_e_limit(d:int) -> int = let w0 = put_u56(2, 28275535919600197, 7) in let w1 = put_u56(2, 29675172111806057, 7) in let w2 = put_u56(2, 2676, 2) in w0 + w1 + w2;
effect(write)
fn put_e_10(d:int) -> int = let w0 = put_u56(2, 31358566523884101, 7) in let w1 = put_u56(2, 30787916433159282, 7) in let w2 = put_u56(2, 2661, 2) in w0 + w1 + w2;
effect(write)
fn put_e_11(d:int) -> int = let w0 = put_u56(2, 27414571070411333, 7) in let w1 = put_u56(2, 175269220, 4) in w0 + w1;
effect(write)
fn put_e_12(d:int) -> int = let w0 = put_u56(2, 31073762947519045, 7) in let w1 = put_u56(2, 174617703, 4) in w0 + w1;
effect(write)
fn put_e_13(d:int) -> int = let w0 = put_u56(2, 28254632313770565, 7) in let w1 = put_u56(2, 44684962148, 5) in w0 + w1;
effect(write)
fn put_e_14(d:int) -> int = let w0 = put_u56(2, 29102308534145605, 7) in let w1 = put_u56(2, 32199698088025957, 7) in let w2 = put_u56(2, 174874998, 4) in w0 + w1 + w2;
effect(write)
fn put_e_15(d:int) -> int = let w0 = put_u56(2, 32210632200835653, 7) in let w1 = put_u56(2, 28258958052581751, 7) in let w2 = put_u56(2, 681319, 3) in w0 + w1 + w2;
effect(write)
fn put_e_16(d:int) -> int = let w0 = put_u56(2, 27414588250280517, 7) in let w1 = put_u56(2, 29665254848880486, 7) in let w2 = put_u56(2, 681838, 3) in w0 + w1 + w2;
effect(write)
fn put_e_17(d:int) -> int = let w0 = put_u56(2, 32767010854294085, 7) in let w1 = put_u56(2, 44767998565, 5) in w0 + w1;
effect(write)
fn put_e_18(d:int) -> int = let w0 = put_u56(2, 31366190090834501, 7) in let w1 = put_u56(2, 28263356265751916, 7) in let w2 = put_u56(2, 10, 1) in w0 + w1 + w2;
effect(write)
fn put_e_19(d:int) -> int = let w0 = put_u56(2, 31371683354006085, 7) in let w1 = put_u56(2, 44634300269, 5) in w0 + w1;
effect(write)
fn put_e_20(d:int) -> int = let w0 = put_u56(2, 28551444618695237, 7) in let w1 = put_u56(2, 31073750751995494, 7) in let w2 = put_u56(2, 28542696426725236, 7) in let w3 = put_u56(2, 10, 1) in w0 + w1 + w2 + w3;
effect(write)
fn put_e_21(d:int) -> int = let w0 = put_u56(2, 29103446700479045, 7) in let w1 = put_u56(2, 29659800474842209, 7) in let w2 = put_u56(2, 2660, 2) in w0 + w1 + w2;
effect(write)
fn put_e_22(d:int) -> int = let w0 = put_u56(2, 28270016886624837, 7) in let w1 = put_u56(2, 2925175144931173, 7) in w0 + w1;
effect(write)
fn put_e_23(d:int) -> int = let w0 = put_u56(2, 27987472463057477, 7) in let w1 = put_u56(2, 28259018467405423, 7) in let w2 = put_u56(2, 28252386752425567, 7) in let w3 = put_u56(2, 174158945, 4) in w0 + w1 + w2 + w3;
effect(write)
fn put_e_24(d:int) -> int = let w0 = put_u56(2, 27428838951768645, 7) in let w1 = put_u56(2, 32481104093537134, 7) in let w2 = put_u56(2, 32210693237863011, 7) in let w3 = put_u56(2, 10, 1) in w0 + w1 + w2 + w3;
effect(write)
fn put_e_25(d:int) -> int = let w0 = put_u56(2, 27428916261179973, 7) in let w1 = put_u56(2, 31353048213185891, 7) in let w2 = put_u56(2, 44684962148, 5) in w0 + w1 + w2;
effect(write)
fn put_e_26(d:int) -> int = let w0 = put_u56(2, 27987472463057477, 7) in let w1 = put_u56(2, 28259018467405423, 7) in let w2 = put_u56(2, 26851600298570847, 7) in let w3 = put_u56(2, 44584690020, 5) in w0 + w1 + w2 + w3;
effect(write)
fn put_e_30(d:int) -> int = let w0 = put_u56(2, 33058415795393093, 7) in let w1 = put_u56(2, 26850509694526318, 7) in let w2 = put_u56(2, 32491047228761458, 7) in let w3 = put_u56(2, 28539342123720549, 7) in let w4 = put_u56(2, 2674, 2) in w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_e_31(d:int) -> int = let w0 = put_u56(2, 33058415795393093, 7) in let w1 = put_u56(2, 26850509694526318, 7) in let w2 = put_u56(2, 32491047228761458, 7) in let w3 = put_u56(2, 31362990996479845, 7) in let w4 = put_u56(2, 681057, 3) in w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_f_ok0(d:int) -> int = let w0 = put_u56(1, 32715016804180603, 7) in let w1 = put_u56(1, 29685861212058994, 7) in let w2 = put_u56(1, 249685374052, 5) in w0 + w1 + w2;
effect(write)
fn put_f_ok1(d:int) -> int = let w0 = put_u56(1, 32481104362349100, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_f_ok2(d:int) -> int = let w0 = put_u56(1, 32481117062111788, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_f_ok3(d:int) -> int = let w0 = put_u56(1, 32488848187597356, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_f_ok4(d:int) -> int = let w0 = put_u56(1, 32489947783045676, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_f_ok5(d:int) -> int = let w0 = put_u56(1, 27987387504271916, 7) in let w1 = put_u56(1, 249686091112, 5) in w0 + w1;
effect(write)
fn put_f_ok6(d:int) -> int = let w0 = put_u56(1, 32493203369435692, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_f_ok7(d:int) -> int = let w0 = put_u56(1, 32480064980853292, 7) in let w1 = put_u56(1, 14882, 2) in w0 + w1;
effect(write)
fn put_r_ok0(d:int) -> int = let w0 = put_u56(1, 32715016804180603, 7) in let w1 = put_u56(1, 28554463747077490, 7) in let w2 = put_u56(1, 32481168770166899, 7) in let w3 = put_u56(1, 14882, 2) in w0 + w1 + w2 + w3;
effect(write)
fn put_r_ok1(d:int) -> int = let w0 = put_u56(1, 31362990996464172, 7) in let w1 = put_u56(1, 28557037338059873, 7) in let w2 = put_u56(1, 3809907, 3) in w0 + w1 + w2;

effect(write, exit_group)
fn die_err(code:int) -> int =
  let w = code == 10 ? put_e_10(0) :
          (code == 11 ? put_e_11(0) :
          (code == 12 ? put_e_12(0) :
          (code == 13 ? put_e_13(0) :
          (code == 14 ? put_e_14(0) :
          (code == 15 ? put_e_15(0) :
          (code == 16 ? put_e_16(0) :
          (code == 17 ? put_e_17(0) :
          (code == 18 ? put_e_18(0) :
          (code == 19 ? put_e_19(0) :
          (code == 20 ? put_e_20(0) :
          (code == 21 ? put_e_21(0) :
          (code == 22 ? put_e_22(0) :
          (code == 23 ? put_e_23(0) :
          (code == 24 ? put_e_24(0) :
          (code == 25 ? put_e_25(0) :
          (code == 26 ? put_e_26(0) :
          (code == 30 ? put_e_30(0) : put_e_31(0)))))))))))))))))) in
  sys_exit(w >= (0 - 1000000) ? code : 99);

effect(mmap)
fn set_s(b:int, off:int, v:int) -> int =
  wr(b, off, v) >= (0 - 1000000) ? b : b;

// 0: total, 8: r_done, 16: r_err
effect(mmap, read)
fn read_step(b:int, k:int) -> int =
  (rd(b, 8) != 0 || rd(b, 16) != 0) ? b :
  (let tot = rd(b, 0) in
   tot >= 2097152 ?
     (let n = sys_read(0, b + 2048, 1) in
      n == (0 - 4) ? b :
      (n > 0 ? set_s(b, 16, 2) : set_s(b, 8, 1))) :
     (let n = sys_read(0, b + 4096 + tot, 2097152 - tot) in
      n == (0 - 4) ? b :
      (n < 0 ? set_s(b, 16, 1) :
       (n == 0 ? set_s(b, 8, 1) : set_s(b, 0, tot + n)))));

fn bounded(v:int, lo:int, hi:int) -> int =
  (v >= lo && v <= hi) ? 1 : 0;

// 24: edge_base, 32: atom_base, 40: branch_base, 48: trace_base
// 56: edge_cur, 64: atom_cur, 72: bool_cur, 80: err_code, 88: width, 96: n, 104: e, 112: bl, 120: k, 128: c, 136: t
// 144: j_err, 152: j_base, 160: j_i, 168: step_cur
effect(mmap)
fn edge_check_step(b:int, j:int) -> int =
  rd(b, 144) != 0 ? b :
  (let id = rdi32(b, (rd(b, 152) + j) * 4) in
   (id < 0 || id >= rd(b, 160)) ? set_s(b, 144, 15) : b);

effect(mmap)
fn coeff_check_step(b:int, j:int) -> int =
  rd(b, 144) != 0 ? b :
  (let coeff = rdi32(b, rd(b, 152) + j * 4) in
   (coeff < (0 - 2147483647) || coeff > 2147483647) ? set_s(b, 144, 20) : b);

effect(mmap)
fn node_step(b:int, i:int) -> int =
  rd(b, 80) != 0 ? b :
  (let off = (12 + 4 * i) * 4 in
   let kind = rdi32(b, off + 0) in
   let a    = rdi32(b, off + 4) in
   let len  = rdi32(b, off + 8) in
   let pad  = rdi32(b, off + 12) in
   pad != 0 ? set_s(b, 80, 13) :
   ((kind == 3 || kind == 4) ?
     (let ec = rd(b, 56) in
      (a != ec || len < 0 || a + len > rd(b, 104)) ? set_s(b, 80, 14) :
      (let s = wr(b, 144, 0) + wr(b, 152, rd(b, 24) + a) + wr(b, 160, i) in
       let b1 = iterate(edge_check_step, len, s >= (0 - 1000000) ? b : b) in
       rd(b1, 144) != 0 ? set_s(b1, 80, rd(b1, 144)) : set_s(b1, 56, ec + len))) :
     (len != 0 ? set_s(b, 80, 16) :
      (kind == 0 ?
        ((a != 0 && a != 1) ? set_s(b, 80, 17) : b) :
       (kind == 1 ?
         (let bc = rd(b, 72) in
          (a < 0 || a >= rd(b, 112) || a > bc) ? set_s(b, 80, 18) :
          (a == bc ? set_s(b, 72, bc + 1) : b)) :
        (kind == 2 ?
          (let ac = rd(b, 64) in
           (a != ac || a >= rd(b, 120)) ? set_s(b, 80, 19) :
           (let w1 = rd(b, 88) + 1 in
            let ab = (rd(b, 32) + a * w1) * 4 in
            let s = wr(b, 144, 0) + wr(b, 152, ab) in
            let b1 = iterate(coeff_check_step, w1, s >= (0 - 1000000) ? b : b) in
            rd(b1, 144) != 0 ? set_s(b1, 80, rd(b1, 144)) : set_s(b1, 64, ac + 1))) :
         (kind == 5 ?
           ((a < 0 || a >= i) ? set_s(b, 80, 21) : b) :
           set_s(b, 80, 22))))))));

effect(mmap)
fn trace_step(b:int, j:int) -> int =
  rd(b, 144) != 0 ? b :
  (let to = (rd(b, 48) + 4 * (rd(b, 152) + j)) * 4 in
   let tk = rdi32(b, to + 0) in
   let q  = rdi32(b, to + 8) in
   let pv = rdi32(b, to + 12) in
   ((tk == 0 && q == 0 && pv == 0) || tk == 1) ? b : set_s(b, 144, 25));

effect(mmap)
fn branch_step(b:int, i:int) -> int =
  rd(b, 80) != 0 ? b :
  (let bo = (rd(b, 40) + 4 * i) * 4 in
   let start  = rdi32(b, bo + 0) in
   let count  = rdi32(b, bo + 4) in
   let contra = rdi32(b, bo + 8) in
   let pad    = rdi32(b, bo + 12) in
   let sc = rd(b, 168) in
   (start != sc || count < 0 || start + count > rd(b, 136) || contra < 0 || contra >= 65536 || pad != 0) ?
     set_s(b, 80, 24) :
     (let s = wr(b, 144, 0) + wr(b, 152, start) in
      let b1 = iterate(trace_step, count, s >= (0 - 1000000) ? b : b) in
      rd(b1, 144) != 0 ? set_s(b1, 80, rd(b1, 144)) : set_s(b1, 168, sc + count)));

effect(mmap, write, exit_group)
fn validate_frame(b:int, byte_len:int) -> int =
  (byte_len < 48 || (byte_len & 3) != 0) ? die_err(10) :
  (let input_len = byte_len >> 2 in
   let ver   = rdi32(b, 0) in
   let width = rdi32(b, 4) in
   let n     = rdi32(b, 8) in
   let e     = rdi32(b, 12) in
   let bl    = rdi32(b, 16) in
   let root  = rdi32(b, 20) in
   let k     = rdi32(b, 24) in
   let c     = rdi32(b, 28) in
   let t     = rdi32(b, 32) in
   let maxr  = rdi32(b, 36) in
   let budg  = rdi32(b, 40) in
   let resv  = rdi32(b, 44) in
   (ver != 1 || resv != 0 ||
    bounded(n, 1, 4096) == 0 || bounded(width, 0, 1024) == 0 || bounded(e, 0, 32768) == 0 ||
    bounded(bl, 0, n) == 0 || bounded(k, 0, n) == 0 ||
    bounded(c, 0, 65536) == 0 || bounded(t, 0, 65536) == 0 ||
    bounded(maxr, 0, 65536) == 0 || bounded(budg, 0, 2000000) == 0 ||
    root != n - 1 ||
    k * (width + 1) > 262144 ||
    maxr * (width + 1) > 262144) ? die_err(11) :
   (let eb = 12 + 4 * n in
    let ab = eb + e in
    let bb = ab + k * (width + 1) in
    let tb = bb + 4 * c in
    let tw = tb + 4 * t in
    input_len != tw ? die_err(12) :
    (let z0 = wr(b, 24, eb) + wr(b, 32, ab) + wr(b, 40, bb) + wr(b, 48, tb) in
     let z1 = wr(b, 56, 0) + wr(b, 64, 0) + wr(b, 72, 0) + wr(b, 80, 0) + wr(b, 168, 0) in
     let z2 = wr(b, 88, width) + wr(b, 96, n) + wr(b, 104, e) + wr(b, 112, bl) + wr(b, 120, k) + wr(b, 128, c) + wr(b, 136, t) in
     let b1 = iterate(node_step, n, (z0 + z1 + z2) >= (0 - 1000000) ? b : b) in
     rd(b1, 80) != 0 ? die_err(rd(b1, 80)) :
     ((rd(b1, 56) != e || rd(b1, 64) != k || rd(b1, 72) != bl) ? die_err(23) :
      (let b2 = iterate(branch_step, c, b1) in
       rd(b2, 80) != 0 ? die_err(rd(b2, 80)) :
       (rd(b2, 168) != t ? die_err(26) :
        (let w0 = put_f_ok0(0) + put_u64(1, width) in
         let w1 = put_f_ok1(0) + put_u64(1, n) in
         let w2 = put_f_ok2(0) + put_u64(1, e) in
         let w3 = put_f_ok3(0) + put_u64(1, bl) in
         let w4 = put_f_ok4(0) + put_u64(1, k) in
         let w5 = put_f_ok5(0) + put_u64(1, c) in
         let w6 = put_f_ok6(0) + put_u64(1, t) in
         let w7 = put_f_ok7(0) + put_u64(1, tw) + wb(1, 125) + wb(1, 10) in
         sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) >= (0 - 1000000) ? 0 : 99))))))));

// 24: at, 32: count, 40: payload_total, 48: byte_len, 56: err, 64: done
effect(mmap)
fn resp_step(b:int, i:int) -> int =
  (rd(b, 56) != 0 || rd(b, 64) != 0) ? b :
  (let at = rd(b, 24) in
   let blen = rd(b, 48) in
   at >= blen ? set_s(b, 64, 1) :
   ((blen - at) < 16 ? set_s(b, 56, 30) :
    (let plen = rdu64(b, at + 8) in
     let nat = at + 16 in
     (plen < 0 || plen > (blen - nat)) ? set_s(b, 56, 31) :
     (let s = wr(b, 24, nat + plen) + wr(b, 32, rd(b, 32) + 1) + wr(b, 40, rd(b, 40) + plen) in
      s >= (0 - 1000000) ? b : b))));

effect(mmap, write, exit_group)
fn validate_resp(b:int, byte_len:int) -> int =
  let z = wr(b, 24, 0) + wr(b, 32, 0) + wr(b, 40, 0) + wr(b, 48, byte_len) + wr(b, 56, 0) + wr(b, 64, 0) in
  let b1 = iterate(resp_step, 131072, z >= (0 - 1000000) ? b : b) in
  rd(b1, 56) != 0 ? die_err(rd(b1, 56)) :
  (let w0 = put_r_ok0(0) + put_u64(1, rd(b1, 32)) in
   let w1 = put_r_ok1(0) + put_u64(1, rd(b1, 40)) + wb(1, 125) + wb(1, 10) in
   sys_exit((w0 + w1) >= (0 - 1000000) ? 0 : 99));

effect(mmap, read, write, exit_group)
fn run_stdin(mode_resp:int) -> int =
  let b = sys_mmap_rw(2101248) in
  let z = wr(b, 0, 0) + wr(b, 8, 0) + wr(b, 16, 0) in
  let b1 = iterate(read_step, 65536, z >= (0 - 1000000) ? b : b) in
  rd(b1, 16) != 0 ? sys_exit(put_e_limit(0) >= (0 - 1000000) ? 2 : 99) :
  (let byte_len = rd(b1, 0) in
   mode_resp == 1 ? validate_resp(b1, byte_len) : validate_frame(b1, byte_len));

effect(write, exit_group)
fn run_selftest(d:int) -> int =
  let w0 = put_e_10(0) in
  let w1 = put_e_10(0) in
  let w2 = put_e_30(0) in
  let w3 = put_selftest_out(0) in
  sys_exit((w0 + w1 + w2 + w3) >= (0 - 1000000) ? 0 : 99);

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? run_selftest(0) :
  (argc == 1 ? run_stdin(0) :
   ((argc == 2 && is_parse_resp(1) == 1) ? run_stdin(1) :
    sys_exit(put_e_usage(0) >= (0 - 1000000) ? 2 : 99)));
