// Pure-GS zero-libc replacement for gc_io2_attachment_mime_allow_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (ext_id, sz, max_b) where ext_id 1..9 = png,jpg,jpeg,webp,pdf,mp4,ogg,txt,zip.
// Returns: -1 = bad_input (max_b <= 0 || sz < 0),
//           0 = ALLOW, 1 = DENY_EXT, 2 = DENY_EMPTY, 3 = DENY_SIZE.

fn attachment_mime_allow(ext_id:int, sz:int, max_b:int) -> int =
  (max_b <= 0 || sz < 0) ? -1 :
  ((ext_id < 1 || ext_id > 9) ? 1 :
   (sz == 0 ? 2 :
    (sz > max_b ? 3 : 0)));
