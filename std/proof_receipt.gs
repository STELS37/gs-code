// std/proof_receipt.gs — Pure-GS zero-libc Proof-Carrying Diff Receipt contract (Phase 4).
// All functions use <= 6 arguments (SysV / pure-GS zero-libc ABI compliant).
// Validates receipt framing ("PRC1" v1), law/machine/effect codes, strict >95% mutation
// catch threshold (total >= 100), and fail-closed witness & signature tags.

fn prc_magic() -> int = 1347568433; // ASCII "PRC1"
fn prc_version() -> int = 1;
fn prc_header_words() -> int = 8;
fn prc_min_mutations() -> int = 100;
fn prc_min_catch_pct_floor() -> int = 95; // strict: caught * 100 > total * 95

fn prc_ok() -> int = 0;
fn prc_err_bad_magic() -> int = 1;
fn prc_err_bad_version() -> int = 2;
fn prc_err_law_code() -> int = 3;
fn prc_err_machine_code() -> int = 4;
fn prc_err_effect_mask() -> int = 5;
fn prc_err_mutation_pct() -> int = 6;
fn prc_err_witness_tag() -> int = 7;
fn prc_err_sig_tag() -> int = 8;

fn prc_law_code_valid(code:int) -> int =
  (code >= 1 && code <= 999) ? 1 : 0;

fn prc_machine_code_valid(code:int) -> int =
  (code >= 1 && code <= 999) ? 1 : 0;

fn prc_effect_mask_valid(allowed_mask:int, used_mask:int) -> int =
  (allowed_mask >= 0 && used_mask >= 0 && ((used_mask & allowed_mask) == used_mask)) ? 1 : 0;

fn prc_mutation_ok(caught:int, total:int) -> int =
  (total >= prc_min_mutations() && caught >= 0 && caught <= total && (caught * 100 > total * prc_min_catch_pct_floor())) ? 1 : 0;

fn prc_mix_step(acc:int, val:int) -> int =
  ((acc ^ val) * 16777619) & 2147483647;

fn prc_compute_tag(law_code:int, machine_code:int, used_mask:int, caught:int, total:int) -> int =
  let h0 = prc_mix_step(prc_magic(), law_code) in
  let h1 = prc_mix_step(h0, machine_code) in
  let h2 = prc_mix_step(h1, used_mask) in
  let h3 = prc_mix_step(h2, caught) in
  let h4 = prc_mix_step(h3, total) in
  h4 == 0 ? 1 : h4;

fn prc_witness_valid(expected_tag:int, actual_tag:int) -> int =
  (expected_tag != 0 && expected_tag == actual_tag) ? 1 : 0;

fn prc_sig_valid(sig_tag:int, expected_sig:int) -> int =
  (sig_tag != 0 && sig_tag == expected_sig) ? 1 : 0;

fn prc_verify_header(magic:int, ver:int, law_code:int, machine_code:int, allowed_mask:int, used_mask:int) -> int =
  magic != prc_magic() ? prc_err_bad_magic() :
  ver != prc_version() ? prc_err_bad_version() :
  prc_law_code_valid(law_code) == 0 ? prc_err_law_code() :
  prc_machine_code_valid(machine_code) == 0 ? prc_err_machine_code() :
  prc_effect_mask_valid(allowed_mask, used_mask) == 0 ? prc_err_effect_mask() :
  prc_ok();

fn prc_verify_proof(caught:int, total:int, wit_ok:int, sig_ok:int) -> int =
  prc_mutation_ok(caught, total) == 0 ? prc_err_mutation_pct() :
  wit_ok != 1 ? prc_err_witness_tag() :
  sig_ok != 1 ? prc_err_sig_tag() :
  prc_ok();

fn prc_verify_all(hdr_rc:int, proof_rc:int) -> int =
  hdr_rc != prc_ok() ? hdr_rc : proof_rc;
