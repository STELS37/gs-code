// The canonical expression grammar. Each named function exports a rule:
// [opening UTF-16 unit, second unit or -1, precedence, operand binding].
// Ordered relations additionally carry a chain flag (1). Adjacent relations
// form a lazy conjunction with the intervening typed operand shared.
// For a conditional the second unit is its closing delimiter.
// The canonical IR operation is the suffix of the function name.
// Native consumers use *_field(index):int; -2 denotes an absent field.
// The legacy tuple functions below reconstruct the same canonical rule.

/// Native scalar view of the infix_or tuple; -2 means no such field.
fn infix_or_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(124,124,1,2),field,-2);

/// Returns descriptor tuple for binary logical OR operator (||) and precedence.
fn infix_or() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_or_field(0), infix_or_field(1), infix_or_field(2), infix_or_field(3));

/// Native scalar view of the infix_and tuple; -2 means no such field.
fn infix_and_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(38,38,2,3),field,-2);

/// Returns descriptor tuple for binary logical AND operator (&&) and precedence.
fn infix_and() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_and_field(0), infix_and_field(1), infix_and_field(2), infix_and_field(3));

/// Native scalar view of the infix_eq tuple; -2 means no such field.
fn infix_eq_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(61,61,3,4),field,-2);

/// Returns descriptor tuple for equality operator (==) and precedence.
fn infix_eq() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_eq_field(0), infix_eq_field(1), infix_eq_field(2), infix_eq_field(3));

/// Native scalar view of the infix_ne tuple; -2 means no such field.
fn infix_ne_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(33,61,3,4),field,-2);

/// Returns descriptor tuple for inequality operator (!=) and precedence.
fn infix_ne() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_ne_field(0), infix_ne_field(1), infix_ne_field(2), infix_ne_field(3));

/// Native scalar view of the infix_lt tuple; -2 means no such field.
fn infix_lt_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(60,-1,4,5,1),field,-2);

/// Returns descriptor tuple for less-than operator (<) and precedence.
fn infix_lt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_lt_field(0), infix_lt_field(1), infix_lt_field(2), infix_lt_field(3), infix_lt_field(4));

/// Native scalar view of the infix_lte tuple; -2 means no such field.
fn infix_lte_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(60,61,4,5,1),field,-2);

/// Returns descriptor tuple for less-than-or-equal operator (<=) and precedence.
fn infix_lte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_lte_field(0), infix_lte_field(1), infix_lte_field(2), infix_lte_field(3), infix_lte_field(4));

/// Native scalar view of the infix_gt tuple; -2 means no such field.
fn infix_gt_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(62,-1,4,5,1),field,-2);

/// Returns descriptor tuple for greater-than operator (>) and precedence.
fn infix_gt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_gt_field(0), infix_gt_field(1), infix_gt_field(2), infix_gt_field(3), infix_gt_field(4));

/// Native scalar view of the infix_gte tuple; -2 means no such field.
fn infix_gte_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(62,61,4,5,1),field,-2);

/// Returns descriptor tuple for greater-than-or-equal operator (>=) and precedence.
fn infix_gte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_gte_field(0), infix_gte_field(1), infix_gte_field(2), infix_gte_field(3), infix_gte_field(4));

/// Native scalar view of the infix_add tuple; -2 means no such field.
fn infix_add_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(43,-1,5,6),field,-2);

/// Returns descriptor tuple for addition operator (+) and precedence.
fn infix_add() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_add_field(0), infix_add_field(1), infix_add_field(2), infix_add_field(3));

/// Native scalar view of the infix_sub tuple; -2 means no such field.
fn infix_sub_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(45,-1,5,6),field,-2);

/// Returns descriptor tuple for subtraction operator (-) and precedence.
fn infix_sub() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_sub_field(0), infix_sub_field(1), infix_sub_field(2), infix_sub_field(3));

/// Native scalar view of the infix_mul tuple; -2 means no such field.
fn infix_mul_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(42,-1,6,7),field,-2);

/// Returns descriptor tuple for multiplication operator (*) and precedence.
fn infix_mul() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_mul_field(0), infix_mul_field(1), infix_mul_field(2), infix_mul_field(3));
/// Native scalar view of the infix_div tuple; -2 means no such field.
fn infix_div_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(47,-1,6,7),field,-2);

/// Returns descriptor tuple for division operator (/) and precedence.
fn infix_div() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_div_field(0), infix_div_field(1), infix_div_field(2), infix_div_field(3));

/// Native scalar view of the infix_rem tuple; -2 means no such field.
fn infix_rem_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(37,-1,6,7),field,-2);

/// Returns descriptor tuple for remainder operator (%) and precedence.
fn infix_rem() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_rem_field(0), infix_rem_field(1), infix_rem_field(2), infix_rem_field(3));

/// Native scalar view of the prefix_not tuple; -2 means no such field.
fn prefix_not_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(33,-1,7,7),field,-2);

/// Returns descriptor tuple for unary logical NOT operator (!) and precedence.
fn prefix_not() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(prefix_not_field(0), prefix_not_field(1), prefix_not_field(2), prefix_not_field(3));

/// Native scalar view of the prefix_neg tuple; -2 means no such field.
fn prefix_neg_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(45,-1,7,7),field,-2);

/// Returns descriptor tuple for unary negation operator (-) and precedence.
fn prefix_neg() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(prefix_neg_field(0), prefix_neg_field(1), prefix_neg_field(2), prefix_neg_field(3));

/// Native scalar view of the conditional_if tuple; -2 means no such field.
fn conditional_if_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(63,58,0,0),field,-2);

/// Returns descriptor tuple for ternary conditional operator (?:) markers.
fn conditional_if() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,-1) == 0 && ints_get(result,3,-1) == 0
  = ints(conditional_if_field(0), conditional_if_field(1), conditional_if_field(2), conditional_if_field(3));
