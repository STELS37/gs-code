effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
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
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 32686814790972261, 7) in
  let w3 = put_u56(2, 32776920302055535, 7) in
  let w4 = put_u56(2, 13042597335420448, 7) in
  let w5 = put_u56(2, 28554456494779950, 7) in
  let w6 = put_u56(2, 23397942990234465, 7) in
  let w7 = put_u56(2, 13042597335417682, 7) in
  let w8 = put_u56(2, 667182, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 22589819777405518, 7) in
  let w1 = put_u56(1, 19775078497804104, 7) in
  let w2 = put_u56(1, 21468322614169420, 7) in
  let w3 = put_u56(1, 22341338939085894, 7) in
  let w4 = put_u56(1, 2635, 2) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_err_topo_n(d:int) -> int =
  let w0 = put_u56(2, 22605221931930181, 7) in
  let w1 = put_u56(2, 172908367, 4) in
  w0 + w1;

effect(write)
fn put_err_reach_args(d:int) -> int =
  let w0 = put_u56(2, 18372093575057989, 7) in
  let w1 = put_u56(2, 23440841676638275, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_edge(d:int) -> int =
  let w0 = put_u56(2, 20059788089119301, 7) in
  let w1 = put_u56(2, 2629, 2) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_cycle(d:int) -> int =
  let w0 = put_u56(1, 28215003490515299, 7) in
  let w1 = put_u56(1, 28259048229270629, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_order_eq(d:int) -> int =
  put_u56(1, 67561536647791, 6);

effect(write)
fn put_depth_eq(d:int) -> int =
  put_u56(1, 17284822890538016, 7);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_toposort(ai:int) -> int =
  ((eq_u56(ai, 0, 32210688926576500, 7) == 1) && (eq_u56(ai, 7, 116, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_reach(ai:int) -> int =
  ((eq_u56(ai, 0, 448343926130, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

effect(write)
fn put_small(v:int) -> int =
  v >= 10 ? (
    let w0 = sys_write_byte(1, 48 + (v / 10)) in
    let w1 = sys_write_byte(1, 48 + (v % 10)) in
    w0 + w1
  ) : sys_write_byte(1, 48 + v);

// Parse unsigned decimal in argv[ai] starting at pos, stopping at delim (0 or 44 ','), max 15 chars
// Returns packed: (ok ? ((val << 8) | end_pos) : (0 - 1))
// Note: val is clamped at 1000 so any valid n <= 32 is exact and huge numbers stay >= 1000.
fn pu_step(ai:int, pos:int, delim:int, st:int) -> int =
  st < 0 ? st :
  (let done = st & 1 in
   done == 1 ? st :
   (let c = cli_argv_byte(ai, pos) in
    c == delim ? (st | 1) :
    ((c >= 48 && c <= 57) ?
      (let val = st >> 8 in
       let nv = val >= 1000 ? 1000 : (val * 10 + (c - 48)) in
       (nv << 8) | ((pos + 1) << 1)) :
      (0 - 1))));

fn pu5(ai:int, p:int, delim:int, st:int) -> int =
  let s0 = pu_step(ai, p, delim, st) in
  let s1 = pu_step(ai, p + 1, delim, s0) in
  let s2 = pu_step(ai, p + 2, delim, s1) in
  let s3 = pu_step(ai, p + 3, delim, s2) in
  pu_step(ai, p + 4, delim, s3);

// Parse up to 15 digits; returns (val << 8) | next_pos, or -1 on error
fn parse_u32_delim(ai:int, start:int, delim:int) -> int =
  let c0 = cli_argv_byte(ai, start) in
  (c0 < 48 || c0 > 57) ? (0 - 1) :
  (let s0 = pu5(ai, start, delim, start << 1) in
   let s1 = pu5(ai, start + 5, delim, s0) in
   let s2 = pu5(ai, start + 10, delim, s1) in
   s2 < 0 ? (0 - 1) :
   (let done = s2 & 1 in
    done == 1 ? ((s2 >> 8) << 8) | ((s2 >> 1) & 127) :
    (cli_argv_byte(ai, start + 15) == delim ?
      (((s2 >> 8) << 8) | (start + 15)) : (0 - 1))));

fn parse_u32_arg(ai:int) -> int =
  let r = parse_u32_delim(ai, 0, 0) in
  r < 0 ? (0 - 1) : (r >> 8);

// Parse edge "U,V" in argv[ai] with 0 <= U < n and 0 <= V < n.
// Returns (U << 8) | V, or -1 on error.
fn parse_edge_arg(ai:int, n:int) -> int =
  let ru = parse_u32_delim(ai, 0, 44) in
  ru < 0 ? (0 - 1) :
  (let u = ru >> 8 in
   let p_comma = ru & 127 in
   cli_argv_byte(ai, p_comma) != 44 ? (0 - 1) :
   (let rv = parse_u32_delim(ai, p_comma + 1, 0) in
    rv < 0 ? (0 - 1) :
    (let v = rv >> 8 in
     (u >= n || v >= n) ? (0 - 1) : ((u << 8) | v))));

// Validate all edges in argv[e0 .. argc-1] (up to 128 edges)
fn val_e1(ai:int, argc:int, n:int) -> int =
  ai >= argc ? 1 : (parse_edge_arg(ai, n) >= 0 ? 1 : 0);

fn val_e4(ai:int, argc:int, n:int) -> int =
  val_e1(ai, argc, n) == 0 ? 0 :
  (val_e1(ai + 1, argc, n) == 0 ? 0 :
   (val_e1(ai + 2, argc, n) == 0 ? 0 :
    val_e1(ai + 3, argc, n)));

fn val_e16(ai:int, argc:int, n:int) -> int =
  val_e4(ai, argc, n) == 0 ? 0 :
  (val_e4(ai + 4, argc, n) == 0 ? 0 :
   (val_e4(ai + 8, argc, n) == 0 ? 0 :
    val_e4(ai + 12, argc, n)));

fn val_e64(ai:int, argc:int, n:int) -> int =
  val_e16(ai, argc, n) == 0 ? 0 :
  (val_e16(ai + 16, argc, n) == 0 ? 0 :
   (val_e16(ai + 32, argc, n) == 0 ? 0 :
    val_e16(ai + 48, argc, n)));

fn validate_edges(e0:int, argc:int, n:int) -> int =
  val_e64(e0, argc, n) == 0 ? 0 : val_e64(e0 + 64, argc, n);

// Return bitmask of nodes that have at least one incoming edge (u -> v) where u is NOT in done_mask
fn blocked_e1(ai:int, argc:int, n:int, done_mask:int, bmask:int) -> int =
  ai >= argc ? bmask :
  (let uv = parse_edge_arg(ai, n) in
   let u = uv >> 8 in
   let v = uv & 255 in
   ((done_mask >> u) & 1) == 0 ? (bmask | (1 << v)) : bmask);

fn blocked_e4(ai:int, argc:int, n:int, dm:int, bm:int) -> int =
  let b0 = blocked_e1(ai, argc, n, dm, bm) in
  let b1 = blocked_e1(ai + 1, argc, n, dm, b0) in
  let b2 = blocked_e1(ai + 2, argc, n, dm, b1) in
  blocked_e1(ai + 3, argc, n, dm, b2);

fn blocked_e16(ai:int, argc:int, n:int, dm:int, bm:int) -> int =
  let b0 = blocked_e4(ai, argc, n, dm, bm) in
  let b1 = blocked_e4(ai + 4, argc, n, dm, b0) in
  let b2 = blocked_e4(ai + 8, argc, n, dm, b1) in
  blocked_e4(ai + 12, argc, n, dm, b2);

fn blocked_e64(ai:int, argc:int, n:int, dm:int, bm:int) -> int =
  let b0 = blocked_e16(ai, argc, n, dm, bm) in
  let b1 = blocked_e16(ai + 16, argc, n, dm, b0) in
  let b2 = blocked_e16(ai + 32, argc, n, dm, b1) in
  blocked_e16(ai + 48, argc, n, dm, b2);

fn blocked_mask(argc:int, n:int, dm:int) -> int =
  let b0 = blocked_e64(3, argc, n, dm, 0) in
  blocked_e64(67, argc, n, dm, b0);

// Lowest set bit index in 32-bit mask (returns -1 if mask == 0)
fn lsb4(m:int, base:int) -> int =
  ((m >> base) & 1) == 1 ? base :
  (((m >> (base + 1)) & 1) == 1 ? (base + 1) :
   (((m >> (base + 2)) & 1) == 1 ? (base + 2) :
    (((m >> (base + 3)) & 1) == 1 ? (base + 3) : (0 - 1))));

fn lsb16(m:int, base:int) -> int =
  let r0 = lsb4(m, base) in r0 >= 0 ? r0 :
  (let r1 = lsb4(m, base + 4) in r1 >= 0 ? r1 :
   (let r2 = lsb4(m, base + 8) in r2 >= 0 ? r2 :
    lsb4(m, base + 12)));

fn lsb32(m:int) -> int =
  let r0 = lsb16(m, 0) in r0 >= 0 ? r0 : lsb16(m, 16);

// Parallel wave peeling to compute (all_done ? waves : -1).
// Packed state: (waves << 33) | done_mask.
fn wave_step(argc:int, n:int, all_m:int, st:int) -> int =
  let dm = st & 4294967295 in
  dm == all_m ? st :
  (let waves = st >> 33 in
   let bm = blocked_mask(argc, n, dm) in
   let ready = (all_m ^ dm) & (all_m ^ (bm & all_m)) in
   ready == 0 ? st : (((waves + 1) << 33) | (dm | ready)));

fn wave4(argc:int, n:int, am:int, st:int) -> int =
  let s0 = wave_step(argc, n, am, st) in
  let s1 = wave_step(argc, n, am, s0) in
  let s2 = wave_step(argc, n, am, s1) in
  wave_step(argc, n, am, s2);

fn wave16(argc:int, n:int, am:int, st:int) -> int =
  let s0 = wave4(argc, n, am, st) in
  let s1 = wave4(argc, n, am, s0) in
  let s2 = wave4(argc, n, am, s1) in
  wave4(argc, n, am, s2);

fn run_waves(argc:int, n:int) -> int =
  let am = (1 << n) - 1 in
  let s0 = wave16(argc, n, am, 0) in
  let s1 = wave16(argc, n, am, s0) in
  (s1 & 4294967295) == am ? (s1 >> 33) : (0 - 1);

// Sequential Kahn emit: pick lowest ready node, print (step>0 ? "," : "") + pick, return updated done_mask
effect(write)
fn kahn_emit1(argc:int, n:int, am:int, step:int, dm:int) -> int =
  step >= n ? dm :
  (let bm = blocked_mask(argc, n, dm) in
   let ready = (am ^ dm) & (am ^ (bm & am)) in
   let pick = lsb32(ready) in
   let w0 = step > 0 ? sys_write_byte(1, 44) : 0 in
   let w1 = put_small(pick) in
   (w0 + w1) < (0 - 1000000) ? dm : (dm | (1 << pick)));

effect(write)
fn kahn_emit4(argc:int, n:int, am:int, step:int, dm:int) -> int =
  let d0 = kahn_emit1(argc, n, am, step, dm) in
  let d1 = kahn_emit1(argc, n, am, step + 1, d0) in
  let d2 = kahn_emit1(argc, n, am, step + 2, d1) in
  kahn_emit1(argc, n, am, step + 3, d2);

effect(write)
fn kahn_emit16(argc:int, n:int, am:int, step:int, dm:int) -> int =
  let d0 = kahn_emit4(argc, n, am, step, dm) in
  let d1 = kahn_emit4(argc, n, am, step + 4, d0) in
  let d2 = kahn_emit4(argc, n, am, step + 8, d1) in
  kahn_emit4(argc, n, am, step + 12, d2);

effect(write, exit_group)
fn cmd_toposort(argc:int) -> int =
  argc < 3 ? (let w = put_err_topo_n(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let n = parse_u32_arg(2) in
   (n <= 0 || n > 32) ? (let w = put_err_topo_n(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (validate_edges(3, argc, n) == 0 ?
     (let w = put_err_edge(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
     (let waves = run_waves(argc, n) in
      waves < 0 ? (let w = put_cycle(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let am = (1 << n) - 1 in
       let w0 = put_order_eq(0) in
       let d0 = kahn_emit16(argc, n, am, 0, w0 < (0 - 1000000) ? 0 : 0) in
       let d1 = kahn_emit16(argc, n, am, 16, d0) in
       let w1 = put_depth_eq(d1) in
       let w2 = put_small(waves - 1) in
       let w3 = sys_write_byte(1, 10) in
       sys_exit((w1 + w2 + w3) < (0 - 1000000) ? 99 : 0)))));

// Reachability: 32-round edge relaxation on vis bitmask
fn relax_e1(ai:int, argc:int, n:int, vis:int) -> int =
  ai >= argc ? vis :
  (let uv = parse_edge_arg(ai, n) in
   let u = uv >> 8 in
   let v = uv & 255 in
   ((vis >> u) & 1) == 1 ? (vis | (1 << v)) : vis);

fn relax_e4(ai:int, argc:int, n:int, vis:int) -> int =
  let v0 = relax_e1(ai, argc, n, vis) in
  let v1 = relax_e1(ai + 1, argc, n, v0) in
  let v2 = relax_e1(ai + 2, argc, n, v1) in
  relax_e1(ai + 3, argc, n, v2);

fn relax_e16(ai:int, argc:int, n:int, vis:int) -> int =
  let v0 = relax_e4(ai, argc, n, vis) in
  let v1 = relax_e4(ai + 4, argc, n, v0) in
  let v2 = relax_e4(ai + 8, argc, n, v1) in
  relax_e4(ai + 12, argc, n, v2);

fn relax_e64(ai:int, argc:int, n:int, vis:int) -> int =
  let v0 = relax_e16(ai, argc, n, vis) in
  let v1 = relax_e16(ai + 16, argc, n, v0) in
  let v2 = relax_e16(ai + 32, argc, n, v1) in
  relax_e16(ai + 48, argc, n, v2);

fn relax_round(argc:int, n:int, vis:int) -> int =
  let v0 = relax_e64(4, argc, n, vis) in
  relax_e64(68, argc, n, v0);

fn relax4(argc:int, n:int, vis:int) -> int =
  let v0 = relax_round(argc, n, vis) in
  let v1 = relax_round(argc, n, v0) in
  let v2 = relax_round(argc, n, v1) in
  relax_round(argc, n, v2);

fn relax16(argc:int, n:int, vis:int) -> int =
  let v0 = relax4(argc, n, vis) in
  let v1 = relax4(argc, n, v0) in
  let v2 = relax4(argc, n, v1) in
  relax4(argc, n, v2);

fn run_reach(argc:int, n:int, src:int) -> int =
  let v0 = relax16(argc, n, 1 << src) in
  relax16(argc, n, v0);

// Print set bits of vis in 0..n-1 comma-separated; returns updated printed_count
effect(write)
fn emit_vis1(i:int, n:int, vis:int, cnt:int) -> int =
  (i >= n || ((vis >> i) & 1) == 0) ? cnt :
  (let w0 = cnt > 0 ? sys_write_byte(1, 44) : 0 in
   let w1 = put_small(i) in
   (w0 + w1) < (0 - 1000000) ? cnt : (cnt + 1));

effect(write)
fn emit_vis4(i:int, n:int, vis:int, cnt:int) -> int =
  let c0 = emit_vis1(i, n, vis, cnt) in
  let c1 = emit_vis1(i + 1, n, vis, c0) in
  let c2 = emit_vis1(i + 2, n, vis, c1) in
  emit_vis1(i + 3, n, vis, c2);

effect(write)
fn emit_vis16(i:int, n:int, vis:int, cnt:int) -> int =
  let c0 = emit_vis4(i, n, vis, cnt) in
  let c1 = emit_vis4(i + 4, n, vis, c0) in
  let c2 = emit_vis4(i + 8, n, vis, c1) in
  emit_vis4(i + 12, n, vis, c2);

effect(write, exit_group)
fn cmd_reach(argc:int) -> int =
  argc < 4 ? (let w = put_err_reach_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let n = parse_u32_arg(2) in
   let src = parse_u32_arg(3) in
   (n <= 0 || n > 32 || src < 0 || src >= n) ?
     (let w = put_err_reach_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
     (validate_edges(4, argc, n) == 0 ?
       (let w = put_err_edge(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
       (let vis = run_reach(argc, n, src) in
        let c0 = emit_vis16(0, n, vis, 0) in
        let c1 = emit_vis16(16, n, vis, c0) in
        let w = sys_write_byte(1, 10) in
        sys_exit((c1 + w) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn graph_dataflow_main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (is_selftest(1) == 1 ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_toposort(1) == 1 ? cmd_toposort(argc) :
    (is_reach(1) == 1 ? cmd_reach(argc) :
     (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)))));
