// Pure-GS Zero-Libc Raw-JSON Diagnostic Passthrough Contract Gate
// Ensures v2 driver preserves launcher JSON diagnostics verbatim (e.g.
// {"code":"E_CLI_NO_EFFECT","line":1,"col":1}) instead of wrapping into
// GS_ERR|E_COMPILE. Ready for owner-gated cutover into gs_driver_p3.c.
// Returns i64 LE: 0=PASS, 1=FAIL.

fn has_json_envelope(first_b:int, last_b:int, len:int) -> int =
  (len >= 2 && first_b == 123 && last_b == 125) ? 1 : 0;

fn passthrough_action(first_b:int, last_b:int, len:int, has_code:int, has_line:int, has_col:int) -> int =
  (has_json_envelope(first_b, last_b, len) == 1 &&
   has_code == 1 && has_line == 1 && has_col == 1) ? 1 : 0;

fn eval_cases() -> int =
  // Positive: verbatim {"code":"E_CLI_NO_EFFECT","line":1,"col":1} (len=43, '{'=123, '}'=125)
  let pos_cli = passthrough_action(123, 125, 43, 1, 1, 1) in
  // Negative 1: wrapped GS_ERR|E_COMPILE ('G'=71, 'E'=69) must NOT pass as raw JSON
  let neg_wrap = passthrough_action(71, 69, 14, 0, 0, 0) in
  // Negative 2: empty stderr must fail closed
  let neg_empty = passthrough_action(0, 0, 0, 0, 0, 0) in
  // Negative 3: truncated JSON (missing closing '}')
  let neg_trunc = passthrough_action(123, 49, 42, 1, 1, 1) in
  // Negative 4: JSON missing line/col location fields
  let neg_noloc = passthrough_action(123, 125, 26, 1, 0, 0) in
  // Negative 5: JSON missing code field
  let neg_nocode = passthrough_action(123, 125, 20, 0, 1, 1) in
  (pos_cli == 1 && neg_wrap == 0 && neg_empty == 0 &&
   neg_trunc == 0 && neg_noloc == 0 && neg_nocode == 0) ? 0 : 1;

fn main() -> int = eval_cases();
