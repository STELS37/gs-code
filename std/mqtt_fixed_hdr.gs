// std/mqtt_fixed_hdr.gs — MQTT 3.1.1/5.0 Fixed Header Contract (Pure-GS)
// Validates packet type (1..14), reserved flags on required control packets,
// and remaining length (0..268435455) within available bytes.

fn mqtt_max_rem_len() -> int = 268435455; // 2^28 - 1
fn mqtt_ok() -> int = 0;
fn mqtt_err_type() -> int = -1;
fn mqtt_err_flags() -> int = -2;
fn mqtt_err_len() -> int = -3;

fn mqtt_flags_ok(pkt_type: int, flags: int) -> int =
  pkt_type == 3 ? 1 :
  ((pkt_type == 6 || pkt_type == 8 || pkt_type == 10) ? (flags == 2 ? 1 : 0) :
  (flags == 0 ? 1 : 0));

fn mqtt_validate(b0: int, rem_len: int, avail: int) -> int =
  let ptype = (b0 >> 4) & 15 in
  let flags = b0 & 15 in
  (ptype < 1 || ptype > 14) ? mqtt_err_type() :
  (mqtt_flags_ok(ptype, flags) == 0 ? mqtt_err_flags() :
  ((rem_len < 0 || rem_len > mqtt_max_rem_len() || avail < 2 + rem_len) ? mqtt_err_len() : mqtt_ok()));
