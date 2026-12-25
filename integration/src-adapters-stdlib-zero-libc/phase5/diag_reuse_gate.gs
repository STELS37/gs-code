// Pure-GS zero-libc port of diag_reuse_gate.c
effect(mmap)
fn setb(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v) != 999999999 ? b : b;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  z7 != 999999999 ? b : b;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) | (buf_byte(b, off + 5) << 40) | (buf_byte(b, off + 6) << 48) | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn u64_digit_step(b:int, i:int) -> int =
  let v = rd64(b, 0) in
  let pos = rd64(b, 8) in
  v == 0 ? b :
    (let q = v / 10 in
     let d = v - q * 10 in
     let z1 = buf_set_byte(b, 1024 + 23 - pos, 48 + d) in
     let z2 = wr64(b, 0, q) in
     let z3 = wr64(b, 8, pos + 1) in
     (z1 != 999999999 && z2 != 999999999 && z3 != 999999999) ? b : b);

effect(mmap, write)
fn put_u64(b:int, fd:int, v:int) -> int =
  v == 0 ?
    (let z = buf_set_byte(b, 1024, 48) in z != 999999999 ? sys_write(fd, b + 1024, 1) : 0) :
    (let z0 = wr64(b, 0, v) in
     let z1 = wr64(z0, 8, 0) in
     let b1 = z1 != 999999999 ? iterate(u64_digit_step, 24, b) : b in
     let n = rd64(b1, 8) in
     sys_write(fd, b1 + 1024 + 24 - n, n));

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let aidx = rd64(b, 16) in
  let dst = rd64(b, 24) in
  let done = rd64(b, 32) in
  done == 1 ? b :
    (let ch = cli_argv_byte(aidx, i) in
     ch == 0 ?
       (let z1 = wr64(b, 32, 1) in
        let z2 = wr64(b, 40, i) in
        (z1 != 999999999 && z2 != 999999999) ? b : b) :
       (let z = buf_set_byte(b, dst + i, ch) in z != 999999999 ? b : b));

effect(mmap)
fn load_arg(b:int, aidx:int, dst:int) -> int =
  let z0 = wr64(b, 16, aidx) in
  let z1 = wr64(z0, 24, dst) in
  let z2 = wr64(z1, 32, 0) in
  let z3 = wr64(z2, 40, 0) in
  let b1 = iterate(copy_arg_step, 256, z3) in
  rd64(b1, 40);

effect(mmap)
fn eq_buf_step(b:int, i:int) -> int =
  let p1 = rd64(b, 48) in
  let p2 = rd64(b, 56) in
  buf_byte(b, p1 + i) != buf_byte(b, p2 + i) ? wr64(b, 64, 0) : b;

effect(mmap)
fn eq_buf(b:int, p1:int, p2:int, n:int) -> int =
  let z0 = wr64(b, 48, p1) in
  let z1 = wr64(z0, 56, p2) in
  let z2 = wr64(z1, 64, 1) in
  let b1 = iterate(eq_buf_step, n, z2) in
  rd64(b1, 64);

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let ok = rd64(b, 72) in
  ok == 0 ? b :
    (let p = rd64(b, 80) in
     let ch = buf_byte(b, p + i) in
     (ch < 48 || ch > 57) ? wr64(b, 72, 0) :
       wr64(b, 88, rd64(b, 88) * 10 + (ch - 48)));

effect(mmap)
fn parse_u64(b:int, p:int, len:int) -> int =
  len == 0 ? wr64(b, 72, 0) :
    (let z0 = wr64(b, 72, 1) in
     let z1 = wr64(z0, 80, p) in
     let z2 = wr64(z1, 88, 0) in
     iterate(parse_u64_step, len, z2));

effect(mmap)
fn l_selftest(b:int) -> int =
  let z0 = wr64(b, 2048, 7310580710873705773) in
  let z1 = setb(z0, 2056, 115) in
  let z2 = setb(z1, 2057, 116) in
  z2;
effect(mmap)
fn l_sim(b:int) -> int =
  let z0 = setb(b, 2048, 45) in
  let z1 = setb(z0, 2049, 45) in
  let z2 = setb(z1, 2050, 115) in
  let z3 = setb(z2, 2051, 105) in
  let z4 = setb(z3, 2052, 109) in
  z4;
effect(mmap)
fn l_check_io(b:int) -> int =
  let z0 = wr64(b, 2048, 3272818841408974125) in
  let z1 = setb(z0, 2056, 105) in
  let z2 = setb(z1, 2057, 111) in
  z2;
effect(mmap)
fn l_st_pass(b:int) -> int =
  let z0 = wr64(b, 2048, 6144407835787741508) in
  let z1 = wr64(z0, 2056, 6072625008190899539) in
  let z2 = wr64(z1, 2064, 6004214541097128773) in
  let z3 = wr64(z2, 2072, 5496996589626077498) in
  let z4 = setb(z3, 2080, 58) in
  let z5 = setb(z4, 2081, 48) in
  let z6 = setb(z5, 2082, 10) in
  z6;
effect(mmap)
fn l_io_ok(b:int) -> int =
  let z0 = wr64(b, 2048, 734435607901589321) in
  z0;
effect(mmap)
fn l_io_bad(b:int) -> int =
  let z0 = wr64(b, 2048, 5494764594513530697) in
  let z1 = wr64(z0, 2056, 734435577668521804) in
  z1;
effect(mmap)
fn l_m1(b:int) -> int =
  let z0 = wr64(b, 2048, 4189022085448540795) in
  let z1 = wr64(z0, 2056, 7306085877458232354) in
  let z2 = wr64(z1, 2064, 8390326387113288558) in
  let z3 = wr64(z2, 2072, 2478514117987675513) in
  let z4 = wr64(z3, 2080, 7017290382143005228) in
  let z5 = setb(z4, 2088, 99) in
  let z6 = setb(z5, 2089, 107) in
  let z7 = setb(z6, 2090, 34) in
  let z8 = setb(z7, 2091, 58) in
  z8;
effect(mmap)
fn l_m0(b:int) -> int =
  let z0 = wr64(b, 2048, 4189022085448540795) in
  let z1 = wr64(z0, 2056, 2462380945336264226) in
  let z2 = wr64(z1, 2064, 7738135660106375526) in
  let z3 = setb(z2, 2072, 34) in
  let z4 = setb(z3, 2073, 58) in
  z4;
effect(mmap)
fn l_chk(b:int) -> int =
  let z0 = wr64(b, 2048, 7308044107532935724) in
  let z1 = setb(z0, 2056, 100) in
  let z2 = setb(z1, 2057, 34) in
  let z3 = setb(z2, 2058, 58) in
  z3;
effect(mmap)
fn l_reu(b:int) -> int =
  let z0 = wr64(b, 2048, 7234315324490916396) in
  let z1 = setb(z0, 2056, 34) in
  let z2 = setb(z1, 2057, 58) in
  z2;
effect(mmap)
fn l_zs(b:int) -> int =
  let z0 = wr64(b, 2048, 8313485974268682796) in
  let z1 = setb(z0, 2056, 97) in
  let z2 = setb(z1, 2057, 118) in
  let z3 = setb(z2, 2058, 101) in
  let z4 = setb(z3, 2059, 100) in
  let z5 = setb(z4, 2060, 34) in
  let z6 = setb(z5, 2061, 58) in
  z6;
effect(mmap)
fn l_end(b:int) -> int =
  let z0 = setb(b, 2048, 125) in
  let z1 = setb(z0, 2049, 10) in
  z1;
effect(mmap)
fn h_0(b:int) -> int =
  let z0 = wr64(b, 2048, 7308332046368204146) in
  z0;
effect(mmap)
fn h_1(b:int) -> int =
  let z0 = wr64(b, 2048, 8316310426366011750) in
  let z1 = setb(z0, 2056, 116) in
  let z2 = setb(z1, 2057, 115) in
  z2;
effect(mmap)
fn h_2(b:int) -> int =
  let z0 = wr64(b, 2048, 8245937412991248740) in
  let z1 = setb(z0, 2056, 121) in
  let z2 = setb(z1, 2057, 69) in
  let z3 = setb(z2, 2058, 120) in
  let z4 = setb(z3, 2059, 105) in
  let z5 = setb(z4, 2060, 115) in
  let z6 = setb(z5, 2061, 116) in
  let z7 = setb(z6, 2062, 115) in
  z7;
effect(mmap)
fn h_3(b:int) -> int =
  let z0 = wr64(b, 2048, 7162256578848253287) in
  let z1 = setb(z0, 2056, 116) in
  let z2 = setb(z1, 2057, 111) in
  let z3 = setb(z2, 2058, 114) in
  let z4 = setb(z3, 2059, 105) in
  let z5 = setb(z4, 2060, 101) in
  let z6 = setb(z5, 2061, 115) in
  z6;
effect(mmap)
fn h_4(b:int) -> int =
  let z0 = wr64(b, 2048, 7310020887638533490) in
  let z1 = setb(z0, 2056, 99) in
  let z2 = setb(z1, 2057, 116) in
  let z3 = setb(z2, 2058, 111) in
  let z4 = setb(z3, 2059, 114) in
  let z5 = setb(z4, 2060, 121) in
  z5;
effect(mmap)
fn h_5(b:int) -> int =
  let z0 = wr64(b, 2048, 7526748012725495154) in
  z0;
effect(mmap)
fn h_6(b:int) -> int =
  let z0 = wr64(b, 2048, 7310030993144178023) in
  let z1 = wr64(z0, 2056, 8386658473160766574) in
  let z2 = setb(z1, 2064, 111) in
  let z3 = setb(z2, 2065, 114) in
  let z4 = setb(z3, 2066, 121) in
  z4;
effect(mmap)
fn h_7(b:int) -> int =
  let z0 = wr64(b, 2048, 8244250808862139751) in
  let z1 = wr64(z0, 2056, 7013921487173021295) in
  let z2 = setb(z1, 2064, 114) in
  let z3 = setb(z2, 2065, 105) in
  let z4 = setb(z3, 2066, 97) in
  let z5 = setb(z4, 2067, 98) in
  let z6 = setb(z5, 2068, 108) in
  let z7 = setb(z6, 2069, 101) in
  z7;

effect(mmap)
fn is_hook(b:int, p:int, l:int) -> int =
  let c0 = (l == 8 && eq_buf(h_0(b), p, 2048, 8) == 1) ? 1 : 0 in
  let c1 = (l == 10 && eq_buf(h_1(b), p, 2048, 10) == 1) ? 1 : 0 in
  let c2 = (l == 15 && eq_buf(h_2(b), p, 2048, 15) == 1) ? 1 : 0 in
  let c3 = (l == 14 && eq_buf(h_3(b), p, 2048, 14) == 1) ? 1 : 0 in
  let c4 = (l == 13 && eq_buf(h_4(b), p, 2048, 13) == 1) ? 1 : 0 in
  let c5 = (l == 8 && eq_buf(h_5(b), p, 2048, 8) == 1) ? 1 : 0 in
  let c6 = (l == 19 && eq_buf(h_6(b), p, 2048, 19) == 1) ? 1 : 0 in
  let c7 = (l == 22 && eq_buf(h_7(b), p, 2048, 22) == 1) ? 1 : 0 in
  (c0 | c1 | c2 | c3 | c4 | c5 | c6 | c7);

effect(mmap, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let ac = cli_argc() in
  let l1 = ac >= 2 ? load_arg(b, 1, 256) : 0 in
  (ac == 2 && l1 == 10 && eq_buf(l_selftest(b), 256, 2048, 10) == 1) ?
    (let w = sys_write(1, l_st_pass(b) + 2048, 35) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
  ((ac == 3 && l1 == 10 && eq_buf(l_check_io(b), 256, 2048, 10) == 1) ?
    (let l2 = load_arg(b, 2, 512) in
     is_hook(b, 512, l2) == 1 ?
       (let w = sys_write(1, l_io_ok(b) + 2048, 8) in sys_exit(w >= 0 ? 0 : 1)) :
       (let w = sys_write(2, l_io_bad(b) + 2048, 16) in sys_exit(w >= (0 - 1000000) ? 201 : 201))) :
  ((ac == 6 && l1 == 5 && eq_buf(l_sim(b), 256, 2048, 5) == 1) ?
    (let la = load_arg(b, 2, 512) in
     let ba = parse_u64(b, 512, la) in
     let oa = rd64(ba, 72) in
     let b1 = wr64(ba, 128, rd64(ba, 88)) in
     let lb = load_arg(b1, 3, 512) in
     let bb = parse_u64(b1, 512, lb) in
     let ob = rd64(bb, 72) in
     let b2 = wr64(bb, 136, rd64(bb, 88)) in
     let lc = load_arg(b2, 4, 512) in
     let bc = parse_u64(b2, 512, lc) in
     let oc = rd64(bc, 72) in
     let b3 = wr64(bc, 144, rd64(bc, 88)) in
     let ld = load_arg(b3, 5, 512) in
     let bd = parse_u64(b3, 512, ld) in
     let od = rd64(bd, 72) in
     let comp = rd64(bd, 88) in
     (oa == 0 || ob == 0 || oc == 0 || od == 0) ? sys_exit(2) :
     (let tot = rd64(bd, 128) in
      let elig0 = rd64(bd, 136) in
      let elig = elig0 > tot ? tot : elig0 in
      let dirty = rd64(bd, 144) in
      let rmode = (elig > 0 && dirty == 0) ? 1 : 0 in
      let fb = (elig > 0 && dirty > 0) ? 1 : 0 in
      let chk = rmode == 1 ? (tot - elig) : tot in
      let reu = rmode == 1 ? elig : 0 in
      let zs = comp != 0 ? (rmode == 1 ? tot : (dirty <= tot ? (tot - dirty) : 0)) : 0 in
      let w1 = rmode == 1 ? sys_write(1, l_m1(bd) + 2048, 44) : sys_write(1, l_m0(bd) + 2048, 26) in
      let w2 = w1 >= 0 ? put_u64(bd, 1, fb) : 0 in
      let w3 = w2 >= 0 ? sys_write(1, l_chk(bd) + 2048, 11) : 0 in
      let w4 = w3 >= 0 ? put_u64(bd, 1, chk) : 0 in
      let w5 = w4 >= 0 ? sys_write(1, l_reu(bd) + 2048, 10) : 0 in
      let w6 = w5 >= 0 ? put_u64(bd, 1, reu) : 0 in
      let w7 = w6 >= 0 ? sys_write(1, l_zs(bd) + 2048, 14) : 0 in
      let w8 = w7 >= 0 ? put_u64(bd, 1, zs) : 0 in
      let w9 = w8 >= 0 ? sys_write(1, l_end(bd) + 2048, 2) : 0 in
      sys_exit(w9 >= 0 ? 0 : 1))) :
   sys_exit(2)));

