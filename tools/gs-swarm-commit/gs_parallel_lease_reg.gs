// tools/gs-swarm-commit/gs_parallel_lease_reg.gs
// Per-file / per-symbol optimistic lease registry & zero-trace conflict detector.
// Pure-GS zero-libc: single mmap(131072), zero brk/heap, fn params<=6, iterate() nargs<=6.
// Compile: ./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-swarm-commit/gs_parallel_lease_reg.gs <out.elf> --cli --no-isolate

/// Stores a 64-bit integer at byte offset o in buffer b, returning 0 for chaining.
effect(mmap) fn plr_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Loads a 64-bit integer from byte offset o in buffer b.
effect(mmap) fn plr_get64(b:int, o:int) -> int = buf_u64(b, o);

/// Stores a single byte v at offset o in buffer b, returning 0 for chaining.
effect(mmap) fn plr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Loads an unsigned byte from offset o in buffer b.
effect(mmap) fn plr_b(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Clears one 64-byte lease slot indexed by i.
effect(mmap) fn plr_zero_slot_step(acc:int, i:int, b:int) -> int =
  let off = 4096 + (i << 6) in
  let z = plr_put64(b, off, 0) + plr_put64(b, off + 8, 0) +
          plr_put64(b, off + 16, 0) + plr_put64(b, off + 24, 0) +
          plr_put64(b, off + 32, 0) + plr_put64(b, off + 40, 0) +
          plr_put64(b, off + 48, 0) + plr_put64(b, off + 56, 0) in
  acc + (z & 0);

/// Resets header counters and all 256 lease registry slots to zero.
effect(mmap) fn plr_reset(b:int) -> int =
  let z0 = plr_put64(b, 0, 0) + plr_put64(b, 8, 0) + plr_put64(b, 16, 0) +
           plr_put64(b, 24, 0) + plr_put64(b, 32, 0) + plr_put64(b, 40, 0) +
           plr_put64(b, 48, 0) in
  iterate(plr_zero_slot_step, 256, z0 & 0, b);

/// Returns 1 if half-open line intervals [s1, e1) and [s2, e2) overlap.
fn plr_ranges_overlap(s1:int, e1:int, s2:int, e2:int) -> int =
  (s1 < e2 && s2 < e1) ? 1 : 0;

/// Returns the greater of two line numbers (overlap start).
fn plr_max2(a:int, c:int) -> int = a > c ? a : c;

/// Returns the lesser of two line numbers (overlap end).
fn plr_min2(a:int, c:int) -> int = a < c ? a : c;

/// Iteration step scanning slot i for a free entry, storing first match in acc.
effect(mmap) fn plr_find_free_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (plr_get64(b, 4096 + (i << 6)) == 0 ? i : (0 - 1));

/// Iteration step checking slot i against the pending acquire request at b+128..184.
effect(mmap) fn plr_conflict_step(acc:int, i:int, b:int) -> int =
  acc > 0 ? acc : (
    let off = 4096 + (i << 6) in
    plr_get64(b, off) == 0 ? 0 : (
      let req_file = plr_get64(b, 136) in
      let req_sym = plr_get64(b, 144) in
      let req_ls = plr_get64(b, 152) in
      let req_le = plr_get64(b, 160) in
      let s_file = plr_get64(b, off + 16) in
      s_file != req_file ? 0 : (
        let s_sym = plr_get64(b, off + 24) in
        let s_ls = plr_get64(b, off + 32) in
        let s_le = plr_get64(b, off + 40) in
        let sym_hit = (req_sym == 0 || s_sym == 0 || s_sym == req_sym) ? 1 : 0 in
        let rng_hit = plr_ranges_overlap(req_ls, req_le, s_ls, s_le) in
        (sym_hit == 0 && rng_hit == 0) ? 0 : (
          let cs = plr_max2(req_ls, s_ls) in
          let ce = plr_min2(req_le, s_le) in
          let owner = plr_get64(b, off + 8) in
          let u = plr_put64(b, 16, plr_get64(b, 16) + 1) +
                  plr_put64(b, 24, cs) + plr_put64(b, 32, ce) +
                  plr_put64(b, 40, owner) + plr_put64(b, 48, 1) in
          1 + (u & 0)
        )
      )
    )
  );

/// Attempts to acquire an optimistic lease; rng_pack packs (line_start<<32)|line_end.
effect(mmap) fn plr_acquire(b:int, agent_id:int, file_id:int, sym_id:int, rng_pack:int, base_hash:int) -> int =
  let ls = (rng_pack >> 32) & 4294967295 in
  let le = rng_pack & 4294967295 in
  le <= ls ? (let u = plr_put64(b, 48, 1) in (0 - 1) + (u & 0)) : (
    let wr = plr_put64(b, 128, agent_id) + plr_put64(b, 136, file_id) +
             plr_put64(b, 144, sym_id) + plr_put64(b, 152, ls) +
             plr_put64(b, 160, le) + plr_put64(b, 168, base_hash) in
    let hit = iterate(plr_conflict_step, 256, 0 + (wr & 0), b) in
    hit > 0 ? (0 - 1) : (
      let slot = iterate(plr_find_free_step, 256, 0 - 1, b) in
      slot < 0 ? (let u = plr_put64(b, 48, 3) in (0 - 3) + (u & 0)) : (
        let off = 4096 + (slot << 6) in
        let ep = plr_get64(b, 8) + 1 in
        let cnt = plr_get64(b, 0) + 1 in
        let u = plr_put64(b, off, 1) + plr_put64(b, off + 8, agent_id) +
                plr_put64(b, off + 16, file_id) + plr_put64(b, off + 24, sym_id) +
                plr_put64(b, off + 32, ls) + plr_put64(b, off + 40, le) +
                plr_put64(b, off + 48, base_hash) + plr_put64(b, off + 56, ep) +
                plr_put64(b, 8, ep) + plr_put64(b, 0, cnt) +
                plr_put64(b, 48, 0) in
        slot + (u & 0)
      )
    )
  );

/// Performs an optimistic CAS base_hash update on a held lease owned by agent_id.
effect(mmap) fn plr_cas_validate(b:int, slot:int, agent_id:int, expected_base:int, new_hash:int) -> int =
  (slot < 0 || slot >= 256) ? (let u = plr_put64(b, 48, 4) in (0 - 4) + (u & 0)) : (
    let off = 4096 + (slot << 6) in
    (plr_get64(b, off) == 0 || plr_get64(b, off + 8) != agent_id) ?
      (let u = plr_put64(b, 48, 4) in (0 - 4) + (u & 0)) : (
      plr_get64(b, off + 48) != expected_base ?
        (let u = plr_put64(b, 48, 2) in (0 - 2) + (u & 0)) : (
        let ep = plr_get64(b, 8) + 1 in
        let u = plr_put64(b, off + 48, new_hash) + plr_put64(b, off + 56, ep) +
                plr_put64(b, 8, ep) + plr_put64(b, 48, 0) in
        1 + (u & 0)
      )
    )
  );

/// Releases a held lease owned by agent_id and zeroes its slot with zero leftover state.
effect(mmap) fn plr_release(b:int, slot:int, agent_id:int) -> int =
  (slot < 0 || slot >= 256) ? (let u = plr_put64(b, 48, 4) in (0 - 4) + (u & 0)) : (
    let off = 4096 + (slot << 6) in
    (plr_get64(b, off) == 0 || plr_get64(b, off + 8) != agent_id) ?
      (let u = plr_put64(b, 48, 4) in (0 - 4) + (u & 0)) : (
      let cnt = plr_get64(b, 0) - 1 in
      let u = plr_zero_slot_step(0, slot, b) + plr_put64(b, 0, cnt) +
              plr_put64(b, 48, 0) in
      1 + (u & 0)
    )
  );

/// Extracts decimal digits of v into scratch buffer b+256.
effect(mmap) fn plr_digits_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 : (
    let d = v % 10 in
    let u = plr_sb(b, 256 + i, 48 + d) + plr_put64(b, 64, i + 1) in
    (v / 10) + (u & 0)
  );

/// Reverses extracted decimal digits into staging buffer b+320.
effect(mmap) fn plr_rev_step(acc:int, i:int, b:int) -> int =
  let n = plr_get64(b, 64) in
  acc + plr_sb(b, 320 + i, plr_b(b, 256 + (n - 1 - i)));

/// Writes an unsigned 64-bit integer in ASCII decimal to stdout.
effect(mmap, write) fn plr_write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let z = plr_put64(b, 64, 0) in
    let r = iterate(plr_digits_step, 20, v + (z & 0), b) in
    let n = plr_get64(b, 64) + (r & 0) in
    let e = iterate(plr_rev_step, n, 0, b) in
    sys_write(1, b + 320 + (e & 0), n)
  );

/// Acquires one disjoint lease for agent i+1 and stores its slot at b+2048+i*8.
effect(mmap) fn plr_acq15_step(acc:int, i:int, b:int) -> int =
  let rng = (10 << 32) | 20 in
  let slot = plr_acquire(b, i + 1, 1000 + i, 2000 + i, rng, 100 + i) in
  slot < 0 ? acc : (let u = plr_put64(b, 2048 + (i << 3), slot) in acc + 1 + (u & 0));

/// CAS-validates and releases one disjoint lease for agent i+1.
effect(mmap) fn plr_rel15_step(acc:int, i:int, b:int) -> int =
  let slot = plr_get64(b, 2048 + (i << 3)) in
  let c = plr_cas_validate(b, slot, i + 1, 100 + i, 500 + i) in
  let r = plr_release(b, slot, i + 1) in
  (c == 1 && r == 1) ? (acc + 1) : acc;

/// Executes the 15-writer disjoint + overlapping conflict + OCC selftest.
effect(mmap, write) fn plr_selftest(b:int) -> int =
  let z = plr_reset(b) in
  let acq = iterate(plr_acq15_step, 15, z & 0, b) in
  let active15 = plr_get64(b, 0) in
  let rel = iterate(plr_rel15_step, 15, 0, b) in
  let after15 = plr_get64(b, 0) in
  let conf0 = plr_get64(b, 16) in
  // Overlapping conflict check: agent 1 holds [10,25), agent 2 asks [18,30)
  let s1 = plr_acquire(b, 1, 5000, 501, (10 << 32) | 25, 111) in
  let s2 = plr_acquire(b, 2, 5000, 502, (18 << 32) | 30, 111) in
  let cst = plr_get64(b, 48) in
  let cs = plr_get64(b, 24) in
  let ce = plr_get64(b, 32) in
  let own = plr_get64(b, 40) in
  // Stale CAS check
  let bad_cas = plr_cas_validate(b, s1, 1, 999, 222) in
  let st_cas = plr_get64(b, 48) in
  // Valid CAS check
  let ok_cas = plr_cas_validate(b, s1, 1, 111, 222) in
  // Wrong-owner release check
  let bad_rel = plr_release(b, s1, 2) in
  let st_rel = plr_get64(b, 48) in
  // Owner release check
  let ok_rel = plr_release(b, s1, 1) in
  let leftover = plr_get64(b, 0) in
  let ok = (acq == 15 && active15 == 15 && rel == 15 && after15 == 0 && conf0 == 0 &&
            s1 >= 0 && s2 == (0 - 1) && cst == 1 && cs == 18 && ce == 25 && own == 1 &&
            bad_cas == (0 - 2) && st_cas == 2 && ok_cas == 1 &&
            bad_rel == (0 - 4) && st_rel == 4 && ok_rel == 1 && leftover == 0) ? 1 : 0 in
  let w = ok == 1 ? (
    sys_write(1, "PLR_SELFTEST=PASS disjoint=15/15 conflict=[", 43) +
    plr_write_u64(b, cs) + sys_write(1, ",", 1) + plr_write_u64(b, ce) +
    sys_write(1, ") owner=", 8) + plr_write_u64(b, own) +
    sys_write(1, " occ_stale=REJECT wrong_owner=REJECT leftover=0\n", 48)
  ) : sys_write(1, "PLR_SELFTEST=FAIL\n", 18) in
  ok == 1 ? (w & 0) : (1 + (w & 0));

/// Entry point allocating a single 128 KiB RW region and running the selftest.
effect(mmap, write, exit_group) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let rc = plr_selftest(b) in
  sys_exit(rc);
