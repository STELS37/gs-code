// tools/gs-canon/gs_symbol_store.gs
// Pure-GS Zero-Libc Symbol Store Core & GSNP v1 Snapshot Verifier
// Reuses exact canonical formulas and error codes (301..313) from std/symbol_store.gs.
// Subcommands:
//   --self-test                  (runs 10 frozen golden vectors from tests/vectors/symbol_store_golden.tsv)
//   verify-snapshot <snap_path>  (validates GSNP v1 binary snapshot magic/version/length; fail-closed rc=313)
//   hash-symbol <k> <nh> <a> <e> <b> (prints canonical symbol hash)

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32_le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32_le(p, off) & 4294967295) | ((rd32_le(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);

fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);
fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);
fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);
fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// ---- Canonical std/symbol_store.gs kernel ----
fn ss_norm_hash(x:int) -> int =
  let m = 2147483647 in
  let r = x % m in
  (r < 0) ? (r + m) : r;

fn ss_mix_step(acc:int, val:int) -> int =
  let a = ss_norm_hash(acc) in
  let v = ss_norm_hash(val) in
  ss_norm_hash((a * 65599) + v + 17);

fn ss_hash_symbol(kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int) -> int =
  let h0 = ss_mix_step(216613626, kind) in
  let h1 = ss_mix_step(h0, name_hash) in
  let h2 = ss_mix_step(h1, arity) in
  let h3 = ss_mix_step(h2, eff_mask) in
  let h4 = ss_mix_step(h3, body_hash) in
  (h4 == 0) ? 1 : h4;

fn ss_hash_edge(src_hash:int, dst_hash:int, edge_kind:int) -> int =
  let h0 = ss_mix_step(131542391, edge_kind) in
  let h1 = ss_mix_step(h0, src_hash) in
  let h2 = ss_mix_step(h1, dst_hash) in
  (h2 == 0) ? 1 : h2;

fn ss_combine_pair(left_h:int, right_h:int) -> int =
  let a = ss_norm_hash(left_h) in
  let b = ss_norm_hash(right_h) in
  let lo = (a <= b) ? a : b in
  let hi = (a <= b) ? b : a in
  let h0 = ss_mix_step(911382323, lo) in
  let h1 = ss_mix_step(h0, hi) in
  (h1 == 0) ? 1 : h1;

fn ss_shard_id(sym_id:int) -> int =
  let r = sym_id % 64 in
  (r < 0) ? (r + 64) : r;

fn ss_valid_shard(s:int) -> int = (s >= 0 && s < 64) ? 1 : 0;

fn ss_check_lock_order(held:int, nxt:int) -> int =
  (ss_valid_shard(held) == 0 || ss_valid_shard(nxt) == 0) ? 311 :
  (held < nxt) ? 0 : 312;

fn ss_check_cas(cur_h:int, expect_h:int, new_h:int) -> int =
  (cur_h <= 0 || cur_h >= 2147483647 || new_h <= 0 || new_h >= 2147483647) ? 302 :
  (expect_h != 0 && cur_h != expect_h) ? 304 : 0;

fn ss_check_effect_narrow(old_mask:int, new_mask:int) -> int =
  (old_mask < 0 || new_mask < 0 || (old_mask & 127) != old_mask || (new_mask & 127) != new_mask) ? 308 :
  ((new_mask & old_mask) == new_mask) ? 0 : 308;

fn ss_replay_step_ok(prev_seq:int, next_seq:int, prev_root:int, rec_base:int) -> int =
  (prev_seq < 0 || next_seq != prev_seq + 1) ? 313 :
  (prev_root != rec_base) ? 304 : 0;

fn ss_txlog_hash(shard_id:int, seq:int, tx_hash:int, new_root:int) -> int =
  let h0 = ss_mix_step(334214459, shard_id) in
  let h1 = ss_mix_step(h0, seq) in
  let h2 = ss_mix_step(h1, tx_hash) in
  let h3 = ss_mix_step(h2, new_root) in
  (h3 == 0) ? 1 : h3;

// ---- CLI helpers ----
fn parse_int_step(acc:int, i:int, ctx:int) -> int =
  rd64(ctx, 8) != 0 ? acc :
  let p = rd64(ctx, 0) in
  let b = ub(p, i) in
  (b < 48 || b > 57) ? (let u = wr64(ctx, 8, 1) in acc + (u & 0)) :
  (acc * 10 + (b - 48));

fn parse_uint(st:int, p:int) -> int =
  let s0 = wr64(wr64(st, 560, p), 568, 0) in
  iterate(parse_int_step, 20, 0, s0 + 560);

fn is_flag_selftest(a:int) -> int =
  (ub(a, 0) == 45 && ub(a, 1) == 45 && ub(a, 2) == 115 && ub(a, 3) == 101 && ub(a, 4) == 108 && ub(a, 5) == 102) ? 1 : 0;
fn is_cmd_verify_snap(a:int) -> int =
  (ub(a, 0) == 118 && ub(a, 1) == 101 && ub(a, 2) == 114 && ub(a, 3) == 105 && ub(a, 4) == 102 && ub(a, 5) == 121 && ub(a, 6) == 45 && ub(a, 7) == 115) ? 1 : 0;
fn is_cmd_hash_sym(a:int) -> int =
  (ub(a, 0) == 104 && ub(a, 1) == 97 && ub(a, 2) == 115 && ub(a, 3) == 104 && ub(a, 4) == 45 && ub(a, 5) == 115) ? 1 : 0;

// ---- Self-test: 10 frozen golden vectors ----
fn run_selftest(st:int) -> int =
  let c1 = ss_hash_symbol(1, 1001, 2, 3, 2002) == 1502825076 ? 1 : 0 in
  let c2 = ss_hash_symbol(3, 4242, 0, 127, 9999) == 118166474 ? 1 : 0 in
  let c3 = ss_hash_edge(1111, 2222, 1) == 1535944931 ? 1 : 0 in
  let c4 = (ss_combine_pair(101, 202) == 249887200 && ss_combine_pair(202, 101) == 249887200) ? 1 : 0 in
  let c5 = ss_shard_id(129) == 1 ? 1 : 0 in
  let c6 = ss_check_lock_order(3, 7) == 0 ? 1 : 0 in
  let c7 = ss_check_lock_order(7, 3) == 312 ? 1 : 0 in
  let c8 = ss_check_cas(100, 99, 200) == 304 ? 1 : 0 in
  let c9 = ss_check_effect_narrow(3, 7) == 308 ? 1 : 0 in
  let c10 = ss_replay_step_ok(1, 3, 100, 100) == 313 ? 1 : 0 in
  let pass = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 in
  let o1 = ob_put4(ob_put4(ob_put4(sset(st, 0, 0), 71, 83, 95, 83), 89, 77, 66, 79), 76, 95, 83, 84) in
  let o2 = ob_put4(ob_put4(o1, 79, 82, 69, 95), 83, 69, 76, 70) in
  let o3 = ob_put4(o2, 84, 69, 83, 84) in
  let o4 = pass == 10 ? ob_put4(ob_put4(o3, 61, 80, 65, 83), 83, 32, 49, 48) : ob_put_int(ob_put4(o3, 61, 70, 65, 73), pass) in
  let o5 = pass == 10 ? ob_put(ob_put(ob_put(o4, 47), 49), 48) : o4 in
  let fl = ob_flush(ob_put(o5, 10)) in
  (pass == 10 ? 0 : 1) + (fl & 0);

// ---- GSNP v1 binary snapshot validator ----
fn read_loop_step(acc:int, i:int, st:int) -> int =
  let rem = 1048576 - acc in
  rem <= 0 ? acc :
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? acc : (acc + n);

fn run_verify_snapshot(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let n = fd < 0 ? (0 - 1) :
    (let s1 = sset(st, 2, fd) in
     let r = iterate(read_loop_step, 20, 0, s1) in
     let cl = sys_close(fd + (r & 0)) in
     r + (cl & 0)) in
  let b = st + 65536 in
  let ok = (n >= 16 && ub(b, 0) == 71 && ub(b, 1) == 83 && ub(b, 2) == 78 && ub(b, 3) == 80 && ub(b, 4) == 1) ? 1 : 0 in
  let o1 = ob_put4(ob_put4(ob_put4(sset(st, 0, 0), 71, 83, 95, 83), 78, 65, 80, 95), 86, 49, 61, 32) in
  let o2 = ok == 1 ? ob_put4(o1, 79, 75, 32, 32) : ob_put4(o1, 70, 65, 73, 76) in
  let fl = ob_flush(ob_put(o2, 10)) in
  (ok == 1 ? 0 : 313) + (fl & 0);

fn run_hash_symbol_cli(st:int) -> int =
  let h = ss_hash_symbol(
    parse_uint(st, cli_argv_ptr(2)),
    parse_uint(st, cli_argv_ptr(3)),
    parse_uint(st, cli_argv_ptr(4)),
    parse_uint(st, cli_argv_ptr(5)),
    parse_uint(st, cli_argv_ptr(6))
  ) in
  let fl = ob_flush(ob_put(ob_put_int(sset(st, 0, 0), h), 10)) in
  0 + (fl & 0);

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(1200000) in
  st <= 0 ? sys_exit(202) :
  argc < 2 ? sys_exit(310) :
  let a1 = cli_argv_ptr(1) in
  is_flag_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  (is_cmd_verify_snap(a1) == 1 && argc >= 3) ? sys_exit(run_verify_snapshot(st, cli_argv_ptr(2))) :
  (is_cmd_hash_sym(a1) == 1 && argc >= 7) ? sys_exit(run_hash_symbol_cli(st)) :
  sys_exit(310);
