// Exact piecewise integer programs. The same graph is compiled for all ISAs.
fn clamp(x:int)->int = x<0?0:x>100?100:x;
fn magnitude(x:int)->int requires x>=-2147483647 && x<=2147483647 = x<0?-x:x;
fn select_signed(x:int)->int = x<0?-17:19;
fn route(x:int,y:int)->int = x<y && x!=0 || y==7?19:3;
fn arithmetic_select(x:int,y:int)->int = (x<y?1:3)+(2*x+1<0?7:11);
fn affine_threshold(x:int)->int = -3*x+8<0?41:19;
fn equality_threshold(x:int)->int = 7*x+21==0?19:3;
fn impossible_equality(x:int)->int = 2*x+1==0?19:3;
fn exact_wide_comparison(x:int)->int = x*18446744073709551616+1<0?17:9;
fn high_threshold(x:int)->int = x<4294967297?13:29;
fn shared_result(x:int,y:int)->int = x<0?x*y+y-x*y:y;
fn unreachable(x:int)->int = x<0?(x<1?x:18446744073709551616):x;
fn bool_equality(x:int,y:int)->int = (x<0)==(y<0)?13:11;
fn guard_value(x:int,y:int)->int = (x<0?1:2)<y?13:11;
