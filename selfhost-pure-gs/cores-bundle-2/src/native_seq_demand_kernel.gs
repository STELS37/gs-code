// Pure-GS delta/repair/invariant kernel extracted from:
//   /srv/projects/gs-code/src/native-sequence-demand.mjs (204,693 B, 3,639 lines)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc, seccomp-BPF).
// Uses zero division/modulo for 100% stack101 compatibility.
//
// op == 1: describeTypedEdits (lines 279-289) for up to 3 sorted edits
//   a1=base_length, a2=edit_count(0..3),
//   a3..a5 = at0, rem0, ins0,
//   a6..a8 = at1, rem1, ins1,
//   a9..a11 = at2, rem2, ins2
//   Returns: shifted*1000000000000 + removed*100000000 + inserted*10000 + final_length
//            (safe decimal packing for bounded values 0..9999)
//
// op == 2: visitObservedRepairRows (lines 41-57) on 8-bit leaf mask (0..255)
//   a1=count(0..8), a2=mask(0..255)
//   Returns: visited*10000 + first_idx*100 + last_idx
//            (first_idx=99, last_idx=99 when visited==0)
//
// op == 3: applyResidentDelta length & splice accounting check (lines 290-298)
//   a1=next_len, a2=delta_len, a3=flat_copied, a4=alloc_cells
//   Returns: -101 if next_len != delta_len, else (flat_copied * 10000 + alloc_cells)
//
// op == 4: edit coordinate sanity gate (for describeDelta)
//   a1=base_len, a2=at, a3=rem, a4=ins, a5=is_noop_eq(0/1)
//   Returns: 1=NOOP_EDIT, 0=VALID_EDIT, 201=INVALID_AT, 202=INVALID_REM, 203=OUT_OF_BOUNDS

fn nsd_describe_edits(
  base_len: int, cnt: int,
  at0: int, rem0: int, ins0: int,
  at1: int, rem1: int, ins1: int,
  at2: int, rem2: int, ins2: int
) -> int =
  let sh0 = 0,
      last0 = 0,
      sd0 = 0,
      sh1 = cnt >= 1 ? sh0 + (ins0 - rem0) : sh0,
      last1 = cnt >= 1 ? at0 + rem0 : last0,
      sd1 = sd0,
      r1 = cnt >= 1 ? rem0 : 0,
      i1 = cnt >= 1 ? ins0 : 0,
      sd2 = cnt >= 2 ? (sh1 != 0 ? sd1 + (at1 - last1) : sd1) : sd1,
      sh2 = cnt >= 2 ? sh1 + (ins1 - rem1) : sh1,
      last2 = cnt >= 2 ? at1 + rem1 : last1,
      r2 = cnt >= 2 ? r1 + rem1 : r1,
      i2 = cnt >= 2 ? i1 + ins1 : i1,
      sd3 = cnt >= 3 ? (sh2 != 0 ? sd2 + (at2 - last2) : sd2) : sd2,
      sh3 = cnt >= 3 ? sh2 + (ins2 - rem2) : sh2,
      last3 = cnt >= 3 ? at2 + rem2 : last2,
      r3 = cnt >= 3 ? r2 + rem2 : r2,
      i3 = cnt >= 3 ? i2 + ins2 : i2,
      shifted = sh3 != 0 ? sd3 + (base_len - last3) : sd3,
      final_len = base_len - r3 + i3 in
  shifted * 1000000000000 + r3 * 100000000 + i3 * 10000 + final_len;

fn nsd_visit_rows(count: int, mask: int) -> int =
  let full = count == 0 ? 0 : count == 1 ? 1 : count == 2 ? 3 : count == 3 ? 7 :
             count == 4 ? 15 : count == 5 ? 31 : count == 6 ? 63 : count == 7 ? 127 : 255 in
  mask == full ? (
    count == 0 ? 9999 : count * 10000 + (count - 1)
  ) :
  let m7 = mask >= 128 ? 1 : 0, r7 = m7 == 1 ? mask - 128 : mask,
      m6 = r7 >= 64 ? 1 : 0, r6 = m6 == 1 ? r7 - 64 : r7,
      m5 = r6 >= 32 ? 1 : 0, r5 = m5 == 1 ? r6 - 32 : r6,
      m4 = r5 >= 16 ? 1 : 0, r4 = m4 == 1 ? r5 - 16 : r5,
      m3 = r4 >= 8 ? 1 : 0, r3 = m3 == 1 ? r4 - 8 : r4,
      m2 = r3 >= 4 ? 1 : 0, r2 = m2 == 1 ? r3 - 4 : r3,
      m1 = r2 >= 2 ? 1 : 0, r1 = m1 == 1 ? r2 - 2 : r2,
      m0 = r1 >= 1 ? 1 : 0,
      vis = m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7,
      first = m0 == 1 ? 0 : m1 == 1 ? 1 : m2 == 1 ? 2 : m3 == 1 ? 3 :
              m4 == 1 ? 4 : m5 == 1 ? 5 : m6 == 1 ? 6 : m7 == 1 ? 7 : 99,
      last = m7 == 1 ? 7 : m6 == 1 ? 6 : m5 == 1 ? 5 : m4 == 1 ? 4 :
             m3 == 1 ? 3 : m2 == 1 ? 2 : m1 == 1 ? 1 : m0 == 1 ? 0 : 99 in
  vis * 10000 + first * 100 + last;

fn nsd_delta_check(next_len: int, delta_len: int, flat_copied: int, alloc_cells: int) -> int =
  next_len != delta_len ? -101 : flat_copied * 10000 + alloc_cells;

fn nsd_edit_sanity(base_len: int, at: int, rem: int, ins: int, is_noop: int) -> int =
  at < 0 ? 201 :
  rem < 0 || ins < 0 ? 202 :
  at + rem > base_len ? 203 :
  rem == ins && is_noop == 1 ? 1 : 0;

fn native_seq_demand_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? nsd_describe_edits(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11) :
  op == 2 ? nsd_visit_rows(a1, a2) :
  op == 3 ? nsd_delta_check(a1, a2, a3, a4) :
  op == 4 ? nsd_edit_sanity(a1, a2, a3, a4, a5) :
  -2;
