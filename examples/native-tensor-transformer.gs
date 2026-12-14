// A pre-normalized causal attention block; scalar parameters are explicit.
input x:f32(3,4);
input w:f32(4);
input k:f32(5,4);
input v:f32(5,3);
input eps:f32();
input scale:f32();
input offset:f32();
let q=rmsnorm(x,w,eps);
output result=causal_attention(q,k,v,scale,offset);
