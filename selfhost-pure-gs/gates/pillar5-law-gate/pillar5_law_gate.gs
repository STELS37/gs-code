// Pure-GS Pillar 5 Law & Topology Reference Gate
// Verifies enum bounds, when/must/forbid invariant laws, positive & fail-closed
// counterexample witnesses, and transitive forbidden-edge topology checks.

fn enum_region_valid(r: int) -> int = (r >= 0 && r <= 2) ? 1 : 0;
fn enum_transport_valid(t: int) -> int = (t >= 0 && t <= 3) ? 1 : 0;

// Law: when (region == RU(0) && dpi == 1 && loss >= 15) must (transport == Bypass(3))
fn law_ru_dpi_bypass(r: int, dpi: int, loss: int, t: int) -> int =
  (enum_region_valid(r) == 0 || enum_transport_valid(t) == 0) ? 0 :
  (r == 0 && dpi == 1 && loss >= 15) ? ((t == 3) ? 1 : 0) : 1;

// Law: when (amount > 0) forbid (fee > amount)
fn law_fee_bounded(amount: int, fee: int) -> int =
  (amount > 0 && fee > amount) ? 0 : 1;

// Topology reachability on 4-node DAG (0=Ingress, 1=Decision, 2=Transport, 3=Tunnel)
// Allowed edges: 0->1, 1->2. Forbidden edge: 0 !-> 3.
fn has_edge(src: int, dst: int, bad_edge: int) -> int =
  (src == 0 && dst == 1) ? 1 :
  (src == 1 && dst == 2) ? 1 :
  (bad_edge == 1 && src == 1 && dst == 3) ? 1 : 0;

fn reaches(src: int, dst: int, bad_edge: int) -> int =
  (has_edge(src, dst, bad_edge) == 1) ? 1 :
  (has_edge(src, 1, bad_edge) == 1 && has_edge(1, dst, bad_edge) == 1) ? 1 : 0;

fn topo_ok(bad_edge: int) -> int =
  (reaches(0, 3, bad_edge) == 0) ? 1 : 0;

fn pillar5_law_gate_main() -> int =
  let ok =
    ((enum_region_valid(0) == 1 && enum_region_valid(3) == 0) ? 1 : 0) +
    ((enum_transport_valid(3) == 1 && enum_transport_valid(4) == 0) ? 1 : 0) +
    ((law_ru_dpi_bypass(0, 1, 20, 3) == 1) ? 1 : 0) + // positive witness
    ((law_ru_dpi_bypass(0, 1, 20, 0) == 0) ? 1 : 0) + // counterexample caught
    ((law_ru_dpi_bypass(1, 1, 20, 0) == 1) ? 1 : 0) + // EU unaffected
    ((law_fee_bounded(1000, 150) == 1 && law_fee_bounded(1000, 1001) == 0) ? 1 : 0) +
    ((topo_ok(0) == 1) ? 1 : 0) +                     // clean DAG passes
    ((topo_ok(1) == 0) ? 1 : 0)                       // transitive 0->1->3 caught
  in
  (ok == 8) ? 0 : 1;
