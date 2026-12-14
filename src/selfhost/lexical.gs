// Lexical policy. Codes are UTF-16 units; EOF/invalid are class zero.
// 1 whitespace, 2 identifier start, 3 decimal digit, 4 punctuation, 0 other.
fn lexical_class(c:int) -> int
  ensures result >= 0 && result <= 4
  = (c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
    (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 || c == 8239 ||
    c == 8287 || c == 12288 || c == 65279 ? 1 :
    (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 ? 2 :
    c >= 48 && c <= 57 ? 3 :
    c == 40 || c == 41 || c == 43 || c == 42 || c == 45 || c == 33 ||
    c == 60 || c == 62 || c == 44 || c == 58 || c == 59 || c == 61 ||
    c == 63 ? 4 : 0;

fn lexical_pair(a:int,b:int) -> bool
  ensures result == (((a == 45 || a == 61) && b == 62) ||
    ((a == 61 || a == 33 || a == 60 || a == 62) && b == 61) ||
    (a == 38 && b == 38) || (a == 124 && b == 124))
  = ((a == 45 || a == 61) && b == 62) ||
    ((a == 61 || a == 33 || a == 60 || a == 62) && b == 61) ||
    (a == 38 && b == 38) || (a == 124 && b == 124);
