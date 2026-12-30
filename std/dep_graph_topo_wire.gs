// Deterministic bounded topological sort and cycle detector (dgt1_*).
// Pure-GS zero-libc strict W^X implementation using iterate() (zero recursion, zero heap).
//
// Buffer layout inside caller mmap buffer b (minimum 8192 bytes):
//   [0..7]     node_count (0..64)
//   [8..15]    edge_count (0..256)
//   [16..23]   out_count
//   [24..31]   last_err (0=OK, 1=bounds, 2=cycle)
//   [32..39]   cur_node (scratch)
//   [40..47]   found_flag (scratch)
//   [256..767] indeg[0..63] (u64 each)
//   [768..1279] done[0..63] (u64 each)
//   [1280..1791] out[0..63] (u64 each)
//   [2048..6143] edges[0..255] (16 bytes each: u u64, v u64)

/// Sequences an effect expression before returning v.
fn dgt1_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns the maximum supported node count (64).
fn dgt1_max_nodes() -> int = 64;

/// Returns the maximum supported directed edge count (256).
fn dgt1_max_edges() -> int = 256;

/// Returns the topological output node count from the last sort.
effect(mmap) fn dgt1_out_count(b:int) -> int = buf_u64(b, 16);

/// Returns the node index at position idx in the topological output array.
effect(mmap) fn dgt1_out_at(b:int, idx:int) -> int = buf_u64(b, 1280 + idx * 8);

/// Returns 1 if the last sort detected a cycle, else 0.
effect(mmap) fn dgt1_has_cycle(b:int) -> int = buf_u64(b, 24) == 2 ? 1 : 0;

/// Clears per-node indegree, done, and output slots for node i.
effect(mmap) fn dgt1_clr_node(b:int, i:int) -> int =
  let _0 = buf_set_u64(b, 256 + i * 8, 0) in
  let _1 = buf_set_u64(b, 768 + i * 8, 0) in
  dgt1_sq(b, buf_set_u64(b, 1280 + i * 8, 0));

/// Initializes the graph buffer for n nodes (0..64); returns 0 or -1 on bounds error.
effect(mmap) fn dgt1_init(b:int, n:int) -> int =
  n < 0 || n > 64 ? -1 :
  let _0 = buf_set_u64(b, 0, n) in
  let _1 = buf_set_u64(b, 8, 0) in
  let _2 = buf_set_u64(b, 16, 0) in
  let _3 = buf_set_u64(b, 24, 0) in
  let _4 = iterate(dgt1_clr_node, 64, b) in
  0;

/// Appends directed edge (u -> v) to the graph; returns 0 or negative error code.
effect(mmap) fn dgt1_add_edge(b:int, u:int, v:int) -> int =
  let n = buf_u64(b, 0) in
  let e = buf_u64(b, 8) in
  (u < 0 || u >= n || v < 0 || v >= n) ? -1 :
  (e >= 256 ? -2 :
  let base = 2048 + e * 16 in
  let _0 = buf_set_u64(b, base, u) in
  let _1 = buf_set_u64(b, base + 8, v) in
  let _2 = buf_set_u64(b, 8, e + 1) in
  0);

/// Accumulates indegree for directed edge idx.
effect(mmap) fn dgt1_indeg_step(b:int, idx:int) -> int =
  let v = buf_u64(b, 2048 + idx * 16 + 8) in
  let off = 256 + v * 8 in
  dgt1_sq(b, buf_set_u64(b, off, buf_u64(b, off) + 1));

/// Picks the smallest unvisited node with indegree 0 during a Kahn selection scan.
effect(mmap) fn dgt1_pick_step(b:int, i:int) -> int =
  buf_u64(b, 40) != 0 ? b :
  let d = buf_u64(b, 768 + i * 8) in
  let ind = buf_u64(b, 256 + i * 8) in
  (d == 0 && ind == 0) ?
    let _0 = buf_set_u64(b, 32, i) in
    dgt1_sq(b, buf_set_u64(b, 40, 1)) : b;

/// Decrements indegree of target v for every outgoing edge whose source matches cur_node.
effect(mmap) fn dgt1_dec_step(b:int, idx:int) -> int =
  let base = 2048 + idx * 16 in
  let u = buf_u64(b, base) in
  u != buf_u64(b, 32) ? b :
  let v = buf_u64(b, base + 8) in
  let off = 256 + v * 8 in
  let cur = buf_u64(b, off) in
  cur > 0 ? dgt1_sq(b, buf_set_u64(b, off, cur - 1)) : b;

/// Executes one deterministic Kahn round; sets last_err=2 if no ready node exists.
effect(mmap) fn dgt1_kahn_round(b:int, round:int) -> int =
  buf_u64(b, 24) != 0 ? b :
  let n = buf_u64(b, 0) in
  let e = buf_u64(b, 8) in
  let _0 = buf_set_u64(b, 40, 0) in
  let _1 = iterate(dgt1_pick_step, n, b) in
  buf_u64(b, 40) == 0 ? dgt1_sq(b, buf_set_u64(b, 24, 2)) :
  let u = buf_u64(b, 32) in
  let oc = buf_u64(b, 16) in
  let _2 = buf_set_u64(b, 768 + u * 8, 1) in
  let _3 = buf_set_u64(b, 1280 + oc * 8, u) in
  let _4 = buf_set_u64(b, 16, oc + 1) in
  iterate(dgt1_dec_step, e, b);

/// Runs deterministic Kahn topological sort; returns 0 (DAG), 1 (bounds), or 2 (cycle).
effect(mmap) fn dgt1_topo_sort(b:int) -> int =
  let n = buf_u64(b, 0) in
  let e = buf_u64(b, 8) in
  (n < 0 || n > 64 || e < 0 || e > 256) ? dgt1_sq(1, buf_set_u64(b, 24, 1)) :
  let _0 = buf_set_u64(b, 16, 0) in
  let _1 = buf_set_u64(b, 24, 0) in
  let _2 = iterate(dgt1_clr_node, 64, b) in
  let _3 = iterate(dgt1_indeg_step, e, b) in
  let _4 = iterate(dgt1_kahn_round, n, b) in
  buf_u64(b, 24) != 0 ? buf_u64(b, 24) :
  (buf_u64(b, 16) != n ? dgt1_sq(2, buf_set_u64(b, 24, 2)) : 0);
