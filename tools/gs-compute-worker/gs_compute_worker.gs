// tools/gs-compute-worker/gs_compute_worker.gs — Stateless Pure-GS Zero-Libc
// GSSR0001 CAS Delta Bundle Verification Runner + GCRA Priority-Lane Admission Gate.
// Wire format (matches tools/gs-symbol-store/gs_symstore_cas.gs):
//   Header (16 B): magic "GSSR0001" + u64 LE rec_count
//   Record: rtype in {79='O', 82='R', 83='S'}, pad[3]=0, u32 id_len, u32 data_len,
//           id[id_len], data[data_len], sha256(data)[32]
//   Trailer (32 B): sha256(header + records)
// Returns:
//   0 = VERIFIED PASS (admitted & structurally valid GSSR0001 delta)
//   1 = REJECTED (throttled / bad magic / truncated / invalid rtype / bad digest)
//   3 = INVALID_INPUT

/// Returns the lower 32-bit GSSR magic word constant.
fn gssr_magic_lo() -> int = 1381192519; // "GSSR" LE u32: 0x52535347
/// Returns the upper 32-bit GSSR version magic word constant.
fn gssr_magic_hi() -> int = 825241648;  // "0001" LE u32: 0x31303030

/// Checks whether compute worker record type code is valid.
fn gssr_rtype_valid(rtype: int) -> int =
  (rtype == 79 || rtype == 82 || rtype == 83) ? 1 : 0;

/// Validates GSSR frame magic words, record count, and total byte length.
fn gssr_hdr_valid(magic_lo: int, magic_hi: int, rec_count: int, total_bytes: int) -> int =
  (magic_lo == gssr_magic_lo() && magic_hi == gssr_magic_hi() &&
   rec_count >= 0 && rec_count <= 65536 && total_bytes >= 48 && total_bytes <= 4194304) ? 1 : 0;

/// Validates record type, zero padding, and payload bounds within body.
fn gssr_rec_bounds_ok(rtype: int, pad_zero: int, id_len: int, data_len: int, offset: int, body_end: int) -> int =
  (gssr_rtype_valid(rtype) == 1 && pad_zero == 0 &&
   id_len >= 1 && id_len <= 256 && data_len >= 0 && data_len <= 1048576 &&
   offset >= 16 && (offset + 12 + id_len + data_len + 32) <= body_end) ? 1 : 0;

/// Evaluates GCRA rate-limit admission for compute worker lane.
fn gcra_admit_worker(lane: int, tat: int, now_ns: int, emission_interval: int, burst_offset: int) -> int =
  (now_ns < 0 || emission_interval <= 0 || burst_offset < 0 || tat < 0) ? 3 :
  (lane == 0 ? 0 :
   (lane == 1 ? (now_ns < (tat - burst_offset) ? 1 : 0) : 3));

/// Checks GSSR record bounds against the packet body end for worker_verify.
fn worker_rec_ok(total_bytes: int, rec_count: int, rtype: int, pad_zero: int, id_len: int, data_len: int) -> int =
  let body_end = total_bytes - 32 in
  (rec_count > 0 && gssr_rec_bounds_ok(rtype, pad_zero, id_len, data_len, 16, body_end) == 0) ? 0 : 1;

/// Verifies pre-admitted GSSR header, packed record check/digest flag, and returns 0 on accept.
fn worker_verify(adm: int, magic_lo: int, magic_hi: int, rec_count: int, total_bytes: int, rec_dig: int) -> int =
  adm != 0 ? adm :
  (gssr_hdr_valid(magic_lo, magic_hi, rec_count, total_bytes) == 0 ? 1 :
   ((rec_dig >> 1) == 0 ? 1 :
    ((rec_dig & 1) == 1 ? 0 : 1)));

// Direct <=6-register-arg zero-libc ABI entrypoints (no selftest wrapper overhead).
// Avoids x86_64-sysv >6-arg and unconstrained signed-diff overflow lowering limits.
/// Evaluates direct GCRA admission using precomputed slack and clock flags.
fn gcra_admit_direct(lane: int, slack_ok: int, clock_ok: int, params_ok: int) -> int =
  (slack_ok < 0 || clock_ok < 0 || params_ok < 0 || lane < 0) ? 3 :
  (clock_ok == 0 || params_ok == 0) ? 3 :
  (lane == 0 ? 0 :
   (lane == 1 ? (slack_ok == 1 ? 0 : 1) : 3));

/// Verifies direct worker admission and record metadata constraints.
fn worker_verify_direct(lane: int, slack_ok: int, magic_ok: int, total_bytes: int, rtype: int, flags: int) -> int =
  let adm = gcra_admit_direct(lane, slack_ok, 1, 1) in
  adm != 0 ? adm :
  ((magic_ok != 1 || total_bytes < 48 || total_bytes > 4194304) ? 1 :
   (((rtype != 79 && rtype != 82 && rtype != 83) || flags != 1) ? 1 : 0));

/// Runs built-in positive and negative compute worker verification tests.
fn worker_selftest() -> int =
  // 1. P0 contract-bump bypass admitted even under saturated bulk TAT
  (worker_verify(gcra_admit_worker(0, 99999, 100, 10, 20), 1381192519, 825241648, 1, 16 + 12 + 64 + 16 + 32 + 32, (worker_rec_ok(16 + 12 + 64 + 16 + 32 + 32, 1, 79, 0, 64, 16) << 1) | (1 & 1)) == 0 &&
   // 2. Bulk lane throttled under saturated TAT
   worker_verify(gcra_admit_worker(1, 99999, 100, 10, 20), 1381192519, 825241648, 1, 16 + 12 + 64 + 16 + 32 + 32, (worker_rec_ok(16 + 12 + 64 + 16 + 32 + 32, 1, 79, 0, 64, 16) << 1) | (1 & 1)) == 1 &&
   // 3. Bulk lane admitted when within burst tolerance
   worker_verify(gcra_admit_worker(1, 120, 100, 10, 20), 1381192519, 825241648, 1, 16 + 12 + 64 + 16 + 32 + 32, (worker_rec_ok(16 + 12 + 64 + 16 + 32 + 32, 1, 82, 0, 64, 16) << 1) | (1 & 1)) == 0 &&
   // 4. Bad GSSR0001 magic fails closed
   worker_verify(gcra_admit_worker(0, 0, 100, 10, 20), 12345, 825241648, 1, 172, (worker_rec_ok(172, 1, 79, 0, 64, 16) << 1) | (1 & 1)) == 1 &&
   // 5. Invalid rtype fails closed
   worker_verify(gcra_admit_worker(0, 0, 100, 10, 20), 1381192519, 825241648, 1, 172, (worker_rec_ok(172, 1, 88, 0, 64, 16) << 1) | (1 & 1)) == 1 &&
   // 6. Non-zero padding fails closed
   worker_verify(gcra_admit_worker(0, 0, 100, 10, 20), 1381192519, 825241648, 1, 172, (worker_rec_ok(172, 1, 83, 1, 64, 16) << 1) | (1 & 1)) == 1 &&
   // 7. Digest mismatch fails closed
   worker_verify(gcra_admit_worker(0, 0, 100, 10, 20), 1381192519, 825241648, 1, 172, (worker_rec_ok(172, 1, 79, 0, 64, 16) << 1) | (0 & 1)) == 1 &&
   // 8. Truncated bundle fails closed
   worker_verify(gcra_admit_worker(0, 0, 100, 10, 20), 1381192519, 825241648, 1, 80, (worker_rec_ok(80, 1, 79, 0, 64, 16) << 1) | (1 & 1)) == 1 &&
   // 9. Unknown priority lane fails closed with INVALID_INPUT(3)
   worker_verify(gcra_admit_worker(9, 0, 100, 10, 20), 1381192519, 825241648, 1, 172, (worker_rec_ok(172, 1, 79, 0, 64, 16) << 1) | (1 & 1)) == 3) ? 0 : 1;

/// CLI entry point executing compute worker self-tests.
effect(pure) fn main() -> int = worker_selftest();
