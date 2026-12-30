// gs_tasklink_goals_opt_292990.gs — 8x-unrolled single-syscall O32 tasklink + goals_count boot gate
// Merges 292780 goals_count: u32 header check (atlas.v2 header[60..64)) into 292580 boot gate.
// Frame header is 64 B (8-byte aligned): buf[60..64) = exp_goals (u32), hdr starts at offset 64.
// Strict arity: all fn params <= 6, all iterate() nargs <= 6.

/// FNV-1a 64-bit offset basis (signed i64 for 0xCBF29CE484222325).
fn abg_fnv_offset() -> int = -3750763034362895579;

/// Magic u64 LE for "GSATLV2\0".
fn abg_v2_magic() -> int = 14168634666603335;

/// Read a 32-bit little-endian unsigned integer from buf at off.
effect(mmap)
fn abg_u32_le(buf:int, off:int) -> int =
  let b0 = buf_byte(buf, off) & 255 in
  let b1 = buf_byte(buf, off + 1) & 255 in
  let b2 = buf_byte(buf, off + 2) & 255 in
  let b3 = buf_byte(buf, off + 3) & 255 in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

/// Read remaining stdin bytes into buf[pos..cap].
effect(read, mmap)
fn abg_read_step(pos:int, i:int, buf:int, cap:int) -> int =
  pos >= cap ? pos :
  (let n = sys_read(0, buf + pos, cap - pos) in
   n <= 0 ? pos : pos + n);

/// Read full framed stdin buffer up to cap bytes.
effect(read, mmap)
fn abg_read_all(buf:int, cap:int) -> int =
  iterate(abg_read_step, 64, 0, buf, cap);

/// Mix 8 consecutive 8-byte little-endian qwords (64 B) into hash state via buf_u64.
effect(mmap)
fn abg_hash_q8_step(h:int, i:int, buf:int, start:int) -> int =
  let o = start + (i << 6) in
  let h0 = (h ^ buf_u64(buf, o)) * 1099511628211 in
  let h1 = (h0 ^ buf_u64(buf, o + 8)) * 1099511628211 in
  let h2 = (h1 ^ buf_u64(buf, o + 16)) * 1099511628211 in
  let h3 = (h2 ^ buf_u64(buf, o + 24)) * 1099511628211 in
  let h4 = (h3 ^ buf_u64(buf, o + 32)) * 1099511628211 in
  let h5 = (h4 ^ buf_u64(buf, o + 40)) * 1099511628211 in
  let h6 = (h5 ^ buf_u64(buf, o + 48)) * 1099511628211 in
  (h6 ^ buf_u64(buf, o + 56)) * 1099511628211;

/// Mix one remaining 8-byte little-endian qword into hash state.
effect(mmap)
fn abg_hash_q1_step(h:int, i:int, buf:int, start:int) -> int =
  (h ^ buf_u64(buf, start + (i << 3))) * 1099511628211;

/// Mix one trailing byte (<8 bytes) into hash state.
effect(mmap)
fn abg_hash_byte_step(h:int, i:int, buf:int, start:int) -> int =
  (h ^ (buf_byte(buf, start + i) & 255)) * 1099511628211;

/// Hash buf[start..start+len] using 8x-unrolled buf_u64 qwords + 0..7 qwords + 0..7 bytes.
effect(mmap)
fn abg_hash_buf_u64x8(buf:int, start:int, len:int) -> int =
  let q8 = len >> 6 in
  let q8_bytes = q8 << 6 in
  let after_q8 = len - q8_bytes in
  let qrem = after_q8 >> 3 in
  let brem = after_q8 & 7 in
  let h8 = q8 == 0 ? abg_fnv_offset() : iterate(abg_hash_q8_step, q8, abg_fnv_offset(), buf, start) in
  let hq = qrem == 0 ? h8 : iterate(abg_hash_q1_step, qrem, h8, buf, start + q8_bytes) in
  brem == 0 ? hq : iterate(abg_hash_byte_step, brem, hq, buf, start + q8_bytes + (qrem << 3));

/// Convert 4-bit nibble to lowercase ASCII hex byte.
fn abg_hex_nibble(v:int) -> int =
  let d = v & 15 in
  d < 10 ? 48 + d : 87 + d;

/// Write one hex nibble of val into out[off + i] (MSB first).
effect(mmap)
fn abg_hex_step(val:int, i:int, out:int, off:int) -> int =
  let sh = (15 - i) << 2 in
  let z = buf_set_byte(out, off + i, abg_hex_nibble(val >> sh)) in
  val + (z & 0);

/// Write 16 lowercase hex chars of 64-bit val into out[off..off+16].
effect(mmap)
fn abg_write_hex64(out:int, off:int, val:int) -> int =
  iterate(abg_hex_step, 16, val, out, off);

/// Write unsigned integer decimal (0..999) into out at off, returning bytes written.
effect(mmap)
fn abg_write_u32(out:int, off:int, v:int) -> int =
  v < 10 ? (let z = buf_set_byte(out, off, 48 + v) in 1 + (z & 0)) :
  (v < 100 ?
   (let z0 = buf_set_byte(out, off, 48 + (v / 10)) in
    let z1 = buf_set_byte(out, off + 1, 48 + (v % 10)) in 2 + ((z0 + z1) & 0)) :
   (let d0 = v / 100 in
    let r = v % 100 in
    let z0 = buf_set_byte(out, off, 48 + d0) in
    let z1 = buf_set_byte(out, off + 1, 48 + (r / 10)) in
    let z2 = buf_set_byte(out, off + 2, 48 + (r % 10)) in 3 + ((z0 + z1 + z2) & 0)));

/// Match internal leak markers at buf[pos] with rem bytes remaining.
effect(mmap)
fn abg_match_leaks_at(buf:int, pos:int, rem:int) -> int =
  let b0 = buf_byte(buf, pos) & 255 in
  (b0 == 47 && rem >= 12 &&
   buf_byte(buf, pos + 1) == 118 && buf_byte(buf, pos + 2) == 97 &&
   buf_byte(buf, pos + 3) == 114 && buf_byte(buf, pos + 4) == 47 &&
   buf_byte(buf, pos + 5) == 108 && buf_byte(buf, pos + 6) == 105 &&
   buf_byte(buf, pos + 7) == 98 && buf_byte(buf, pos + 8) == 47 &&
   buf_byte(buf, pos + 9) == 103 && buf_byte(buf, pos + 10) == 115 &&
   buf_byte(buf, pos + 11) == 100) ? 1 :
  (b0 == 97 && rem >= 13 &&
   buf_byte(buf, pos + 1) == 116 && buf_byte(buf, pos + 2) == 108 &&
   buf_byte(buf, pos + 3) == 97 && buf_byte(buf, pos + 4) == 115 &&
   buf_byte(buf, pos + 5) == 45 && buf_byte(buf, pos + 6) == 114 &&
   buf_byte(buf, pos + 7) == 111 && buf_byte(buf, pos + 8) == 97 &&
   buf_byte(buf, pos + 9) == 100 && buf_byte(buf, pos + 10) == 109 &&
   buf_byte(buf, pos + 11) == 97 && buf_byte(buf, pos + 12) == 112) ? 1 :
  (b0 == 100 && rem >= 7 &&
   buf_byte(buf, pos + 1) == 101 && buf_byte(buf, pos + 2) == 51 &&
   buf_byte(buf, pos + 3) == 45 && buf_byte(buf, pos + 4) == 103 &&
   buf_byte(buf, pos + 5) == 115 && buf_byte(buf, pos + 6) == 45) ? 1 :
  (b0 == 114 && rem >= 11 &&
   buf_byte(buf, pos + 1) == 111 && buf_byte(buf, pos + 2) == 97 &&
   buf_byte(buf, pos + 3) == 100 && buf_byte(buf, pos + 4) == 109 &&
   buf_byte(buf, pos + 5) == 97 && buf_byte(buf, pos + 6) == 112 &&
   buf_byte(buf, pos + 7) == 46 && buf_byte(buf, pos + 8) == 116 &&
   buf_byte(buf, pos + 9) == 115 && buf_byte(buf, pos + 10) == 118) ? 1 : 0;

/// Step scanner for internal leak markers inside an empty-project bundle.
effect(mmap)
fn abg_leak_step(found:int, i:int, buf:int, start:int, len:int) -> int =
  found != 0 ? 1 : abg_match_leaks_at(buf, start + i, len - i);

/// Scan buf[start..start+len] for internal repo/host leaks.
effect(mmap)
fn abg_check_leaks(buf:int, start:int, len:int) -> int =
  len <= 0 ? 0 : iterate(abg_leak_step, len, 0, buf, start, len);

/// Step validator for roadmap<->tasks links: packs (orphan_flag<<32) | open_count.
effect(mmap)
fn abg_tasklink_step(st:int, i:int, buf:int, t_off:int, rm_max:int) -> int =
  let o = t_off + (i << 3) in
  let rm_ref = abg_u32_le(buf, o) in
  let status = abg_u32_le(buf, o + 4) in
  let bad = rm_ref >= rm_max ? (1 << 32) : 0 in
  let is_open = status == 0 ? 1 : 0 in
  (st | bad) + is_open;

/// Validate all task link records against rm_max roadmap slots.
effect(mmap)
fn abg_check_task_links(buf:int, t_off:int, t_cnt:int, rm_max:int) -> int =
  t_cnt <= 0 ? 0 : iterate(abg_tasklink_step, t_cnt, 0, buf, t_off, rm_max);

/// Emit FAIL line for short input.
effect(write)
fn abg_fail_short() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=SHORT_IN\n", 41) in 1 + (z & 0);

/// Emit FAIL line for header budget violation.
effect(write)
fn abg_fail_budget() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=HDR_BUDGET\n", 43) in 1 + (z & 0);

/// Emit FAIL line for missing or oversized fn-cards / error-playbook.
effect(write)
fn abg_fail_missing_cp() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=MISSING_CARD_PLAY\n", 50) in 1 + (z & 0);

/// Emit FAIL line for missing or oversized project-manifest.v2.
effect(write)
fn abg_fail_missing_man() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=MISSING_MANIFEST\n", 49) in 1 + (z & 0);

/// Emit FAIL line for invalid atlas.v2.bin header or truncated buffer.
effect(write)
fn abg_fail_v2() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=BAD_V2_HDR\n", 43) in 1 + (z & 0);

/// Emit FAIL line for goals_count mismatch between frame and atlas.v2 header[60..64).
effect(write)
fn abg_fail_goals() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=GOALS_COUNT_DRIFT\n", 50) in 1 + (z & 0);

/// Emit FAIL line for internal leak in empty SDK bundle.
effect(write)
fn abg_fail_leak() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=INTERNAL_LEAK\n", 46) in 1 + (z & 0);

/// Emit FAIL line for fn-cards hash drift.
effect(write)
fn abg_fail_cards() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=CARDS_HASH_DRIFT\n", 49) in 1 + (z & 0);

/// Emit FAIL line for error-playbook hash drift.
effect(write)
fn abg_fail_play() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=PLAYBOOK_HASH_DRIFT\n", 52) in 1 + (z & 0);

/// Emit FAIL line for project-manifest.v2 hash drift.
effect(write)
fn abg_fail_man() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=MANIFEST_HASH_DRIFT\n", 52) in 1 + (z & 0);

/// Emit FAIL line for orphaned task-to-roadmap reference.
effect(write)
fn abg_fail_orphan() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=ORPHAN_TASK_REF\n", 48) in 1 + (z & 0);

/// Emit FAIL line for open task count mismatch.
effect(write)
fn abg_fail_open_mismatch() -> int =
  let z = sys_write(1, "AGENT_BOOT_TASKLINK=FAIL reason=OPEN_TASK_MISMATCH\n", 51) in 1 + (z & 0);

/// Write static PASS prefix "AGENT_BOOT_TASKLINK=PASS hdr_fnv=" (33 B) into out[0..33].
effect(mmap)
fn abg_put_hdr_prefix(out:int) -> int =
  let a = buf_set_u64(out, 0, 5711232093154264897) in
  let b = buf_set_u64(out, 8, 5497579310189335631) in
  let c = buf_set_u64(out, 16, 6004214541096537673) in
  let d = buf_set_u64(out, 24, 8533870904040777760) in
  let e = buf_set_byte(out, 32, 61) in
  33 + ((a + b + c + d + e) & 0);

/// Write goals + NEXT_ACTION suffix into out[off..] and return total line length.
effect(mmap)
fn abg_put_suffix(out:int, off:int, open_n:int, goals_n:int) -> int =
  let g0 = buf_set_u64(out, off, 2323139892121397024) in
  let gl = abg_write_u32(out, off + 7, goals_n) in
  let o = off + 7 + gl in
  let a = buf_set_u64(out, o, 8317692662990925600) in
  let b = buf_set_u64(out, o + 8, 6869212386333569085) in
  open_n > 0 ?
   (let c = buf_set_u64(out, o + 16, 4845114876560163649) in
    let d = buf_set_u64(out, o + 24, 5999168946929484108) in
    let e = buf_set_u64(out, o + 32, 3476052553457475659) in
    let f = buf_set_byte(out, o + 40, 10) in
    (o + 41) + ((g0 + a + b + c + d + e + f) & 0)) :
   (let c = buf_set_u64(out, o + 16, 5998036381167010625) in
    let d = buf_set_u64(out, o + 24, 5642528056826872144) in
    let e = buf_set_u64(out, o + 32, 7791317856020420175) in
    let f = buf_set_u64(out, o + 40, 2314861410773590373) in
    (o + 46) + ((g0 + a + b + c + d + e + f) & 0));

/// Emit PASS line in a single sys_write syscall using out[0..256].
effect(write, mmap)
fn abg_emit_pass(out:int, hdr_h:int, v2_h:int, cards_h:int, play_h:int, man_h:int) -> int =
  let open_n = abg_u32_le(out, 256) in
  let goals_n = abg_u32_le(out, 260) in
  let p0 = abg_put_hdr_prefix(out) in
  let p1 = abg_write_hex64(out, 33, hdr_h) in
  let l0 = buf_set_u64(out, 49, 4428848669528323616) in
  let p2 = abg_write_hex64(out, 57, v2_h) in
  let l1 = buf_set_u64(out, 73, 7376741589909070624) in
  let l2 = buf_set_u64(out, 81, 2314885530820376174) in
  let p3 = abg_write_hex64(out, 84, cards_h) in
  let l3 = buf_set_u64(out, 100, 7955150766726737952) in
  let l4 = buf_set_u64(out, 108, 2314885530818461046) in
  let p4 = abg_write_hex64(out, 110, play_h) in
  let l5 = buf_set_u64(out, 126, 8533870903973473568) in
  let l6 = buf_set_byte(out, 134, 61) in
  let p5 = abg_write_hex64(out, 135, man_h) in
  let l7 = buf_set_u64(out, 151, 2314917752825999136) in
  let nlen = abg_write_u32(out, 157, open_n) in
  let total_len = abg_put_suffix(out, 157 + nlen, open_n, goals_n) in
  let z = sys_write(1, out, total_len) in
  0 + ((p0 + p1 + p2 + p3 + p4 + p5 + l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7 + z) & 0);

/// Check empty-mode leaks across header, fn-cards, error-playbook, and project-manifest.v2.
effect(mmap)
fn abg_check_all_leaks(buf:int, hdr_len:int, c_off:int, c_len:int, p_off:int, m_off:int) -> int =
  let p_len = abg_u32_le(buf, 16) in
  let m_len = abg_u32_le(buf, 20) in
  abg_check_leaks(buf, 64, hdr_len) != 0 ? 1 :
  (abg_check_leaks(buf, c_off, c_len) != 0 ? 1 :
   (abg_check_leaks(buf, p_off, p_len) != 0 ? 1 :
    abg_check_leaks(buf, m_off, m_len)));

/// Verify hashes, roadmap<->tasks links, and emit PASS/FAIL with goals + NEXT_ACTION.
effect(write, mmap)
fn abg_verify_and_emit(buf:int, out:int, hdr_len:int, v2_off:int, v2_len:int, c_off:int) -> int =
  let c_len = abg_u32_le(buf, 12) in
  let p_len = abg_u32_le(buf, 16) in
  let m_len = abg_u32_le(buf, 20) in
  let exp_c = buf_u64(buf, 24) in
  let exp_p = buf_u64(buf, 32) in
  let exp_m = buf_u64(buf, 40) in
  let rm_max = abg_u32_le(buf, 48) in
  let t_cnt = abg_u32_le(buf, 52) in
  let exp_open = abg_u32_le(buf, 56) in
  let goals_n = abg_u32_le(buf, 60) in
  let p_off = c_off + c_len in
  let m_off = p_off + p_len in
  let t_off = m_off + m_len in
  let tl_st = abg_check_task_links(buf, t_off, t_cnt, rm_max) in
  let orphans = tl_st >> 32 in
  let open_n = tl_st & 4294967295 in
  orphans != 0 ? abg_fail_orphan() :
  (open_n != exp_open ? abg_fail_open_mismatch() :
   (let c_h = abg_hash_buf_u64x8(buf, c_off, c_len) in
    c_h != exp_c ? abg_fail_cards() :
    (let p_h = abg_hash_buf_u64x8(buf, p_off, p_len) in
     p_h != exp_p ? abg_fail_play() :
     (let m_h = abg_hash_buf_u64x8(buf, m_off, m_len) in
      m_h != exp_m ? abg_fail_man() :
      (let hdr_h = abg_hash_buf_u64x8(buf, 64, hdr_len) in
       let v2_h = abg_hash_buf_u64x8(buf, v2_off, v2_len) in
       let zw = buf_set_u64(out, 256, open_n | (goals_n << 32)) in
       abg_emit_pass(out, hdr_h, v2_h, c_h, p_h, m_h) + (zw & 0))))));

/// Single-pass zero-libc O32 boot gate with roadmap<->tasks + goals_count header check.
effect(read, write, mmap)
fn main() -> int =
  let cap = 524288 in
  let buf = sys_mmap_rw(cap) in
  let out = sys_mmap_rw(512) in
  let total = abg_read_all(buf, cap) in
  total < 64 ? abg_fail_short() :
  (let mode = abg_u32_le(buf, 0) in
   let hdr_len = abg_u32_le(buf, 4) in
   let v2_len = abg_u32_le(buf, 8) in
   let c_len = abg_u32_le(buf, 12) in
   let p_len = abg_u32_le(buf, 16) in
   let m_len = abg_u32_le(buf, 20) in
   let t_cnt = abg_u32_le(buf, 52) in
   let exp_goals = abg_u32_le(buf, 60) in
   let max_hdr = mode == 1 ? 512 : 2048 in
   (hdr_len <= 0 || hdr_len > max_hdr) ? abg_fail_budget() :
   ((c_len <= 0 || c_len > 16384 || p_len <= 0 || p_len > 16384) ? abg_fail_missing_cp() :
    ((m_len <= 0 || m_len > 16384) ? abg_fail_missing_man() :
     (let v2_off = 64 + hdr_len in
      let c_off = v2_off + v2_len in
      let p_off = c_off + c_len in
      let m_off = p_off + p_len in
      let t_off = m_off + m_len in
      (v2_len < 64 || (t_off + (t_cnt << 3)) > total) ? abg_fail_v2() :
      (let magic = buf_u64(buf, v2_off) in
       let ver = abg_u32_le(buf, v2_off + 8) in
       let decl_total = buf_u64(buf, v2_off + 40) in
       let v2_goals = abg_u32_le(buf, v2_off + 60) in
       (magic != abg_v2_magic() || ver != 2 || decl_total != v2_len) ? abg_fail_v2() :
       (v2_goals != exp_goals ? abg_fail_goals() :
        (let leak = mode == 1 ? abg_check_all_leaks(buf, hdr_len, c_off, c_len, p_off, m_off) : 0 in
         leak != 0 ? abg_fail_leak() :
         abg_verify_and_emit(buf, out, hdr_len, v2_off, v2_len, c_off))))))));
