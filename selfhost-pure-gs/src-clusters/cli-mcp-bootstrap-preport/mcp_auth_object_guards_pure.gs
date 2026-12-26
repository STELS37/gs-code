// Pure-GS zero-libc port of src/mcp-stdio.mjs authenticated binary object & profile guards (W96).
// Mirrors lines 3549-3659. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn read_exact_step(n_read:int) -> int =
  n_read == 0 ? 101 : 0;

fn decode_record_guard(rec_len:int, open_ok:int) -> int =
  rec_len == 0 ? 201 : (open_ok == 0 ? 202 : 0);

fn read_header_guard(physical:int, header_bytes:int, magic_ok:int, block_ok:int, reserved_zero:int, mac_ok:int, hash_eq:int) -> int =
  physical < header_bytes ? 301 :
  ((magic_ok == 0 || block_ok == 0 || reserved_zero == 0) ? 302 :
  (mac_ok == 0 ? 303 :
  (hash_eq == 0 ? 304 : 0)));

fn write_all_step(bytes_written:int) -> int =
  bytes_written == 0 ? 401 : 0;

fn configure_key_guard(has_key:int, is_u8:int, byte_len:int) -> int =
  has_key == 0 ? 0 : ((is_u8 != 0 && byte_len == 32) ? 0 : 501);

fn profile_stat_guard(is_file:int, size:int) -> int =
  (is_file == 0 || size > 4096) ? 601 : 0;

fn profile_match_guard(has_current:int, has_master:int, has_legacy_hex:int, schema_eq:int, enc_eq:int, key_id_eq:int) -> int =
  (has_current == 0 && has_master != 0 && has_legacy_hex != 0) ? 701 :
  ((has_current != 0 && (schema_eq == 0 || enc_eq == 0 || key_id_eq == 0)) ? 702 : 0);

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? read_exact_step(a0) :
  (op == 2 ? decode_record_guard(a0, a1) :
  (op == 3 ? read_header_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 4 ? write_all_step(a0) :
  (op == 5 ? configure_key_guard(a0, a1, a2) :
  (op == 6 ? profile_stat_guard(a0, a1) :
  (op == 7 ? profile_match_guard(a0, a1, a2, a3, a4, a5) : 999))))));
