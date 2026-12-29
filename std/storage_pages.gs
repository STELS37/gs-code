// Consolidated pure-GS domain module: std/storage_pages.gs
// Members: std/ordered-page.gs, std/row-page.gs, std/storage-ownership.gs, std/storage-rotate.gs, std/storage-tree.gs, std/storage.gs

// === begin std/ordered-page.gs ===
// Canonical GS Standard Library: std/ordered-page (ABI v1)
// Scalar contract facade matching src/selfhost/ordered-page.gs (no duplicated engine).

/// [storage pages] std ordered page index. Params: (i, start, stride). Returns: int (negative/non-zero signals contract error).
fn std_ordered_page_index(i:int, start:int, stride:int) -> int =
  start + std_max(0, i) * std_max(1, stride);
// === end std/ordered-page.gs ===

// === begin std/row-page.gs ===
// Canonical GS Standard Library: std/row-page (ABI v1)
// Scalar contract facade matching src/selfhost/row-page.gs (no duplicated engine).
import "std/hdr_status.gs"

/// [storage pages] std row page count. Params: (rows). Returns: int (negative/non-zero signals contract error).
fn std_row_page_count(rows:int) -> int =
  let safe = std_max(0, rows) in
  safe == 0 ? 0 : ((safe + 127) / 128);
// === end std/row-page.gs ===

// === begin std/storage-ownership.gs ===
// Canonical GS Standard Library: std/storage-ownership (ABI v1)
// Scalar contract facade matching src/selfhost/storage-ownership.gs (no duplicated engine).

/// [storage pages] std owner can release. Params: (refcount). Returns: int (negative/non-zero signals contract error).
fn std_owner_can_release(refcount:int) -> int =
  refcount > 0 ? 1 : 0;
// === end std/storage-ownership.gs ===

// === begin std/storage-rotate.gs ===
// Canonical GS Standard Library: std/storage-rotate (ABI v1)
// Scalar contract facade matching src/selfhost/storage-rotate.gs (no duplicated engine).

/// [storage pages] std srot next segment. Params: (cur, count). Returns: int (negative/non-zero signals contract error).
fn std_srot_next_segment(cur:int, count:int) -> int =
  count <= 0 ? 0 : ((cur + 1) % count);
// === end std/storage-rotate.gs ===

// === begin std/storage-tree.gs ===
// Canonical GS Standard Library: std/storage-tree (ABI v1)
// Scalar contract facade matching src/selfhost/storage-tree.gs (no duplicated engine).

/// [storage pages] std avl reserved words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_avl_reserved_words() -> int = 66;
/// [storage pages] std avl arena words. Params: (node_count). Returns: int (negative/non-zero signals contract error).
fn std_avl_arena_words(node_count:int) -> int =
  std_avl_reserved_words() + std_max(0, node_count) * 6;
// === end std/storage-tree.gs ===

// === begin std/storage.gs ===
// Canonical GS Standard Library: std/storage (ABI v1)
// Scalar contract facade matching src/selfhost/storage.gs (no duplicated engine).
import "std/binary.gs"

/// [storage pages] std storage disjoint. Params: (a, n, b, m). Returns: int (negative/non-zero signals contract error).
fn std_storage_disjoint(a:int, n:int, b:int, m:int) -> int =
  (n > 0 && m > 0 && (a + n <= b || b + m <= a)) ? 1 : 0;

/// Return 1 iff a nonnegative mathematical interval fits a nonnegative capacity; otherwise 0.
/// Zero-length intervals at the end of capacity are valid. Check capacity and offset before subtraction
/// so invalid signed inputs cannot wrap a negative capacity into an apparent fit.
fn std_storage_fits(offset:int, length:int, capacity:int) -> int =
  (offset >= 0 && length >= 0 && capacity >= 0 && offset <= capacity &&
    length <= capacity - offset) ? 1 : 0;

/// [storage pages] std storage align. Params: (n, remainder, alignment). Returns: int (negative/non-zero signals contract error).
fn std_storage_align(n:int, remainder:int, alignment:int) -> int =
  (alignment > 0 && remainder > 0) ? (n + alignment - remainder) : n;

/// [storage pages] std storage remaining. Params: (length, used). Returns: int (negative/non-zero signals contract error).
fn std_storage_remaining(length:int, used:int) -> int =
  std_max(0, length - used);

/// [storage pages] std storage min object bytes. Params: (payload_bytes). Returns: int (negative/non-zero signals contract error).
fn std_storage_min_object_bytes(payload_bytes:int) -> int =
  std_binary_physical_bytes(payload_bytes);
// === end std/storage.gs ===

/// [storage pages] Restored public zero-arg const getter (Wave 2, from dfaee189).
fn std_srot_header_bytes() -> int = 64;
/// [storage pages] Restored public zero-arg const getter (Wave 2, from dfaee189).
fn std_srot_min_segments() -> int = 2;
/// [storage pages] Restored public zero-arg const getter (Wave 2, from dfaee189).
fn std_avl_node_words() -> int = 6;

/// [ordered page] Restored public zero-arg const getter (Wave 4, from dfaee189).
fn std_ordered_page_default_stride() -> int = 1;

/// Restored Wave 7 (dfaee1897): storage ownership slot error code.
fn std_owner_error_slot() -> int = 3;
/// Restored Wave 7 (dfaee1897): row page header size in words.
fn std_row_page_words() -> int = 4;
