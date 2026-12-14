// One attention graph. Scale is an explicit scalar input (e.g. 1/sqrt(8)).
input q:f32(4,8);
input k:f32(4,8);
input v:f32(4,8);
input scale:f32();
let logits=mul(matmul(q,transpose(k)),scale);
output attention=matmul(softmax(logits),v);
output weights=softmax(logits);
