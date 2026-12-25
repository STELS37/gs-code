// Pure-GS zero-libc port of src/cli.mjs decodeEscape & tokenizeRef ID guards (W66).
// Mirrors lines 10554-10565.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: decode_escape(ch) -> decoded ASCII code (n->10, r->13, t->9, b->8, f->12, v->11, 0->0, default ch)
//   mode=2: is_ref_id_start(c) -> 1 if A-Z, a-z, '_', '$'; else 0
//   mode=3: is_ref_id_part(c) -> 1 if start or 0-9; else 0
//   mode=4: is_known_escape(ch) -> 1 if in {n,r,t,b,f,v,0}; else 0
//   mode=5: ref_id_char_class(c) -> 0 none, 1 start, 2 digit-part
//   mode=6: escape_kind(ch) -> 0 passthrough, 1 whitespace (n/r/t/f/v), 2 control (b/0)

fn decode_escape(ch:int) -> int =
  ch == 110 ? 10 :
  (ch == 114 ? 13 :
  (ch == 116 ? 9 :
  (ch == 98 ? 8 :
  (ch == 102 ? 12 :
  (ch == 118 ? 11 :
  (ch == 48 ? 0 : ch))))));

fn is_known_escape(ch:int) -> int =
  (ch == 110 || ch == 114 || ch == 116 || ch == 98 || ch == 102 || ch == 118 || ch == 48) ? 1 : 0;

fn escape_kind(ch:int) -> int =
  (ch == 110 || ch == 114 || ch == 116 || ch == 102 || ch == 118) ? 1 :
  ((ch == 98 || ch == 48) ? 2 : 0);

fn is_ref_id_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 || c == 36) ? 1 : 0;

fn is_ref_id_part(c:int) -> int =
  (is_ref_id_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;

fn ref_id_char_class(c:int) -> int =
  is_ref_id_start(c) != 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn selftest() -> int =
  decode_escape(110) != 10 ? 1 :
  (decode_escape(114) != 13 ? 2 :
  (decode_escape(116) != 9 ? 3 :
  (decode_escape(98) != 8 ? 4 :
  (decode_escape(102) != 12 ? 5 :
  (decode_escape(118) != 11 ? 6 :
  (decode_escape(48) != 0 ? 7 :
  (decode_escape(120) != 120 ? 8 :
  (is_known_escape(110) != 1 ? 9 :
  (is_known_escape(120) != 0 ? 10 :
  (escape_kind(110) != 1 ? 11 :
  (escape_kind(48) != 2 ? 12 :
  (is_ref_id_start(128) != 0 ? 13 :
  (ref_id_char_class(57) != 2 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? decode_escape(a) :
  (mode == 2 ? is_ref_id_start(a) :
  (mode == 3 ? is_ref_id_part(a) :
  (mode == 4 ? is_known_escape(a) :
  (mode == 5 ? ref_id_char_class(a) :
  (mode == 6 ? escape_kind(a) : -99))))));
