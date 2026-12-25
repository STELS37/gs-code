// Pure-GS zero-libc replacement for integration/native-runtime-engines/proof_linear/gs_nr_proof_linear.c
// Bellman-Ford difference constraints solver: x[u] - x[v] <= w
// Modes (exact parity):
//   --selftest
//   solve N u,v,w ...
//   classify c0,c1,...

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_solve(ai:int) -> int =
  eq_b(ai,0,115)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,118)==1 &&
  eq_b(ai,4,101)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn is_classify(ai:int) -> int =
  eq_b(ai,0,99)==1 && eq_b(ai,1,108)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,115)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,102)==1 && eq_b(ai,7,121)==1 &&
  eq_b(ai,8,0)==1 ? 1 : 0;

// mmap layout (8192 bytes):
//   0..511:   dist[0..63] (i64 LE)
//   512: parsed_val  520: n  528: m  536: changed  544: bad
//   552: pos  560: cnt  568: uv  576: done
//   584: pos1  592: neg1  600: other  608: ai
//   1024..:   edges[0..255] (24 bytes: u:i64, v:i64, w:i64)
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off + 0, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let a4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let a5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let a6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let a7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  (buf_byte(b, off + 0) & 255)
  | ((buf_byte(b, off + 1) & 255) << 8)
  | ((buf_byte(b, off + 2) & 255) << 16)
  | ((buf_byte(b, off + 3) & 255) << 24)
  | ((buf_byte(b, off + 4) & 255) << 32)
  | ((buf_byte(b, off + 5) & 255) << 40)
  | ((buf_byte(b, off + 6) & 255) << 48)
  | ((buf_byte(b, off + 7) & 255) << 56);

effect(mmap)
fn set_edge(b:int, idx:int, u:int, v:int, w:int) -> int =
  let base = 1024 + idx * 24 in
  let z0 = wr64(b, base, u) in
  let z1 = wr64(b, base + 8, v) in
  let z2 = wr64(b, base + 16, w) in
  z0 + z1 + z2;

effect(mmap)
fn zero_dist_step(b:int, i:int) -> int =
  wr64(b, i * 8, 0) >= 0 ? b : b;

effect(mmap)
fn relax_edge_step(b:int, e:int) -> int =
  let base = 1024 + e * 24 in
  let u = rd64(b, base) in
  let v = rd64(b, base + 8) in
  let w = rd64(b, base + 16) in
  let cand = rd64(b, v * 8) + w in
  let z = cand < rd64(b, u * 8) ? wr64(b, u * 8, cand) + wr64(b, 536, 1) : 0 in
  z >= 0 ? b : b;

effect(mmap)
fn relax_iter_step(b:int, k:int) -> int =
  rd64(b, 536) == 0 ? b :
  let m = rd64(b, 528) in
  let z0 = wr64(b, 536, 0) in
  let b1 = z0 >= 0 ? iterate(relax_edge_step, m, b) : b in
  b1;

effect(mmap)
fn check_neg_step(b:int, e:int) -> int =
  rd64(b, 544) != 0 ? b :
  let base = 1024 + e * 24 in
  let u = rd64(b, base) in
  let v = rd64(b, base + 8) in
  let w = rd64(b, base + 16) in
  let z = (rd64(b, v * 8) + w) < rd64(b, u * 8) ? wr64(b, 544, 1) : 0 in
  z >= 0 ? b : b;

effect(mmap)
fn bf_solve(b:int, n:int, m:int) -> int =
  let z0 = wr64(b, 520, n) + wr64(b, 528, m) + wr64(b, 536, 1) + wr64(b, 544, 0) in
  let b1 = z0 >= 0 ? iterate(zero_dist_step, n, b) : b in
  let b2 = n > 1 ? iterate(relax_iter_step, n - 1, b1) : b1 in
  let b3 = iterate(check_neg_step, m, b2) in
  rd64(b3, 544) == 0 ? 1 : 0;

effect(mmap)
fn parse_dig_step(b:int, k:int) -> int =
  rd64(b, 576) != 0 ? b :
  let ai = rd64(b, 608) in
  let pos = rd64(b, 552) in
  let c = cli_argv_byte(ai, pos) in
  let z = is_dig(c) == 1 ?
    wr64(b, 568, rd64(b, 568) * 10 + (c - 48)) + wr64(b, 560, rd64(b, 560) + 1) + wr64(b, 552, pos + 1) :
    wr64(b, 576, 1) in
  z >= 0 ? b : b;

effect(mmap)
fn parse_i64_at(b:int, ai:int, pos:int, out_off:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in
  let neg = c0 == 45 ? 1 : 0 in
  let start = pos + neg in
  let c1 = cli_argv_byte(ai, start) in
  is_dig(c1) == 0 ? -1 :
  let z0 = wr64(b, 608, ai) + wr64(b, 552, start) + wr64(b, 560, 0) + wr64(b, 568, 0) + wr64(b, 576, 0) in
  let b1 = z0 >= 0 ? iterate(parse_dig_step, 20, b) : b in
  rd64(b1, 560) == 0 ? -1 :
  let uv = rd64(b1, 568) in
  let sv = neg == 1 ? (0 - uv) : uv in
  let z1 = wr64(b1, out_off, sv) in
  z1 >= 0 ? rd64(b1, 552) : -1;

// bad codes: 0=ok, 1=ERR_EDGE, 2=ERR_VAR_RANGE
effect(mmap)
fn parse_edge_step(b:int, idx:int) -> int =
  rd64(b, 544) != 0 ? b :
  let n = rd64(b, 520) in
  let ai = 3 + idx in
  let p1 = parse_i64_at(b, ai, 0, 616) in
  let z = (p1 < 0 || cli_argv_byte(ai, p1) != 44) ? wr64(b, 544, 1) :
    let p2 = parse_i64_at(b, ai, p1 + 1, 624) in
    (p2 < 0 || cli_argv_byte(ai, p2) != 44) ? wr64(b, 544, 1) :
    let p3 = parse_i64_at(b, ai, p2 + 1, 632) in
    (p3 < 0 || cli_argv_byte(ai, p3) != 0) ? wr64(b, 544, 1) :
    let u = rd64(b, 616) in
    let v = rd64(b, 624) in
    let w = rd64(b, 632) in
    (u < 0 || u >= n || v < 0 || v >= n) ? wr64(b, 544, 2) :
    set_edge(b, idx, u, v, w) in
  z >= 0 ? b : b;

effect(mmap, write)
fn emit_dist_step(b:int, i:int) -> int =
  let w = sys_write_byte(1, 32) + sys_write_byte(1, 120) + sys_write_i64(1, i) +
          sys_write_byte(1, 61) + sys_write_i64(1, rd64(b, i * 8)) in
  w >= 0 ? b : b;

effect(write)
fn put_selftest_ok(u:int) -> int =
  let w =
    sys_write_byte(1, 80) + sys_write_byte(1, 82) + sys_write_byte(1, 79) +
    sys_write_byte(1, 79) + sys_write_byte(1, 70) + sys_write_byte(1, 95) +
    sys_write_byte(1, 76) + sys_write_byte(1, 73) + sys_write_byte(1, 78) +
    sys_write_byte(1, 69) + sys_write_byte(1, 65) + sys_write_byte(1, 82) +
    sys_write_byte(1, 95) + sys_write_byte(1, 83) + sys_write_byte(1, 69) +
    sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) +
    sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) +
    sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) +
    sys_write_byte(1, 61) + sys_write_byte(1, 50) + sys_write_byte(1, 10) in
  w >= 0 ? 0 : 1;

effect(mmap, write)
fn put_sat(b:int, n:int) -> int =
  let w0 =
    sys_write_byte(1, 115) + sys_write_byte(1, 116) + sys_write_byte(1, 97) +
    sys_write_byte(1, 116) + sys_write_byte(1, 117) + sys_write_byte(1, 115) +
    sys_write_byte(1, 61) + sys_write_byte(1, 115) + sys_write_byte(1, 97) +
    sys_write_byte(1, 116) in
  let b1 = w0 >= 0 ? iterate(emit_dist_step, n, b) : b in
  let w1 = sys_write_byte(1, 10) in
  (b1 >= 0 && w1 >= 0) ? 0 : 1;

effect(write)
fn put_unsat(u:int) -> int =
  let w =
    sys_write_byte(1, 115) + sys_write_byte(1, 116) + sys_write_byte(1, 97) +
    sys_write_byte(1, 116) + sys_write_byte(1, 117) + sys_write_byte(1, 115) +
    sys_write_byte(1, 61) + sys_write_byte(1, 117) + sys_write_byte(1, 110) +
    sys_write_byte(1, 115) + sys_write_byte(1, 97) + sys_write_byte(1, 116) +
    sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 121) +
    sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 101) +
    sys_write_byte(1, 61) + sys_write_byte(1, 100) + sys_write_byte(1, 101) +
    sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 99) +
    sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 100) +
    sys_write_byte(1, 10) in
  w >= 0 ? 0 : 1;

effect(write)
fn put_frag_prefix(u:int) -> int =
  sys_write_byte(1, 102) + sys_write_byte(1, 114) + sys_write_byte(1, 97) +
  sys_write_byte(1, 103) + sys_write_byte(1, 109) + sys_write_byte(1, 101) +
  sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 61);

effect(write)
fn put_frag_diff(u:int) -> int =
  let w = put_frag_prefix(0) +
    sys_write_byte(1, 100) + sys_write_byte(1, 105) + sys_write_byte(1, 102) +
    sys_write_byte(1, 102) + sys_write_byte(1, 101) + sys_write_byte(1, 114) +
    sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 99) +
    sys_write_byte(1, 101) + sys_write_byte(1, 10) in
  w >= 0 ? 0 : 1;

effect(write)
fn put_frag_bound(u:int) -> int =
  let w = put_frag_prefix(0) +
    sys_write_byte(1, 98) + sys_write_byte(1, 111) + sys_write_byte(1, 117) +
    sys_write_byte(1, 110) + sys_write_byte(1, 100) + sys_write_byte(1, 10) in
  w >= 0 ? 0 : 1;

effect(write)
fn put_frag_gen(u:int) -> int =
  let w = put_frag_prefix(0) +
    sys_write_byte(1, 103) + sys_write_byte(1, 101) + sys_write_byte(1, 110) +
    sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 97) +
    sys_write_byte(1, 108) + sys_write_byte(1, 10) in
  w >= 0 ? 0 : 1;

effect(write)
fn put_err_nvars(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,78)+sys_write_byte(2,86)+sys_write_byte(2,65)+sys_write_byte(2,82)+
    sys_write_byte(2,83)+sys_write_byte(2,10) in w >= 0 ? 3 : 3;

effect(write)
fn put_err_edge(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,69)+sys_write_byte(2,68)+sys_write_byte(2,71)+sys_write_byte(2,69)+
    sys_write_byte(2,10) in w >= 0 ? 3 : 3;

effect(write)
fn put_err_row(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,82)+sys_write_byte(2,79)+sys_write_byte(2,87)+sys_write_byte(2,10) in w >= 0 ? 3 : 3;

effect(write)
fn put_err_var_range(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,86)+sys_write_byte(2,65)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,82)+sys_write_byte(2,65)+sys_write_byte(2,78)+sys_write_byte(2,71)+
    sys_write_byte(2,69)+sys_write_byte(2,10) in w >= 0 ? 3 : 3;

effect(write)
fn put_usage(u:int) -> int =
  let w1 = sys_write_byte(2,85)+sys_write_byte(2,83)+sys_write_byte(2,65)+sys_write_byte(2,71)+
    sys_write_byte(2,69)+sys_write_byte(2,58)+sys_write_byte(2,32)+sys_write_byte(2,45)+
    sys_write_byte(2,45)+sys_write_byte(2,115)+sys_write_byte(2,101)+sys_write_byte(2,108)+
    sys_write_byte(2,102)+sys_write_byte(2,116)+sys_write_byte(2,101)+sys_write_byte(2,115)+
    sys_write_byte(2,116)+sys_write_byte(2,32)+sys_write_byte(2,124)+sys_write_byte(2,32)+
    sys_write_byte(2,115)+sys_write_byte(2,111)+sys_write_byte(2,108)+sys_write_byte(2,118)+
    sys_write_byte(2,101)+sys_write_byte(2,32)+sys_write_byte(2,78)+sys_write_byte(2,32)+
    sys_write_byte(2,117)+sys_write_byte(2,44)+sys_write_byte(2,118)+sys_write_byte(2,44)+
    sys_write_byte(2,119)+sys_write_byte(2,32)+sys_write_byte(2,46)+sys_write_byte(2,46)+
    sys_write_byte(2,46)+sys_write_byte(2,32)+sys_write_byte(2,124)+sys_write_byte(2,32)+
    sys_write_byte(2,99)+sys_write_byte(2,108)+sys_write_byte(2,97)+sys_write_byte(2,115)+
    sys_write_byte(2,115)+sys_write_byte(2,105)+sys_write_byte(2,102)+sys_write_byte(2,121)+
    sys_write_byte(2,32)+sys_write_byte(2,99)+sys_write_byte(2,48)+sys_write_byte(2,44)+
    sys_write_byte(2,99)+sys_write_byte(2,49)+sys_write_byte(2,44)+sys_write_byte(2,46)+
    sys_write_byte(2,46)+sys_write_byte(2,46)+sys_write_byte(2,10) in
  w1 >= 0 ? 2 : 2;

effect(mmap, write)
fn run_selftest(b:int) -> int =
  let z1 = set_edge(b, 0, 0, 1, 1) + set_edge(b, 1, 1, 2, 1) + set_edge(b, 2, 2, 0, 0) in
  let r1 = z1 >= 0 ? bf_solve(b, 3, 3) : 0 in
  let z2 = set_edge(b, 0, 0, 1, 0) + set_edge(b, 1, 1, 2, 0) + set_edge(b, 2, 2, 0, -1) in
  let r2 = z2 >= 0 ? bf_solve(b, 3, 3) : 1 in
  (r1 == 1 && r2 == 0) ? put_selftest_ok(0) : 1;

effect(mmap)
fn classify_step(b:int, k:int) -> int =
  rd64(b, 640) != 0 ? b :
  let pos = rd64(b, 552) in
  let np = parse_i64_at(b, 2, pos, 512) in
  let z = np < 0 ? wr64(b, 544, 1) + wr64(b, 640, 1) :
    let c = rd64(b, 512) in
    let zc = c == 1 ? wr64(b, 584, rd64(b, 584) + 1) :
             (c == -1 ? wr64(b, 592, rd64(b, 592) + 1) :
             (c != 0 ? wr64(b, 600, rd64(b, 600) + 1) : 0)) in
    let sep = cli_argv_byte(2, np) in
    zc + (sep == 44 ? wr64(b, 552, np + 1) :
         (sep == 0 ? wr64(b, 640, 1) : wr64(b, 544, 1) + wr64(b, 640, 1))) in
  z >= 0 ? b : b;

effect(mmap, write)
fn run_classify(b:int) -> int =
  let z0 = wr64(b, 544, 0) + wr64(b, 552, 0) + wr64(b, 640, 0) +
           wr64(b, 584, 0) + wr64(b, 592, 0) + wr64(b, 600, 0) in
  let b1 = z0 >= 0 ? iterate(classify_step, 256, b) : b in
  rd64(b1, 544) != 0 ? put_err_row(0) :
  let pos1 = rd64(b1, 584) in
  let neg1 = rd64(b1, 592) in
  let other = rd64(b1, 600) in
  (other == 0 && pos1 == 1 && neg1 == 1) ? put_frag_diff(0) :
  ((other == 0 && (pos1 + neg1) == 1) ? put_frag_bound(0) : put_frag_gen(0));

effect(mmap, write)
fn run_solve(b:int, ac:int) -> int =
  let p = parse_i64_at(b, 2, 0, 512) in
  (p < 0 || cli_argv_byte(2, p) != 0) ? put_err_nvars(0) :
  let n = rd64(b, 512) in
  (n <= 0 || n > 64) ? put_err_nvars(0) :
  let m = ac - 3 in
  m > 256 ? put_err_edge(0) :
  let z0 = wr64(b, 520, n) + wr64(b, 544, 0) in
  let b1 = z0 >= 0 ? iterate(parse_edge_step, m, b) : b in
  let bad = rd64(b1, 544) in
  bad == 1 ? put_err_edge(0) :
  bad == 2 ? put_err_var_range(0) :
  let sat = bf_solve(b1, n, m) in
  sat == 1 ? put_sat(b1, n) : put_unsat(0);

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(8192) in
  let rc =
    (ac == 2 && is_selftest(1) == 1) ? run_selftest(b) :
    ((ac >= 3 && is_solve(1) == 1) ? run_solve(b, ac) :
    ((ac == 3 && is_classify(1) == 1) ? run_classify(b) : put_usage(0))) in
  sys_exit(rc);
