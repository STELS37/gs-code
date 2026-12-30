// Pure-GS minimal replacement/fix contract for the fenced system wrapper binary
// trailing-byte EOF check (zero live edits to fenced <root>/local/bin/gs-code).
// Enforces exact frame length: got == expected && eof_probe_rc == 0.
// Exit codes: 0=ALLOW, 52=REJECT (empty/truncated/trailing/oversized/negative).

/// [fenced wrapper eof fix spec] fw eof guard entry. Params: (expected, got, probe_rc). Returns: int (negative/non-zero signals contract error).
fn fw_eof_guard_entry(expected:int, got:int, probe_rc:int) -> int requires expected >= -1000 && expected <= 100000 && got >= -1000 && got <= 100000 && probe_rc >= -100 && probe_rc <= 100 =
  (expected <= 0) ? 52 :
  (got <= 0) ? 52 :
  (got != expected) ? 52 :
  (probe_rc != 0) ? 52 : 0;
