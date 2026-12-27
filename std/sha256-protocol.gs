// Canonical GS Standard Library: std/sha256-protocol (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/sha256-protocol/sha256_protocol_i32.gs.
import "std/sha256.gs"

/// [sha256-protocol] std sha256p output offset. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sha256p_output_offset() -> int = 768;
/// [sha256-protocol] std sha256p status word. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sha256p_status_word() -> int = 188;
/// [sha256-protocol] std sha256p len word. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sha256p_len_word() -> int = 190;

/// [sha256-protocol] std sha256p key start word. Params: (length). Returns: int (negative/non-zero signals contract error).
fn std_sha256p_key_start_word(length:int) -> int =
  192 + ((std_max(0, length) + 3) / 4);

/// [sha256p] Restored public zero-arg const getter (Wave 3, from dfaee189).
fn std_sha256p_region_words() -> int = 2048;
