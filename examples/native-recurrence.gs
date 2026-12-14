// Counted iteration is an exact integer fold over indices 0 .. max(n,0)-1.
fn odd_step(a:int,i:int)->int=a+2*i+1;
fn linear_step(a:int,i:int,c:int)->int=a+c*i;
fn square_step(a:int,i:int)->int=a+i*i;
fn cube_step(a:int,i:int)->int=a+i*i*i;
fn pair_step(a:int,i:int)->int=a+i*(i-1);
fn square(n:int)->int requires n>=0 && n<=65535 ensures result==n*n = iterate(odd_step,n,0);
fn triangle(n:int)->int requires n>=-100 && n<=32768 = iterate(linear_step,n,0,1);
fn negative(n:int)->int requires n>=0 && n<=32768 = iterate(linear_step,n,0,-1);
fn double_triangle(n:int)->int requires n>=0 && n<=32768 ensures result==n*(n-1) = iterate(linear_step,n,0,2);
fn squares(n:int)->int requires n>=0 && n<=1000 = iterate(square_step,n,0);
fn cubes(n:int)->int requires n>=0 && n<=200 = iterate(cube_step,n,0);
fn pairs(n:int)->int requires n>=0 && n<=1000 = iterate(pair_step,n,0);
fn nested(n:int)->int requires n>=0 && n<=1000 = iterate(square_step,n,iterate(linear_step,n,0,1));
fn captured(n:int,c:int,s:int)->int requires n>=-10 && n<=1000 && c>=-8 && c<=8 && s>=-100 && s<=100 = iterate(linear_step,n,s,c);
fn huge_triangle(n:int)->int requires n>=0 && n<=1000000000 = iterate(linear_step,n,0,1);
