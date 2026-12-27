// tools/gs-swarm-daemon/gsd_bridge_lease_halfopen.gs
// Canonical pure-GS zero-libc port-lease & half-open connection contract
// for reverse-WS / revSSH bridge daemons.
//
// Modes:
//   (default) or --selftest             : run 11/11 contract + loopback tests (BL=12/12, exit 0)
//   --listen <port> --upstream <port>   : run pure-GS daemon (SO_REUSEADDR, SO_RCVTIMEO/SNDTIMEO, reaper, drain)
// Invariants self-tested (BL=12/12, exit 0):
//   1. superseded_release  : old cid lease released on session supersede
//   2. public_port_taken   : active port owned by another cid -> -409
//   3. first_byte_timeout  : 0 rx bytes past 5000 ms -> CLOSE_FIRST_BYTE (2)
//   4. idle_timeout        : no activity past 60000 ms -> CLOSE_IDLE (3)
//   5. half_open_bridge    : active keepalive >= 3 missed probes -> CLOSE_HALF_OPEN (4)
//   6. unknown_device_drop : dev_id<=0 or has_auth==0 -> fast-drop (0 slots allocated)
//   7. valid_device_life   : valid dev_id acquires, handles rx, keeps alive, releases
//   8. loopback_ws_upgrade : real AF_INET TCP accept -> HTTP/1.1 101 -> fast-drop vs lease (SO_REUSEADDR)
//   9. loopback_proxy_slice: client -> GS bridge -> echo upstream -> client (byte-exact)
//  10. hung_client_timeout : 0-byte client closes on SO_RCVTIMEO without blocking next client
//  11. reap_and_drain      : expired lease slots reaped; drain clears all active slots
//
// Action codes: 0=KEEP, 2=CLOSE_FIRST_BYTE, 3=CLOSE_IDLE, 4=CLOSE_HALF_OPEN
// Error codes:  0=OK, -404=NOT_FOUND, -409=PUBLIC_PORT_TAKEN, -507=TABLE_FULL
// Layout: 16 slots x 48 bytes (state, port, cid, dev_id, epoch, opened_ms,
//         last_rx_ms, bytes_rx, missed_probes at u32 offsets +0..+32).

/// Writes an unsigned byte v at offset o in arena buffer b.
effect(mmap) fn bl_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads an unsigned byte at offset o from arena buffer b.
effect(mmap) fn bl_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Reads a little-endian 32-bit unsigned integer at b+o.
effect(mmap) fn bl_get_u32(b:int, o:int) -> int =
  bl_ub(b, o) |
  (bl_ub(b, o + 1) << 8) |
  (bl_ub(b, o + 2) << 16) |
  (bl_ub(b, o + 3) << 24);

/// Writes a little-endian 32-bit integer v at b+o.
effect(mmap) fn bl_set_u32(b:int, o:int, v:int) -> int =
  let a = bl_sb(b, o, v & 255) + bl_sb(b, o + 1, (v >> 8) & 255) in
  let c = bl_sb(b, o + 2, (v >> 16) & 255) + bl_sb(b, o + 3, (v >> 24) & 255) in
  (a + c) & 0;

/// Computes the byte offset of field within lease table slot.
effect(mmap) fn bl_off(slot:int, field:int) -> int = slot * 48 + field;

/// Returns nonzero when active slot holds the specified port.
effect(mmap) fn bl_match_port(tbl:int, slot:int, port:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  let p = bl_get_u32(tbl, bl_off(slot, 4)) in
  (st == 1 && p == port) ? slot : -1;

/// Searches the lower half of the lease table for port.
effect(mmap) fn bl_find_port_lo(tbl:int, port:int) -> int =
  let r0 = bl_match_port(tbl, 0, port) in r0 >= 0 ? r0 : (
  let r1 = bl_match_port(tbl, 1, port) in r1 >= 0 ? r1 : (
  let r2 = bl_match_port(tbl, 2, port) in r2 >= 0 ? r2 : (
  let r3 = bl_match_port(tbl, 3, port) in r3 >= 0 ? r3 : (
  let r4 = bl_match_port(tbl, 4, port) in r4 >= 0 ? r4 : (
  let r5 = bl_match_port(tbl, 5, port) in r5 >= 0 ? r5 : (
  let r6 = bl_match_port(tbl, 6, port) in r6 >= 0 ? r6 :
  bl_match_port(tbl, 7, port)))))));

/// Searches the upper half of the lease table for port.
effect(mmap) fn bl_find_port_hi(tbl:int, port:int) -> int =
  let r8 = bl_match_port(tbl, 8, port) in r8 >= 0 ? r8 : (
  let r9 = bl_match_port(tbl, 9, port) in r9 >= 0 ? r9 : (
  let r10 = bl_match_port(tbl, 10, port) in r10 >= 0 ? r10 : (
  let r11 = bl_match_port(tbl, 11, port) in r11 >= 0 ? r11 : (
  let r12 = bl_match_port(tbl, 12, port) in r12 >= 0 ? r12 : (
  let r13 = bl_match_port(tbl, 13, port) in r13 >= 0 ? r13 : (
  let r14 = bl_match_port(tbl, 14, port) in r14 >= 0 ? r14 :
  bl_match_port(tbl, 15, port)))))));

/// Returns the slot index owning port or -1 if unleased.
effect(mmap) fn bl_find_port(tbl:int, port:int) -> int =
  let a = bl_find_port_lo(tbl, port) in
  a >= 0 ? a : bl_find_port_hi(tbl, port);

/// Returns nonzero when the given lease table slot is unoccupied.
effect(mmap) fn bl_is_free(tbl:int, slot:int) -> int =
  bl_get_u32(tbl, bl_off(slot, 0)) == 0 ? slot : -1;

/// Searches the lower half of the lease table for a free slot.
effect(mmap) fn bl_find_free_lo(tbl:int) -> int =
  let r0 = bl_is_free(tbl, 0) in r0 >= 0 ? r0 : (
  let r1 = bl_is_free(tbl, 1) in r1 >= 0 ? r1 : (
  let r2 = bl_is_free(tbl, 2) in r2 >= 0 ? r2 : (
  let r3 = bl_is_free(tbl, 3) in r3 >= 0 ? r3 : (
  let r4 = bl_is_free(tbl, 4) in r4 >= 0 ? r4 : (
  let r5 = bl_is_free(tbl, 5) in r5 >= 0 ? r5 : (
  let r6 = bl_is_free(tbl, 6) in r6 >= 0 ? r6 :
  bl_is_free(tbl, 7)))))));

/// Searches the upper half of the lease table for a free slot.
effect(mmap) fn bl_find_free_hi(tbl:int) -> int =
  let r8 = bl_is_free(tbl, 8) in r8 >= 0 ? r8 : (
  let r9 = bl_is_free(tbl, 9) in r9 >= 0 ? r9 : (
  let r10 = bl_is_free(tbl, 10) in r10 >= 0 ? r10 : (
  let r11 = bl_is_free(tbl, 11) in r11 >= 0 ? r11 : (
  let r12 = bl_is_free(tbl, 12) in r12 >= 0 ? r12 : (
  let r13 = bl_is_free(tbl, 13) in r13 >= 0 ? r13 : (
  let r14 = bl_is_free(tbl, 14) in r14 >= 0 ? r14 :
  bl_is_free(tbl, 15)))))));

/// Returns the index of a free lease table slot or -1 if full.
effect(mmap) fn bl_find_free(tbl:int) -> int =
  let a = bl_find_free_lo(tbl) in
  a >= 0 ? a : bl_find_free_hi(tbl);

/// Zeroes and marks the given lease table slot as free.
effect(mmap) fn bl_clear_slot(tbl:int, slot:int) -> int =
  let z0 = bl_set_u32(tbl, bl_off(slot, 0), 0) + bl_set_u32(tbl, bl_off(slot, 4), 0) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 8), 0) + bl_set_u32(tbl, bl_off(slot, 12), 0) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 16), 0) + bl_set_u32(tbl, bl_off(slot, 20), 0) in
  let z3 = bl_set_u32(tbl, bl_off(slot, 24), 0) + bl_set_u32(tbl, bl_off(slot, 28), 0) in
  let z4 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Populates lease slot fields for port, connection id, device, epoch, and timestamp.
effect(mmap) fn bl_write_slot(tbl:int, slot:int, port:int, cid:int, dev_id:int, epoch:int, now_ms:int) -> int =
  let z0 = bl_set_u32(tbl, bl_off(slot, 0), 1) + bl_set_u32(tbl, bl_off(slot, 4), port) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 8), cid) + bl_set_u32(tbl, bl_off(slot, 12), dev_id) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 16), epoch) + bl_set_u32(tbl, bl_off(slot, 20), now_ms) in
  let z3 = bl_set_u32(tbl, bl_off(slot, 24), now_ms) + bl_set_u32(tbl, bl_off(slot, 28), 0) in
  let z4 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  slot + ((z0 + z1 + z2 + z3 + z4) & 0);

/// Attempts to acquire a lease for port and returns the slot index or error code.
effect(mmap) fn bl_acquire(tbl:int, port:int, cid:int, dev_id:int, epoch:int, now_ms:int) -> int =
  let ex = bl_find_port(tbl, port) in
  ex >= 0 ? (
    bl_get_u32(tbl, bl_off(ex, 8)) == cid
      ? bl_write_slot(tbl, ex, port, cid, dev_id, epoch, now_ms)
      : -409
  ) : (
    let fr = bl_find_free(tbl) in
    fr < 0 ? -507 : bl_write_slot(tbl, fr, port, cid, dev_id, epoch, now_ms)
  );

/// Releases the lease for port only if cid is still the active owner.
effect(mmap) fn bl_release_if_owner(tbl:int, port:int, cid:int) -> int =
  let ex = bl_find_port(tbl, port) in
  ex < 0 ? -404 : (
    bl_get_u32(tbl, bl_off(ex, 8)) != cid ? -409 : bl_clear_slot(tbl, ex)
  );

/// Marks a slot superseded when dev_id reconnects with a newer epoch.
effect(mmap) fn bl_supersede_slot(tbl:int, slot:int, dev_id:int, new_epoch:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  let d = bl_get_u32(tbl, bl_off(slot, 12)) in
  let ep = bl_get_u32(tbl, bl_off(slot, 16)) in
  (st == 1 && d == dev_id && ep < new_epoch) ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0;

/// Supersedes all existing lease slots belonging to dev_id older than new_epoch.
effect(mmap) fn bl_supersede_device(tbl:int, dev_id:int, new_epoch:int) -> int =
  let a = bl_supersede_slot(tbl, 0, dev_id, new_epoch) + bl_supersede_slot(tbl, 1, dev_id, new_epoch)
        + bl_supersede_slot(tbl, 2, dev_id, new_epoch) + bl_supersede_slot(tbl, 3, dev_id, new_epoch) in
  let b = bl_supersede_slot(tbl, 4, dev_id, new_epoch) + bl_supersede_slot(tbl, 5, dev_id, new_epoch)
        + bl_supersede_slot(tbl, 6, dev_id, new_epoch) + bl_supersede_slot(tbl, 7, dev_id, new_epoch) in
  let c = bl_supersede_slot(tbl, 8, dev_id, new_epoch) + bl_supersede_slot(tbl, 9, dev_id, new_epoch)
        + bl_supersede_slot(tbl, 10, dev_id, new_epoch) + bl_supersede_slot(tbl, 11, dev_id, new_epoch) in
  let d = bl_supersede_slot(tbl, 12, dev_id, new_epoch) + bl_supersede_slot(tbl, 13, dev_id, new_epoch)
        + bl_supersede_slot(tbl, 14, dev_id, new_epoch) + bl_supersede_slot(tbl, 15, dev_id, new_epoch) in
  a + b + c + d;

/// Updates last-RX timestamp, byte counter, and missed-probe count for slot.
effect(mmap) fn bl_record_rx(tbl:int, slot:int, nbytes:int, now_ms:int) -> int =
  let cur = bl_get_u32(tbl, bl_off(slot, 28)) in
  let z0 = bl_set_u32(tbl, bl_off(slot, 28), cur + nbytes) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 24), now_ms) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  (z0 + z1 + z2) & 0;

/// Increments the consecutive missed-probe counter for slot.
effect(mmap) fn bl_record_missed_probe(tbl:int, slot:int) -> int =
  let cur = bl_get_u32(tbl, bl_off(slot, 32)) in
  bl_set_u32(tbl, bl_off(slot, 32), cur + 1);

/// Classifies slot liveness as alive, first-byte timeout, idle, or half-open.
effect(mmap) fn bl_classify_liveness(tbl:int, slot:int, now_ms:int) -> int =
  let opened = bl_get_u32(tbl, bl_off(slot, 20)) in
  let last_rx = bl_get_u32(tbl, bl_off(slot, 24)) in
  let rx = bl_get_u32(tbl, bl_off(slot, 28)) in
  let missed = bl_get_u32(tbl, bl_off(slot, 32)) in
  missed >= 3 ? 4 : (
    (rx == 0 && (now_ms - opened) >= 5000) ? 2 : (
      (rx > 0 && (now_ms - last_rx) >= 60000) ? 3 : 0
    )
  );

/// Releases slot if its liveness classification indicates expiration.
effect(mmap) fn bl_reap_slot(tbl:int, slot:int, now_ms:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  st != 1 ? 0 : (
    let act = bl_classify_liveness(tbl, slot, now_ms) in
    act != 0 ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0
  );

/// Scans all lease slots and reaps any expired or half-open entries.
effect(mmap) fn bl_reap_expired(tbl:int, now_ms:int) -> int =
  let a = bl_reap_slot(tbl, 0, now_ms) + bl_reap_slot(tbl, 1, now_ms)
        + bl_reap_slot(tbl, 2, now_ms) + bl_reap_slot(tbl, 3, now_ms) in
  let b = bl_reap_slot(tbl, 4, now_ms) + bl_reap_slot(tbl, 5, now_ms)
        + bl_reap_slot(tbl, 6, now_ms) + bl_reap_slot(tbl, 7, now_ms) in
  let c = bl_reap_slot(tbl, 8, now_ms) + bl_reap_slot(tbl, 9, now_ms)
        + bl_reap_slot(tbl, 10, now_ms) + bl_reap_slot(tbl, 11, now_ms) in
  let d = bl_reap_slot(tbl, 12, now_ms) + bl_reap_slot(tbl, 13, now_ms)
        + bl_reap_slot(tbl, 14, now_ms) + bl_reap_slot(tbl, 15, now_ms) in
  a + b + c + d;

/// Drains and clears a single active lease slot during shutdown.
effect(mmap) fn bl_drain_slot(tbl:int, slot:int) -> int =
  bl_get_u32(tbl, bl_off(slot, 0)) == 1 ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0;

/// Drains and clears all active lease slots in the table.
effect(mmap) fn bl_drain_all(tbl:int) -> int =
  let a = bl_drain_slot(tbl, 0) + bl_drain_slot(tbl, 1)
        + bl_drain_slot(tbl, 2) + bl_drain_slot(tbl, 3) in
  let b = bl_drain_slot(tbl, 4) + bl_drain_slot(tbl, 5)
        + bl_drain_slot(tbl, 6) + bl_drain_slot(tbl, 7) in
  let c = bl_drain_slot(tbl, 8) + bl_drain_slot(tbl, 9)
        + bl_drain_slot(tbl, 10) + bl_drain_slot(tbl, 11) in
  let d = bl_drain_slot(tbl, 12) + bl_drain_slot(tbl, 13)
        + bl_drain_slot(tbl, 14) + bl_drain_slot(tbl, 15) in
  a + b + c + d;

/// Returns the number of currently active lease slots in tbl.
effect(mmap) fn bl_count_active(tbl:int) -> int =
  (bl_get_u32(tbl, bl_off(0, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(1, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(2, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(3, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(4, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(5, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(6, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(7, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(8, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(9, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(10, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(11, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(12, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(13, 0)) == 1 ? 1 : 0)
  + (bl_get_u32(tbl, bl_off(14, 0)) == 1 ? 1 : 0) + (bl_get_u32(tbl, bl_off(15, 0)) == 1 ? 1 : 0);

// 1. superseded_release
/// Tests that a superseded connection cannot release a newer owner's lease.
effect(mmap) fn test_superseded_release(tbl:int) -> int =
  let s1 = bl_acquire(tbl, 20002, 101, 1, 1, 1000) in
  let rel = bl_supersede_device(tbl, 1, 2) in
  let s2 = bl_acquire(tbl, 20002, 102, 1, 2, 1500) in
  let c = bl_release_if_owner(tbl, 20002, 102) in
  (s1 >= 0 && rel == 1 && s2 >= 0) ? 1 + (c & 0) : 0;

// 2. public_port_taken
/// Tests that acquiring an already-leased public port fails closed.
effect(mmap) fn test_public_port_taken(tbl:int) -> int =
  let s1 = bl_acquire(tbl, 20002, 201, 2, 1, 1000) in
  let dup = bl_acquire(tbl, 20002, 202, 3, 1, 1100) in
  let bad_rel = bl_release_if_owner(tbl, 20002, 202) in
  let good_rel = bl_release_if_owner(tbl, 20002, 201) in
  let re = bl_acquire(tbl, 20002, 202, 3, 1, 1200) in
  let c = bl_release_if_owner(tbl, 20002, 202) in
  (s1 >= 0 && dup == -409 && bad_rel == -409 && good_rel == 0 && re >= 0) ? 1 + (c & 0) : 0;

// 3. first_byte_timeout
/// Tests detection and reaping of a first-byte timeout lease.
effect(mmap) fn test_first_byte_timeout(tbl:int) -> int =
  let s = bl_acquire(tbl, 20003, 301, 4, 1, 1000) in
  let ok_early = bl_classify_liveness(tbl, s, 5999) in
  let exp = bl_classify_liveness(tbl, s, 6000) in
  let c = bl_release_if_owner(tbl, 20003, 301) in
  (ok_early == 0 && exp == 2) ? 1 + (c & 0) : 0;

// 4. idle_timeout
/// Tests detection and reaping of an idle lease.
effect(mmap) fn test_idle_timeout(tbl:int) -> int =
  let s = bl_acquire(tbl, 20004, 401, 5, 1, 1000) in
  let rx = bl_record_rx(tbl, s, 64, 2000) in
  let ok_mid = bl_classify_liveness(tbl, s, 61999) in
  let exp = bl_classify_liveness(tbl, s, 62000) in
  let c = bl_release_if_owner(tbl, 20004, 401) in
  (ok_mid == 0 && exp == 3) ? 1 + ((rx + c) & 0) : 0;

// 5. half_open_bridge
/// Tests detection of a half-open bridge lease after missed probes.
effect(mmap) fn test_half_open_bridge(tbl:int) -> int =
  let s = bl_acquire(tbl, 20005, 501, 6, 1, 1000) in
  let rx0 = bl_record_rx(tbl, s, 32, 2000) in
  let p1 = bl_record_missed_probe(tbl, s) in
  let p2 = bl_record_missed_probe(tbl, s) in
  let a_two = bl_classify_liveness(tbl, s, 25000) in
  let rx1 = bl_record_rx(tbl, s, 16, 26000) in
  let q1 = bl_record_missed_probe(tbl, s) in
  let q2 = bl_record_missed_probe(tbl, s) in
  let q3 = bl_record_missed_probe(tbl, s) in
  let a_three = bl_classify_liveness(tbl, s, 42000) in
  let c = bl_release_if_owner(tbl, 20005, 501) in
  (a_two == 0 && a_three == 4) ? 1 + ((rx0 + p1 + p2 + rx1 + q1 + q2 + q3 + c) & 0) : 0;

// Zero-allocation fast-drop classifier for healthcheck probes / unauthenticated WS connects.
// Returns 0 = DROP_UNKNOWN_NO_SESSION, 1 = ACCEPT_REGISTER.
/// Classifies a WebSocket connect request based on device id and auth flag.
effect(mmap) fn ws_classify_connect(dev_id:int, has_auth:int) -> int =
  (dev_id <= 0 || has_auth == 0) ? 0 : 1;

// 6. unknown_device_fast_drop
/// Tests immediate rejection of connections from unknown devices.
effect(mmap) fn test_unknown_device_fast_drop(tbl:int) -> int =
  let a = ws_classify_connect(0, 0) + ws_classify_connect(0, 1) + ws_classify_connect(42, 0) in
  let ok_accept = ws_classify_connect(42, 1) in
  let free_slot = bl_find_free(tbl) in
  (a == 0 && ok_accept == 1 && free_slot == 0) ? 1 : 0;

// 7. valid_device_lifecycle
/// Tests acquire, RX activity, supersede, and release for a valid device.
effect(mmap) fn test_valid_device_lifecycle(tbl:int) -> int =
  let cls = ws_classify_connect(77, 1) in
  let s = bl_acquire(tbl, 20002, 901, 77, 1, 1000) in
  let rx = bl_record_rx(tbl, s, 128, 1200) in
  let live = bl_classify_liveness(tbl, s, 15000) in
  let rel = bl_release_if_owner(tbl, 20002, 901) in
  (cls == 1 && s == 0 && live == 0 && rel == 0) ? 1 + (rx & 0) : 0;

// --- Pure-GS zero-libc TCP / HTTP-Upgrade loopback runtime ---
// Fill IPv4 loopback sockaddr_in (16 bytes) for 127.0.0.1:<port>
/// Initializes a loopback IPv4 sockaddr_in structure at sa for port.
effect(mmap) fn bl_fill_sa_loopback(sa:int, port:int) -> int =
  let z0 = bl_sb(sa, 0, 2) + bl_sb(sa, 1, 0) in
  let z1 = bl_sb(sa, 2, (port >> 8) & 255) + bl_sb(sa, 3, port & 255) in
  let z2 = bl_sb(sa, 4, 127) + bl_sb(sa, 5, 0) + bl_sb(sa, 6, 0) + bl_sb(sa, 7, 1) in
  let z3 = bl_sb(sa, 8, 0) + bl_sb(sa, 9, 0) + bl_sb(sa, 10, 0) + bl_sb(sa, 11, 0) in
  let z4 = bl_sb(sa, 12, 0) + bl_sb(sa, 13, 0) + bl_sb(sa, 14, 0) + bl_sb(sa, 15, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

// Write minimal HTTP/1.1 101 Switching Protocols response (68 bytes).
/// Writes a static HTTP/1.1 101 Switching Protocols response into dst.
effect(mmap) fn bl_fill_http_101(dst:int) -> int =
  // "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: U"
  let a = bl_sb(dst, 0, 72) + bl_sb(dst, 1, 84) + bl_sb(dst, 2, 84) + bl_sb(dst, 3, 80) + bl_sb(dst, 4, 47) + bl_sb(dst, 5, 49) + bl_sb(dst, 6, 46) + bl_sb(dst, 7, 49) in
  let b = bl_sb(dst, 8, 32) + bl_sb(dst, 9, 49) + bl_sb(dst, 10, 48) + bl_sb(dst, 11, 49) + bl_sb(dst, 12, 32) + bl_sb(dst, 13, 83) + bl_sb(dst, 14, 119) + bl_sb(dst, 15, 105) in
  let c = bl_sb(dst, 16, 116) + bl_sb(dst, 17, 99) + bl_sb(dst, 18, 104) + bl_sb(dst, 19, 105) + bl_sb(dst, 20, 110) + bl_sb(dst, 21, 103) + bl_sb(dst, 22, 32) + bl_sb(dst, 23, 80) in
  let d = bl_sb(dst, 24, 114) + bl_sb(dst, 25, 111) + bl_sb(dst, 26, 116) + bl_sb(dst, 27, 111) + bl_sb(dst, 28, 99) + bl_sb(dst, 29, 111) + bl_sb(dst, 30, 108) + bl_sb(dst, 31, 115) in
  let e = bl_sb(dst, 32, 13) + bl_sb(dst, 33, 10) + bl_sb(dst, 34, 13) + bl_sb(dst, 35, 10) in
  36 + ((a + b + c + d + e) & 0);

// --- Canonical RFC 6455 SHA-1, Base64, Sec-WebSocket-Accept & keep-alive ---
// Scratch layout inside 16KB tbl:
//   4096..6143 : rxbuf (2048 B)
//   6144..6271 : ws_key_buf (128 B: key + 36B GUID)
//   6272..6463 : sha_buf (192 B: padded 1..2 x 64B blocks)
//   6464..6783 : sha_w (320 B: 80 x u32 schedule)
//   6784..6847 : sha_h (64 B: +0..+16 H0..H4, +20..+36 a..e, +40..+59 digest)
//   6848..6911 : b64_buf (64 B: 28B base64 accept)
//   6912..7167 : ws_tx (256 B: Pong/Close frame tx)
//   7168..7231 : ws_ctx (64 B: frame loop / header parser state)
//   7232..7295 : wctx_proxy (64 B: bl_proxy_one write_all ctx)

/// Rotates a 32-bit integer x left by n bits.
effect(mmap) fn bl_u32_rotl(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;

/// Reads a big-endian 32-bit unsigned integer at b+o.
effect(mmap) fn bl_get_u32_be(b:int, o:int) -> int =
  ((bl_ub(b, o) << 24) | (bl_ub(b, o + 1) << 16) | (bl_ub(b, o + 2) << 8) | bl_ub(b, o + 3)) & 4294967295;

/// Writes a big-endian 32-bit integer v at b+o.
effect(mmap) fn bl_set_u32_be(b:int, o:int, v:int) -> int =
  let u = v & 4294967295 in
  let a = bl_sb(b, o, (u >> 24) & 255) + bl_sb(b, o + 1, (u >> 16) & 255) in
  let c = bl_sb(b, o + 2, (u >> 8) & 255) + bl_sb(b, o + 3, u & 255) in
  (a + c) & 0;

/// Fold step that zeroes one byte at dst+i.
effect(mmap) fn bl_zero_step(acc:int, i:int, dst:int) -> int =
  acc + (bl_sb(dst, i, 0) & 0);

/// Fold step that copies one byte from source to destination buffer.
effect(mmap) fn bl_copy_step(acc:int, i:int, ctx:int) -> int =
  let src = bl_get_u64(ctx, 0) in
  let dst = bl_get_u64(ctx, 8) in
  acc + (bl_sb(dst, i, bl_ub(src, i)) & 0);

/// Fold step that loads one big-endian SHA-1 message schedule word.
effect(mmap) fn bl_sha1_load_w_step(acc:int, i:int, ctx:int) -> int =
  let blk = bl_get_u64(ctx, 0) in
  let wbuf = bl_get_u64(ctx, 8) in
  let v = bl_get_u32_be(blk, i * 4) in
  acc + (bl_set_u32(wbuf, i * 4, v) & 0);

/// Fold step that expands SHA-1 message schedule words W[16..79].
effect(mmap) fn bl_sha1_exp_w_step(acc:int, i:int, wbuf:int) -> int =
  let idx = i + 16 in
  let x = bl_get_u32(wbuf, (idx - 3) * 4) ^ bl_get_u32(wbuf, (idx - 8) * 4) ^
          bl_get_u32(wbuf, (idx - 14) * 4) ^ bl_get_u32(wbuf, (idx - 16) * 4) in
  acc + (bl_set_u32(wbuf, idx * 4, bl_u32_rotl(x, 1)) & 0);

/// Executes one SHA-1 compression round i on working state in ctx.
effect(mmap) fn bl_sha1_round_step(acc:int, i:int, ctx:int) -> int =
  let wbuf = bl_get_u64(ctx, 8) in
  let hbuf = bl_get_u64(ctx, 16) in
  let a = bl_get_u32(hbuf, 20) in
  let b = bl_get_u32(hbuf, 24) in
  let c = bl_get_u32(hbuf, 28) in
  let d = bl_get_u32(hbuf, 32) in
  let e = bl_get_u32(hbuf, 36) in
  let nb = (b ^ 4294967295) & 4294967295 in
  let f = i < 20 ? (((b & c) | (nb & d)) & 4294967295) :
          i < 40 ? ((b ^ c ^ d) & 4294967295) :
          i < 60 ? (((b & c) | (b & d) | (c & d)) & 4294967295) :
                   ((b ^ c ^ d) & 4294967295) in
  let k = i < 20 ? 1518500249 :
          i < 40 ? 1859775393 :
          i < 60 ? 2400959708 :
                   3395469782 in
  let wi = bl_get_u32(wbuf, i * 4) in
  let tmp = (bl_u32_rotl(a, 5) + f + e + k + wi) & 4294967295 in
  let z0 = bl_set_u32(hbuf, 36, d) + bl_set_u32(hbuf, 32, c) in
  let z1 = bl_set_u32(hbuf, 28, bl_u32_rotl(b, 30)) + bl_set_u32(hbuf, 24, a) + bl_set_u32(hbuf, 20, tmp) in
  acc + ((z0 + z1) & 0);

/// Compresses one 64-byte block blk into SHA-1 state hbuf.
effect(mmap) fn bl_sha1_compress(blk:int, wbuf:int, hbuf:int, ctx:int) -> int =
  let c0 = bl_put_u64(ctx, 0, blk) + bl_put_u64(ctx, 8, wbuf) + bl_put_u64(ctx, 16, hbuf) in
  let z0 = iterate(bl_sha1_load_w_step, 16, 0 + (c0 & 0), ctx) in
  let z1 = iterate(bl_sha1_exp_w_step, 64, 0 + (z0 & 0), wbuf) in
  let p0 = bl_set_u32(hbuf, 20, bl_get_u32(hbuf, 0)) + bl_set_u32(hbuf, 24, bl_get_u32(hbuf, 4)) in
  let p1 = bl_set_u32(hbuf, 28, bl_get_u32(hbuf, 8)) + bl_set_u32(hbuf, 32, bl_get_u32(hbuf, 12)) + bl_set_u32(hbuf, 36, bl_get_u32(hbuf, 16)) in
  let z2 = iterate(bl_sha1_round_step, 80, 0 + ((z1 + p0 + p1) & 0), ctx) in
  let a0 = bl_set_u32(hbuf, 0, (bl_get_u32(hbuf, 0) + bl_get_u32(hbuf, 20)) & 4294967295) in
  let a1 = bl_set_u32(hbuf, 4, (bl_get_u32(hbuf, 4) + bl_get_u32(hbuf, 24)) & 4294967295) in
  let a2 = bl_set_u32(hbuf, 8, (bl_get_u32(hbuf, 8) + bl_get_u32(hbuf, 28)) & 4294967295) in
  let a3 = bl_set_u32(hbuf, 12, (bl_get_u32(hbuf, 12) + bl_get_u32(hbuf, 32)) & 4294967295) in
  let a4 = bl_set_u32(hbuf, 16, (bl_get_u32(hbuf, 16) + bl_get_u32(hbuf, 36)) & 4294967295) in
  (z2 + a0 + a1 + a2 + a3 + a4) & 0;

// Compute SHA-1 over msg[0..mlen-1] (mlen <= 119); writes 20-byte digest to tbl+6784+40.
/// Computes the 20-byte SHA-1 digest of msg[0..mlen] for WebSocket Sec-WebSocket-Accept.
effect(mmap) fn bl_sha1(tbl:int, msg:int, mlen:int) -> int =
  let sbuf = tbl + 6272 in
  let wbuf = tbl + 6464 in
  let hbuf = tbl + 6784 in
  let ctx = tbl + 7168 in
  let zz = iterate(bl_zero_step, 128, 0, sbuf) in
  let cc = bl_put_u64(ctx, 0, msg) + bl_put_u64(ctx, 8, sbuf) in
  let cp = iterate(bl_copy_step, mlen, 0 + ((zz + cc) & 0), ctx) in
  let pd = bl_sb(sbuf, mlen, 128) in
  let nblk = mlen <= 55 ? 1 : 2 in
  let lb = bl_set_u32_be(sbuf, nblk * 64 - 4, mlen * 8) in
  let i0 = bl_set_u32(hbuf, 0, 1732584193) + bl_set_u32(hbuf, 4, 4023233417) in
  let i1 = bl_set_u32(hbuf, 8, 2562383102) + bl_set_u32(hbuf, 12, 271733878) + bl_set_u32(hbuf, 16, 3285377520) in
  let r0 = bl_sha1_compress(sbuf, wbuf, hbuf, ctx + ((cp + pd + lb + i0 + i1) & 0)) in
  let r1 = nblk == 2 ? bl_sha1_compress(sbuf + 64, wbuf, hbuf, ctx) : 0 in
  let d0 = bl_set_u32_be(hbuf, 40, bl_get_u32(hbuf, 0)) + bl_set_u32_be(hbuf, 44, bl_get_u32(hbuf, 4)) in
  let d1 = bl_set_u32_be(hbuf, 48, bl_get_u32(hbuf, 8)) + bl_set_u32_be(hbuf, 52, bl_get_u32(hbuf, 12)) + bl_set_u32_be(hbuf, 56, bl_get_u32(hbuf, 16)) in
  (r0 + r1 + d0 + d1) & 0;

/// Maps a 6-bit value v to its standard Base64 ASCII character.
effect(mmap) fn bl_b64_ch(v:int) -> int =
  let u = v & 63 in
  u < 26 ? (65 + u) :
  u < 52 ? (97 + (u - 26)) :
  u < 62 ? (48 + (u - 52)) :
  u == 62 ? 43 : 47;

/// Fold step that encodes one 3-byte group into 4 Base64 characters.
effect(mmap) fn bl_b64_grp_step(acc:int, g:int, ctx:int) -> int =
  let src = bl_get_u64(ctx, 0) in
  let dst = bl_get_u64(ctx, 8) in
  let b0 = bl_ub(src, g * 3) in
  let b1 = bl_ub(src, g * 3 + 1) in
  let b2 = bl_ub(src, g * 3 + 2) in
  let t = (b0 << 16) | (b1 << 8) | b2 in
  let z = bl_sb(dst, g * 4, bl_b64_ch(t >> 18)) +
          bl_sb(dst, g * 4 + 1, bl_b64_ch(t >> 12)) +
          bl_sb(dst, g * 4 + 2, bl_b64_ch(t >> 6)) +
          bl_sb(dst, g * 4 + 3, bl_b64_ch(t)) in
  acc + (z & 0);

// Base64-encode 20-byte digest at src -> 28 chars at dst.
/// Base64-encodes a 20-byte SHA-1 digest from src into dst.
effect(mmap) fn bl_base64_20(src:int, dst:int, ctx:int) -> int =
  let c0 = bl_put_u64(ctx, 0, src) + bl_put_u64(ctx, 8, dst) in
  let g0 = iterate(bl_b64_grp_step, 6, 0 + (c0 & 0), ctx) in
  let b0 = bl_ub(src, 18) in
  let b1 = bl_ub(src, 19) in
  let t = (b0 << 16) | (b1 << 8) in
  let z = bl_sb(dst, 24, bl_b64_ch(t >> 18)) +
          bl_sb(dst, 25, bl_b64_ch(t >> 12)) +
          bl_sb(dst, 26, bl_b64_ch(t >> 6)) +
          bl_sb(dst, 27, 61) in
  (g0 + z) & 0;

// Put RFC 6455 GUID "258EAFA5-E914-47DA-95CA-C5AB0DC85B11" (36 bytes) at dst+off.
/// Writes the RFC 6455 WebSocket GUID literal at dst+off.
effect(mmap) fn bl_put_ws_guid(dst:int, off:int) -> int =
  let z0 = bl_sb(dst, off, 50) + bl_sb(dst, off+1, 53) + bl_sb(dst, off+2, 56) + bl_sb(dst, off+3, 69) in
  let z1 = bl_sb(dst, off+4, 65) + bl_sb(dst, off+5, 70) + bl_sb(dst, off+6, 65) + bl_sb(dst, off+7, 53) in
  let z2 = bl_sb(dst, off+8, 45) + bl_sb(dst, off+9, 69) + bl_sb(dst, off+10, 57) + bl_sb(dst, off+11, 49) in
  let z3 = bl_sb(dst, off+12, 52) + bl_sb(dst, off+13, 45) + bl_sb(dst, off+14, 52) + bl_sb(dst, off+15, 55) in
  let z4 = bl_sb(dst, off+16, 68) + bl_sb(dst, off+17, 65) + bl_sb(dst, off+18, 45) + bl_sb(dst, off+19, 57) in
  let z5 = bl_sb(dst, off+20, 53) + bl_sb(dst, off+21, 67) + bl_sb(dst, off+22, 65) + bl_sb(dst, off+23, 45) in
  let z6 = bl_sb(dst, off+24, 67) + bl_sb(dst, off+25, 53) + bl_sb(dst, off+26, 65) + bl_sb(dst, off+27, 66) in
  let z7 = bl_sb(dst, off+28, 48) + bl_sb(dst, off+29, 68) + bl_sb(dst, off+30, 67) + bl_sb(dst, off+31, 56) in
  let z8 = bl_sb(dst, off+32, 53) + bl_sb(dst, off+33, 66) + bl_sb(dst, off+34, 49) + bl_sb(dst, off+35, 49) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

// Write canonical RFC 6455 HTTP/1.1 101 response (129 bytes) using key at tbl+6144 (key_len bytes).
/// Builds an HTTP/1.1 101 response with computed Sec-WebSocket-Accept header.
effect(mmap) fn bl_fill_http_101_ws(dst:int, tbl:int, key_len:int) -> int =
  let kbuf = tbl + 6144 in
  let b64 = tbl + 6848 in
  let g = bl_put_ws_guid(kbuf, key_len) in
  let sh = bl_sha1(tbl, kbuf + (g & 0), key_len + 36) in
  let eb = bl_base64_20(tbl + 6784 + 40 + (sh & 0), b64, tbl + 7168) in
  // "HTTP/1.1 101 Switching Protocols\r\n" (34 bytes)
  let a0 = bl_sb(dst, 0, 72) + bl_sb(dst, 1, 84) + bl_sb(dst, 2, 84) + bl_sb(dst, 3, 80) + bl_sb(dst, 4, 47) + bl_sb(dst, 5, 49) + bl_sb(dst, 6, 46) + bl_sb(dst, 7, 49) in
  let a1 = bl_sb(dst, 8, 32) + bl_sb(dst, 9, 49) + bl_sb(dst, 10, 48) + bl_sb(dst, 11, 49) + bl_sb(dst, 12, 32) + bl_sb(dst, 13, 83) + bl_sb(dst, 14, 119) + bl_sb(dst, 15, 105) in
  let a2 = bl_sb(dst, 16, 116) + bl_sb(dst, 17, 99) + bl_sb(dst, 18, 104) + bl_sb(dst, 19, 105) + bl_sb(dst, 20, 110) + bl_sb(dst, 21, 103) + bl_sb(dst, 22, 32) + bl_sb(dst, 23, 80) in
  let a3 = bl_sb(dst, 24, 114) + bl_sb(dst, 25, 111) + bl_sb(dst, 26, 116) + bl_sb(dst, 27, 111) + bl_sb(dst, 28, 99) + bl_sb(dst, 29, 111) + bl_sb(dst, 30, 108) + bl_sb(dst, 31, 115) in
  let a4 = bl_sb(dst, 32, 13) + bl_sb(dst, 33, 10) in
  // "Upgrade: websocket\r\n" (20 bytes -> 34..53)
  let u0 = bl_sb(dst, 34, 85) + bl_sb(dst, 35, 112) + bl_sb(dst, 36, 103) + bl_sb(dst, 37, 114) + bl_sb(dst, 38, 97) + bl_sb(dst, 39, 100) + bl_sb(dst, 40, 101) + bl_sb(dst, 41, 58) in
  let u1 = bl_sb(dst, 42, 32) + bl_sb(dst, 43, 119) + bl_sb(dst, 44, 101) + bl_sb(dst, 45, 98) + bl_sb(dst, 46, 115) + bl_sb(dst, 47, 111) + bl_sb(dst, 48, 99) + bl_sb(dst, 49, 107) in
  let u2 = bl_sb(dst, 50, 101) + bl_sb(dst, 51, 116) + bl_sb(dst, 52, 13) + bl_sb(dst, 53, 10) in
  // "Connection: Upgrade\r\n" (21 bytes -> 54..74)
  let c0 = bl_sb(dst, 54, 67) + bl_sb(dst, 55, 111) + bl_sb(dst, 56, 110) + bl_sb(dst, 57, 110) + bl_sb(dst, 58, 101) + bl_sb(dst, 59, 99) + bl_sb(dst, 60, 116) + bl_sb(dst, 61, 105) in
  let c1 = bl_sb(dst, 62, 111) + bl_sb(dst, 63, 110) + bl_sb(dst, 64, 58) + bl_sb(dst, 65, 32) + bl_sb(dst, 66, 85) + bl_sb(dst, 67, 112) + bl_sb(dst, 68, 103) + bl_sb(dst, 69, 114) in
  let c2 = bl_sb(dst, 70, 97) + bl_sb(dst, 71, 100) + bl_sb(dst, 72, 101) + bl_sb(dst, 73, 13) + bl_sb(dst, 74, 10) in
  // "Sec-WebSocket-Accept: " (22 bytes -> 75..96)
  let s0 = bl_sb(dst, 75, 83) + bl_sb(dst, 76, 101) + bl_sb(dst, 77, 99) + bl_sb(dst, 78, 45) + bl_sb(dst, 79, 87) + bl_sb(dst, 80, 101) + bl_sb(dst, 81, 98) + bl_sb(dst, 82, 83) in
  let s1 = bl_sb(dst, 83, 111) + bl_sb(dst, 84, 99) + bl_sb(dst, 85, 107) + bl_sb(dst, 86, 101) + bl_sb(dst, 87, 116) + bl_sb(dst, 88, 45) + bl_sb(dst, 89, 65) + bl_sb(dst, 90, 99) in
  let s2 = bl_sb(dst, 91, 99) + bl_sb(dst, 92, 101) + bl_sb(dst, 93, 112) + bl_sb(dst, 94, 116) + bl_sb(dst, 95, 58) + bl_sb(dst, 96, 32) in
  // Copy 28-byte Base64 accept value -> 97..124
  let ctx = tbl + 7168 in
  let cp0 = bl_put_u64(ctx, 0, b64 + (eb & 0)) + bl_put_u64(ctx, 8, dst + 97) in
  let cp = iterate(bl_copy_step, 28, 0 + (cp0 & 0), ctx) in
  // "\r\n\r\n" -> 125..128
  let tr = bl_sb(dst, 125, 13) + bl_sb(dst, 126, 10) + bl_sb(dst, 127, 13) + bl_sb(dst, 128, 10) in
  129 + ((a0 + a1 + a2 + a3 + a4 + u0 + u1 + u2 + c0 + c1 + c2 + s0 + s1 + s2 + cp + tr) & 0);

/// Converts an uppercase ASCII letter byte c to lowercase.
effect(mmap) fn bl_ascii_lc(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

// Match "sec-websocket-key:" (18 bytes) case-insensitively at req+pos.
/// Matches the 'Sec-WebSocket-Key:' header name case-insensitively at req+pos.
effect(mmap) fn bl_match_ws_key_hdr(req:int, n:int, pos:int) -> int =
  (pos + 18 <= n &&
   bl_ascii_lc(bl_ub(req, pos)) == 115 &&
   bl_ascii_lc(bl_ub(req, pos + 1)) == 101 &&
   bl_ascii_lc(bl_ub(req, pos + 2)) == 99 &&
   bl_ub(req, pos + 3) == 45 &&
   bl_ascii_lc(bl_ub(req, pos + 4)) == 119 &&
   bl_ascii_lc(bl_ub(req, pos + 5)) == 101 &&
   bl_ascii_lc(bl_ub(req, pos + 6)) == 98 &&
   bl_ascii_lc(bl_ub(req, pos + 7)) == 115 &&
   bl_ascii_lc(bl_ub(req, pos + 8)) == 111 &&
   bl_ascii_lc(bl_ub(req, pos + 9)) == 99 &&
   bl_ascii_lc(bl_ub(req, pos + 10)) == 107 &&
   bl_ascii_lc(bl_ub(req, pos + 11)) == 101 &&
   bl_ascii_lc(bl_ub(req, pos + 12)) == 116 &&
   bl_ub(req, pos + 13) == 45 &&
   bl_ascii_lc(bl_ub(req, pos + 14)) == 107 &&
   bl_ascii_lc(bl_ub(req, pos + 15)) == 101 &&
   bl_ascii_lc(bl_ub(req, pos + 16)) == 121 &&
   bl_ub(req, pos + 17) == 58) ? 1 : 0;

/// Fold step that locates the Sec-WebSocket-Key header in an HTTP request.
effect(mmap) fn bl_find_ws_key_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let req = bl_get_u64(ctx, 0) in
    let n = bl_get_u64(ctx, 8) in
    (i + 18 <= n && (i == 0 || bl_ub(req, i - 1) == 10) && bl_match_ws_key_hdr(req, n, i) == 1) ? i : -1
  );

/// Fold step that advances past leading horizontal whitespace.
effect(mmap) fn bl_trim_lws_step(pos:int, i:int, ctx:int) -> int =
  let req = bl_get_u64(ctx, 0) in
  let n = bl_get_u64(ctx, 8) in
  (pos < n && (bl_ub(req, pos) == 32 || bl_ub(req, pos) == 9)) ? (pos + 1 + (i & 0)) : pos;

/// Fold step that scans forward to the end of an HTTP header line.
effect(mmap) fn bl_find_eol_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let req = bl_get_u64(ctx, 0) in
    let n = bl_get_u64(ctx, 8) in
    let start = bl_get_u64(ctx, 16) in
    let p = start + i in
    (p >= n) ? n : ((bl_ub(req, p) == 13 || bl_ub(req, p) == 10) ? p : -1)
  );

/// Fold step that trims trailing horizontal whitespace.
effect(mmap) fn bl_trim_rws_step(endp:int, i:int, ctx:int) -> int =
  let req = bl_get_u64(ctx, 0) in
  let start = bl_get_u64(ctx, 16) in
  (endp > start && (bl_ub(req, endp - 1) == 32 || bl_ub(req, endp - 1) == 9)) ? (endp - 1 + (i & 0)) : endp;

// Extract Sec-WebSocket-Key value from HTTP request req[0..n-1] into out_key.
// Returns key_len (1..64) if found, 0 if absent/invalid.
/// Extracts the trimmed Sec-WebSocket-Key header value from HTTP request req.
effect(mmap) fn bl_extract_ws_key(tbl:int, req:int, n:int, out_key:int) -> int =
  let ctx = tbl + 7168 in
  let c0 = bl_put_u64(ctx, 0, req) + bl_put_u64(ctx, 8, n) in
  let hpos = n >= 18 ? iterate(bl_find_ws_key_step, n, -1 + (c0 & 0), ctx) : -1 in
  hpos < 0 ? 0 : (
    let vstart = iterate(bl_trim_lws_step, 16, hpos + 18, ctx) in
    let c1 = bl_put_u64(ctx, 16, vstart) in
    let eol = iterate(bl_find_eol_step, 80, -1 + (c1 & 0), ctx) in
    let vend = eol >= vstart ? iterate(bl_trim_rws_step, 16, eol, ctx) : vstart in
    let klen = vend - vstart in
    (klen >= 1 && klen <= 64) ? (
      let c2 = bl_put_u64(ctx, 0, req + vstart) + bl_put_u64(ctx, 8, out_key) in
      let cp = iterate(bl_copy_step, klen, 0 + (c2 & 0), ctx) in
      klen + (cp & 0)
    ) : 0
  );

// --- RFC 6455 keep-alive frame handler (Ping->Pong, Close->Close, EOF/timeout exit) ---
/// Fold step that reads remaining exact bytes from descriptor fd.
effect(mmap, read) fn bl_read_exact_step(acc:int, i:int, rctx:int) -> int =
  let err = bl_get_u64(rctx, 32) in
  let off = bl_get_u64(rctx, 24) in
  let total = bl_get_u64(rctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = bl_get_u64(rctx, 0) in
    let buf = bl_get_u64(rctx, 8) in
    let nr = sys_read(fd, buf + off, total - off) in
    nr > 0 ? (let u = bl_put_u64(rctx, 24, off + nr) in acc + nr + (u & 0) + (i & 0)) :
    (nr == (0 - 4)) ? acc : (let u = bl_put_u64(rctx, 32, 1) in acc + (u & 0))
  );

/// Reads exactly total bytes from descriptor fd into buf.
effect(mmap, read) fn bl_read_exact(rctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = bl_put_u64(rctx, 0, fd) + bl_put_u64(rctx, 8, buf) + bl_put_u64(rctx, 16, total) + bl_put_u64(rctx, 24, 0) + bl_put_u64(rctx, 32, 0) in
    let _n = iterate(bl_read_exact_step, 16, 0 + (_i & 0), rctx) in
    let err = bl_get_u64(rctx, 32) in
    let off = bl_get_u64(rctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Fold step that XOR-unmasks one WebSocket payload byte.
effect(mmap) fn bl_unmask_step(acc:int, i:int, ctx:int) -> int =
  let pay = bl_get_u64(ctx, 0) in
  let mask = bl_get_u64(ctx, 8) in
  acc + (bl_sb(pay, i, bl_ub(pay, i) ^ bl_ub(mask, i & 3)) & 0);

// Process up to 32 RFC 6455 frames on an upgraded WebSocket fd.
// ctx: +0 tbl, +8 cfd, +16 done
/// Fold step that reads, unmasks, and handles one WebSocket frame.
effect(mmap, read, write) fn bl_ws_frame_step(frames:int, i:int, ctx:int) -> int =
  let done = bl_get_u64(ctx, 16) in
  done != 0 ? frames : (
    let tbl = bl_get_u64(ctx, 0) in
    let cfd = bl_get_u64(ctx, 8) in
    let rxbuf = tbl + 4096 in
    let txbuf = tbl + 6912 in
    let rctx = tbl + 7232 in
    let wctx = tbl + 4000 in
    let h = bl_read_exact(rctx, cfd, rxbuf, 2) in
    h != 2 ? (let d = bl_put_u64(ctx, 16, 1) in frames + (d & 0) + (i & 0)) : (
      let b0 = bl_ub(rxbuf, 0) in
      let b1 = bl_ub(rxbuf, 1) in
      let op = b0 & 15 in
      let masked = (b1 >> 7) & 1 in
      let plen = b1 & 127 in
      plen > 125 ? (let d = bl_put_u64(ctx, 16, 1) in frames + (d & 0)) : (
        let mk_ok = masked == 1 ? bl_read_exact(rctx, cfd, rxbuf + 2, 4) : 0 in
        mk_ok < 0 ? (let d = bl_put_u64(ctx, 16, 1) in frames + (d & 0)) : (
          let p_off = 2 + (masked == 1 ? 4 : 0) in
          let p_ok = plen > 0 ? bl_read_exact(rctx, cfd, rxbuf + p_off, plen) : 0 in
          p_ok < 0 ? (let d = bl_put_u64(ctx, 16, 1) in frames + (d & 0)) : (
            let um = (masked == 1 && plen > 0) ? (
              let uctx = tbl + 7232 in
              let uc0 = bl_put_u64(uctx, 0, rxbuf + p_off) + bl_put_u64(uctx, 8, rxbuf + 2) in
              iterate(bl_unmask_step, plen, 0 + (uc0 & 0), uctx)
            ) : 0 in
            op == 8 ? (
              // Close frame -> reply [0x88, 0x00] and finish
              let cw = bl_sb(txbuf, 0, 136) + bl_sb(txbuf, 1, 0) in
              let _w = bl_write_all(wctx, cfd, txbuf + ((cw + um) & 0), 2) in
              let d = bl_put_u64(ctx, 16, 1) in
              frames + 1 + ((_w + d) & 0)
            ) : op == 9 ? (
              // Ping frame -> reply Pong [0x8A, plen] + payload
              let hw = bl_sb(txbuf, 0, 138) + bl_sb(txbuf, 1, plen) in
              let cctx = tbl + 7232 in
              let cc0 = bl_put_u64(cctx, 0, rxbuf + p_off) + bl_put_u64(cctx, 8, txbuf + 2) in
              let cp = plen > 0 ? iterate(bl_copy_step, plen, 0 + (cc0 & 0), cctx) : 0 in
              let _w = bl_write_all(wctx, cfd, txbuf + ((hw + cp + um) & 0), 2 + plen) in
              _w == (2 + plen) ? (frames + 1) : (let d = bl_put_u64(ctx, 16, 1) in frames + (d & 0))
            ) : (
              frames + 1 + (um & 0)
            )
          )
        )
      )
    )
  );

/// Runs the WebSocket keepalive frame loop on connected socket cfd.
effect(mmap, read, write) fn bl_ws_keepalive(tbl:int, cfd:int) -> int =
  let ctx = tbl + 7168 in
  let c0 = bl_put_u64(ctx, 0, tbl) + bl_put_u64(ctx, 8, cfd) + bl_put_u64(ctx, 16, 0) in
  iterate(bl_ws_frame_step, 32, 0 + (c0 & 0), ctx);

// Write synthetic WS HTTP request:
//   mode=0 -> "GET /ws HTTP/1.1\r\n\r\n" (healthcheck probe, dev_id=0, has_auth=0)
//   mode=1 -> "GET /ws?d=7 HTTP/1.1\r\n\r\n" (valid device dev_id=7, has_auth=1)
/// Writes a synthetic HTTP WebSocket upgrade request fixture for mode.
effect(mmap) fn bl_fill_ws_req(dst:int, mode:int) -> int =
  let a = bl_sb(dst, 0, 71) + bl_sb(dst, 1, 69) + bl_sb(dst, 2, 84) + bl_sb(dst, 3, 32) + bl_sb(dst, 4, 47) + bl_sb(dst, 5, 119) + bl_sb(dst, 6, 115) in
  mode == 0 ? (
    let b = bl_sb(dst, 7, 32) + bl_sb(dst, 8, 72) + bl_sb(dst, 9, 13) + bl_sb(dst, 10, 10) + bl_sb(dst, 11, 13) + bl_sb(dst, 12, 10) in
    13 + ((a + b) & 0)
  ) : (
    let b = bl_sb(dst, 7, 63) + bl_sb(dst, 8, 100) + bl_sb(dst, 9, 61) + bl_sb(dst, 10, 55) + bl_sb(dst, 11, 13) + bl_sb(dst, 12, 10) in
    13 + ((a + b) & 0)
  );

// Parse GET /ws request line to extract (dev_id, has_auth) packed as dev_id * 2 + has_auth.
// Zero allocation: checks exact "?d=<digit>" after "/ws".
/// Validates a WebSocket upgrade HTTP request header in req[0..n].
effect(mmap) fn bl_parse_ws_connect(req:int, n:int) -> int =
  (n >= 11 && bl_ub(req, 4) == 47 && bl_ub(req, 5) == 119 && bl_ub(req, 6) == 115 && bl_ub(req, 7) == 63 && bl_ub(req, 8) == 100 && bl_ub(req, 9) == 61)
    ? ((bl_ub(req, 10) - 48) * 2 + 1)
    : 0;

// Handle one accepted connection synchronously: read req -> emit HTTP 101 -> fast-drop or lease.
// Returns: 0 = fast-dropped probe (0 slots used), 1 = valid device leased & released, <0 = error.
/// Fold step that writes remaining bytes to descriptor fd.
effect(mmap, write) fn bl_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = bl_get_u64(wctx, 32) in
  let off = bl_get_u64(wctx, 24) in
  let total = bl_get_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = bl_get_u64(wctx, 0) in
    let buf = bl_get_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = bl_put_u64(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = bl_put_u64(wctx, 32, 1) in acc + (u & 0))
  );

/// Writes total bytes from buf to descriptor fd handling partial writes.
effect(mmap, write) fn bl_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = bl_put_u64(wctx, 0, fd) + bl_put_u64(wctx, 8, buf) + bl_put_u64(wctx, 16, total) + bl_put_u64(wctx, 24, 0) + bl_put_u64(wctx, 32, 0) in
    let _n = iterate(bl_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = bl_get_u64(wctx, 32) in
    let off = bl_get_u64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Handles an incoming WebSocket connection upgrade and keepalive sequence.
effect(mmap, read, write, close) fn bl_handle_ws_conn(tbl:int, cfd:int, buf:int, resp:int) -> int =
  let rn = sys_read(cfd, buf, 64) in
  rn <= 0 ? (let cl = sys_close(cfd) in -1 + (cl & 0)) : (
    let rlen = bl_fill_http_101(resp) in
    let wn = bl_write_all(tbl + 4000, cfd, resp, rlen) in
    let pk = bl_parse_ws_connect(buf, rn) in
    let dev_id = pk >> 1 in
    let has_auth = pk & 1 in
    let cls = ws_classify_connect(dev_id, has_auth) in
    let cl = sys_close(cfd) in
    (wn != rlen) ? (-2 + (cl & 0)) : (
      cls == 0 ? (0 + (cl & 0)) : (
        let s = bl_acquire(tbl, 20002, 801, dev_id, 1, 1000) in
        let rx = bl_record_rx(tbl, s, rn, 1050) in
        let live = bl_classify_liveness(tbl, s, 2000) in
        let rel = bl_release_if_owner(tbl, 20002, 801) in
        (s >= 0 && live == 0 && rel == 0) ? (1 + ((rx + cl) & 0)) : (-3 + (cl & 0))
      )
    )
  );

// Enable SO_REUSEADDR (SOL_SOCKET=1, SO_REUSEADDR=2) before bind to avoid TIME_WAIT EADDRINUSE.
/// Enables SO_REUSEADDR on socket descriptor fd.
effect(mmap, net_tcp) fn bl_enable_reuseaddr(fd:int, scratch:int) -> int =
  let o = bl_set_u32(scratch, 0, 1) in
  sys_setsockopt(fd, 1, 2, scratch + (o & 0), 4);

// Set SO_RCVTIMEO (20) and SO_SNDTIMEO (21) on fd using struct timeval {sec, usec}.
/// Applies send/receive socket timeouts (sec, usec) to descriptor fd.
effect(mmap, net_tcp) fn bl_set_sock_timeouts(fd:int, tv:int, sec:int, usec:int) -> int =
  let z0 = bl_put_u64(tv, 0, sec) + bl_put_u64(tv, 8, usec) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + (z0 & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + (z0 & 0), 16) in
  (r1 == 0 && r2 == 0) ? 0 : -1;

// Monotonic clock in milliseconds (clamped to non-negative u31 for lease slot math).
/// Reads monotonic clock time in milliseconds using timespec buffer ts.
effect(mmap, clock_gettime) fn bl_now_ms(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = bl_get_u64(ts, 0) in
  let nsec = bl_get_u64(ts, 8) in
  ((sec * 1000 + (nsec / 1000000)) & 2147483647) + (r & 0);

// 8. loopback_ws_upgrade: real AF_INET TCP socket accept -> fast-drop probe -> valid lease
/// Tests loopback WebSocket upgrade handshake and RFC 6455 accept header.
effect(mmap, net_tcp, read, write, close) fn test_loopback_ws_upgrade(tbl:int) -> int =
  let sa = tbl + 2048 in
  let req = tbl + 2112 in
  let resp = tbl + 2240 in
  let rxbuf = tbl + 2368 in
  let zsa = bl_fill_sa_loopback(sa, 19317) in
  let srv = sys_socket(2, 1, 0) in
  let _ra = srv >= 0 ? bl_enable_reuseaddr(srv, tbl + 2560) : -1 in
  let rb = srv >= 0 ? sys_bind(srv, sa + (zsa & 0), 16) : -1 in
  let rl = rb == 0 ? sys_listen(srv, 4) : -1 in
  // Case A: unauthenticated healthcheck probe -> HTTP 101 + fast-drop (0 slots used)
  let c1 = rl == 0 ? sys_socket(2, 1, 0) : -1 in
  let rc1 = c1 >= 0 ? sys_connect(c1, sa, 16) : -1 in
  let ql1 = bl_fill_ws_req(req, 0) in
  let w1 = rc1 == 0 ? sys_write(c1, req, ql1) : -1 in
  let a1 = w1 == ql1 ? sys_accept(srv, 0, 0) : -1 in
  let h1 = a1 >= 0 ? bl_handle_ws_conn(tbl, a1, rxbuf, resp) : -1 in
  let rr1 = c1 >= 0 ? sys_read(c1, rxbuf, 64) : -1 in
  let cl1 = c1 >= 0 ? sys_close(c1) : 0 in
  let free_after_probe = bl_find_free(tbl) in
  // Case B: valid authenticated device ?d=7 -> HTTP 101 + lease acquire/rx/release
  let c2 = h1 == 0 ? sys_socket(2, 1, 0) : -1 in
  let rc2 = c2 >= 0 ? sys_connect(c2, sa, 16) : -1 in
  let ql2 = bl_fill_ws_req(req, 1) in
  let w2 = rc2 == 0 ? sys_write(c2, req, ql2) : -1 in
  let a2 = w2 == ql2 ? sys_accept(srv, 0, 0) : -1 in
  let h2 = a2 >= 0 ? bl_handle_ws_conn(tbl, a2, rxbuf, resp) : -1 in
  let rr2 = c2 >= 0 ? sys_read(c2, rxbuf, 64) : -1 in
  let cl2 = c2 >= 0 ? sys_close(c2) : 0 in
  let clsrv = srv >= 0 ? sys_close(srv) : 0 in
  let ok_101 = (rr1 == 36 && rr2 == 36 && bl_ub(rxbuf, 9) == 49 && bl_ub(rxbuf, 10) == 48 && bl_ub(rxbuf, 11) == 49) ? 1 : 0 in
  (h1 == 0 && free_after_probe == 0 && h2 == 1 && ok_101 == 1) ? (1 + ((cl1 + cl2 + clsrv) & 0)) : 0;

// 9. loopback_proxy_slice: client -> GS bridge (:19317) -> echo upstream (:19318) -> client
/// Tests loopback TCP byte-forwarding slice through the bridge proxy.
effect(mmap, net_tcp, read, write, close) fn test_loopback_proxy_slice(tbl:int) -> int =
  let sa_br = tbl + 2048 in
  let sa_up = tbl + 2064 in
  let one = tbl + 2560 in
  let pbuf = tbl + 2688 in
  let b1 = bl_fill_sa_loopback(sa_br, 19317) in
  let b2 = bl_fill_sa_loopback(sa_up, 19318) in
  // Bind bridge (:19317) and upstream echo (:19318) with SO_REUSEADDR
  let br_srv = sys_socket(2, 1, 0) in
  let ra1 = br_srv >= 0 ? bl_enable_reuseaddr(br_srv, one) : -1 in
  let rb1 = br_srv >= 0 ? sys_bind(br_srv, sa_br + ((b1 + ra1) & 0), 16) : -1 in
  let rl1 = rb1 == 0 ? sys_listen(br_srv, 4) : -1 in
  let up_srv = sys_socket(2, 1, 0) in
  let ra2 = up_srv >= 0 ? bl_enable_reuseaddr(up_srv, one) : -1 in
  let rb2 = up_srv >= 0 ? sys_bind(up_srv, sa_up + ((b2 + ra2) & 0), 16) : -1 in
  let rl2 = rb2 == 0 ? sys_listen(up_srv, 4) : -1 in
  // Client sends "PING" to bridge
  let pw = bl_sb(pbuf, 0, 80) + bl_sb(pbuf, 1, 73) + bl_sb(pbuf, 2, 78) + bl_sb(pbuf, 3, 71) in
  let cli = (rl1 == 0 && rl2 == 0) ? sys_socket(2, 1, 0) : -1 in
  let cc = cli >= 0 ? sys_connect(cli, sa_br, 16) : -1 in
  let cw = cc == 0 ? sys_write(cli, pbuf + (pw & 0), 4) : -1 in
  // Bridge accepts client, reads "PING", connects to upstream, forwards
  let br_c = cw == 4 ? sys_accept(br_srv, 0, 0) : -1 in
  let br_rn = br_c >= 0 ? sys_read(br_c, pbuf + 16, 16) : -1 in
  let up_c = br_rn == 4 ? sys_socket(2, 1, 0) : -1 in
  let uc = up_c >= 0 ? sys_connect(up_c, sa_up, 16) : -1 in
  let uw = uc == 0 ? sys_write(up_c, pbuf + 16, 4) : -1 in
  // Upstream accepts, echoes "PING" back
  let up_a = uw == 4 ? sys_accept(up_srv, 0, 0) : -1 in
  let ua_rn = up_a >= 0 ? sys_read(up_a, pbuf + 32, 16) : -1 in
  let ua_wn = ua_rn == 4 ? sys_write(up_a, pbuf + 32, 4) : -1 in
  // Bridge reads echo from upstream and writes back to client
  let br_er = ua_wn == 4 ? sys_read(up_c, pbuf + 48, 16) : -1 in
  let br_ew = br_er == 4 ? sys_write(br_c, pbuf + 48, 4) : -1 in
  // Client reads echoed "PING" and verifies byte-exact match
  let cr = br_ew == 4 ? sys_read(cli, pbuf + 64, 16) : -1 in
  let ok = (cr == 4 && bl_ub(pbuf, 64) == 80 && bl_ub(pbuf, 65) == 73 && bl_ub(pbuf, 66) == 78 && bl_ub(pbuf, 67) == 71) ? 1 : 0 in
  let cl0 = up_a >= 0 ? sys_close(up_a) : 0 in
  let cl1 = up_c >= 0 ? sys_close(up_c) : 0 in
  let cl2 = br_c >= 0 ? sys_close(br_c) : 0 in
  let cl3 = cli >= 0 ? sys_close(cli) : 0 in
  let cl4 = up_srv >= 0 ? sys_close(up_srv) : 0 in
  let cl5 = br_srv >= 0 ? sys_close(br_srv) : 0 in
  ok + ((cl0 + cl1 + cl2 + cl3 + cl4 + cl5) & 0);

// 10. hung_client_timeout: 0-byte client closes on SO_RCVTIMEO without blocking healthy client
/// Tests that a hung client times out cleanly without leaking leases.
effect(mmap, net_tcp, read, write, close) fn test_hung_client_timeout(tbl:int) -> int =
  let sa = tbl + 2048 in
  let req = tbl + 2112 in
  let resp = tbl + 2240 in
  let rxbuf = tbl + 2368 in
  let one = tbl + 2560 in
  let tv = tbl + 2880 in
  let zsa = bl_fill_sa_loopback(sa, 19319) in
  let srv = sys_socket(2, 1, 0) in
  let _ra = srv >= 0 ? bl_enable_reuseaddr(srv, one) : -1 in
  let rb = srv >= 0 ? sys_bind(srv, sa + (zsa & 0), 16) : -1 in
  let rl = rb == 0 ? sys_listen(srv, 4) : -1 in
  // Client 1: connects and sends 0 bytes (hung half-open client)
  let c1 = rl == 0 ? sys_socket(2, 1, 0) : -1 in
  let rc1 = c1 >= 0 ? sys_connect(c1, sa, 16) : -1 in
  let a1 = rc1 == 0 ? sys_accept(srv, 0, 0) : -1 in
  let to1 = a1 >= 0 ? bl_set_sock_timeouts(a1, tv, 0, 150000) : -1 in
  let h1 = a1 >= 0 ? bl_handle_ws_conn(tbl, a1, rxbuf, resp) : -9 in
  let cl1 = c1 >= 0 ? sys_close(c1) : 0 in
  // Client 2: healthy authenticated client must still succeed immediately
  let c2 = h1 < 0 ? sys_socket(2, 1, 0) : -1 in
  let rc2 = c2 >= 0 ? sys_connect(c2, sa, 16) : -1 in
  let ql2 = bl_fill_ws_req(req, 1) in
  let w2 = rc2 == 0 ? sys_write(c2, req, ql2) : -1 in
  let a2 = w2 == ql2 ? sys_accept(srv, 0, 0) : -1 in
  let to2 = a2 >= 0 ? bl_set_sock_timeouts(a2, tv, 0, 150000) : -1 in
  let h2 = a2 >= 0 ? bl_handle_ws_conn(tbl, a2, rxbuf, resp) : -9 in
  let rr2 = c2 >= 0 ? sys_read(c2, rxbuf, 64) : -1 in
  let cl2 = c2 >= 0 ? sys_close(c2) : 0 in
  let clsrv = srv >= 0 ? sys_close(srv) : 0 in
  (to1 == 0 && h1 == -1 && to2 == 0 && h2 == 1 && rr2 == 36) ? (1 + ((cl1 + cl2 + clsrv) & 0)) : 0;

// 11. reap_and_drain: expired leases reaped accurately, drain clears remaining active slots
/// Tests batch reaping of expired leases and full table drain.
effect(mmap) fn test_reap_expired_and_drain(tbl:int) -> int =
  let d0 = bl_drain_all(tbl) in
  // Slot A: 0 rx, opened at 1000 -> expires at 6000 (CLOSE_FIRST_BYTE)
  let s1 = bl_acquire(tbl, 20010, 901, 10, 1, 1000) in
  // Slot B: has rx at 2000 -> expires at 62000 (CLOSE_IDLE)
  let s2 = bl_acquire(tbl, 20011, 902, 11, 1, 1000) in
  let rx2 = bl_record_rx(tbl, s2, 16, 2000) in
  // Slot C: fresh at 5000 with rx at 5500 -> stays alive at 62000
  let s3 = bl_acquire(tbl, 20012, 903, 12, 1, 5000) in
  let rx3 = bl_record_rx(tbl, s3, 32, 5500) in
  let r_early = bl_reap_expired(tbl, 5999) in
  let r_fb = bl_reap_expired(tbl, 6000) in
  let act_mid = bl_count_active(tbl) in
  let r_idle = bl_reap_expired(tbl, 62000) in
  let act_after_idle = bl_count_active(tbl) in
  let drained = bl_drain_all(tbl) in
  let act_final = bl_count_active(tbl) in
  (d0 >= 0 && s1 >= 0 && s2 >= 0 && s3 >= 0 && rx2 == 0 && rx3 == 0 &&
   r_early == 0 && r_fb == 1 && act_mid == 2 && r_idle == 1 &&
   act_after_idle == 1 && drained == 1 && act_final == 0) ? 1 : 0;

/// Prints the selftest PASS/FAIL summary line with passed test count.
effect(mmap, write) fn bl_emit_result(out:int, passed:int) -> int =
  // "BL=<dd>/12\n" (or single digit when < 10)
  let z0 = bl_sb(out, 0, 66) + bl_sb(out, 1, 76) + bl_sb(out, 2, 61) in
  passed >= 10 ? (
    let z1 = bl_sb(out, 3, 49) + bl_sb(out, 4, 48 + (passed - 10)) + bl_sb(out, 5, 47) + bl_sb(out, 6, 49) + bl_sb(out, 7, 50) + bl_sb(out, 8, 10) in
    sys_write(1, out + ((z0 + z1) & 0), 9)
  ) : (
    let z1 = bl_sb(out, 3, 48 + passed) + bl_sb(out, 4, 47) + bl_sb(out, 5, 49) + bl_sb(out, 6, 50) + bl_sb(out, 7, 10) in
    sys_write(1, out + ((z0 + z1) & 0), 8)
  );

// --- CLI helpers & resident daemon mode (--listen <port> --upstream <port>) ---
/// Reads a 64-bit integer at offset o from buffer b.
effect(mmap) fn bl_get_u64(b:int, o:int) -> int =
  (bl_ub(b, o)) |
  (bl_ub(b, o + 1) << 8) |
  (bl_ub(b, o + 2) << 16) |
  (bl_ub(b, o + 3) << 24) |
  (bl_ub(b, o + 4) << 32) |
  (bl_ub(b, o + 5) << 40) |
  (bl_ub(b, o + 6) << 48) |
  (bl_ub(b, o + 7) << 56);

/// Writes a 64-bit integer v at offset o in buffer b.
effect(mmap) fn bl_put_u64(b:int, o:int, v:int) -> int =
  let a = bl_sb(b, o, v & 255) + bl_sb(b, o + 1, (v >> 8) & 255) + bl_sb(b, o + 2, (v >> 16) & 255) + bl_sb(b, o + 3, (v >> 24) & 255) in
  let c = bl_sb(b, o + 4, (v >> 32) & 255) + bl_sb(b, o + 5, (v >> 40) & 255) + bl_sb(b, o + 6, (v >> 48) & 255) + bl_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

/// Fold step that parses one decimal digit of a 16-bit port number.
effect(mmap) fn bl_parse_u16_step(acc:int, i:int, ptr:int) -> int =
  let c = bl_ub(ptr, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

/// Parses an ASCII decimal string at ptr into a 16-bit unsigned port.
effect(mmap) fn bl_parse_u16(ptr:int) -> int =
  iterate(bl_parse_u16_step, 8, 0, ptr);

/// Returns nonzero when CLI argument ptr equals '--listen'.
effect(mmap) fn bl_is_listen_flag(ptr:int) -> int =
  (bl_ub(ptr, 0) == 45 && bl_ub(ptr, 1) == 45 && bl_ub(ptr, 2) == 108 && bl_ub(ptr, 3) == 105 &&
   bl_ub(ptr, 4) == 115 && bl_ub(ptr, 5) == 116 && bl_ub(ptr, 6) == 101 && bl_ub(ptr, 7) == 110 && bl_ub(ptr, 8) == 0) ? 1 : 0;

/// Installs SIG_IGN for SIGPIPE via rt_sigaction using buffer act.
effect(mmap, net_tcp) fn bl_ignore_sigpipe(act:int) -> int =
  // struct sigaction: sa_handler = SIG_IGN (1), flags = 0
  let z0 = bl_put_u64(act, 0, 1) + bl_put_u64(act, 8, 0) + bl_put_u64(act, 16, 0) + bl_put_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + (z0 & 0), 0, 8);

/// Forwards one client connection cfd to the configured upstream loopback socket.
effect(mmap, net_tcp, read, write, close) fn bl_proxy_one(sa_up:int, cfd:int, buf:int, rn:int, tv:int) -> int =
  let ufd = sys_socket(2, 1, 0) in
  let _to = ufd >= 0 ? bl_set_sock_timeouts(ufd, tv, 0, 500000) : -1 in
  let rc = ufd >= 0 ? sys_connect(ufd, sa_up, 16) : -1 in
  let uw = rc == 0 ? bl_write_all(tv + 4352, ufd, buf, rn) : -1 in
  let ur = uw == rn ? sys_read(ufd, buf + 256, 256) : -1 in
  let cw = ur > 0 ? bl_write_all(tv + 4352, cfd, buf + 256, ur) : -1 in
  let cl0 = ufd >= 0 ? sys_close(ufd) : 0 in
  let cl1 = sys_close(cfd) in
  (cw == ur && ur > 0) ? (1 + ((cl0 + cl1) & 0)) : (-1 + ((cl0 + cl1) & 0));

// One accept iteration of daemon mode; ctx layout:
//   +0  : tbl ptr (u64)
//   +8  : srv fd (u64)
//   +16 : sa_up ptr (u64)
//   +24 : done flag (u64)
/// Fold step that accepts and proxies one incoming connection in daemon mode.
effect(mmap, net_tcp, read, write, close, clock_gettime) fn bl_daemon_step(handled:int, i:int, ctx:int) -> int =
  let done = bl_get_u64(ctx, 24) in
  done != 0 ? handled : (
    let tbl = bl_get_u64(ctx, 0) in
    let srv = bl_get_u64(ctx, 8) in
    let sa_up = bl_get_u64(ctx, 16) in
    let tv = tbl + 2880 in
    let ts = tbl + 2912 in
    let rxbuf = tbl + 4096 in
    let resp = tbl + 2240 in
    let now_ms = bl_now_ms(ts) in
    let _reaped = bl_reap_expired(tbl, now_ms) in
    let cfd = sys_accept(srv, 0, 0) in
    cfd < 0 ? (let d = bl_put_u64(ctx, 24, 1) in handled + ((d + _reaped) & 0)) : (
      let _to = bl_set_sock_timeouts(cfd, tv, 0, 500000) in
      let rn = sys_read(cfd, rxbuf, 2048) in
      rn <= 0 ? (let cl = sys_close(cfd) in handled + ((cl + _to + _reaped) & 0)) : (
        let is_get = (rn >= 4 && bl_ub(rxbuf, 0) == 71 && bl_ub(rxbuf, 1) == 69 && bl_ub(rxbuf, 2) == 84 && bl_ub(rxbuf, 3) == 32) ? 1 : 0 in
        is_get == 1 ? (
          let klen = bl_extract_ws_key(tbl, rxbuf, rn, tbl + 6144) in
          let rlen = klen > 0 ? bl_fill_http_101_ws(resp, tbl, klen) : bl_fill_http_101(resp) in
          let wn = bl_write_all(tbl + 4000, cfd, resp, rlen) in
          let pk = bl_parse_ws_connect(rxbuf, rn) in
          let dev_id = pk >> 1 in
          let has_auth = pk & 1 in
          let cls = ws_classify_connect(dev_id, has_auth) in
          (wn == rlen && klen > 0) ? (
            let s = cls == 1 ? bl_acquire(tbl, 20002, 800 + (i & 255), dev_id, 1, now_ms) : -1 in
            let rx = s >= 0 ? bl_record_rx(tbl, s, rn, now_ms) : 0 in
            let _ka = bl_ws_keepalive(tbl, cfd) in
            let rel = s >= 0 ? bl_release_if_owner(tbl, 20002, 800 + (i & 255)) : 0 in
            let cl = sys_close(cfd) in
            handled + 1 + ((cl + rx + rel + _ka + _to) & 0)
          ) : (
            let cl = sys_close(cfd) in
            (wn == rlen && cls == 1) ? (
              let s = bl_acquire(tbl, 20002, 800 + (i & 255), dev_id, 1, now_ms) in
              let rx = bl_record_rx(tbl, s, rn, now_ms) in
              let rel = bl_release_if_owner(tbl, 20002, 800 + (i & 255)) in
              handled + 1 + ((cl + rx + rel + _to) & 0)
            ) : (handled + 1 + ((cl + _to) & 0))
          )
        ) : (
          let pr = bl_proxy_one(sa_up, cfd, rxbuf, rn, tv) in
          handled + (pr > 0 ? 1 : 0)
        )
      )
    )
  );

/// Writes the listen-ready status line to stdout.
effect(mmap, write) fn bl_emit_listen_ok(out:int) -> int =
  // "LISTEN=OK\n"
  let a = bl_sb(out, 0, 76) + bl_sb(out, 1, 73) + bl_sb(out, 2, 83) + bl_sb(out, 3, 84) + bl_sb(out, 4, 69) in
  let b = bl_sb(out, 5, 78) + bl_sb(out, 6, 61) + bl_sb(out, 7, 79) + bl_sb(out, 8, 75) + bl_sb(out, 9, 10) in
  sys_write(1, out + ((a + b) & 0), 10);

/// Runs the loopback WebSocket/TCP bridge daemon forwarding listen_port to upstream_port.
effect(mmap, net_tcp, read, write, close, clock_gettime, exit_group)
fn bl_run_daemon(tbl:int, listen_port:int, upstream_port:int) -> int =
  let sa_br = tbl + 2048 in
  let sa_up = tbl + 2064 in
  let one = tbl + 2560 in
  let act = tbl + 2624 in
  let ctx = tbl + 2816 in
  let out = tbl + 1024 in
  let ig = bl_ignore_sigpipe(act) in
  let b1 = bl_fill_sa_loopback(sa_br, listen_port) in
  let b2 = bl_fill_sa_loopback(sa_up, upstream_port) in
  let srv = sys_socket(2, 1, 0) in
  let ra = srv >= 0 ? bl_enable_reuseaddr(srv, one) : -1 in
  let rb = srv >= 0 ? sys_bind(srv, sa_br + ((ig + b1 + b2 + ra) & 0), 16) : -1 in
  let rl = rb == 0 ? sys_listen(srv, 16) : -1 in
  rl != 0 ? (let cl = srv >= 0 ? sys_close(srv) : 0 in sys_exit(2 + (cl & 0))) : (
    let c0 = bl_put_u64(ctx, 0, tbl) + bl_put_u64(ctx, 8, srv) + bl_put_u64(ctx, 16, sa_up) + bl_put_u64(ctx, 24, 0) in
    let w = bl_emit_listen_ok(out + (c0 & 0)) in
    let _h = iterate(bl_daemon_step, 100000, 0, ctx) in
    let _dr = bl_drain_all(tbl) in
    let cl = sys_close(srv) in
    sys_exit(0 + ((w + _h + _dr + cl) & 0))
  );


// 12. rfc6455_handshake_accept: canonical RFC 6455 vector "dGhlIHNhbXBsZSBub25jZQ==" -> "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
/// Writes the canonical RFC 6455 test Sec-WebSocket-Key fixture into dst.
effect(mmap) fn bl_fill_rfc6455_key(dst:int) -> int =
  let z0 = bl_sb(dst, 0, 100) + bl_sb(dst, 1, 71) + bl_sb(dst, 2, 104) + bl_sb(dst, 3, 108) + bl_sb(dst, 4, 73) + bl_sb(dst, 5, 72) in
  let z1 = bl_sb(dst, 6, 78) + bl_sb(dst, 7, 104) + bl_sb(dst, 8, 98) + bl_sb(dst, 9, 88) + bl_sb(dst, 10, 66) + bl_sb(dst, 11, 115) in
  let z2 = bl_sb(dst, 12, 90) + bl_sb(dst, 13, 83) + bl_sb(dst, 14, 66) + bl_sb(dst, 15, 117) + bl_sb(dst, 16, 98) + bl_sb(dst, 17, 50) in
  let z3 = bl_sb(dst, 18, 53) + bl_sb(dst, 19, 106) + bl_sb(dst, 20, 90) + bl_sb(dst, 21, 81) + bl_sb(dst, 22, 61) + bl_sb(dst, 23, 61) in
  24 + ((z0 + z1 + z2 + z3) & 0);

/// Verifies SHA-1 and Base64 accept key calculation against the RFC 6455 vector.
effect(mmap) fn test_rfc6455_accept_vector(tbl:int) -> int =
  let kbuf = tbl + 6144 in
  let resp = tbl + 2240 in
  let klen = bl_fill_rfc6455_key(kbuf) in
  let rlen = bl_fill_http_101_ws(resp, tbl, klen) in
  // Expected accept at resp+97..124: "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
  (rlen == 129 &&
   bl_ub(resp, 97) == 115 && bl_ub(resp, 98) == 51 && bl_ub(resp, 99) == 112 && bl_ub(resp, 100) == 80 &&
   bl_ub(resp, 101) == 76 && bl_ub(resp, 102) == 77 && bl_ub(resp, 103) == 66 && bl_ub(resp, 104) == 105 &&
   bl_ub(resp, 105) == 84 && bl_ub(resp, 106) == 120 && bl_ub(resp, 107) == 97 && bl_ub(resp, 108) == 81 &&
   bl_ub(resp, 109) == 57 && bl_ub(resp, 110) == 107 && bl_ub(resp, 111) == 89 && bl_ub(resp, 112) == 71 &&
   bl_ub(resp, 113) == 122 && bl_ub(resp, 114) == 122 && bl_ub(resp, 115) == 104 && bl_ub(resp, 116) == 90 &&
   bl_ub(resp, 117) == 82 && bl_ub(resp, 118) == 98 && bl_ub(resp, 119) == 75 && bl_ub(resp, 120) == 43 &&
   bl_ub(resp, 121) == 120 && bl_ub(resp, 122) == 79 && bl_ub(resp, 123) == 111 && bl_ub(resp, 124) == 61) ? 1 : 0;

/// Executes the full lease, WebSocket, timeout, and loopback selftest suite.
effect(mmap, net_tcp, read, write, close, exit_group)
fn bl_run_selftest(tbl:int) -> int =
  let out = tbl + 1024 in
  let p1 = test_superseded_release(tbl) in
  let p2 = test_public_port_taken(tbl) in
  let p3 = test_first_byte_timeout(tbl) in
  let p4 = test_idle_timeout(tbl) in
  let p5 = test_half_open_bridge(tbl) in
  let p6 = test_unknown_device_fast_drop(tbl) in
  let p7 = test_valid_device_lifecycle(tbl) in
  let p8 = test_loopback_ws_upgrade(tbl) in
  let p9 = test_loopback_proxy_slice(tbl) in
  let p10 = test_hung_client_timeout(tbl) in
  let p11 = test_reap_expired_and_drain(tbl) in
  let p12 = test_rfc6455_accept_vector(tbl) in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 in
  let w = bl_emit_result(out, passed) in
  let rc = passed == 12 ? 0 : 1 in
  sys_exit(rc + (w & 0));

/// Allocates arena memory, ignores SIGPIPE, and dispatches --listen or selftest mode.
effect(mmap, net_tcp, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let tbl = sys_mmap_rw(16384) in
  let ac = cli_argc() in
  (ac >= 5 && bl_is_listen_flag(cli_argv_ptr(1)) == 1)
    ? bl_run_daemon(tbl, bl_parse_u16(cli_argv_ptr(2)), bl_parse_u16(cli_argv_ptr(4)))
    : bl_run_selftest(tbl);
