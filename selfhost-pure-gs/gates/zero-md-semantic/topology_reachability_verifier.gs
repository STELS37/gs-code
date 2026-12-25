// Pillar 5 Zero-Libc Pure-GS Topology Transitive-Closure Verifier (8-scalar, split 32+32 bit 8x8 matrix).
// Rows 0..3 live in *_lo (bits 0..31); rows 4..7 live in *_hi (bits 0..31).
// strict_path == 0: forbid checks collapsed direct+helper+HOF call edges (allows Ingress -> Router -> Tunnel).
// strict_path != 0: forbid checks full Warshall transitive closure R = A^+ (strict non-interference).
// Return codes:
//   301: forbidden cross-node edge (or path when strict_path != 0)
//   302: check_undeclared != 0 && non-self cross-node call missing from allow_*
//     0: PASS (all architectural boundaries mathematically satisfied)

enum TopoVerdict {
  Ok = 0,
  ErrForbiddenTransitive = 301,
  ErrUndeclaredEdge = 302
};

topology TopologyVerifier {
  node Closure [effect(pure)];
  node Checker [effect(pure)];
  edge Checker -> Closure;
};

node(Closure)
fn bmul_row_split(a_row: int, m_lo: int, m_hi: int) -> int =
  (((a_row & 1) != 0) ? (m_lo & 255) : 0) |
  (((a_row & 2) != 0) ? ((m_lo >> 8) & 255) : 0) |
  (((a_row & 4) != 0) ? ((m_lo >> 16) & 255) : 0) |
  (((a_row & 8) != 0) ? ((m_lo >> 24) & 255) : 0) |
  (((a_row & 16) != 0) ? (m_hi & 255) : 0) |
  (((a_row & 32) != 0) ? ((m_hi >> 8) & 255) : 0) |
  (((a_row & 64) != 0) ? ((m_hi >> 16) & 255) : 0) |
  (((a_row & 128) != 0) ? ((m_hi >> 24) & 255) : 0);

node(Closure)
fn bstep_lo(m_lo: int, m_hi: int) -> int =
  m_lo |
  bmul_row_split(m_lo & 255, m_lo, m_hi) |
  (bmul_row_split((m_lo >> 8) & 255, m_lo, m_hi) << 8) |
  (bmul_row_split((m_lo >> 16) & 255, m_lo, m_hi) << 16) |
  (bmul_row_split((m_lo >> 24) & 255, m_lo, m_hi) << 24);

node(Closure)
fn bstep_hi(m_lo: int, m_hi: int) -> int =
  m_hi |
  bmul_row_split(m_hi & 255, m_lo, m_hi) |
  (bmul_row_split((m_hi >> 8) & 255, m_lo, m_hi) << 8) |
  (bmul_row_split((m_hi >> 16) & 255, m_lo, m_hi) << 16) |
  (bmul_row_split((m_hi >> 24) & 255, m_lo, m_hi) << 24);

node(Checker)
fn gs_topology_verify(
  call_lo: int,
  call_hi: int,
  allow_lo: int,
  allow_hi: int,
  forb_lo: int,
  forb_hi: int,
  check_undeclared: int,
  strict_path: int
) -> int
  ensures result == 0 || result == 301 || result == 302
  = let r1_lo = bstep_lo(call_lo, call_hi) in
    let r1_hi = bstep_hi(call_lo, call_hi) in
    let r2_lo = bstep_lo(r1_lo, r1_hi) in
    let r2_hi = bstep_hi(r1_lo, r1_hi) in
    let r3_lo = bstep_lo(r2_lo, r2_hi) in
    let r3_hi = bstep_hi(r2_lo, r2_hi) in
    let chk_lo = (strict_path != 0) ? r3_lo : call_lo in
    let chk_hi = (strict_path != 0) ? r3_hi : call_hi in
    let forb_hit = (chk_lo & forb_lo) | (chk_hi & forb_hi) in
    let diag_lo = 1 | (1 << 9) | (1 << 18) | (1 << 27) in
    let diag_hi = (1 << 4) | (1 << 13) | (1 << 22) | (1 << 31) in
    let ns_lo = call_lo & (call_lo ^ diag_lo) in
    let ns_hi = call_hi & (call_hi ^ diag_hi) in
    let undec_hit = (ns_lo & (ns_lo ^ allow_lo)) | (ns_hi & (ns_hi ^ allow_hi)) in
    forb_hit != 0 ? 301 :
    ((check_undeclared != 0 && undec_hit != 0) ? 302 : 0);

// Self-law 1: mediated path 0->1->2 with forbid 0->2 passes when strict_path=0
law topo_allows_mediated_direct_forbid {
  binds: gs_topology_verify;
  when: call_lo == 1026 && allow_lo == 1026 && forb_lo == 4 && strict_path == 0;
  must: result == TopoVerdict::Ok;
  witness: (1026, 0, 1026, 0, 4, 0, 1, 0) => TopoVerdict::Ok;
};

// Self-law 2: same path 0->1->2 with forbid 0->2 is blocked (301) when strict_path=1
law topo_blocks_strict_transitive_path {
  binds: gs_topology_verify;
  when: call_lo == 1026 && forb_lo == 4 && strict_path == 1;
  must: result == TopoVerdict::ErrForbiddenTransitive;
  witness: (1026, 0, 1026, 0, 4, 0, 1, 1) => TopoVerdict::ErrForbiddenTransitive;
};

// Self-law 3: undeclared cross-node edge 0->1 when allowed=0 is blocked (302)
law topo_blocks_undeclared_edge {
  binds: gs_topology_verify;
  when: call_lo == 2 && allow_lo == 0 && forb_lo == 0 && check_undeclared == 1;
  must: result == TopoVerdict::ErrUndeclaredEdge;
  witness: (2, 0, 0, 0, 0, 0, 1, 0) => TopoVerdict::ErrUndeclaredEdge;
};
