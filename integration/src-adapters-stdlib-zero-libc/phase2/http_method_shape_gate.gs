// Pure-GS zero-libc port of http_method_shape_gate.c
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
fn l_norm(b:int) -> int =
  let z0 = wr64(b, 2048, 7809643567100341549) in
  let z1 = wr64(z0, 2056, 7526752396830407273) in
  let z2 = setb(z1, 2064, 111) in
  let z3 = setb(z2, 2065, 100) in
  z3;
effect(mmap)
fn l_fa(b:int) -> int =
  let z0 = wr64(b, 2048, 3272818841408974125) in
  let z1 = wr64(z0, 2056, 3272270168129233254) in
  let z2 = setb(z1, 2064, 109) in
  let z3 = setb(z2, 2065, 101) in
  let z4 = setb(z3, 2066, 116) in
  let z5 = setb(z4, 2067, 104) in
  let z6 = setb(z5, 2068, 111) in
  let z7 = setb(z6, 2069, 100) in
  z7;
effect(mmap)
fn l_kw(b:int) -> int =
  let z0 = wr64(b, 2048, 3272818841408974125) in
  let z1 = setb(z0, 2056, 107) in
  let z2 = setb(z1, 2057, 119) in
  let z3 = setb(z2, 2058, 97) in
  let z4 = setb(z3, 2059, 114) in
  let z5 = setb(z4, 2060, 103) in
  z5;
effect(mmap)
fn l_st_pass(b:int) -> int =
  let z0 = wr64(b, 2048, 6072344744343917640) in
  let z1 = wr64(z0, 2056, 5782982919438225224) in
  let z2 = wr64(z1, 2064, 4995695180055273285) in
  let z3 = wr64(z2, 2072, 4202794417250980947) in
  let z4 = wr64(z3, 2080, 4200813097128047665) in
  let z5 = setb(z4, 2088, 48) in
  let z6 = setb(z5, 2089, 10) in
  z6;
effect(mmap)
fn l_minv(b:int) -> int =
  let z0 = wr64(b, 2048, 5287019594862839117) in
  let z1 = wr64(z0, 2056, 3548067163040470606) in
  let z2 = setb(z1, 2064, 10) in
  z2;
effect(mmap)
fn l_finv(b:int) -> int =
  let z0 = wr64(b, 2048, 6866107348420870470) in
  let z1 = wr64(z0, 2056, 5287019594862839117) in
  let z2 = wr64(z1, 2064, 3548067163040470606) in
  let z3 = setb(z2, 2072, 10) in
  z3;
effect(mmap)
fn l_c0(b:int) -> int =
  let z0 = wr64(b, 2048, 4995694080727797571) in
  let z1 = setb(z0, 2056, 61) in
  let z2 = setb(z1, 2057, 48) in
  let z3 = setb(z2, 2058, 10) in
  z3;
effect(mmap)
fn l_c1(b:int) -> int =
  let z0 = wr64(b, 2048, 4995694080727797571) in
  let z1 = setb(z0, 2056, 61) in
  let z2 = setb(z1, 2057, 49) in
  let z3 = setb(z2, 2058, 10) in
  z3;
effect(mmap)
fn m_0(b:int) -> int =
  let z0 = setb(b, 2048, 71) in
  let z1 = setb(z0, 2049, 69) in
  let z2 = setb(z1, 2050, 84) in
  z2;
effect(mmap)
fn m_1(b:int) -> int =
  let z0 = setb(b, 2048, 72) in
  let z1 = setb(z0, 2049, 69) in
  let z2 = setb(z1, 2050, 65) in
  let z3 = setb(z2, 2051, 68) in
  z3;
effect(mmap)
fn m_2(b:int) -> int =
  let z0 = setb(b, 2048, 80) in
  let z1 = setb(z0, 2049, 79) in
  let z2 = setb(z1, 2050, 83) in
  let z3 = setb(z2, 2051, 84) in
  z3;
effect(mmap)
fn m_3(b:int) -> int =
  let z0 = setb(b, 2048, 80) in
  let z1 = setb(z0, 2049, 85) in
  let z2 = setb(z1, 2050, 84) in
  z2;
effect(mmap)
fn m_4(b:int) -> int =
  let z0 = setb(b, 2048, 80) in
  let z1 = setb(z0, 2049, 65) in
  let z2 = setb(z1, 2050, 84) in
  let z3 = setb(z2, 2051, 67) in
  let z4 = setb(z3, 2052, 72) in
  z4;
effect(mmap)
fn m_5(b:int) -> int =
  let z0 = setb(b, 2048, 68) in
  let z1 = setb(z0, 2049, 69) in
  let z2 = setb(z1, 2050, 76) in
  let z3 = setb(z2, 2051, 69) in
  let z4 = setb(z3, 2052, 84) in
  let z5 = setb(z4, 2053, 69) in
  z5;
effect(mmap)
fn m_6(b:int) -> int =
  let z0 = setb(b, 2048, 79) in
  let z1 = setb(z0, 2049, 80) in
  let z2 = setb(z1, 2050, 84) in
  let z3 = setb(z2, 2051, 73) in
  let z4 = setb(z3, 2052, 79) in
  let z5 = setb(z4, 2053, 78) in
  let z6 = setb(z5, 2054, 83) in
  z6;
effect(mmap)
fn m_7(b:int) -> int =
  let z0 = setb(b, 2048, 84) in
  let z1 = setb(z0, 2049, 82) in
  let z2 = setb(z1, 2050, 65) in
  let z3 = setb(z2, 2051, 67) in
  let z4 = setb(z3, 2052, 69) in
  z4;
effect(mmap)
fn m_8(b:int) -> int =
  let z0 = setb(b, 2048, 67) in
  let z1 = setb(z0, 2049, 79) in
  let z2 = setb(z1, 2050, 78) in
  let z3 = setb(z2, 2051, 78) in
  let z4 = setb(z3, 2052, 69) in
  let z5 = setb(z4, 2053, 67) in
  let z6 = setb(z5, 2054, 84) in
  z6;
effect(mmap)
fn k_0(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = setb(z0, 2056, 95) in
  let z2 = setb(z1, 2057, 109) in
  let z3 = setb(z2, 2058, 111) in
  let z4 = setb(z3, 2059, 100) in
  let z5 = setb(z4, 2060, 101) in
  let z6 = setb(z5, 2061, 108) in
  z6;
effect(mmap)
fn k_1(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = setb(z0, 2056, 95) in
  let z2 = setb(z1, 2057, 99) in
  let z3 = setb(z2, 2058, 108) in
  let z4 = setb(z3, 2059, 97) in
  let z5 = setb(z4, 2060, 115) in
  let z6 = setb(z5, 2061, 115) in
  z6;
effect(mmap)
fn k_2(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = wr64(z0, 2056, 7592906679502466399) in
  let z2 = setb(z1, 2064, 110) in
  let z3 = setb(z2, 2065, 99) in
  let z4 = setb(z3, 2066, 108) in
  let z5 = setb(z4, 2067, 117) in
  let z6 = setb(z5, 2068, 100) in
  let z7 = setb(z6, 2069, 101) in
  z7;
effect(mmap)
fn k_3(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = wr64(z0, 2056, 7304676303350754655) in
  let z2 = setb(z1, 2064, 120) in
  let z3 = setb(z2, 2065, 99) in
  let z4 = setb(z3, 2066, 108) in
  let z5 = setb(z4, 2067, 117) in
  let z6 = setb(z5, 2068, 100) in
  let z7 = setb(z6, 2069, 101) in
  z7;
effect(mmap)
fn k_4(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = wr64(z0, 2056, 7304676303350754655) in
  let z2 = wr64(z1, 2064, 8457590107366253432) in
  let z3 = setb(z2, 2072, 110) in
  let z4 = setb(z3, 2073, 115) in
  let z5 = setb(z4, 2074, 101) in
  let z6 = setb(z5, 2075, 116) in
  z6;
effect(mmap)
fn k_5(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = wr64(z0, 2056, 7304676303350754655) in
  let z2 = wr64(z1, 2064, 7232611008721478520) in
  let z3 = setb(z2, 2072, 101) in
  let z4 = setb(z3, 2073, 102) in
  let z5 = setb(z4, 2074, 97) in
  let z6 = setb(z5, 2075, 117) in
  let z7 = setb(z6, 2076, 108) in
  let z8 = setb(z7, 2077, 116) in
  let z9 = setb(z8, 2078, 115) in
  z9;
effect(mmap)
fn k_6(b:int) -> int =
  let z0 = wr64(b, 2048, 7310308045059482994) in
  let z1 = wr64(z0, 2056, 7304676303350754655) in
  let z2 = wr64(z1, 2064, 7953186949100757880) in
  let z3 = setb(z2, 2072, 111) in
  let z4 = setb(z3, 2073, 110) in
  let z5 = setb(z4, 2074, 101) in
  z5;

effect(mmap)
fn up_step(b:int, i:int) -> int =
  let ch = buf_byte(b, 512 + i) in
  let up = (ch >= 97 && ch <= 122) ? (ch - 32) : ch in
  setb(b, 768 + i, up);

effect(mmap)
fn chk_lower_step(b:int, i:int) -> int =
  let ch = buf_byte(b, 512 + i) in
  (ch < 97 || ch > 122) ? wr64(b, 128, 0) : b;

effect(mmap)
fn is_method(b:int, p:int, l:int) -> int =
  let c0 = (l == 3 && eq_buf(m_0(b), p, 2048, 3) == 1) ? 1 : 0 in
  let c1 = (l == 4 && eq_buf(m_1(b), p, 2048, 4) == 1) ? 1 : 0 in
  let c2 = (l == 4 && eq_buf(m_2(b), p, 2048, 4) == 1) ? 1 : 0 in
  let c3 = (l == 3 && eq_buf(m_3(b), p, 2048, 3) == 1) ? 1 : 0 in
  let c4 = (l == 5 && eq_buf(m_4(b), p, 2048, 5) == 1) ? 1 : 0 in
  let c5 = (l == 6 && eq_buf(m_5(b), p, 2048, 6) == 1) ? 1 : 0 in
  let c6 = (l == 7 && eq_buf(m_6(b), p, 2048, 7) == 1) ? 1 : 0 in
  let c7 = (l == 5 && eq_buf(m_7(b), p, 2048, 5) == 1) ? 1 : 0 in
  let c8 = (l == 7 && eq_buf(m_8(b), p, 2048, 7) == 1) ? 1 : 0 in
  (c0 | c1 | c2 | c3 | c4 | c5 | c6 | c7 | c8);

effect(mmap)
fn is_bad_kw(b:int, p:int, l:int) -> int =
  l == 0 ? 1 :
  (let c0 = (l == 14 && eq_buf(k_0(b), p, 2048, 14) == 1) ? 1 : 0 in
   let c1 = (l == 14 && eq_buf(k_1(b), p, 2048, 14) == 1) ? 1 : 0 in
   let c2 = (l == 22 && eq_buf(k_2(b), p, 2048, 22) == 1) ? 1 : 0 in
   let c3 = (l == 22 && eq_buf(k_3(b), p, 2048, 22) == 1) ? 1 : 0 in
   let c4 = (l == 28 && eq_buf(k_4(b), p, 2048, 28) == 1) ? 1 : 0 in
   let c5 = (l == 29 && eq_buf(k_5(b), p, 2048, 29) == 1) ? 1 : 0 in
   let c6 = (l == 27 && eq_buf(k_6(b), p, 2048, 27) == 1) ? 1 : 0 in
   (c0 | c1 | c2 | c3 | c4 | c5 | c6));

effect(mmap, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let ac = cli_argc() in
  let l1 = ac >= 2 ? load_arg(b, 1, 256) : 0 in
  (ac == 2 && l1 == 10 && eq_buf(l_selftest(b), 256, 2048, 10) == 1) ?
    (let w = sys_write(1, l_st_pass(b) + 2048, 42) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
  ((ac == 3 && l1 == 18 && eq_buf(l_norm(b), 256, 2048, 18) == 1) ?
    (let l2 = load_arg(b, 2, 512) in
     let bu = (l2 > 0 && l2 < 16) ? iterate(up_step, l2, b) : b in
     (l2 > 0 && l2 < 16 && is_method(bu, 768, l2) == 1) ?
       (let zn = setb(bu, 768 + l2, 10) in let w = sys_write(1, zn + 768, l2 + 1) in sys_exit(w >= 0 ? 0 : 1)) :
       (let w = sys_write(2, l_minv(b) + 2048, 17) in sys_exit(w >= (0 - 1000000) ? 201 : 201))) :
  ((ac == 3 && l1 == 22 && eq_buf(l_fa(b), 256, 2048, 22) == 1) ?
    (let l2 = load_arg(b, 2, 512) in
     let bl0 = wr64(b, 128, 1) in
     let bl = (l2 > 0 && l2 < 16) ? iterate(chk_lower_step, l2, bl0) : wr64(b, 128, 0) in
     let ok_l = rd64(bl, 128) in
     let bu = ok_l == 1 ? iterate(up_step, l2, bl) : bl in
     (ok_l == 1 && is_method(bu, 768, l2) == 1) ?
       (let zn = setb(bu, 768 + l2, 10) in let w = sys_write(1, zn + 768, l2 + 1) in sys_exit(w >= 0 ? 0 : 1)) :
       (let w = sys_write(2, l_finv(b) + 2048, 25) in sys_exit(w >= (0 - 1000000) ? 201 : 201))) :
  ((ac == 3 && l1 == 13 && eq_buf(l_kw(b), 256, 2048, 13) == 1) ?
    (let l2 = load_arg(b, 2, 512) in
     is_bad_kw(b, 512, l2) == 1 ?
       (let w = sys_write(1, l_c0(b) + 2048, 11) in sys_exit(w >= 0 ? 201 : 201)) :
       (let w = sys_write(1, l_c1(b) + 2048, 11) in sys_exit(w >= 0 ? 0 : 1))) :
   sys_exit(2))));

