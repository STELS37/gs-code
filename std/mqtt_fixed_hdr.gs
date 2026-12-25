// std/mqtt_fixed_hdr.gs — MQTT v3.1.1/v5 Fixed Header & Flags Contract (Pure-GS)
// Validates packet_type 1..14, reserved flags per MQTT spec, QoS 0..2, remaining_len<=268435455.

fn mqtt_max_rem_len() -> int = 268435455; // (128^4 - 1)
fn mqtt_ok() -> int = 0;
fn mqtt_err_type() -> int = -1;
fn mqtt_err_flags() -> int = -2;
fn mqtt_err_qos() -> int = -3;
fn mqtt_err_len() -> int = -4;

fn mqtt_validate_fixed_hdr(ptype: int, flags: int, rem_len: int) -> int =
  ptype < 1 || ptype > 14 ? mqtt_err_type() :
  (rem_len < 0 || rem_len > mqtt_max_rem_len() ? mqtt_err_len() :
  (ptype == 3 ? (((flags >> 1) & 3) == 3 ? mqtt_err_qos() : mqtt_ok()) :
  ((ptype == 6 || ptype == 8 || ptype == 10) ? (flags == 2 ? mqtt_ok() : mqtt_err_flags()) :
  (flags == 0 ? mqtt_ok() : mqtt_err_flags()))));

fn mqtt_rem_len_bytes(rem_len: int) -> int =
  rem_len < 0 || rem_len > mqtt_max_rem_len() ? mqtt_err_len() :
  (rem_len <= 127 ? 1 : (rem_len <= 16383 ? 2 : (rem_len <= 2097151 ? 3 : 4)));
