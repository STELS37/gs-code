import "std/arena.gs"
// Pure-GS zero-libc catalog dependency-graph & alignment guard.
// argv[1]: graph file with lines:
//   N <check_id>
//   E <from_id> <to_id>
// argv[2]: peer catalog node IDs file (one ID per line; must all exist in argv[1]).
// Fails closed (rc=1) on:
//   - non-target entry in depends_on (contains '/' or '.')
//   - duplicate node ID
//   - dangling depends_on reference
//   - cycle (Kahn topological sort)
//   - catalog drift (peer ID missing from primary catalog)
// Usage: gs_catalog_dag_guard.elf <graph.txt> <peer_ids.txt>

// FNV-1a-62 hash of buf[s..e)
/// Iteration step updating FNV-style hash over one slice byte.
effect(mmap) fn h_step(st:int, k:int, buf:int) -> int =
  let s = k_get_u64_le(st, 8) in
  let h = k_get_u64_le(st, 16) in
  let nh = ((h ^ buf_byte(buf, s + k)) * 1099511628211) & 4611686018427387903 in
  let u = k_put_u64_le(st, 16, nh) in
  st + u * 0;

/// Compute 64-bit hash over the specified byte slice of buffer.
effect(mmap) fn hash_slice(st:int, buf:int, s:int, e:int) -> int =
  let u0 = k_put_u64_le(st, 8, s) in
  let u1 = k_put_u64_le(st, 16, 1469598103934665603) in
  let sr = iterate(h_step, (e - s) + (u0 + u1) * 0, st, buf) in
  let h = k_get_u64_le(sr, 16) in
  h == 0 ? 1 : h;

// Check if buf[s..e) contains '/' (47) or '.' (46)
/// Iteration step testing one byte for disallowed path characters.
effect(mmap) fn bad_ch_step(st:int, k:int, buf:int) -> int =
  let s = k_get_u64_le(st, 8) in
  let c = buf_byte(buf, s + k) in
  (c == 47 || c == 46) ? (let u = k_put_u64_le(st, 24, 1) in st + u * 0) : st;

/// Return 1 if slice contains path traversal or separator characters.
effect(mmap) fn has_path_char(st:int, buf:int, s:int, e:int) -> int =
  let u0 = k_put_u64_le(st, 8, s) in
  let u1 = k_put_u64_le(st, 24, 0) in
  let sr = iterate(bad_ch_step, (e - s) + (u0 + u1) * 0, st, buf) in
  k_get_u64_le(sr, 24);

// Linear lookup of node hash h in nodes[0..ncnt) -> index or -1 (0 - 1)
/// Iteration step checking whether node slot matches target hash.
effect(mmap) fn find_step(st:int, i:int, nodes:int) -> int =
  k_get_u64_le(st, 32) >= 0 ? st :
  k_get_u64_le(nodes, i * 8) == k_get_u64_le(st, 16) ?
  (let u = k_put_u64_le(st, 32, i) in st + u * 0) : st;

/// Look up node index by hash in the catalog graph table.
effect(mmap) fn find_node(st:int, nodes:int, h:int) -> int =
  let ncnt = k_get_u64_le(st, 40) in
  let u0 = k_put_u64_le(st, 16, h) in
  let u1 = k_put_u64_le(st, 32, 0 - 1) in
  let sr = iterate(find_step, ncnt + (u0 + u1) * 0, st, nodes) in
  k_get_u64_le(sr, 32);

// st layout:
//  0=lstart 8=tmp_s 16=hash 24=flag 32=find_res 40=ncnt 48=ecnt 56=fail 64=nodes_ptr
//  72=eu_ptr 80=ev_ptr 88=indeg_ptr 96=vis_ptr 104=fd 112=rdone 120=rpos 128=mode
//  136=peer_cnt 144=kahn_prog 152=kahn_vis 160=kahn_cur

/// Validate and insert a unique catalog node into the DAG table.
effect(write, mmap) fn add_node(st:int, buf:int, s:int, e:int) -> int =
  e <= s ? st :
  let h = hash_slice(st, buf, s, e) in
  let idx = find_node(st, k_get_u64_le(st, 64), h) in
  idx >= 0 ? (
    let uf = k_put_u64_le(st, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=dup_node\n", 28) in
    st + (uf + w) * 0
  ) :
  let ncnt = k_get_u64_le(st, 40) in
  ncnt >= 512 ? (
    let uf = k_put_u64_le(st, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=node_limit\n", 30) in
    st + (uf + w) * 0
  ) :
  let un = k_put_u64_le(k_get_u64_le(st, 64), ncnt * 8, h) in
  let uc = k_put_u64_le(st, 40, ncnt + 1) in
  st + (un + uc) * 0;

// Find space separating from_id and to_id
/// Iteration step locating the space delimiter separating edge ends.
effect(mmap) fn find_sp_step(st:int, k:int, buf:int) -> int =
  k_get_u64_le(st, 24) >= 0 ? st :
  let s = k_get_u64_le(st, 8) in
  buf_byte(buf, s + k) == 32 ?
  (let u = k_put_u64_le(st, 24, s + k) in st + u * 0) : st;

/// Parse and insert a directed dependency edge between two nodes.
effect(write, mmap) fn add_edge(st:int, buf:int, s:int, e:int) -> int =
  let u0 = k_put_u64_le(st, 8, s) in
  let u1 = k_put_u64_le(st, 24, 0 - 1) in
  let sp = iterate(find_sp_step, (e - s) + (u0 + u1) * 0, st, buf) in
  let mid = k_get_u64_le(sp, 24) in
  mid < 0 ? (
    let uf = k_put_u64_le(sp, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=bad_edge_fmt\n", 32) in
    sp + (uf + w) * 0
  ) :
  let bad = has_path_char(sp, buf, mid + 1, e) in
  bad == 1 ? (
    let uf = k_put_u64_le(sp, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=path_in_depends\n", 35) in
    sp + (uf + w) * 0
  ) :
  let hu = hash_slice(sp, buf, s, mid) in
  let hv = hash_slice(sp, buf, mid + 1, e) in
  let u_idx = find_node(sp, k_get_u64_le(sp, 64), hu) in
  let v_idx = find_node(sp, k_get_u64_le(sp, 64), hv) in
  (u_idx < 0 || v_idx < 0) ? (
    let uf = k_put_u64_le(sp, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=dangling_dep\n", 32) in
    sp + (uf + w) * 0
  ) :
  let ec = k_get_u64_le(sp, 48) in
  ec >= 2048 ? (
    let uf = k_put_u64_le(sp, 56, 1) in
    let w = sys_write(2, "GS_DAG=FAIL reason=edge_limit\n", 30) in
    sp + (uf + w) * 0
  ) :
  let a = k_put_u64_le(k_get_u64_le(sp, 72), ec * 8, u_idx) in
  let b = k_put_u64_le(k_get_u64_le(sp, 80), ec * 8, v_idx) in
  let ind = k_get_u64_le(sp, 88) in
  let c = k_put_u64_le(ind, u_idx * 8, k_get_u64_le(ind, u_idx * 8) + 1) in
  let ue = k_put_u64_le(sp, 48, ec + 1) in
  sp + (a + b + c + ue) * 0;

/// Parse one catalog input line as either a node or edge record.
effect(write, mmap) fn parse_line(st:int, buf:int, s:int, e:int) -> int =
  e <= s ? st :
  let mode = k_get_u64_le(st, 128) in
  mode == 0 ? (
    (e - s >= 3 && buf_byte(buf, s) == 78 && buf_byte(buf, s + 1) == 32) ?
      add_node(st, buf, s + 2, e) :
    (e - s >= 3 && buf_byte(buf, s) == 69 && buf_byte(buf, s + 1) == 32) ?
      add_edge(st, buf, s + 2, e) : st
  ) : (
    let h = hash_slice(st, buf, s, e) in
    let idx = find_node(st, k_get_u64_le(st, 64), h) in
    let up = k_put_u64_le(st, 136, k_get_u64_le(st, 136) + 1) in
    idx < 0 ? (
      let uf = k_put_u64_le(st, 56, 1) in
      let w = sys_write(2, "GS_DAG=FAIL reason=catalog_drift\n", 33) in
      st + (up + uf + w) * 0
    ) : st + up * 0
  );

/// Iteration step splitting input buffer lines into catalog records.
effect(write, mmap) fn scan_step(st:int, i:int, buf:int) -> int =
  buf_byte(buf, i) == 10 ? (
    let s = k_get_u64_le(st, 0) in
    let e = (i > s && buf_byte(buf, i - 1) == 13) ? i - 1 : i in
    let s1 = parse_line(st, buf, s, e) in
    let u = k_put_u64_le(s1, 0, i + 1) in
    s1 + u * 0
  ) : st;

// Kahn cycle detection: repeatedly peel nodes with out-degree (stored in indeg) == 0
/// Iteration step decrementing in-degree of an edge target node.
effect(mmap) fn dec_edge_step(st:int, j:int, ctx:int) -> int =
  let cur = k_get_u64_le(st, 160) in
  let v = k_get_u64_le(k_get_u64_le(st, 80), j * 8) in
  v != cur ? st :
  let u = k_get_u64_le(k_get_u64_le(st, 72), j * 8) in
  let ind = k_get_u64_le(st, 88) in
  let d = k_put_u64_le(ind, u * 8, k_get_u64_le(ind, u * 8) - 1) in
  st + (d + ctx) * 0;

/// Iteration step processing zero-indegree nodes in Kahn sort.
effect(mmap) fn kahn_node_step(st:int, i:int, ctx:int) -> int =
  let vis = k_get_u64_le(st, 96) in
  let ind = k_get_u64_le(st, 88) in
  (k_get_u64_le(vis, i * 8) == 0 && k_get_u64_le(ind, i * 8) == 0) ? (
    let uv = k_put_u64_le(vis, i * 8, 1) in
    let up = k_put_u64_le(st, 144, 1) in
    let uvis = k_put_u64_le(st, 152, k_get_u64_le(st, 152) + 1) in
    let uc = k_put_u64_le(st, 160, i) in
    let ec = k_get_u64_le(st, 48) in
    iterate(dec_edge_step, ec + (uv + up + uvis + uc + ctx) * 0, st, 0)
  ) : st + ctx * 0;

/// Execute one topological peel round of Kahn cycle detection.
effect(mmap) fn kahn_round(st:int, r:int, ctx:int) -> int =
  k_get_u64_le(st, 144) == 0 ? st + ctx * 0 :
  let u0 = k_put_u64_le(st, 144, 0) in
  let nc = k_get_u64_le(st, 40) in
  iterate(kahn_node_step, nc + (u0 + ctx) * 0, st, 0);

/// Iteration step reading catalog specification bytes from stdin.
effect(read, mmap) fn read_all_step(st:int, k:int, buf:int) -> int =
  k_get_u64_le(st, 112) == 1 ? st :
  let fd = k_get_u64_le(st, 104) in
  let pos = k_get_u64_le(st, 120) in
  let rem = 1048560 - pos in
  rem <= 0 ? (let u = k_put_u64_le(st, 112, 1) in st + u * 0) :
  let chunk = rem > 65535 ? 65535 : rem in
  let n = sys_read(fd, buf + pos, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 112, 1) in st + u * 0) :
  n > chunk ? (let u = k_put_u64_le(st, 112, 1) in st + u * 0) :
  let u = k_put_u64_le(st, 120, pos + n) in
  st + u * 0;

/// Append a single byte to output buffer at position.
effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;

/// Format unsigned decimal integer into output buffer at position.
effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

/// Entry point loading catalog DAG, checking acyclicity, and reporting.
effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  cli_argc() < 3 ? (
    let e = sys_write(2, "GS_DAG=FAIL reason=missing_args\n", 32) in
    sys_exit(1 + e * 0)
  ) :
  let fd1 = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
  fd1 < 0 ? (
    let e = sys_write(2, "GS_DAG=FAIL reason=open_graph\n", 30) in
    sys_exit(1 + e * 0)
  ) :
  let st = sys_mmap_rw(4096) in
  let buf1 = sys_mmap_rw(1048576) in
  let buf2 = sys_mmap_rw(1048576) in
  let nodes = sys_mmap_rw(4096) in
  let eu = sys_mmap_rw(16384) in
  let ev = sys_mmap_rw(16384) in
  let ind = sys_mmap_rw(4096) in
  let vis = sys_mmap_rw(4096) in
  let ob = sys_mmap_rw(256) in
  let i0 = k_put_u64_le(st, 64, nodes) in
  let i1 = k_put_u64_le(st, 72, eu) in
  let i2 = k_put_u64_le(st, 80, ev) in
  let i3 = k_put_u64_le(st, 88, ind) in
  let i4 = k_put_u64_le(st, 96, vis) in
  let i5 = k_put_u64_le(st, 104, fd1) in
  let r1 = iterate(read_all_step, 32, st + (i0 + i1 + i2 + i3 + i4 + i5) * 0, buf1) in
  let n1 = k_get_u64_le(r1, 120) in
  let c1 = sys_close(fd1) in
  n1 <= 0 ? (
    let e = sys_write(2, "GS_DAG=FAIL reason=empty_graph\n", 31) in
    sys_exit(1 + (e + c1) * 0)
  ) :
  let s1 = iterate(scan_step, n1, r1 + c1 * 0, buf1) in
  let ls1 = k_get_u64_le(s1, 0) in
  let s2 = n1 > ls1 ? parse_line(s1, buf1, ls1, (buf_byte(buf1, n1 - 1) == 13 ? n1 - 1 : n1)) : s1 in
  let fd2 = sys_openat(0 - 100, cli_argv_ptr(2), 131072, 0) in
  fd2 < 0 ? (
    let e = sys_write(2, "GS_DAG=FAIL reason=open_peer\n", 29) in
    sys_exit(1 + (e + s2) * 0)
  ) :
  let m0 = k_put_u64_le(s2, 128, 1) in
  let m1 = k_put_u64_le(s2, 104, fd2) in
  let m2 = k_put_u64_le(s2, 112, 0) in
  let m3 = k_put_u64_le(s2, 120, 0) in
  let m4 = k_put_u64_le(s2, 0, 0) in
  let r2 = iterate(read_all_step, 32, s2 + (m0 + m1 + m2 + m3 + m4) * 0, buf2) in
  let n2 = k_get_u64_le(r2, 120) in
  let c2 = sys_close(fd2) in
  let s3 = iterate(scan_step, n2, r2 + c2 * 0, buf2) in
  let ls2 = k_get_u64_le(s3, 0) in
  let s4 = n2 > ls2 ? parse_line(s3, buf2, ls2, (buf_byte(buf2, n2 - 1) == 13 ? n2 - 1 : n2)) : s3 in
  let nc = k_get_u64_le(s4, 40) in
  let ec = k_get_u64_le(s4, 48) in
  let fail = k_get_u64_le(s4, 56) in
  let pc = k_get_u64_le(s4, 136) in
  let uk = k_put_u64_le(s4, 144, 1) in
  let sk = (fail == 0 && nc > 0) ? iterate(kahn_round, nc + uk * 0, s4, 0) : s4 + uk * 0 in
  let kvis = k_get_u64_le(sk, 152) in
  (fail > 0 || nc == 0 || kvis != nc) ? (
    let e = (fail == 0 && kvis != nc) ? sys_write(2, "GS_DAG=FAIL reason=cycle_detected\n", 34) : 0 in
    sys_exit(1 + e * 0)
  ) :
  let p0 = emit_u(ob, 0, nc) in
  let p1 = emit_u(ob, 32, ec) - 32 in
  let p2 = emit_u(ob, 64, pc) - 64 in
  let w0 = sys_write(1, "GS_DAG=PASS nodes=", 18) in
  let w1 = sys_write(1, ob, p0) in
  let w2 = sys_write(1, " edges=", 7) in
  let w3 = sys_write(1, ob + 32, p1) in
  let w4 = sys_write(1, " peer=", 6) in
  let w5 = sys_write(1, ob + 64, p2) in
  let w6 = sys_write(1, " drift=0 cycles=0 zero_libc=1\n", 30) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) * 0);
