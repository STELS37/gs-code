// Canonical GS Standard Library: std/service_frame (ABI v1)
// Unified framing/envelope for RPC/HTTP/KV system service calls:
// magic/version validation, service_id & flags mask checks, bounds/truncation,
// deterministic non-zero checksum verification, sequence monotonicity, and
// backpressure propagation.
//
// Error codes (fail-closed, unified with std/service_error.gs):
//   0   = OK
//   601 = invalid frame magic (expected 1196639826 == "GSFR" / 0x47534652)
//   602 = unsupported envelope version (expected 1)
//   603 = invalid service_id (1=RPC, 2=HTTP, 3=KV, 4=IO_CTRL) or forbidden flags
//   604 = payload length out of bounds (0..16777216)
//   605 = checksum mismatch or zero checksum
//   606 = backpressure hard reject (depth >= max_depth or peer_bp != 0)
//   607 = truncated frame (avail_bytes < header_bytes + payload_len)
//   608 = sequence monotonicity / replay violation (prev_seq < 0 or next_seq <= prev_seq)
//   699 = unknown op

// ---- Constants ----
fn sfrm_magic() -> int = 1196639826;
fn sfrm_version() -> int = 1;
fn sfrm_header_bytes() -> int = 32;
fn sfrm_max_payload() -> int = 16777216;
fn sfrm_allowed_flags_mask() -> int = 15;

// ---- Service class predicate ----
fn sfrm_valid_svc(svc_id: int) -> int =
  ((svc_id >= 1) && (svc_id <= 4)) ? 1 : 0;

// ---- Flags validator (bits 0..3 only; fail-closed on negative or unknown bits) ----
fn sfrm_valid_flags(flags: int) -> int =
  ((flags >= 0) && ((flags & sfrm_allowed_flags_mask()) == flags)) ? 1 : 0;

// ---- Envelope header validator ----
fn sfrm_check_envelope(magic: int, version: int, svc_id: int, flags: int) -> int =
  (magic != sfrm_magic()) ? 601 :
  (version != sfrm_version()) ? 602 :
  (sfrm_valid_svc(svc_id) == 0) ? 603 :
  (sfrm_valid_flags(flags) == 0) ? 603 : 0;

// ---- Payload bounds & truncation validator ----
fn sfrm_check_bounds(svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  (sfrm_valid_svc(svc_id) == 0) ? 603 :
  (sfrm_valid_flags(flags) == 0) ? 603 :
  ((payload_len < 0) || (payload_len > sfrm_max_payload())) ? 604 :
  (avail_bytes < (sfrm_header_bytes() + payload_len)) ? 607 : 0;

// ---- Deterministic non-zero 31-bit envelope checksum ----
fn sfrm_checksum(svc_id: int, version: int, seq: int, payload_len: int, flags: int) -> int =
  let h0 = 2166136261 in
  let h1 = ((h0 ^ (svc_id + 17)) * 16777619) & 2147483647 in
  let h2 = ((h1 ^ (version + 31)) * 16777619) & 2147483647 in
  let h3 = ((h2 ^ (seq + 131)) * 16777619) & 2147483647 in
  let h4 = ((h3 ^ (payload_len + 257)) * 16777619) & 2147483647 in
  let h5 = ((h4 ^ (flags + 521)) * 16777619) & 2147483647 in
  (h5 == 0) ? 1 : h5;

// ---- Checksum & sequence monotonicity validator ----
fn sfrm_check_integrity(expected_ck: int, actual_ck: int, prev_seq: int, next_seq: int) -> int =
  ((expected_ck == 0) || (actual_ck == 0) || (expected_ck != actual_ck)) ? 605 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 608 : 0;

// ---- Backpressure propagation validator ----
// Returns: 0 = OK, 1 = SHED_SOFT (>= 80% queue depth), 606 = REJECT_HARD (full or peer_bp != 0)
fn sfrm_check_backpressure(depth: int, max_depth: int, peer_bp: int, flags: int) -> int =
  (sfrm_valid_flags(flags) == 0) ? 603 :
  ((max_depth <= 0) || (depth < 0)) ? 606 :
  ((peer_bp != 0) || (depth >= max_depth) || ((flags & 4) != 0)) ? 606 :
  ((depth * 10) >= (max_depth * 8)) ? 1 : 0;

// ---- Combined envelope + bounds validator (<=6 args) ----
fn sfrm_check_full_header(magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  let e = sfrm_check_envelope(magic, version, svc_id, flags) in
  (e != 0) ? e : sfrm_check_bounds(svc_id, payload_len, avail_bytes, flags);

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn sfrm_selftest(seed: int) -> int =
  let z = seed & 0 in
  let m = sfrm_magic() in
  let ck = sfrm_checksum(1, 1, 10, 64, 0) in
  let e1 = (sfrm_check_envelope(m, 1, 1, z) == 0 && sfrm_check_envelope(123, 1, 1, 0) == 601 && sfrm_check_envelope(m, 2, 1, 0) == 602 && sfrm_check_envelope(m, 1, 9, 0) == 603 && sfrm_check_envelope(m, 1, 1, 16) == 603) ? 0 : 1 in
  let e2 = (sfrm_check_bounds(2, 64, 96, 0) == 0 && sfrm_check_bounds(2, 64, 95, 0) == 607 && sfrm_check_bounds(2, -1, 96, 0) == 604) ? 0 : 2 in
  let e3 = (ck > 0 && sfrm_check_integrity(ck, ck, 9, 10) == 0 && sfrm_check_integrity(ck, ck + 1, 9, 10) == 605 && sfrm_check_integrity(0, 0, 9, 10) == 605 && sfrm_check_integrity(ck, ck, 10, 10) == 608) ? 0 : 4 in
  let e4 = (sfrm_check_backpressure(10, 100, 0, 0) == 0 && sfrm_check_backpressure(80, 100, 0, 0) == 1 && sfrm_check_backpressure(100, 100, 0, 0) == 606 && sfrm_check_backpressure(10, 100, 1, 0) == 606 && sfrm_check_backpressure(10, 100, 0, 4) == 606) ? 0 : 8 in
  let e5 = (sfrm_check_full_header(m, 1, 3, 16, 48, 2) == 0 && sfrm_check_full_header(m, 1, 3, 16, 47, 2) == 607) ? 0 : 16 in
  e1 | e2 | e3 | e4 | e5;

fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 1) ? sfrm_check_envelope(a, b, c, d) :
  (op == 2) ? sfrm_check_bounds(a, b, c, d) :
  (op == 3) ? sfrm_checksum(a, b, c, d, e) :
  (op == 4) ? sfrm_check_integrity(a, b, c, d) :
  (op == 5) ? sfrm_check_backpressure(a, b, c, d) :
  (op == 6) ? sfrm_check_full_header(sfrm_magic(), a, b, c, d, e) :
  (op == 7) ? sfrm_selftest(a) : 699;
