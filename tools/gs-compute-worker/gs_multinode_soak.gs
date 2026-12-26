// tools/gs-compute-worker/gs_multinode_soak.gs — Pure-GS Zero-Libc
// Multi-Node Resident Daemon Fault-Recovery & Key-Churn Soak Verifier.
// Models cascading peer disconnects, rapid epoch rotations, simultaneous
// compromise revocations, replay storms, automatic re-handshake recovery,
// and exact zero-drop / zero-leak telemetry invariants with zero allocations.
//
// soak_fault_step:
//   peer_id:    0..2
//   peer_state: 0=UP, 1=DISCONNECTED, 2=REVOKED, 3=DRAINING
//   event_kind: 0=DATA, 1=DISCONNECT, 2=ROTATE, 3=REVOKE, 4=REPLAY, 5=REHANDSHAKE
//   epoch_state:0=ACTIVE, 1=PREV, 2=EXPIRED, 3=FUTURE
//   grace_active: 0/1
//   seq_ok:       0/1
// Return codes:
//   0 = SOAK_OK
//   1 = SOAK_INVALID
//   2 = SOAK_FAILOVER (disconnected / revoked peer -> immediate reroute)
//   3 = SOAK_REJECT (replay storm, old/expired/future key, bad seq)
//   4 = SOAK_ROTATE_GRACE (rapid rotation while draining -> zero-drop grace)
//   5 = SOAK_ROTATE_CLEAN (clean rotation or grace closed)
//   6 = SOAK_RECOVERED (clean automatic re-handshake restored peer)
//
// soak_invariant_check return codes:
//   0 = INV_OK (all invariants hold)
//   1 = INV_INVALID
//   2 = INV_DROP_VIOLATION (dropped > 0)
//   3 = INV_SECURITY_LEAK (rev_leaks > 0 || replay_leaks > 0)
//   4 = INV_RESOURCE_OR_TELEM_DRIFT (fd_delta != 0 || telem_mismatch != 0)

fn soak_fault_step(peer_id: int, peer_state: int, event_kind: int,
                   epoch_state: int, grace_active: int, seq_ok: int) -> int =
  (peer_id < 0 || peer_id > 2 || peer_state < 0 || peer_state > 3 ||
   event_kind < 0 || event_kind > 5 || epoch_state < 0 || epoch_state > 3 ||
   grace_active < 0 || grace_active > 1 || seq_ok < 0 || seq_ok > 1) ? 1 :
  (event_kind == 3 || peer_state == 2 ? 2 :
   (event_kind == 1 ? 2 :
    (event_kind == 4 ? 3 :
     (event_kind == 5 ?
       (peer_state == 1 ? (seq_ok == 1 ? 6 : 3) : 0) :
      (peer_state == 1 ? 2 :
       (event_kind == 2 ?
         (peer_state == 3 ? (grace_active == 1 ? 5 : 4) : 5) :
         ((epoch_state == 2 || epoch_state == 3) ? 3 :
          (epoch_state == 1 ?
            ((grace_active == 1 && seq_ok == 1) ? 0 : 3) :
            (seq_ok == 1 ? 0 : 3)))))))));

fn soak_invariant_check(total_ok: int, dropped: int, rev_leaks: int,
                        replay_leaks: int, fd_delta: int, telem_mismatch: int) -> int =
  (total_ok < 0 || total_ok > 1 || dropped < 0 || rev_leaks < 0 ||
   replay_leaks < 0 || telem_mismatch < 0) ? 1 :
  (dropped > 0 ? 2 :
   ((rev_leaks > 0 || replay_leaks > 0) ? 3 :
    ((fd_delta != 0 || telem_mismatch != 0 || total_ok != 1) ? 4 : 0)));

fn soak_selftest() -> int =
  (soak_fault_step(0, 0, 0, 0, 0, 1) == 0 &&
   soak_fault_step(1, 0, 1, 0, 0, 1) == 2 &&
   soak_fault_step(2, 1, 0, 0, 0, 1) == 2 &&
   soak_fault_step(2, 0, 3, 0, 0, 1) == 2 &&
   soak_fault_step(2, 2, 5, 0, 0, 1) == 2 &&
   soak_fault_step(1, 1, 5, 0, 0, 1) == 6 &&
   soak_fault_step(1, 1, 5, 0, 0, 0) == 3 &&
   soak_fault_step(0, 3, 2, 0, 0, 1) == 4 &&
   soak_fault_step(0, 3, 2, 0, 1, 1) == 5 &&
   soak_fault_step(0, 0, 4, 0, 0, 1) == 3 &&
   soak_fault_step(0, 0, 0, 1, 1, 1) == 0 &&
   soak_fault_step(0, 0, 0, 1, 0, 1) == 3 &&
   soak_fault_step(0, 0, 0, 2, 1, 1) == 3 &&
   soak_invariant_check(1, 0, 0, 0, 0, 0) == 0 &&
   soak_invariant_check(1, 1, 0, 0, 0, 0) == 2 &&
   soak_invariant_check(1, 0, 1, 0, 0, 0) == 3 &&
   soak_invariant_check(1, 0, 0, 0, 1, 0) == 4) ? 0 : 1;

fn main() -> int = soak_selftest();
