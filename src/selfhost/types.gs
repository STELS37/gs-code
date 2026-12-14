// Native operator type rules. Integer codes: invalid=0, int=1, bool=2, text=3, ints=4.
// The host parser supplies only typed operands; the rule also handles invalid
// codes so this module has a total, independently specified interface.

fn type_conditional(a:int,b:int,c:int) -> int
  ensures result == (a == 2 && b == c && (b == 1 || b == 2 || b == 3 || b == 4) ? b : 0)
  = a == 2 && b == c && (b == 1 || b == 2 || b == 3 || b == 4) ? b : 0;

fn type_not(a:int) -> int
  ensures result == (a == 2 ? 2 : 0)
  = a == 2 ? 2 : 0;

fn type_neg(a:int) -> int
  ensures result == (a == 1 ? 1 : 0)
  = a == 1 ? 1 : 0;

fn type_logical(a:int,b:int) -> int
  ensures result == (a == 2 && b == 2 ? 2 : 0)
  = a == 2 && b == 2 ? 2 : 0;

fn type_equality(a:int,b:int) -> int
  ensures result == (a == b && (a == 1 || a == 2 || a == 3 || a == 4) ? 2 : 0)
  = a == b && (a == 1 || a == 2 || a == 3 || a == 4) ? 2 : 0;

fn type_arithmetic(a:int,b:int) -> int
  ensures result == (a == 1 && b == 1 ? 1 : 0)
  = a == 1 && b == 1 ? 1 : 0;

fn type_order(a:int,b:int) -> int
  ensures result == (a == 1 && b == 1 ? 2 : 0)
  = a == 1 && b == 1 ? 2 : 0;

fn type_text_len(a:int) -> int
  ensures result == (a == 3 ? 1 : 0)
  = a == 3 ? 1 : 0;

fn type_text_at(a:int,b:int) -> int
  ensures result == (a == 3 && b == 1 ? 1 : 0)
  = a == 3 && b == 1 ? 1 : 0;

fn type_text_slice(a:int,b:int,c:int) -> int
  ensures result == (a == 3 && b == 1 && c == 1 ? 3 : 0)
  = a == 3 && b == 1 && c == 1 ? 3 : 0;

fn type_text_concat(a:int,b:int) -> int
  ensures result == (a == 3 && b == 3 ? 3 : 0)
  = a == 3 && b == 3 ? 3 : 0;

fn type_ints_len(a:int) -> int
  ensures result == (a == 4 ? 1 : 0)
  = a == 4 ? 1 : 0;

fn type_ints_get(a:int,b:int,c:int) -> int
  ensures result == (a == 4 && b == 1 && c == 1 ? 1 : 0)
  = a == 4 && b == 1 && c == 1 ? 1 : 0;

fn type_ints_concat(a:int,b:int) -> int
  ensures result == (a == 4 && b == 4 ? 4 : 0)
  = a == 4 && b == 4 ? 4 : 0;

fn type_ints_set(a:int,b:int,c:int) -> int
  ensures result == (a == 4 && b == 1 && c == 1 ? 4 : 0)
  = a == 4 && b == 1 && c == 1 ? 4 : 0;
