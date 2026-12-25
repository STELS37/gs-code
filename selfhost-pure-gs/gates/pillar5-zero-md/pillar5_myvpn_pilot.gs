// Pillar 5 Zero-MD Pilot on live apps/pure-gs/myvpn/main.gs (read-only)
// Lowers:
//   enum Region    { RU = 0, EU = 1, US = 2 }
//   enum Transport { Direct = 0, Relay = 1, Quic = 2, Bypass = 3 }
//   law ru_dpi_bypass_mandatory(r, dpi, loss, t) = !(r == RU && dpi == 1 && loss >= 15) || (t == Bypass)
//   topology MyVpnCore: Ingress (0) !-> Tunnel (2); allowed: 0->1, 1->2, 1->3
//
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   region, dpi, quic_ok, loss_pct, rtt, topo_src, topo_dst, reserved
// Return codes:
//   0 = PASS (witnesses OK, law OK, topology OK)
//   1 = VIOLATION law:ru_dpi_bypass_mandatory
//   2 = VIOLATION topology:MyVpnCore (forbidden edge, e.g. Ingress -> Tunnel)
//   3 = invalid enum variant (Region not in 0..2 or Transport not in 0..3)

fn p5_mvpn_transport(region:int, dpi:int, quic_ok:int, loss_pct:int, rtt:int) -> int
  = (region == 0 && dpi == 1 && loss_pct >= 15) ? 3 :
    ((quic_ok == 1 && loss_pct <= 5 && rtt <= 200) ? 2 :
    ((quic_ok == 0 || loss_pct >= 15) ? 3 : 1));

fn p5_law_ru_dpi_bypass(region:int, dpi:int, loss_pct:int, transport:int) -> int
  = (region == 0 && dpi == 1 && loss_pct >= 15 && transport != 3) ? 1 : 0;

fn p5_topo_allowed(src:int, dst:int) -> int
  = (src == 0 && dst == 2) ? 2 : 0;

fn p5_myvpn_pilot_eval(
  region:int,
  dpi:int,
  quic_ok:int,
  loss_pct:int,
  rtt:int,
  topo_src:int,
  topo_dst:int,
  reserved:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3
  = (region < 0 || region > 2 || reserved < 0) ? 3 :
    (let t = p5_mvpn_transport(region, dpi, quic_ok, loss_pct, rtt) in
    ((t < 0 || t > 3) ? 3 :
    ((p5_law_ru_dpi_bypass(region, dpi, loss_pct, t) != 0) ? 1 :
    p5_topo_allowed(topo_src, topo_dst))));
