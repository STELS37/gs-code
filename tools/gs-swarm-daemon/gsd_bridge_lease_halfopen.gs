// tools/gs-swarm-daemon/gsd_bridge_lease_halfopen.gs
// Canonical pure-GS zero-libc port-lease & half-open connection contract
// for reverse-WS / revSSH bridge daemons.
//
// Invariants self-tested (BL=7/7, exit 0):
//   1. superseded_release  : old cid lease released on session supersede
//   2. public_port_taken   : active port owned by another cid -> -409
//   3. first_byte_timeout  : 0 rx bytes past 5000 ms -> CLOSE_FIRST_BYTE (2)
//   4. idle_timeout        : no activity past 60000 ms -> CLOSE_IDLE (3)
//   5. half_open_bridge    : active keepalive >= 3 missed probes -> CLOSE_HALF_OPEN (4)
//   6. unknown_device_drop : dev_id<=0 or has_auth==0 -> fast-drop (0 slots allocated)
//   7. valid_device_life   : valid dev_id acquires, handles rx, keeps alive, releases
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

effect(mmap, write) fn bl_emit_result(out:int, passed:int) -> int =
  // "BL=<d>/7\n"
  let z0 = bl_sb(out, 0, 66) + bl_sb(out, 1, 76) + bl_sb(out, 2, 61) in
  let z1 = bl_sb(out, 3, 48 + passed) + bl_sb(out, 4, 47) + bl_sb(out, 5, 55) + bl_sb(out, 6, 10) in
  sys_write(1, out + ((z0 + z1) & 0), 7);

effect(mmap, write, exit_group)
fn main() -> int =
  let tbl = sys_mmap_rw(4096) in
  let out = tbl + 1024 in
  let p1 = test_superseded_release(tbl) in
  let p2 = test_public_port_taken(tbl) in
  let p3 = test_first_byte_timeout(tbl) in
  let p4 = test_idle_timeout(tbl) in
  let p5 = test_half_open_bridge(tbl) in
  let p6 = test_unknown_device_fast_drop(tbl) in
  let p7 = test_valid_device_lifecycle(tbl) in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 in
  let w = bl_emit_result(out, passed) in
  let rc = passed == 7 ? 0 : 1 in
  sys_exit(rc + (w & 0));
