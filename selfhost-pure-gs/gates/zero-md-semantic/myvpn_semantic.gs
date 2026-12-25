// Pillar 5 Zero-MD Self-Describing Program #1: MyVPN Anti-DPI Routing Core.
// Zero MD files required: architecture, domain vocabulary, state machine,
// security boundaries, and anti-censorship invariants live directly in code.

enum Region {
  Global = 0,
  RU = 1,
  IR = 2,
  CN = 3
};

enum Transport {
  Direct = 0,
  Quic = 1,
  RealityDpiBypass = 2,
  AmneziaWg = 3,
  FallbackTcp = 4
};

record RouteFrame {
  region: int;
  dpi_active: int;
  quic_ok: int;
  loss_pct: int;
  rtt_ms: int;
  cur_state: int;
  next_state: int;
  out_transport: int;
  out_transition_ok: int;
};

machine TunnelLifecycle {
  state Idle, Probing, RealityHandshake, Active, Degraded, Failover, Closed;
  initial Idle;
  terminal Closed;
  transition Idle -> Probing;
  transition Probing -> RealityHandshake;
  transition Probing -> Closed;
  transition RealityHandshake -> Active;
  transition RealityHandshake -> Failover;
  transition Active -> Degraded;
  transition Active -> Closed;
  transition Degraded -> Active;
  transition Degraded -> Failover;
  transition Failover -> Probing;
  transition Failover -> Closed;
};

topology MyVpnCore {
  node Ingress   [effect(stdin, stdout)];
  node Router    [effect(pure)];
  node Tunnel    [effect(pure)];
  edge Ingress -> Router;
  edge Router -> Tunnel;
  forbid Ingress -> Tunnel;
};

// Domain Law #1: Russian DPI bypass MUST NEVER be downgraded to Direct/Quic
law ru_dpi_bypass_mandatory {
  binds: select_transport;
  when: region == Region::RU && dpi_active == 1;
  must: result == Transport::RealityDpiBypass || result == Transport::AmneziaWg;
  forbid: result == Transport::Direct || result == Transport::Quic;
  witness: (Region::RU, 1, 0, 20, 120) => Transport::RealityDpiBypass;
  witness: (Region::RU, 1, 1, 0, 45) => Transport::RealityDpiBypass;
  witness: (Region::RU, 1, 1, 35, 280) => Transport::AmneziaWg;
};

// Domain Law #2: Any DPI-active region must never emit Direct transport
law never_direct_when_dpi {
  binds: select_transport;
  when: dpi_active == 1;
  forbid: result == Transport::Direct;
  witness: (Region::IR, 1, 1, 5, 90) => Transport::RealityDpiBypass;
  witness: (Region::CN, 1, 0, 10, 140) => Transport::RealityDpiBypass;
  witness: (Region::Global, 0, 1, 2, 40) => Transport::Quic;
};

// Domain Law #3: Tunnel state machine transitions must obey TunnelLifecycle
law tunnel_transition_safe {
  binds: check_tunnel_transition;
  when: from_st == TunnelLifecycle::Probing && to_st == TunnelLifecycle::Active;
  must: result == 0;
  witness: (TunnelLifecycle::Idle, TunnelLifecycle::Probing) => 1;
  witness: (TunnelLifecycle::Probing, TunnelLifecycle::RealityHandshake) => 1;
  witness: (TunnelLifecycle::Probing, TunnelLifecycle::Active) => 0;
  witness: (TunnelLifecycle::Active, TunnelLifecycle::Closed) => 1;
};

node(Router)
effect(pure)
fn select_transport(region: int, dpi_active: int, quic_ok: int, loss_pct: int, rtt_ms: int) -> int =
  match (region) {
    Region::RU => (dpi_active == 1 ? (loss_pct >= 30 ? Transport::AmneziaWg : Transport::RealityDpiBypass) : (quic_ok == 1 && rtt_ms <= 200 ? Transport::Quic : Transport::FallbackTcp)),
    Region::IR => (dpi_active == 1 ? Transport::RealityDpiBypass : Transport::FallbackTcp),
    Region::CN => (dpi_active == 1 ? Transport::RealityDpiBypass : Transport::FallbackTcp),
    Region::Global => (dpi_active == 1 ? Transport::RealityDpiBypass : (quic_ok == 1 && loss_pct <= 5 && rtt_ms <= 200 ? Transport::Quic : (loss_pct >= 15 ? Transport::FallbackTcp : Transport::Direct)))
  };

node(Tunnel)
effect(pure)
fn check_tunnel_transition(from_st: int, to_st: int) -> int =
  TunnelLifecycle::can_transition(from_st, to_st);

node(Router)
effect(pure)
fn route_packet(frame: ints) -> ints =
  let region = RouteFrame::get_region(frame) in
  let dpi = RouteFrame::get_dpi_active(frame) in
  let quic_ok = RouteFrame::get_quic_ok(frame) in
  let loss = RouteFrame::get_loss_pct(frame) in
  let rtt = RouteFrame::get_rtt_ms(frame) in
  let cur_st = RouteFrame::get_cur_state(frame) in
  let nxt_st = RouteFrame::get_next_state(frame) in
  let tr = select_transport(region, dpi, quic_ok, loss, rtt) in
  let ok = check_tunnel_transition(cur_st, nxt_st) in
  let f1 = RouteFrame::set_out_transport(frame, tr) in
  RouteFrame::set_out_transition_ok(f1, ok);

node(Ingress)
effect(stdin, stdout)
fn ingress_handle(frame: ints) -> ints =
  route_packet(frame);
