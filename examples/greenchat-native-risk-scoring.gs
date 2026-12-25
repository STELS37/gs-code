// GreenChat P2P Anti-Fraud & Liquidity Risk Scoring Graph (Native GS Tensor)
input features:f32(8,6);
input fraud_weights:f32(6,4);
input fraud_bias:f32(4);
input risk_proj:f32(4,2);
input liquidity_features:f32(8,4);
input liquidity_weights:f32(4,2);
input temperature:f32();

let hidden=relu(add(matmul(features,fraud_weights),fraud_bias));
let fraud_logits=mul(matmul(hidden,risk_proj),temperature);
let liq_logits=matmul(liquidity_features,liquidity_weights);

output fraud_probs=softmax(fraud_logits);
output liquidity_scores=softmax(liq_logits);
output combined_risk=add(fraud_probs,liquidity_scores);
