// Pillar 5 pure-GS Finite State Machine: MyVpnSession
// States: 0=Idle, 1=Probing, 2=RealityHandshake, 3=Active, 4=Failover
// Events: 1=StartProbe, 2=ProbeOk, 3=HandshakeOk, 4=HealthFail,
//         5=RecoverOk, 6=Disconnect, 7=SkipToActive (forbidden)
// Flags:  0=normal, 1=peer_dead
// Returns: next_state (0..4) on valid transition, -1 on forbidden/invalid transition.
// Special sentinel state==99 runs deadlock-freedom + forbidden-edge self-check (0=OK, 3=FAIL).
fn myvpn_step(st:int, ev:int, flags:int) -> int =
  (st < 0 || st > 4 || flags < 0 || flags > 1) ? -1 :
  st == 0 ? (ev == 1 && flags == 0 ? 1 : -1) :
  st == 1 ? (ev == 2 && flags == 0 ? 2 : ev == 4 ? 4 : ev == 6 ? 0 : -1) :
  st == 2 ? (ev == 3 && flags == 0 ? 3 : ev == 4 ? 4 : ev == 6 ? 0 : -1) :
  st == 3 ? (ev == 4 ? 4 : ev == 6 ? 0 : -1) :
  (ev == 5 && flags == 0 ? 1 : ev == 6 ? 0 : -1);

fn myvpn_has_exit(st:int) -> int =
  (myvpn_step(st, 1, 0) >= 0 || myvpn_step(st, 2, 0) >= 0 ||
   myvpn_step(st, 3, 0) >= 0 || myvpn_step(st, 4, 0) >= 0 ||
   myvpn_step(st, 5, 0) >= 0 || myvpn_step(st, 6, 0) >= 0) ? 1 : 0;

fn myvpn_selftest() -> int =
  let deadlocks = (myvpn_has_exit(0) == 1 && myvpn_has_exit(1) == 1 &&
                   myvpn_has_exit(2) == 1 && myvpn_has_exit(3) == 1 &&
                   myvpn_has_exit(4) == 1) ? 0 : 1 in
  let forbidden_ok = (myvpn_step(0, 7, 0) == -1 && myvpn_step(0, 3, 0) == -1 &&
                      myvpn_step(1, 3, 0) == -1 && myvpn_step(4, 3, 0) == -1 &&
                      myvpn_step(0, 1, 1) == -1) ? 1 : 0 in
  let happy_ok = (myvpn_step(0, 1, 0) == 1 && myvpn_step(1, 2, 0) == 2 &&
                  myvpn_step(2, 3, 0) == 3 && myvpn_step(3, 4, 0) == 4 &&
                  myvpn_step(4, 5, 0) == 1 && myvpn_step(3, 6, 0) == 0) ? 1 : 0 in
  (deadlocks == 0 && forbidden_ok == 1 && happy_ok == 1) ? 0 : 3;

fn myvpn_session_eval(st:int, ev:int, flags:int) -> int =
  st == 99 ? myvpn_selftest() : myvpn_step(st, ev, flags);
