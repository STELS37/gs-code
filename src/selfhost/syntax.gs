// The canonical expression grammar. Each named function exports a rule:
// [opening UTF-16 unit, second unit or -1, precedence, operand binding].
// Ordered relations additionally carry a chain flag (1). Adjacent relations
// form a lazy conjunction with the intervening typed operand shared.
// For a conditional the second unit is its closing delimiter.
// The canonical IR operation is the suffix of the function name.

/// Returns descriptor tuple for binary logical OR operator (||) and precedence.
fn infix_or() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(124,124,1,2);

/// Returns descriptor tuple for binary logical AND operator (&&) and precedence.
fn infix_and() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(38,38,2,3);

/// Returns descriptor tuple for equality operator (==) and precedence.
fn infix_eq() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(61,61,3,4);

/// Returns descriptor tuple for inequality operator (!=) and precedence.
fn infix_ne() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(33,61,3,4);

/// Returns descriptor tuple for less-than operator (<) and precedence.
fn infix_lt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(60,-1,4,5,1);

/// Returns descriptor tuple for less-than-or-equal operator (<=) and precedence.
fn infix_lte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(60,61,4,5,1);

/// Returns descriptor tuple for greater-than operator (>) and precedence.
fn infix_gt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(62,-1,4,5,1);

/// Returns descriptor tuple for greater-than-or-equal operator (>=) and precedence.
fn infix_gte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(62,61,4,5,1);

/// Returns descriptor tuple for addition operator (+) and precedence.
fn infix_add() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(43,-1,5,6);

/// Returns descriptor tuple for subtraction operator (-) and precedence.
fn infix_sub() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(45,-1,5,6);

/// Returns descriptor tuple for multiplication operator (*) and precedence.
fn infix_mul() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(42,-1,6,7);

/// Returns descriptor tuple for division operator (/) and precedence.
fn infix_div() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(47,-1,6,7);

/// Returns descriptor tuple for remainder operator (%) and precedence.
fn infix_rem() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(37,-1,6,7);

/// Returns descriptor tuple for unary logical NOT operator (!) and precedence.
fn prefix_not() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(33,-1,7,7);

/// Returns descriptor tuple for unary negation operator (-) and precedence.
fn prefix_neg() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(45,-1,7,7);

/// Returns descriptor tuple for ternary conditional operator (?:) markers.
fn conditional_if() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,-1) == 0 && ints_get(result,3,-1) == 0
  = ints(63,58,0,0);
