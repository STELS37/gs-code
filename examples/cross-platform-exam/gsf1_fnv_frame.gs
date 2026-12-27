// Single-source cross-platform bidirectional framed I/O + linear memory exam.
// Protocol: GSF1 (8-byte header: magic "GSF1" 0x31465347 + u32_le plen <= 504)
//           + payload[plen]
//        -> 64-bit FNV-1a over payload
//        -> GSR1 (16-byte response: magic "GSR1" + u32_le plen + u64_le hash)
//
// Compiles cleanly via scripts/gs-multi-target-router.py -> scripts/gs-target-emit.py
// onto wasm32-mvp (Node.js env.io_read/env.io_write) and aarch64-linux-elf64 (qemu-aarch64).

/// Read unsigned 32-bit little-endian integer from linear memory at addr using 4 mem_read_u8 calls (mem_ro -> int).
fn read_u32_le(addr: int) -> int =
  mem_read_u8(addr) |
  (mem_read_u8(addr + 1) << 8) |
  (mem_read_u8(addr + 2) << 16) |
  (mem_read_u8(addr + 3) << 24);

/// Compute 64-bit FNV-1a hash (offset 0xcbf29ce484222325, prime 0x100000001b3) over n bytes starting at linear memory addr (mem_ro -> int).
fn fnv1a_slice(addr: int, n: int) -> int {
  let mut h: int = 0xcbf29ce484222325;
  let mut i: int = 0;
  while i < n {
    h = (h ^ mem_read_u8(addr + i)) * 0x100000001b3;
    i = i + 1;
  }
  return h;
}

/// Process one GSF1 request frame from stdin (magic 0x31465347 + u32_le plen<=504 + payload) and write 16B GSR1 response (magic + plen + FNV-1a u64_le) to stdout (io_rw -> 0=OK, 3=bad frame, 4=short write).
fn handle_frame() -> int {
  let n: int = io_read_stdin(0, 512);
  if n < 8 {
    return 3;
  }
  let magic: int = read_u32_le(0);
  if magic != 0x31465347 {
    return 3;
  }
  let plen: int = read_u32_le(4);
  if plen < 0 || plen > 504 || n < 8 + plen {
    return 3;
  }
  let h: int = fnv1a_slice(8, plen);
  // Response at offset 1024: "GSR1" + u32_le(plen) + u64_le(h) = 16 bytes
  mem_write_u8(1024, 71);   // 'G'
  mem_write_u8(1025, 83);   // 'S'
  mem_write_u8(1026, 82);   // 'R'
  mem_write_u8(1027, 49);   // '1'
  mem_write_u8(1028, plen & 0xff);
  mem_write_u8(1029, (plen >> 8) & 0xff);
  mem_write_u8(1030, (plen >> 16) & 0xff);
  mem_write_u8(1031, (plen >> 24) & 0xff);
  mem_write_u64(1032, h);
  let wrote: int = io_write_stdout(1024, 16);
  if wrote != 16 {
    return 4;
  }
  return 0;
}

/// Negative-test helper attempting an out-of-bounds io_read_stdin(65530, 16) near the 64KiB linear-memory boundary (io_ro -> host read result).
fn oob_read_stdin_edge() -> int = io_read_stdin(65530, 16);
