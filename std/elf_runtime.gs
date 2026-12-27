// Consolidated domain module: std/elf_runtime.gs
// Members: std/elf-http.gs, std/elf-stream.gs, std/elf-websocket.gs, std/elf.gs

// === begin std/elf-http.gs ===
// Canonical GS Standard Library: std/elf-http (ABI v1)
// Scalar contract facade matching src/selfhost/elf-http.gs (no duplicated engine).

/// [elf runtime] std elf http default port. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_elf_http_default_port() -> int = 8080;
/// [elf runtime] std elf http max header bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_elf_http_max_header_bytes() -> int = 8192;

/// [elf runtime] std elf http frame bytes. Params: (body_bytes). Returns: int (negative/non-zero signals contract error).
fn std_elf_http_frame_bytes(body_bytes:int) -> int =
  120 + (body_bytes > 0 ? body_bytes : 0);
// === end std/elf-http.gs ===

// === begin std/elf-stream.gs ===
// Canonical GS Standard Library: std/elf-stream (ABI v1)
// Scalar contract facade matching src/selfhost/elf-stream.gs (no duplicated engine).

/// [elf runtime] std elf stream buffer bytes. Params: (chunks). Returns: int (negative/non-zero signals contract error).
fn std_elf_stream_buffer_bytes(chunks:int) -> int =
  std_max(1, chunks) * 4096;
// === end std/elf-stream.gs ===

// === begin std/elf-websocket.gs ===
// Canonical GS Standard Library: std/elf-websocket (ABI v1)
// Scalar contract facade matching src/selfhost/elf-websocket.gs (no duplicated engine).

/// [elf runtime] std elf ws magic len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_elf_ws_magic_len() -> int = 36;
/// [elf runtime] std elf ws header bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_elf_ws_header_bytes() -> int = 14;

/// [elf runtime] std elf ws frame bytes. Params: (payload_bytes). Returns: int (negative/non-zero signals contract error).
fn std_elf_ws_frame_bytes(payload_bytes:int) -> int =
  std_elf_ws_header_bytes() + std_max(0, payload_bytes);
// === end std/elf-websocket.gs ===

// === begin std/elf.gs ===
// Canonical GS Standard Library: std/elf (ABI v1)
// Scalar contract facade matching src/selfhost/elf.gs (no duplicated engine).
import "std/binary.gs"

/// [elf runtime] std elf64 phdr bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_elf64_phdr_bytes() -> int = 56;
/// [elf runtime] std elf64 total size. Params: (code_bytes). Returns: int (negative/non-zero signals contract error).
fn std_elf64_total_size(code_bytes:int) -> int =
  120 + std_max(0, code_bytes);
// === end std/elf.gs ===


/// Restored Wave 6 (dfaee1897): ELF stream maximum connection count.
fn std_elf_stream_max_conn() -> int = 256;

/// Restored Wave 8 PQC-safe std helper `std_elf64_ehdr_bytes`.
fn std_elf64_ehdr_bytes() -> int = 64;
/// Restored Wave 8 PQC-safe std helper `std_elf64_header_total_bytes`.
fn std_elf64_header_total_bytes() -> int = 120;
/// Restored Wave 8 PQC-safe std helper `std_elf_stream_chunk_bytes`.
fn std_elf_stream_chunk_bytes() -> int = 4096;
