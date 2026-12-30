// Native O32 11,008-receipt + tamper rejection gate for std/proof_receipt.gs.
// Verifies GS-GOAL5-PROOFS-11K (proofs>11000, tamper_rc=1, zero_libc=1, DET=2/2).

import "std/proof_receipt.gs"

/// [proof receipt 11k] Verify a single valid PRC1 receipt tuple returns 1 on prc_ok() (0).
fn prk_check_one(idx: int) -> int =
    let law = (idx % 999) + 1 in
    let mach = ((idx * 7) % 999) + 1 in
    let used = idx & 15 in
    let allowed = 31 in
    let total = 100 + (idx & 63) in
    let caught = total in
    let tag = prc_compute_tag(law, mach, used, caught, total) in
    let hdr = prc_verify_header(prc_magic(), prc_version(), law, mach, allowed, used) in
    let wit_ok = prc_witness_valid(tag, tag) in
    let sig_ok = prc_sig_valid(tag, tag) in
    let prf = prc_verify_proof(caught, total, wit_ok, sig_ok) in
    (prc_verify_all(hdr, prf) == prc_ok()) ? 1 : 0;

/// [proof receipt 11k] Step function accumulating valid PRC1 receipt count across 0..11007.
fn prk_batch_step(i: int, acc: int, _ctx: int) -> int =
    acc + prk_check_one(i);

/// [proof receipt 11k] Verify all 8 tamper/contract failure modes return non-zero exact codes.
fn prk_check_tampers() -> int =
    let m = prc_magic() in
    let v = prc_version() in
    let t1 = (prc_verify_header(m + 1, v, 1, 1, 7, 1) == prc_err_bad_magic()) ? 0 : 1 in
    let t2 = (t1 != 0) ? t1 : ((prc_verify_header(m, v + 1, 1, 1, 7, 1) == prc_err_bad_version()) ? 0 : 2) in
    let t3 = (t2 != 0) ? t2 : ((prc_verify_header(m, v, 0, 1, 7, 1) == prc_err_law_code()) ? 0 : 3) in
    let t4 = (t3 != 0) ? t3 : ((prc_verify_header(m, v, 1, 1000, 7, 1) == prc_err_machine_code()) ? 0 : 4) in
    let t5 = (t4 != 0) ? t4 : ((prc_verify_header(m, v, 1, 1, 3, 4) == prc_err_effect_mask()) ? 0 : 5) in
    let t6 = (t5 != 0) ? t5 : ((prc_verify_proof(95, 100, 1, 1) == prc_err_mutation_pct()) ? 0 : 6) in
    let tag = prc_compute_tag(12, 34, 3, 99, 100) in
    let t7 = (t6 != 0) ? t6 : ((prc_verify_proof(99, 100, prc_witness_valid(tag, tag ^ 1), 1) == prc_err_witness_tag()) ? 0 : 7) in
    (t7 != 0) ? t7 : ((prc_verify_proof(99, 100, 1, prc_sig_valid(tag, tag ^ 2)) == prc_err_sig_tag()) ? 0 : 8);

/// [proof receipt 11k] Run 11,008 valid receipts + 8 tamper checks; return 0 on exact PASS.
effect(pure) fn main() -> int =
    let passed = iterate(prk_batch_step, 11008, 0, 0) in
    (passed != 11008) ? 1 : prk_check_tampers();
