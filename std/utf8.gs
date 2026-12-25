// Canonical GS Standard Library: std/utf8 (ABI v1)
// Scalar contract facade matching src/selfhost/utf8.gs plus strict RFC 3629
// sequence-length, continuation-byte, overlong, and surrogate rejection primitives.
import std/math

fn std_utf8_header_words() -> int = 6;
fn std_utf8_status_ok() -> int = 1;
fn std_utf8_status_malformed() -> int = 2;
fn std_utf8_status_oom() -> int = 3;

fn std_utf8_valid_scalar(c:int) -> int =
  (c >= 0 && c <= 1114111 && (c < 55296 || c > 57343)) ? 1 : 0;

fn std_utf8_workspace_words(output_items:int) -> int =
  std_utf8_header_words() + std_max(0, output_items);

fn std_utf8_seq_len(lead:int) -> int =
  (lead >= 0 && lead <= 127) ? 1 :
  ((lead >= 194 && lead <= 223) ? 2 :
  ((lead >= 224 && lead <= 239) ? 3 :
  ((lead >= 240 && lead <= 244) ? 4 : 0)));

fn std_utf8_is_cont(b:int) -> int =
  (b >= 128 && b <= 191) ? 1 : 0;

fn std_utf8_not_overlong(seq_len:int, cp:int) -> int =
  (seq_len == 1 && cp >= 0 && cp <= 127) ? 1 :
  ((seq_len == 2 && cp >= 128 && cp <= 2047) ? 1 :
  ((seq_len == 3 && cp >= 2048 && cp <= 65535 && (cp < 55296 || cp > 57343)) ? 1 :
  ((seq_len == 4 && cp >= 65536 && cp <= 1114111) ? 1 : 0)));
