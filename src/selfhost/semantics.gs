// Semantic construction and execution rules of the typed expression language.
// Construction: [initial operands, finish expression, use expression origin,
// ...instructions]. 1 reads a child at the rule's binding power, 2 consumes
// the rule delimiter. The completed operand list is one canonical IR node.
// Signature: [minimum input count, allowed first type A/B, step result,
// invocation result, ...step parameter prefix]. 0 means unconstrained or
// declared result, -1 substitutes the seed type; remaining input types
// are captured in order, beginning at the minimum input count.

/// Computes updated state for semantics construct prefix.
fn construct_prefix() -> ints
  ensures ints_len(result) == 4
  ensures result == ints(0,0,0,1)
  = ints(0,0,0,1);

/// Computes updated state for semantics construct infix.
fn construct_infix() -> ints
  ensures ints_len(result) == 4
  ensures result == ints(1,0,0,1)
  = ints(1,0,0,1);

/// Computes updated state for semantics construct conditional.
fn construct_conditional() -> ints
  ensures ints_len(result) == 6
  ensures result == ints(1,1,1,1,2,1)
  = ints(1,1,1,1,2,1);

/// Computes updated state for semantics signature call.
fn signature_call() -> ints
  ensures ints_len(result) == 5
  ensures result == ints(0,0,0,0,0)
  = ints(0,0,0,0,0);

/// Computes updated state for semantics signature map ints.
fn signature_map_ints() -> ints
  ensures ints_len(result) == 7
  ensures result == ints(1,4,4,1,4,1,1)
  = ints(1,4,4,1,4,1,1);

/// Computes updated state for semantics signature iterate.
fn signature_iterate() -> ints
  ensures ints_len(result) == 7
  ensures result == ints(2,1,1,-1,-1,-1,1)
  = ints(2,1,1,-1,-1,-1,1);

/// Computes updated state for semantics signature fold.
fn signature_fold() -> ints
  ensures ints_len(result) == 8
  ensures result == ints(2,3,4,-1,-1,-1,1,1)
  = ints(2,3,4,-1,-1,-1,1,1);

// Source-level reductions lower to the ordinary typed fold.
// [seed type, seed value, projection type, combination].
/// Computes updated state for semantics reduction sum.
fn reduction_sum() -> ints ensures result==ints(1,0,1,1);
/// Computes updated state for semantics reduction count.
fn reduction_count() -> ints ensures result==ints(1,0,2,2);
/// Computes updated state for semantics reduction all.
fn reduction_all() -> ints ensures result==ints(2,1,2,3);
/// Computes updated state for semantics reduction any.
fn reduction_any() -> ints ensures result==ints(2,0,2,4);
/// Computes updated state for semantics reduction filter ints.
fn reduction_filter_ints() -> ints ensures result==ints(4,0,2,5);
/// Computes updated state for semantics reduction find index.
fn reduction_find_index() -> ints ensures result==ints(1,-1,2,6);

/// Computes semantics select if.
fn select_if(guard:bool) -> int
  ensures result == (guard ? 1 : 2)
  = guard ? 1 : 2;

/// Computes semantics select and.
fn select_and(guard:bool) -> int
  ensures result == (guard ? 1 : 0)
  = guard ? 1 : 0;

/// Computes semantics select or.
fn select_or(guard:bool) -> int
  ensures result == (guard ? 0 : 1)
  = guard ? 0 : 1;

/// Computes semantics eval add.
fn eval_add(a:int,b:int) -> int
  ensures result-a == b && result-b == a
  = a+b;

/// Computes semantics eval subtract.
fn eval_sub(a:int,b:int) -> int
  ensures result+b == a
  = a-b;

/// Computes semantics eval multiply.
fn eval_mul(a:int,b:int) -> int
  ensures result == b*a
  = a*b;

/// Computes semantics eval neg.
fn eval_neg(a:int) -> int
  ensures result+a == 0
  = -a;

/// Returns whether semantics eval not.
fn eval_not(a:bool) -> bool
  ensures result != a
  = !a;

/// Returns whether semantics eval lt.
fn eval_lt(a:int,b:int) -> bool
  ensures result == (b>a)
  = a<b;

/// Returns whether semantics eval lte.
fn eval_lte(a:int,b:int) -> bool
  ensures result == !(a>b)
  = a<=b;

/// Returns whether semantics eval gt.
fn eval_gt(a:int,b:int) -> bool
  ensures result == (b<a)
  = a>b;

/// Returns whether semantics eval gte.
fn eval_gte(a:int,b:int) -> bool
  ensures result == !(a<b)
  = a>=b;

/// Returns whether semantics eval compare equal integer.
fn eval_eq_int(a:int,b:int) -> bool
  ensures result == (a == b)
  = a == b;

/// Returns whether semantics eval compare unequal integer.
fn eval_ne_int(a:int,b:int) -> bool
  ensures result == (a != b)
  = a != b;

/// Returns whether semantics eval compare equal boolean.
fn eval_eq_bool(a:bool,b:bool) -> bool
  ensures result == (a == b)
  = a == b;

/// Returns whether semantics eval compare unequal boolean.
fn eval_ne_bool(a:bool,b:bool) -> bool
  ensures result == (a != b)
  = a != b;

/// Returns whether semantics eval compare equal text.
fn eval_eq_text(a:text,b:text) -> bool
  ensures result == (a == b)
  = a == b;

/// Returns whether semantics eval compare unequal text.
fn eval_ne_text(a:text,b:text) -> bool
  ensures result == (a != b)
  = a != b;

/// Returns whether semantics eval compare equal ints.
fn eval_eq_ints(a:ints,b:ints) -> bool
  ensures result == (a == b)
  = a == b;

/// Returns whether semantics eval compare unequal ints.
fn eval_ne_ints(a:ints,b:ints) -> bool
  ensures result == (a != b)
  = a != b;
