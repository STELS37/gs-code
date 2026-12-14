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

// The lexer is a finite-state transducer. The generated rules decide all
// token boundaries; a host only executes transitions and decodes JSON text.
// Symbol extensions: 5 dot, 6 quote, 7 escape, 8 slash, 9 LF, 10 EOF.
// The inverse of the singleton symbol classes also permits a generic
// bulk scan when a transducer row stops on precisely one code unit.
fn lexical_singleton(k:int) -> int
  ensures result >= -1 && result <= 92
  = k == 5 ? 46 : k == 6 ? 34 : k == 7 ? 92 :
    k == 8 ? 47 : k == 9 ? 10 : -1;

fn lexical_symbol(c:int) -> int
  ensures result >= 0 && result <= 10
  = c < 0 ? 10 : c == lexical_singleton(5) ? 5 :
    c == lexical_singleton(6) ? 6 : c == lexical_singleton(7) ? 7 :
    c == lexical_singleton(8) ? 8 : c == lexical_singleton(9) ? 9 :
    lexical_class(c);

// Modes: 0 invalid, 1 whitespace, 2 identifier, 3 integer, 4 comment,
// 5 quoted text, 6 single punctuation, 7 double punctuation.
// Mode 8 defers the decision to the next code unit. All other modes
// are independent of lookahead; hosts can dispatch them directly.
fn lexical_prefix(a:int) -> int
  ensures result >= 0 && result <= 8
  = lexical_symbol(a) == 1 || lexical_symbol(a) == 9 ? 1 :
    lexical_symbol(a) == 6 ? 5 : lexical_symbol(a) == 2 ? 2 :
    lexical_symbol(a) == 3 ? 3 :
    lexical_symbol(a) == 8 || lexical_pair(a,62) || lexical_pair(a,61) ||
    lexical_pair(a,38) || lexical_pair(a,124) ? 8 :
    lexical_symbol(a) == 4 ? 6 : 0;

fn lexical_start(a:int,b:int) -> int
  ensures result >= 0 && result <= 7
  = lexical_prefix(a) == 8 ?
    (lexical_symbol(a) == 8 && lexical_symbol(b) == 8 ? 4 : lexical_pair(a,b) ? 7 :
      lexical_symbol(a) == 4 ? 6 : 0) : lexical_prefix(a);

fn lexical_width(mode:int) -> int
  ensures result == (mode == 4 || mode == 7 ? 2 : 1)
  = mode == 4 || mode == 7 ? 2 : 1;

// Output actions: ignore, emit raw, decode quoted JSON.
fn lexical_output(mode:int) -> int
  ensures result == (mode == 1 || mode == 4 ? 0 : mode == 5 ? 2 : 1)
  = mode == 1 || mode == 4 ? 0 : mode == 5 ? 2 : 1;

// Span actions: 0 stop without consumption, 1 consume, 2 consume two,
// 3 consume and close, 4 consult the next symbol, 5 unterminated string.
fn lexical_span(mode:int,k:int) -> int
  ensures result >= 0 && result <= 5
  = mode == 1 ? (k == 1 || k == 9 ? 1 : 0) :
    mode == 2 ? (k == 2 || k == 3 ? 1 : k == 5 ? 4 : 0) :
    mode == 3 ? (k == 3 ? 1 : 0) :
    mode == 4 ? (k == 9 || k == 10 ? 0 : 1) :
    mode == 5 ? (k == 10 ? 5 : k == 6 ? 3 : k == 7 ? 2 : 1) : 0;

fn lexical_follow(k:int) -> int
  ensures result == (k == 2 ? 2 : 0)
  = k == 2 ? 2 : 0;
