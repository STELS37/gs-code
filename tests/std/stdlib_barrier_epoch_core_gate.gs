// Native O32 24-case contract gate for std/stdlib_barrier_epoch_core.gs.
// Verifies GS-GOAL2-BARRIER-EPOCH (barrier_epoch=24/24, zero_libc=1, DET=2/2).

import "std/stdlib_barrier_epoch_core.gs"

/// [barrier epoch gate] Verify one expected entry() result, returning 0 on match or fail_id on mismatch.
fn be_expect(fail_id: int, got: int, want: int) -> int =
    (got == want) ? 0 : fail_id;

/// [barrier epoch gate] Verify op=99 identity tag cases 1..3 return 201.
fn be_check_ident() -> int =
    let r1 = be_expect(1, entry(99, 0, 0, 0, 0, 0), 201) in
    let r2 = (r1 != 0) ? r1 : be_expect(2, entry(99, 12, 34, 5, 3, 1), 201) in
    (r2 != 0) ? r2 : be_expect(3, entry(99, 999999, 1000000, 100, 1, 0), 201);

/// [barrier epoch gate] Verify op=1 advance accept/reject cases 4..9.
fn be_check_adv_a() -> int =
    let r4 = be_expect(4, entry(1, 0, 1, 3, 3, 0), 1) in
    let r5 = (r4 != 0) ? r4 : be_expect(5, entry(1, 7, 8, 5, 3, 0), 1) in
    let r6 = (r5 != 0) ? r5 : be_expect(6, entry(1, 999999, 1000000, 1, 1, 0), 1) in
    let r7 = (r6 != 0) ? r6 : be_expect(7, entry(1, 5, 5, 4, 4, 0), 0) in
    let r8 = (r7 != 0) ? r7 : be_expect(8, entry(1, 5, 4, 4, 4, 0), 0) in
    (r8 != 0) ? r8 : be_expect(9, entry(1, 5, 7, 4, 4, 0), 0);

/// [barrier epoch gate] Verify op=1 quorum and stall reject cases 10..14.
fn be_check_adv_b() -> int =
    let r10 = be_expect(10, entry(1, 5, 6, 3, 4, 0), 0) in
    let r11 = (r10 != 0) ? r10 : be_expect(11, entry(1, 5, 6, 0, 0, 0), 0) in
    let r12 = (r11 != 0) ? r11 : be_expect(12, entry(1, 5, 6, 4, 0, 0), 0) in
    let r13 = (r12 != 0) ? r12 : be_expect(13, entry(1, 5, 6, 4, 4, 1), 0) in
    (r13 != 0) ? r13 : be_expect(14, entry(1, 5, 6, 9, 4, 2), 0);

/// [barrier epoch gate] Verify op=2 next_epoch cases 15..21.
fn be_check_next() -> int =
    let r15 = be_expect(15, entry(2, 0, 0, 1, 1, 0), 1) in
    let r16 = (r15 != 0) ? r15 : be_expect(16, entry(2, 10, 0, 5, 5, 0), 11) in
    let r17 = (r16 != 0) ? r16 : be_expect(17, entry(2, 10, 0, 8, 5, 0), 11) in
    let r18 = (r17 != 0) ? r17 : be_expect(18, entry(2, 10, 0, 4, 5, 0), 10) in
    let r19 = (r18 != 0) ? r18 : be_expect(19, entry(2, 10, 0, 0, 0, 0), 10) in
    let r20 = (r19 != 0) ? r19 : be_expect(20, entry(2, 10, 0, 5, 5, 1), 11) in
    (r20 != 0) ? r20 : be_expect(21, entry(2, 999999, 0, 2, 1, 0), 1000000);

/// [barrier epoch gate] Verify unknown op fallback cases 22..24 return 0.
fn be_check_unknown() -> int =
    let r22 = be_expect(22, entry(0, 1, 2, 3, 1, 0), 0) in
    let r23 = (r22 != 0) ? r22 : be_expect(23, entry(3, 1, 2, 3, 1, 0), 0) in
    (r23 != 0) ? r23 : be_expect(24, entry(98, 1, 2, 3, 1, 0), 0);

/// [barrier epoch gate] Run all 24 contract checks and return 0 iff 24/24 pass.
effect(pure) fn main() -> int =
    let a = be_check_ident() in
    let b = (a != 0) ? a : be_check_adv_a() in
    let c = (b != 0) ? b : be_check_adv_b() in
    let d = (c != 0) ? c : be_check_next() in
    (d != 0) ? d : be_check_unknown();
