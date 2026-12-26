// std/tls_record.gs — Pure-GS zero-libc TLS 1.3 record framing, epoch/seq nonce guard & alert mapping.
// Reuses std/tls13_record_framing & std/tls_record_hdr (zero duplication, RFC 8446).

import std/hdr_status;
import std/tls13_record_framing;
import std/tls_record_hdr;

// TLS record geometry & RFC 8446 nonce sequence ceiling (2^48 - 1 safety margin before KeyUpdate)
fn std_tls_rec_hdr_bytes() -> int = 5;
fn std_tls_rec_max_seq() -> int = 281474976710655;

// TLS 1.3 key epochs
fn std_tls_epoch_initial() -> int = 0;
fn std_tls_epoch_early() -> int = 1;
fn std_tls_epoch_handshake() -> int = 2;
fn std_tls_epoch_app() -> int = 3;

fn std_tls_epoch_valid(epoch:int) -> int =
  (epoch >= 0 && epoch <= 3) ? 1 : 0;

// Monotonic epoch progression (no downgrade allowed).
fn std_tls_epoch_transition_ok(from_ep:int, to_ep:int) -> int =
  (std_tls_epoch_valid(from_ep) == 0 || std_tls_epoch_valid(to_ep) == 0) ? 0 :
  from_ep == 0 ? ((to_ep == 1 || to_ep == 2) ? 1 : 0) :
  from_ep == 1 ? (to_ep == 2 ? 1 : 0) :
  from_ep == 2 ? (to_ep == 3 ? 1 : 0) : 0;

// Nonce sequence overflow guard (RFC 8446 §5.3).
fn std_tls_seq_can_advance(seq:int) -> int =
  (seq >= 0 && seq < std_tls_rec_max_seq()) ? 1 : 0;

fn std_tls_seq_next(seq:int) -> int =
  std_tls_seq_can_advance(seq) == 1 ? (seq + 1) : (0 - 1);

// Map RFC 8446 alert (level, description) to typed class:
// 0=CLOSE_OK, 1=WARN, 2=FATAL_MAC, 3=FATAL_OVERFLOW, 4=FATAL_CERT, 5=FATAL_HANDSHAKE, 6=FATAL_DECODE, -1=UNKNOWN.
fn std_tls_alert_class(level:int, desc:int) -> int =
  desc == 0 ? 0 :
  (level != 1 && level != 2) ? (0 - 1) :
  desc == 20 ? 2 :
  desc == 22 ? 3 :
  (desc == 42 || desc == 45) ? 4 :
  (desc == 40 || desc == 70 || desc == 109 || desc == 120) ? 5 :
  (desc == 10 || desc == 47 || desc == 50) ? 6 :
  level == 1 ? 1 : (0 - 1);

// Single fail-closed TLS 1.3 record + epoch/sequence guard composing existing validators.
fn std_tls_frame_check(ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int) -> int =
  std_tls_epoch_valid(epoch) == 0 ? gs_hdr_err4() :
  std_tls_seq_can_advance(seq) == 0 ? gs_hdr_err4() :
  let r1 = tls13rf_validate_record(ctype, legacy_ver, rec_len) in
  r1 != gs_hdr_ok() ? r1 :
  tls_record_validate(ctype, legacy_ver, rec_len, avail);
