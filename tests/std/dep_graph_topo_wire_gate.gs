// Standalone deterministic gate for std/dep_graph_topo_wire.gs (dgt1_*).
import "std/dep_graph_topo_wire.gs"

/// Verifies bounds errors, diamond DAG ordering, reverse-edge ordering, cycle, and self-loop.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  dgt1_init(b, 65) != -1 ? 11 :
  (dgt1_init(b, 5) != 0 ? 12 :
  (dgt1_add_edge(b, 0, 5) != -1 ? 13 :
  (dgt1_add_edge(b, -1, 0) != -1 ? 14 :
  let _e1 = dgt1_add_edge(b, 0, 2) in
  let _e2 = dgt1_add_edge(b, 1, 2) in
  let _e3 = dgt1_add_edge(b, 2, 3) in
  let _e4 = dgt1_add_edge(b, 2, 4) in
  (dgt1_topo_sort(b) != 0 ? 15 :
  (dgt1_out_count(b) != 5 ? 16 :
  (dgt1_out_at(b, 0) != 0 || dgt1_out_at(b, 1) != 1 || dgt1_out_at(b, 2) != 2 || dgt1_out_at(b, 3) != 3 || dgt1_out_at(b, 4) != 4 ? 17 :
  let _i2 = dgt1_init(b, 4) in
  let _r1 = dgt1_add_edge(b, 3, 1) in
  let _r2 = dgt1_add_edge(b, 2, 0) in
  let _r3 = dgt1_add_edge(b, 1, 0) in
  (dgt1_topo_sort(b) != 0 ? 18 :
  (dgt1_out_at(b, 0) != 2 || dgt1_out_at(b, 1) != 3 || dgt1_out_at(b, 2) != 1 || dgt1_out_at(b, 3) != 0 ? 19 :
  let _i3 = dgt1_init(b, 3) in
  let _c1 = dgt1_add_edge(b, 0, 1) in
  let _c2 = dgt1_add_edge(b, 1, 2) in
  let _c3 = dgt1_add_edge(b, 2, 0) in
  (dgt1_topo_sort(b) != 2 || dgt1_has_cycle(b) != 1 || dgt1_out_count(b) != 0 ? 20 :
  let _i4 = dgt1_init(b, 2) in
  let _s1 = dgt1_add_edge(b, 0, 0) in
  (dgt1_topo_sort(b) != 2 || dgt1_has_cycle(b) != 1 ? 21 : 0))))))))));
