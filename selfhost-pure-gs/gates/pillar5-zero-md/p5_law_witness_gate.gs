// Pillar 5 Zero-MD Pure-GS Law + Witness + Topology Invariant Verifier
// Pilot target: apps/pure-gs/myvpn/main.gs (mvpn_v326_transport)
// Zero-libc Region ABI (16 x i32 LE words):
//   gs_driver_p3.elf --det-compile p5_law_witness_gate.gs p5_law_witness_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Input frame words (ints_get(buf, idx, 0)):
//   [0] region          : 0=GLOBAL, 1=RU, 2=EU, 3=US
//   [1] transport       : 1=Direct, 2=QUIC, 3=DPI_BYPASS (matches mvpn_v326_transport)
//   [2] edge_src        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [3] edge_dst        : 1=Ingress, 2=Policy, 3=Tunnel, 4=Egress
//   [4] pick            : relay pick (1 or 2)
//   [5] rtt_a           : relay A RTT ms
//   [6] rtt_b           : relay B RTT ms
//   [7] quic_ok         : 0 or 1
//   [8] loss_pct        : packet loss %
//   [9] flags           : bit0=enforce_mvpn_match, bit1=strict_topology
//
// Output frame words (written in-place via ints_set):
//   [0] verdict         : 0=PASS, else exact violation counterexample code
//   [1] law_id          : 0=OK, 1=ru_dpi_bypass_mandatory, 2=ingress_forbid_tunnel, 3=domain_bounds, 4=mvpn_transport_drift
//   [2] obs_region      : observed region
//   [3] obs_transport   : observed transport
//   [4] exp_transport   : expected transport (3 for RU; model output if enforce_mvpn_match; else obs_transport)
//   [5] obs_edge_src    : observed source node
//   [6] obs_edge_dst    : observed target node
//   [7] checks_passed   : number of invariant checks passed (5 on full PASS)
//   [8] witness_magic   : 55005
//
// Violation counterexample codes:
//   0    : OK
//   5001 : REGION_INVALID (region < 0 || region > 3)
//   5002 : TRANSPORT_INVALID (transport < 1 || transport > 3)
//   5101 : VIOLATION law:ru_dpi_bypass_mandatory (when: Region=RU, forbid: Direct=1, must: DPI_BYPASS=3)
//   5102 : VIOLATION law:ru_dpi_bypass_mandatory (when: Region=RU, forbid: QUIC=2, must: DPI_BYPASS=3)
//   5201 : VIOLATION topology:ingress_forbid_tunnel (Ingress=1 !-> Tunnel=3)
//   5202 : VIOLATION topology:node_invalid (edge_src/edge_dst outside 1..4)
//   5203 : VIOLATION topology:strict_ingress_forbid_egress (strict && Ingress=1 !-> Egress=4)
//   5301 : VIOLATION witness:mvpn_transport_drift (transport != mvpn_v326_transport)

// Mirrors live apps/pure-gs/myvpn/main.gs mvpn_v326_transport (1=Direct, 2=QUIC, 3=DPI_BYPASS)
fn p5_mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
  let rtt = pick == 2 ? rtt_b : rtt_a in
  quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
  (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

// Law: ru_dpi_bypass_mandatory (when Region==RU(1): must DPI_BYPASS(3), forbid Direct(1)/QUIC(2))
fn p5_law_ru_dpi_bypass(region:int, transport:int) -> int =
  region == 1 ?
    (transport == 1 ? 5101 :
    (transport == 2 ? 5102 : 0)) :
  0;

// Topology invariant: Ingress(1) !-> Tunnel(3); valid nodes 1..4; strict mode forbids Ingress(1) !-> Egress(4)
fn p5_topo_invariant(src:int, dst:int, strict_topo:int) -> int =
  src < 1 || src > 4 || dst < 1 || dst > 4 ? 5202 :
  (src == 1 && dst == 3 ? 5201 :
  (strict_topo == 1 && src == 1 && dst == 4 ? 5203 : 0));

fn p5_verify_main(buf: ints) -> ints =
  let region = ints_get(buf, 0, 0) in
  let transport = ints_get(buf, 1, 0) in
  let src = ints_get(buf, 2, 0) in
  let dst = ints_get(buf, 3, 0) in
  let pick = ints_get(buf, 4, 0) in
  let rtt_a = ints_get(buf, 5, 0) in
  let rtt_b = ints_get(buf, 6, 0) in
  let quic_ok = ints_get(buf, 7, 0) in
  let loss_pct = ints_get(buf, 8, 0) in
  let flags = ints_get(buf, 9, 0) in
  let enforce_match = flags & 1 in
  let strict_topo = (flags >> 1) & 1 in
  let model_tr = p5_mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  let exp_tr = region == 1 ? 3 : (enforce_match == 1 ? model_tr : transport) in
  let reg_err = region < 0 || region > 3 ? 5001 : 0 in
  let tr_err = transport < 1 || transport > 3 ? 5002 : 0 in
  let law_err = reg_err == 0 && tr_err == 0 ? p5_law_ru_dpi_bypass(region, transport) : 0 in
  let topo_err = p5_topo_invariant(src, dst, strict_topo) in
  let wit_err = enforce_match == 1 && transport != model_tr ? 5301 : 0 in
  let verdict = reg_err != 0 ? reg_err :
    (tr_err != 0 ? tr_err :
    (law_err != 0 ? law_err :
    (topo_err != 0 ? topo_err :
    (wit_err != 0 ? wit_err : 0)))) in
  let law_id = reg_err != 0 || tr_err != 0 ? 3 :
    (law_err != 0 ? 1 :
    (topo_err != 0 ? 2 :
    (wit_err != 0 ? 4 : 0))) in
  let passed = (reg_err == 0 ? 1 : 0) + (tr_err == 0 ? 1 : 0) + (law_err == 0 ? 1 : 0) + (topo_err == 0 ? 1 : 0) + (wit_err == 0 ? 1 : 0) in
  let b0 = ints_set(buf, 0, verdict) in
  let b1 = ints_set(b0, 1, law_id) in
  let b2 = ints_set(b1, 2, region) in
  let b3 = ints_set(b2, 3, transport) in
  let b4 = ints_set(b3, 4, exp_tr) in
  let b5 = ints_set(b4, 5, src) in
  let b6 = ints_set(b5, 6, dst) in
  let b7 = ints_set(b6, 7, passed) in
  ints_set(b7, 8, 55005);
