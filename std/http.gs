// Canonical GS Standard Library: std/http (ABI v1 — Mission 4.2)
// Zero-copy HTTP/1.1 framing & RFC 9112 request-smuggling checks built on std/slice.

fn std_http_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn std_http_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 255 && c != 127)) ? 1 : 0;

fn std_http_descriptor_capacity(words:int) -> int =
  words < 32 ? 0 : (words - 32);

fn std_http_max_hdr_bytes() -> int = 16384;
fn std_http_max_body_bytes() -> int = 16777216;

// Finds the byte index right after \r\n\r\n in [base, base+len).
// Returns >0 end offset on OK, 0 if incomplete, or -22 on invalid/oversized/bare-LF smuggling.
effect(mmap)
fn std_http_hdr_end_step(acc:int, i:int, base:int, len:int) -> int =
  acc != 0 ? acc :
  let c0 = bslice_read_u8(base, len, i) in
  (c0 == 10 && (i == 0 || bslice_read_u8(base, len, i - 1) != 13)) ? (0 - 22) :
  (i + 3 < len && c0 == 13 &&
   bslice_read_u8(base, len, i + 1) == 10 &&
   bslice_read_u8(base, len, i + 2) == 13 &&
   bslice_read_u8(base, len, i + 3) == 10) ? (i + 4) : 0;

effect(mmap, net_tcp)
fn std_http_find_hdr_end(base:int, len:int) -> int =
  (base <= 0 || len < 0) ? (0 - 22) :
  let lim = len > std_http_max_hdr_bytes() ? std_http_max_hdr_bytes() : len in
  let r = iterate(std_http_hdr_end_step, lim, 0, base, lim) in
  (r == 0 && len > std_http_max_hdr_bytes()) ? (0 - 22) : r;

// Strict RFC 9112 smuggling & framing check:
//   Rejects CL+TE together (-400), duplicate Content-Length (-400),
//   negative or oversized Content-Length (-413). Returns 0 when valid.
fn std_http_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
  (has_cl != 0 && has_te != 0) ? (0 - 400) :
  (cl_count > 1) ? (0 - 400) :
  (has_cl != 0 && cl_val < 0) ? (0 - 400) :
  (has_cl != 0 && cl_val > max_body) ? (0 - 413) : 0;

// Validates case-insensitive ASCII header name match at [base+off, base+off+nlen).
effect(mmap, net_tcp)
fn std_http_hdr_eq_ci_step(ok:int, i:int, base:int, len:int, off:int, pat:int, plen:int) -> int =
  ok == 0 ? 0 :
  std_http_lower(bslice_read_u8(base, len, off + i)) == bslice_read_u8(pat, plen, i) ? 1 : 0;

effect(mmap)
fn std_http_hdr_eq_ci(base:int, len:int, off:int, pat:int, plen:int) -> int =
  (base <= 0 || pat <= 0 || off < 0 || plen <= 0 || off + plen > len) ? 0 :
  iterate(std_http_hdr_eq_ci_step, plen, 1, base, len, off, pat, plen);
