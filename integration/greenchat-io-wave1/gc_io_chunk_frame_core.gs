// Pure-GS zero-libc replacement for gc_io_chunk_frame_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (idx, chunk_size, len, total).
// Encoding: offset * 2 + is_last (bit 0 = is_last, val >> 1 = offset).
// Invalid bounds return -1 (fail-closed).

fn chunk_frame(idx:int, chunk_size:int, len:int, total:int) -> int =
  (idx < 0 || chunk_size <= 0 || len <= 0 || total <= 0 || len > chunk_size) ? -1 :
  (idx * chunk_size >= total ? -1 :
   (len > total - idx * chunk_size ? -1 :
    (idx * chunk_size) * 2 + ((idx * chunk_size + len == total) ? 1 : 0)));
