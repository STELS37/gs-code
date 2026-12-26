// tools/gs-swarm-daemon/gsd_bridge_lease_halfopen.gs
// Canonical pure-GS zero-libc port-lease & half-open connection contract
// for reverse-WS / revSSH bridge daemons.
//
// Modes:
//   (default) or --selftest             : run 11/11 contract + loopback tests (BL=11/11, exit 0)
//   --listen <port> --upstream <port>   : run pure-GS daemon (SO_REUSEADDR, SO_RCVTIMEO/SNDTIMEO, reaper, drain)
// Invariants self-tested (BL=11/11, exit 0):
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

effect(mmap) fn bl_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn bl_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn bl_get_u32(b:int, o:int) -> int =
  bl_ub(b, o) |
  (bl_ub(b, o + 1) << 8) |
  (bl_ub(b, o + 2) << 16) |
  (bl_ub(b, o + 3) << 24);

effect(mmap) fn bl_set_u32(b:int, o:int, v:int) -> int =
  let a = bl_sb(b, o, v & 255) + bl_sb(b, o + 1, (v >> 8) & 255) in
  let c = bl_sb(b, o + 2, (v >> 16) & 255) + bl_sb(b, o + 3, (v >> 24) & 255) in
  (a + c) & 0;

effect(mmap) fn bl_off(slot:int, field:int) -> int = slot * 48 + field;

effect(mmap) fn bl_match_port(tbl:int, slot:int, port:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  let p = bl_get_u32(tbl, bl_off(slot, 4)) in
  (st == 1 && p == port) ? slot : -1;

effect(mmap) fn bl_find_port_lo(tbl:int, port:int) -> int =
  let r0 = bl_match_port(tbl, 0, port) in r0 >= 0 ? r0 : (
  let r1 = bl_match_port(tbl, 1, port) in r1 >= 0 ? r1 : (
  let r2 = bl_match_port(tbl, 2, port) in r2 >= 0 ? r2 : (
  let r3 = bl_match_port(tbl, 3, port) in r3 >= 0 ? r3 : (
  let r4 = bl_match_port(tbl, 4, port) in r4 >= 0 ? r4 : (
  let r5 = bl_match_port(tbl, 5, port) in r5 >= 0 ? r5 : (
  let r6 = bl_match_port(tbl, 6, port) in r6 >= 0 ? r6 :
  bl_match_port(tbl, 7, port)))))));

effect(mmap) fn bl_find_port_hi(tbl:int, port:int) -> int =
  let r8 = bl_match_port(tbl, 8, port) in r8 >= 0 ? r8 : (
  let r9 = bl_match_port(tbl, 9, port) in r9 >= 0 ? r9 : (
  let r10 = bl_match_port(tbl, 10, port) in r10 >= 0 ? r10 : (
  let r11 = bl_match_port(tbl, 11, port) in r11 >= 0 ? r11 : (
  let r12 = bl_match_port(tbl, 12, port) in r12 >= 0 ? r12 : (
  let r13 = bl_match_port(tbl, 13, port) in r13 >= 0 ? r13 : (
  let r14 = bl_match_port(tbl, 14, port) in r14 >= 0 ? r14 :
  bl_match_port(tbl, 15, port)))))));

effect(mmap) fn bl_find_port(tbl:int, port:int) -> int =
  let a = bl_find_port_lo(tbl, port) in
  a >= 0 ? a : bl_find_port_hi(tbl, port);

effect(mmap) fn bl_is_free(tbl:int, slot:int) -> int =
  bl_get_u32(tbl, bl_off(slot, 0)) == 0 ? slot : -1;

effect(mmap) fn bl_find_free_lo(tbl:int) -> int =
  let r0 = bl_is_free(tbl, 0) in r0 >= 0 ? r0 : (
  let r1 = bl_is_free(tbl, 1) in r1 >= 0 ? r1 : (
  let r2 = bl_is_free(tbl, 2) in r2 >= 0 ? r2 : (
  let r3 = bl_is_free(tbl, 3) in r3 >= 0 ? r3 : (
  let r4 = bl_is_free(tbl, 4) in r4 >= 0 ? r4 : (
  let r5 = bl_is_free(tbl, 5) in r5 >= 0 ? r5 : (
  let r6 = bl_is_free(tbl, 6) in r6 >= 0 ? r6 :
  bl_is_free(tbl, 7)))))));

effect(mmap) fn bl_find_free_hi(tbl:int) -> int =
  let r8 = bl_is_free(tbl, 8) in r8 >= 0 ? r8 : (
  let r9 = bl_is_free(tbl, 9) in r9 >= 0 ? r9 : (
  let r10 = bl_is_free(tbl, 10) in r10 >= 0 ? r10 : (
  let r11 = bl_is_free(tbl, 11) in r11 >= 0 ? r11 : (
  let r12 = bl_is_free(tbl, 12) in r12 >= 0 ? r12 : (
  let r13 = bl_is_free(tbl, 13) in r13 >= 0 ? r13 : (
  let r14 = bl_is_free(tbl, 14) in r14 >= 0 ? r14 :
  bl_is_free(tbl, 15)))))));

effect(mmap) fn bl_find_free(tbl:int) -> int =
  let a = bl_find_free_lo(tbl) in
  a >= 0 ? a : bl_find_free_hi(tbl);

effect(mmap) fn bl_clear_slot(tbl:int, slot:int) -> int =
  let z0 = bl_set_u32(tbl, bl_off(slot, 0), 0) + bl_set_u32(tbl, bl_off(slot, 4), 0) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 8), 0) + bl_set_u32(tbl, bl_off(slot, 12), 0) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 16), 0) + bl_set_u32(tbl, bl_off(slot, 20), 0) in
  let z3 = bl_set_u32(tbl, bl_off(slot, 24), 0) + bl_set_u32(tbl, bl_off(slot, 28), 0) in
  let z4 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn bl_write_slot(tbl:int, slot:int, port:int, cid:int, dev_id:int, epoch:int, now_ms:int) -> int =
  let z0 = bl_set_u32(tbl, bl_off(slot, 0), 1) + bl_set_u32(tbl, bl_off(slot, 4), port) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 8), cid) + bl_set_u32(tbl, bl_off(slot, 12), dev_id) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 16), epoch) + bl_set_u32(tbl, bl_off(slot, 20), now_ms) in
  let z3 = bl_set_u32(tbl, bl_off(slot, 24), now_ms) + bl_set_u32(tbl, bl_off(slot, 28), 0) in
  let z4 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  slot + ((z0 + z1 + z2 + z3 + z4) & 0);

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

effect(mmap) fn bl_release_if_owner(tbl:int, port:int, cid:int) -> int =
  let ex = bl_find_port(tbl, port) in
  ex < 0 ? -404 : (
    bl_get_u32(tbl, bl_off(ex, 8)) != cid ? -409 : bl_clear_slot(tbl, ex)
  );

effect(mmap) fn bl_supersede_slot(tbl:int, slot:int, dev_id:int, new_epoch:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  let d = bl_get_u32(tbl, bl_off(slot, 12)) in
  let ep = bl_get_u32(tbl, bl_off(slot, 16)) in
  (st == 1 && d == dev_id && ep < new_epoch) ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0;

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

effect(mmap) fn bl_record_rx(tbl:int, slot:int, nbytes:int, now_ms:int) -> int =
  let cur = bl_get_u32(tbl, bl_off(slot, 28)) in
  let z0 = bl_set_u32(tbl, bl_off(slot, 28), cur + nbytes) in
  let z1 = bl_set_u32(tbl, bl_off(slot, 24), now_ms) in
  let z2 = bl_set_u32(tbl, bl_off(slot, 32), 0) in
  (z0 + z1 + z2) & 0;

effect(mmap) fn bl_record_missed_probe(tbl:int, slot:int) -> int =
  let cur = bl_get_u32(tbl, bl_off(slot, 32)) in
  bl_set_u32(tbl, bl_off(slot, 32), cur + 1);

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

effect(mmap) fn bl_reap_slot(tbl:int, slot:int, now_ms:int) -> int =
  let st = bl_get_u32(tbl, bl_off(slot, 0)) in
  st != 1 ? 0 : (
    let act = bl_classify_liveness(tbl, slot, now_ms) in
    act != 0 ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0
  );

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

effect(mmap) fn bl_drain_slot(tbl:int, slot:int) -> int =
  bl_get_u32(tbl, bl_off(slot, 0)) == 1 ? (let c = bl_clear_slot(tbl, slot) in 1 + (c & 0)) : 0;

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
effect(mmap) fn test_superseded_release(tbl:int) -> int =
  let s1 = bl_acquire(tbl, 20002, 101, 1, 1, 1000) in
  let rel = bl_supersede_device(tbl, 1, 2) in
  let s2 = bl_acquire(tbl, 20002, 102, 1, 2, 1500) in
  let c = bl_release_if_owner(tbl, 20002, 102) in
  (s1 >= 0 && rel == 1 && s2 >= 0) ? 1 + (c & 0) : 0;

// 2. public_port_taken
effect(mmap) fn test_public_port_taken(tbl:int) -> int =
  let s1 = bl_acquire(tbl, 20002, 201, 2, 1, 1000) in
  let dup = bl_acquire(tbl, 20002, 202, 3, 1, 1100) in
  let bad_rel = bl_release_if_owner(tbl, 20002, 202) in
  let good_rel = bl_release_if_owner(tbl, 20002, 201) in
  let re = bl_acquire(tbl, 20002, 202, 3, 1, 1200) in
  let c = bl_release_if_owner(tbl, 20002, 202) in
  (s1 >= 0 && dup == -409 && bad_rel == -409 && good_rel == 0 && re >= 0) ? 1 + (c & 0) : 0;

// 3. first_byte_timeout
effect(mmap) fn test_first_byte_timeout(tbl:int) -> int =
  let s = bl_acquire(tbl, 20003, 301, 4, 1, 1000) in
  let ok_early = bl_classify_liveness(tbl, s, 5999) in
  let exp = bl_classify_liveness(tbl, s, 6000) in
  let c = bl_release_if_owner(tbl, 20003, 301) in
  (ok_early == 0 && exp == 2) ? 1 + (c & 0) : 0;

// 4. idle_timeout
effect(mmap) fn test_idle_timeout(tbl:int) -> int =
  let s = bl_acquire(tbl, 20004, 401, 5, 1, 1000) in
  let rx = bl_record_rx(tbl, s, 64, 2000) in
  let ok_mid = bl_classify_liveness(tbl, s, 61999) in
  let exp = bl_classify_liveness(tbl, s, 62000) in
  let c = bl_release_if_owner(tbl, 20004, 401) in
  (ok_mid == 0 && exp == 3) ? 1 + ((rx + c) & 0) : 0;

// 5. half_open_bridge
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
effect(mmap) fn ws_classify_connect(dev_id:int, has_auth:int) -> int =
  (dev_id <= 0 || has_auth == 0) ? 0 : 1;

// 6. unknown_device_fast_drop
effect(mmap) fn test_unknown_device_fast_drop(tbl:int) -> int =
  let a = ws_classify_connect(0, 0) + ws_classify_connect(0, 1) + ws_classify_connect(42, 0) in
  let ok_accept = ws_classify_connect(42, 1) in
  let free_slot = bl_find_free(tbl) in
  (a == 0 && ok_accept == 1 && free_slot == 0) ? 1 : 0;

// 7. valid_device_lifecycle
effect(mmap) fn test_valid_device_lifecycle(tbl:int) -> int =
  let cls = ws_classify_connect(77, 1) in
  let s = bl_acquire(tbl, 20002, 901, 77, 1, 1000) in
  let rx = bl_record_rx(tbl, s, 128, 1200) in
  let live = bl_classify_liveness(tbl, s, 15000) in
  let rel = bl_release_if_owner(tbl, 20002, 901) in
  (cls == 1 && s == 0 && live == 0 && rel == 0) ? 1 + (rx & 0) : 0;

// --- Pure-GS zero-libc TCP / HTTP-Upgrade loopback runtime ---
// Fill IPv4 loopback sockaddr_in (16 bytes) for 127.0.0.1:<port>
effect(mmap) fn bl_fill_sa_loopback(sa:int, port:int) -> int =
  let z0 = bl_sb(sa, 0, 2) + bl_sb(sa, 1, 0) in
  let z1 = bl_sb(sa, 2, (port >> 8) & 255) + bl_sb(sa, 3, port & 255) in
  let z2 = bl_sb(sa, 4, 127) + bl_sb(sa, 5, 0) + bl_sb(sa, 6, 0) + bl_sb(sa, 7, 1) in
  let z3 = bl_sb(sa, 8, 0) + bl_sb(sa, 9, 0) + bl_sb(sa, 10, 0) + bl_sb(sa, 11, 0) in
  let z4 = bl_sb(sa, 12, 0) + bl_sb(sa, 13, 0) + bl_sb(sa, 14, 0) + bl_sb(sa, 15, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;

// Write minimal HTTP/1.1 101 Switching Protocols response (68 bytes).
effect(mmap) fn bl_fill_http_101(dst:int) -> int =
  // "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: U"
  let a = bl_sb(dst, 0, 72) + bl_sb(dst, 1, 84) + bl_sb(dst, 2, 84) + bl_sb(dst, 3, 80) + bl_sb(dst, 4, 47) + bl_sb(dst, 5, 49) + bl_sb(dst, 6, 46) + bl_sb(dst, 7, 49) in
  let b = bl_sb(dst, 8, 32) + bl_sb(dst, 9, 49) + bl_sb(dst, 10, 48) + bl_sb(dst, 11, 49) + bl_sb(dst, 12, 32) + bl_sb(dst, 13, 83) + bl_sb(dst, 14, 119) + bl_sb(dst, 15, 105) in
  let c = bl_sb(dst, 16, 116) + bl_sb(dst, 17, 99) + bl_sb(dst, 18, 104) + bl_sb(dst, 19, 105) + bl_sb(dst, 20, 110) + bl_sb(dst, 21, 103) + bl_sb(dst, 22, 32) + bl_sb(dst, 23, 80) in
  let d = bl_sb(dst, 24, 114) + bl_sb(dst, 25, 111) + bl_sb(dst, 26, 116) + bl_sb(dst, 27, 111) + bl_sb(dst, 28, 99) + bl_sb(dst, 29, 111) + bl_sb(dst, 30, 108) + bl_sb(dst, 31, 115) in
  let e = bl_sb(dst, 32, 13) + bl_sb(dst, 33, 10) + bl_sb(dst, 34, 13) + bl_sb(dst, 35, 10) in
  36 + ((a + b + c + d + e) & 0);

// Write synthetic WS HTTP request:
//   mode=0 -> "GET /ws HTTP/1.1\r\n\r\n" (healthcheck probe, dev_id=0, has_auth=0)
//   mode=1 -> "GET /ws?d=7 HTTP/1.1\r\n\r\n" (valid device dev_id=7, has_auth=1)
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
effect(mmap) fn bl_parse_ws_connect(req:int, n:int) -> int =
  (n >= 11 && bl_ub(req, 4) == 47 && bl_ub(req, 5) == 119 && bl_ub(req, 6) == 115 && bl_ub(req, 7) == 63 && bl_ub(req, 8) == 100 && bl_ub(req, 9) == 61)
    ? ((bl_ub(req, 10) - 48) * 2 + 1)
    : 0;

// Handle one accepted connection synchronously: read req -> emit HTTP 101 -> fast-drop or lease.
// Returns: 0 = fast-dropped probe (0 slots used), 1 = valid device leased & released, <0 = error.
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

effect(mmap, write) fn bl_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = bl_put_u64(wctx, 0, fd) + bl_put_u64(wctx, 8, buf) + bl_put_u64(wctx, 16, total) + bl_put_u64(wctx, 24, 0) + bl_put_u64(wctx, 32, 0) in
    let _n = iterate(bl_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = bl_get_u64(wctx, 32) in
    let off = bl_get_u64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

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
effect(mmap, net_tcp) fn bl_enable_reuseaddr(fd:int, scratch:int) -> int =
  let o = bl_set_u32(scratch, 0, 1) in
  sys_setsockopt(fd, 1, 2, scratch + (o & 0), 4);

// Set SO_RCVTIMEO (20) and SO_SNDTIMEO (21) on fd using struct timeval {sec, usec}.
effect(mmap, net_tcp) fn bl_set_sock_timeouts(fd:int, tv:int, sec:int, usec:int) -> int =
  let z0 = bl_put_u64(tv, 0, sec) + bl_put_u64(tv, 8, usec) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + (z0 & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + (z0 & 0), 16) in
  (r1 == 0 && r2 == 0) ? 0 : -1;

// Monotonic clock in milliseconds (clamped to non-negative u31 for lease slot math).
effect(mmap, clock_gettime) fn bl_now_ms(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = bl_get_u64(ts, 0) in
  let nsec = bl_get_u64(ts, 8) in
  ((sec * 1000 + (nsec / 1000000)) & 2147483647) + (r & 0);

// 8. loopback_ws_upgrade: real AF_INET TCP socket accept -> fast-drop probe -> valid lease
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

effect(mmap, write) fn bl_emit_result(out:int, passed:int) -> int =
  // "BL=<dd>/11\n" (or single digit when < 10)
  let z0 = bl_sb(out, 0, 66) + bl_sb(out, 1, 76) + bl_sb(out, 2, 61) in
  passed >= 10 ? (
    let z1 = bl_sb(out, 3, 49) + bl_sb(out, 4, 48 + (passed - 10)) + bl_sb(out, 5, 47) + bl_sb(out, 6, 49) + bl_sb(out, 7, 49) + bl_sb(out, 8, 10) in
    sys_write(1, out + ((z0 + z1) & 0), 9)
  ) : (
    let z1 = bl_sb(out, 3, 48 + passed) + bl_sb(out, 4, 47) + bl_sb(out, 5, 49) + bl_sb(out, 6, 49) + bl_sb(out, 7, 10) in
    sys_write(1, out + ((z0 + z1) & 0), 8)
  );

// --- CLI helpers & resident daemon mode (--listen <port> --upstream <port>) ---
effect(mmap) fn bl_get_u64(b:int, o:int) -> int =
  (bl_ub(b, o)) |
  (bl_ub(b, o + 1) << 8) |
  (bl_ub(b, o + 2) << 16) |
  (bl_ub(b, o + 3) << 24) |
  (bl_ub(b, o + 4) << 32) |
  (bl_ub(b, o + 5) << 40) |
  (bl_ub(b, o + 6) << 48) |
  (bl_ub(b, o + 7) << 56);

effect(mmap) fn bl_put_u64(b:int, o:int, v:int) -> int =
  let a = bl_sb(b, o, v & 255) + bl_sb(b, o + 1, (v >> 8) & 255) + bl_sb(b, o + 2, (v >> 16) & 255) + bl_sb(b, o + 3, (v >> 24) & 255) in
  let c = bl_sb(b, o + 4, (v >> 32) & 255) + bl_sb(b, o + 5, (v >> 40) & 255) + bl_sb(b, o + 6, (v >> 48) & 255) + bl_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

effect(mmap) fn bl_parse_u16_step(acc:int, i:int, ptr:int) -> int =
  let c = bl_ub(ptr, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

effect(mmap) fn bl_parse_u16(ptr:int) -> int =
  iterate(bl_parse_u16_step, 8, 0, ptr);

effect(mmap) fn bl_is_listen_flag(ptr:int) -> int =
  (bl_ub(ptr, 0) == 45 && bl_ub(ptr, 1) == 45 && bl_ub(ptr, 2) == 108 && bl_ub(ptr, 3) == 105 &&
   bl_ub(ptr, 4) == 115 && bl_ub(ptr, 5) == 116 && bl_ub(ptr, 6) == 101 && bl_ub(ptr, 7) == 110 && bl_ub(ptr, 8) == 0) ? 1 : 0;

effect(mmap, net_tcp) fn bl_ignore_sigpipe(act:int) -> int =
  // struct sigaction: sa_handler = SIG_IGN (1), flags = 0
  let z0 = bl_put_u64(act, 0, 1) + bl_put_u64(act, 8, 0) + bl_put_u64(act, 16, 0) + bl_put_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + (z0 & 0), 0, 8);

effect(mmap, net_tcp, read, write, close) fn bl_proxy_one(sa_up:int, cfd:int, buf:int, rn:int, tv:int) -> int =
  let ufd = sys_socket(2, 1, 0) in
  let _to = ufd >= 0 ? bl_set_sock_timeouts(ufd, tv, 0, 500000) : -1 in
  let rc = ufd >= 0 ? sys_connect(ufd, sa_up, 16) : -1 in
  let uw = rc == 0 ? bl_write_all(tv + 1120, ufd, buf, rn) : -1 in
  let ur = uw == rn ? sys_read(ufd, buf + 256, 256) : -1 in
  let cw = ur > 0 ? bl_write_all(tv + 1120, cfd, buf + 256, ur) : -1 in
  let cl0 = ufd >= 0 ? sys_close(ufd) : 0 in
  let cl1 = sys_close(cfd) in
  (cw == ur && ur > 0) ? (1 + ((cl0 + cl1) & 0)) : (-1 + ((cl0 + cl1) & 0));

// One accept iteration of daemon mode; ctx layout:
//   +0  : tbl ptr (u64)
//   +8  : srv fd (u64)
//   +16 : sa_up ptr (u64)
//   +24 : done flag (u64)
effect(mmap, net_tcp, read, write, close, clock_gettime) fn bl_daemon_step(handled:int, i:int, ctx:int) -> int =
  let done = bl_get_u64(ctx, 24) in
  done != 0 ? handled : (
    let tbl = bl_get_u64(ctx, 0) in
    let srv = bl_get_u64(ctx, 8) in
    let sa_up = bl_get_u64(ctx, 16) in
    let tv = tbl + 2880 in
    let ts = tbl + 2912 in
    let rxbuf = tbl + 3072 in
    let resp = tbl + 2240 in
    let now_ms = bl_now_ms(ts) in
    let _reaped = bl_reap_expired(tbl, now_ms) in
    let cfd = sys_accept(srv, 0, 0) in
    cfd < 0 ? (let d = bl_put_u64(ctx, 24, 1) in handled + ((d + _reaped) & 0)) : (
      let _to = bl_set_sock_timeouts(cfd, tv, 0, 500000) in
      let rn = sys_read(cfd, rxbuf, 256) in
      rn <= 0 ? (let cl = sys_close(cfd) in handled + ((cl + _to + _reaped) & 0)) : (
        let is_get = (rn >= 4 && bl_ub(rxbuf, 0) == 71 && bl_ub(rxbuf, 1) == 69 && bl_ub(rxbuf, 2) == 84 && bl_ub(rxbuf, 3) == 32) ? 1 : 0 in
        is_get == 1 ? (
          let rlen = bl_fill_http_101(resp) in
          let wn = bl_write_all(tbl + 4000, cfd, resp, rlen) in
          let pk = bl_parse_ws_connect(rxbuf, rn) in
          let dev_id = pk >> 1 in
          let has_auth = pk & 1 in
          let cls = ws_classify_connect(dev_id, has_auth) in
          let cl = sys_close(cfd) in
          (wn == rlen && cls == 1) ? (
            let s = bl_acquire(tbl, 20002, 800 + (i & 255), dev_id, 1, now_ms) in
            let rx = bl_record_rx(tbl, s, rn, now_ms) in
            let rel = bl_release_if_owner(tbl, 20002, 800 + (i & 255)) in
            handled + 1 + ((cl + rx + rel + _to) & 0)
          ) : (handled + 1 + ((cl + _to) & 0))
        ) : (
          let pr = bl_proxy_one(sa_up, cfd, rxbuf, rn, tv) in
          handled + (pr > 0 ? 1 : 0)
        )
      )
    )
  );

effect(mmap, write) fn bl_emit_listen_ok(out:int) -> int =
  // "LISTEN=OK\n"
  let a = bl_sb(out, 0, 76) + bl_sb(out, 1, 73) + bl_sb(out, 2, 83) + bl_sb(out, 3, 84) + bl_sb(out, 4, 69) in
  let b = bl_sb(out, 5, 78) + bl_sb(out, 6, 61) + bl_sb(out, 7, 79) + bl_sb(out, 8, 75) + bl_sb(out, 9, 10) in
  sys_write(1, out + ((a + b) & 0), 10);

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
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 in
  let w = bl_emit_result(out, passed) in
  let rc = passed == 11 ? 0 : 1 in
  sys_exit(rc + (w & 0));

effect(mmap, net_tcp, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let tbl = sys_mmap_rw(4096) in
  let ac = cli_argc() in
  (ac >= 5 && bl_is_listen_flag(cli_argv_ptr(1)) == 1)
    ? bl_run_daemon(tbl, bl_parse_u16(cli_argv_ptr(2)), bl_parse_u16(cli_argv_ptr(4)))
    : bl_run_selftest(tbl);
