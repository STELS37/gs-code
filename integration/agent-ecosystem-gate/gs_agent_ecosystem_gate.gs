// Pure-GS spec for agent-ecosystem onboarding gate
// Mirrors test/agent-ecosystem.test.mjs: "independent clients onboard from an unrelated working directory and share a verified native revision"
// Behavioral contract:
//   rev 0: empty store (functionCount=0)
//   rev 1: quote(km,rate) = km*rate   (requires km>=0 && rate>=0, ensures result>=0)
//   rev 2: quote(km,rate) = km*rate+500 (goal: quote == before.result+500)
const ECOSYSTEM_GATE_REV_MAX = 2;
const ECOSYSTEM_GATE_OFFSET_R2 = 500;
const ECOSYSTEM_GATE_NEG_TESTS = 6;
const ECOSYSTEM_GATE_PARITY_CASES = 8;
