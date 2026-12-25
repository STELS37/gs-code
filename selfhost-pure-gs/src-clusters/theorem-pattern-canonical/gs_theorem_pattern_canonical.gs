// gs_theorem_pattern_canonical.gs — Pure-GS Zero-Libc ELF64 Kernel
// Cluster: src/native-theorem-pattern.mjs + src/native-theorem-canonical.mjs
// Deterministic core:
//   - sparseTheoremRow invariant validator (even <=128, strict inc idx in [0,512), coeff!=0)
//   - rowShape canonical 4-tuple sort & permutation invariance
//   - pairShape motif symmetry canonicalization (lex-min of forward vs swapped rows)
//   - Bipartite incidence graph cycle rejection (edges == 2*(V-1))
//   - Canonical tree center peeling (degree-1 peeling, row-color preference)
//   - canonicalNativeEmbedding injectivity & key-match validator
//   - std/sha256 canonical preimage padding & FIPS 180-4 round parity checks
//
// Contract: exits 0 iff ALL 50 checks pass; exits (50 - passed) otherwise.

import std/sha256

effect(exit_group)

// --- Section A: sparseTheoremRow invariant validator ---
fn sr_pair_ok(idx:int, last:int, coef:int) -> int =
  (idx > last && idx >= 0 && idx < 512 && coef != 0) ? 1 : 0;

fn sr_len_ok(len:int) -> int =
  (len >= 0 && (len & 1) == 0 && len <= 128) ? 1 : 0;

fn sr_row2_ok(len:int, i0:int, c0:int, i1:int, c1:int) -> int =
  (sr_len_ok(len) == 1 && len == 4 &&
   sr_pair_ok(i0, -1, c0) == 1 &&
   sr_pair_ok(i1, i0, c1) == 1) ? 1 : 0;

fn check_section_a() -> int =
  (sr_len_ok(0) == 1 ? 1 : 0) +
  (sr_len_ok(4) == 1 ? 1 : 0) +
  (sr_len_ok(128) == 1 ? 1 : 0) +
  (sr_len_ok(3) == 0 ? 1 : 0) +
  (sr_len_ok(130) == 0 ? 1 : 0) +
  (sr_row2_ok(4, 0, 1, 1, 2) == 1 ? 1 : 0) +
  (sr_row2_ok(4, 1, 1, 1, 2) == 0 ? 1 : 0) +
  (sr_row2_ok(4, 2, 1, 1, 2) == 0 ? 1 : 0) +
  (sr_row2_ok(4, 0, 0, 1, 2) == 0 ? 1 : 0) +
  (sr_row2_ok(4, 0, 1, 512, 2) == 0 ? 1 : 0);

// --- Section B: rowShape canonical 4-element sort & invariance ---
fn mn(a:int, b:int) -> int = a < b ? a : b;
fn mx(a:int, b:int) -> int = a < b ? b : a;

// Sorting network (4 inputs) -> canonical tuple hash (injective over small ints)
fn rowshape4_key(a:int, b:int, c:int, d:int) -> int =
  let a1 = mn(a, b) in let b1 = mx(a, b) in
  let c1 = mn(c, d) in let d1 = mx(c, d) in
  let a2 = mn(a1, c1) in let c2 = mx(a1, c1) in
  let b2 = mn(b1, d1) in let d2 = mx(b1, d1) in
  let b3 = mn(b2, c2) in let c3 = mx(b2, c2) in
  (((a2 + 1000) * 2048 + (b3 + 1000)) * 2048 + (c3 + 1000)) * 2048 + (d2 + 1000);

fn check_section_b() -> int =
  let k_ref = rowshape4_key(3, -1, 2, 1) in
  (k_ref == rowshape4_key(-1, 1, 2, 3) ? 1 : 0) +
  (k_ref == rowshape4_key(2, 3, 1, -1) ? 1 : 0) +
  (k_ref == rowshape4_key(1, 2, 3, -1) ? 1 : 0) +
  (k_ref != rowshape4_key(3, -1, 2, 4) ? 1 : 0) +
  (k_ref != rowshape4_key(3, 1, 2, 1) ? 1 : 0) +
  (rowshape4_key(0, 0, 0, 0) != rowshape4_key(0, 0, 0, 1) ? 1 : 0);

// --- Section C: pairShape motif symmetry canonicalization ---
fn pair_key(a:int, b:int) -> int = (a + 512) * 1024 + (b + 512);
fn pairshape2_key(a0:int, b0:int, a1:int, b1:int) -> int =
  let f0 = mn(pair_key(a0, b0), pair_key(a1, b1)) in
  let f1 = mx(pair_key(a0, b0), pair_key(a1, b1)) in
  let r0 = mn(pair_key(b0, a0), pair_key(b1, a1)) in
  let r1 = mx(pair_key(b0, a0), pair_key(b1, a1)) in
  let fwd = f0 * 1048576 + f1 in
  let rev = r0 * 1048576 + r1 in
  fwd < rev ? fwd : rev;

fn check_section_c() -> int =
  let p = pairshape2_key(1, -1, 2, 3) in
  (p == pairshape2_key(-1, 1, 3, 2) ? 1 : 0) +
  (p == pairshape2_key(2, 3, 1, -1) ? 1 : 0) +
  (p == pairshape2_key(3, 2, -1, 1) ? 1 : 0) +
  (p != pairshape2_key(1, 1, 2, 3) ? 1 : 0) +
  (p != pairshape2_key(1, -1, 2, 4) ? 1 : 0) +
  (pairshape2_key(1, 0, 0, 2) == pairshape2_key(0, 2, 1, 0) ? 1 : 0);

// --- Section D: Bipartite incidence graph cycle rejection ---
// Matches canonicalNativeComponents: edges !== 2*(component.length - 1) => reject
fn is_tree_component(n_verts:int, undirected_edges:int) -> int =
  (n_verts >= 1 && (undirected_edges * 2) == (2 * (n_verts - 1))) ? 1 : 0;

fn check_section_d() -> int =
  (is_tree_component(3, 2) == 1 ? 1 : 0) +
  (is_tree_component(5, 4) == 1 ? 1 : 0) +
  (is_tree_component(2, 1) == 1 ? 1 : 0) +
  (is_tree_component(1, 0) == 1 ? 1 : 0) +
  (is_tree_component(4, 4) == 0 ? 1 : 0) +
  (is_tree_component(6, 3) == 0 ? 1 : 0);

// --- Section E: Canonical tree center peeling (prefers row kind==0) ---
fn tree_center_pick(rem:int, k0:int, id0:int, k1:int, id1:int) -> int =
  rem <= 0 ? -1 :
  (k0 == 0 ? id0 : (rem >= 2 && k1 == 0 ? id1 : id0));

fn peel_step_rem(rem:int, layer_len:int) -> int = rem - layer_len;

fn check_section_e() -> int =
  (tree_center_pick(0, 0, 0, 0, 1) == -1 ? 1 : 0) +
  (tree_center_pick(1, 0, 7, 1, 9) == 7 ? 1 : 0) +
  (tree_center_pick(2, 1, 10, 0, 3) == 3 ? 1 : 0) +
  (tree_center_pick(2, 0, 0, 1, 5) == 0 ? 1 : 0) +
  (peel_step_rem(5, 2) == 3 ? 1 : 0) +
  (peel_step_rem(3, 2) == 1 ? 1 : 0);

// --- Section F: canonicalNativeEmbedding injectivity & key match ---
fn ids3_distinct_nonneg(a:int, b:int, c:int) -> int =
  (a >= 0 && b >= 0 && c >= 0 && a != b && a != c && b != c) ? 1 : 0;

fn key_match4(a0:int, a1:int, a2:int, a3:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (a0 == b0 && a1 == b1 && a2 == b2 && a3 == b3) ? 1 : 0;

fn emb3_ok(key_eq:int, rlen_eq:int, clen_eq:int, r0:int, r1:int, c0:int, c1:int, c2:int) -> int =
  (key_eq == 1 && rlen_eq == 1 && clen_eq == 1 &&
   r0 >= 0 && r1 >= 0 && r0 != r1 &&
   ids3_distinct_nonneg(c0, c1, c2) == 1) ? 1 : 0;

fn check_section_f() -> int =
  // Exact Node JS baseline upper-128b digest words for Case 2 vs Case 4:
  let c2_eq_c2 = key_match4(3072245500, 2058030061, 2645485227, 1576981634,
                            3072245500, 2058030061, 2645485227, 1576981634) in
  let c2_eq_c4 = key_match4(3072245500, 2058030061, 2645485227, 1576981634,
                            2938643931, 3017235852, 1732005034, 281872554) in
  (emb3_ok(c2_eq_c2, 1, 1, 0, 1, 1, 0, 2) == 1 ? 1 : 0) +
  (emb3_ok(c2_eq_c4, 1, 1, 0, 1, 1, 0, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 0, 1, 0, 1, 1, 0, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 1, 0, 0, 1, 1, 0, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 1, 1, 0, 0, 1, 0, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 1, 1, -1, 1, 1, 0, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 1, 1, 0, 1, 1, 1, 2) == 0 ? 1 : 0) +
  (emb3_ok(c2_eq_c2, 1, 1, 0, 1, 1, -1, 2) == 0 ? 1 : 0);

// --- Section G: std/sha256 canonical preimage padding & FIPS 180-4 contract ---
fn check_section_g() -> int =
  // Canonical preimage lengths:
  //   Case 1  = 48 B -> padded 64 B
  //   Case 2  = 59 B -> padded 128 B
  //   Case 6  = 43 B -> padded 64 B
  //   Case A1 = 56 B -> padded 128 B
  (std_sha256_workspace_words() == 96 ? 1 : 0) +
  (std_sha256_block_bytes() == 64 ? 1 : 0) +
  (std_sha256_digest_bytes() == 32 ? 1 : 0) +
  (std_sha256_rounds() == 64 ? 1 : 0) +
  (std_sha256_padded_bytes(48) == 64 ? 1 : 0) +
  (std_sha256_padded_bytes(59) == 128 ? 1 : 0) +
  (std_sha256_padded_bytes(43) == 64 ? 1 : 0) +
  (std_sha256_padded_bytes(56) == 128 ? 1 : 0);

fn main_gate(x:int) -> int =
  let total = check_section_a() + check_section_b() + check_section_c() +
              check_section_d() + check_section_e() + check_section_f() +
              check_section_g() in
  let expected = 50 in
  sys_exit(total == expected ? 0 : (expected - total));
