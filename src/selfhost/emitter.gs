// Executable source projection. The GS functions own the emitted syntax.
// Host operands are already rendered expressions and positional identifiers;
// these functions do not interpret source identifiers or execute target code.
// Contracts account for the exact number of emitted UTF-16 code units.

/// Emits a JavaScript 32-bit wrapped addition expression.
fn js_add(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"+"),b),")");

/// Emits a JavaScript 32-bit wrapped subtraction expression.
fn js_sub(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"-"),b),")");

/// Emits a JavaScript Math.imul multiplication expression.
fn js_mul(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"*"),b),")");

/// Emits a JavaScript strict equality expression.
fn js_eq(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a),"==="),b),")");

/// Emits a JavaScript strict inequality expression.
fn js_ne(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a),"!=="),b),")");

/// Emits a JavaScript less-than comparison expression.
fn js_lt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"<"),b),")");

/// Emits a JavaScript less-than-or-equal comparison expression.
fn js_lte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"<="),b),")");

/// Emits a JavaScript greater-than comparison expression.
fn js_gt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),">"),b),")");

/// Emits a JavaScript greater-than-or-equal comparison expression.
fn js_gte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),">="),b),")");

/// Emits a JavaScript logical AND expression.
fn js_and(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"&&"),b),")");

/// Emits a JavaScript logical OR expression.
fn js_or(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"||"),b),")");

/// Emits a Python integer addition expression.
fn py_add(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," + "),b),")");

/// Emits a Python integer subtraction expression.
fn py_sub(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," - "),b),")");

/// Emits a Python integer multiplication expression.
fn py_mul(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," * "),b),")");

/// Emits a Python equality comparison expression.
fn py_eq(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," == "),b),")");

/// Emits a Python inequality comparison expression.
fn py_ne(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," != "),b),")");

/// Emits a Python less-than comparison expression.
fn py_lt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," < "),b),")");

/// Emits a Python less-than-or-equal comparison expression.
fn py_lte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," <= "),b),")");

/// Emits a Python greater-than comparison expression.
fn py_gt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," > "),b),")");

/// Emits a Python greater-than-or-equal comparison expression.
fn py_gte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," >= "),b),")");

/// Emits a Python logical AND expression.
fn py_and(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+7
  = text_concat(text_concat(text_concat(text_concat("(",a)," and "),b),")");

/// Emits a Python logical OR expression.
fn py_or(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," or "),b),")");

/// Emits a JavaScript unary negation expression.
fn js_neg(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = text_concat(text_concat("(-",a),")");

/// Emits a JavaScript logical NOT expression.
fn js_not(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = text_concat(text_concat(text_concat("(","!"),a),")");

/// Emits a Python unary negation expression.
fn py_neg(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = js_neg(a);

/// Emits a Python logical NOT expression.
fn py_not(a:text) -> text
  ensures text_len(result) == text_len(a)+6
  = text_concat(text_concat(text_concat("(","not "),a),")");

/// Emits a JavaScript ternary conditional expression.
fn js_if(a:text,b:text,c:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+text_len(c)+4
  = text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",a),"?"),b),":"),c),")");

/// Emits a Python conditional inline expression.
fn py_if(a:text,b:text,c:text) -> text
  ensures text_len(result) == text_len(b)+text_len(a)+text_len(c)+12
  = text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",b)," if "),a)," else "),c),")");

/// Emits a JavaScript integer array equality expression.
fn js_eq_ints(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+16
  = text_concat(text_concat(text_concat(text_concat("(nativeEqual(",a),","),b),"))");

/// Emits a JavaScript integer array inequality expression.
fn js_ne_ints(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+17
  = text_concat(text_concat(text_concat(text_concat("(!nativeEqual(",a),","),b),"))");

/// Emits a function call expression for name and formatted args.
fn emit_call(name:text,args:text) -> text
  ensures text_len(result) == text_len(name)+text_len(args)+2
  = text_concat(text_concat(text_concat(name,"("),args),")");

/// Emits a JavaScript named slot assignment statement.
fn js_slot(name:text,call:text) -> text
  ensures text_len(result) == text_len(name)+text_len(call)+5
  = text_concat(text_concat(text_concat(text_concat("(",name),"??="),call),")");

/// Emits a JavaScript integer literal from digits text.
fn js_int(digits:text) -> text
  ensures text_len(result) == text_len(digits)+3
  = text_concat(text_concat("(",digits),"n)");

/// Emits a Python signed integer literal from sign and digits.
fn py_int(sign:text,digits:text) -> text
  ensures text_len(result) == text_len(sign)+text_len(digits)+2
  = text_concat(text_concat(sign,"0x"),digits);

/// Emits a JavaScript step function invocation expression.
fn js_step(name:text,args:text) -> text
  ensures text_len(result) == text_len(name)+text_len(args)+11
  = text_concat(text_concat(text_concat(text_concat("(...xs)=>",name),"("),args),")");
