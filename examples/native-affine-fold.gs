// A data-dependent affine step; the original fold is not commutative.
fn digit(a:int,v:int,i:int,k:int)->int = k*a+v+i;
fn pack(x:ints,k:int)->int = fold(digit,x,3,k);
fn variable(a:int,v:int,i:int,k:int)->int = (v+k)*a+i-v;
fn transform(x:ints,k:int,s:int)->int = fold(variable,x,s,k);
fn scale(a:int,v:int,i:int,k:int)->int = k*a;
fn power(x:ints,k:int,s:int)->int = fold(scale,x,s,k);
