import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createNativeReactionPolicy } from "../integration/greenchat/native-reaction-policy.mjs";
import { createNativeTotp } from "../integration/greenchat/native-totp.mjs";
import { createNativeBotScopes, BOT_SCOPES, FULL_SCOPE_MASK } from "../integration/greenchat/native-bot-scopes.mjs";
import { createNativeGeoRegion } from "../integration/greenchat/native-geo-region.mjs";
import { createNativeDiagRedact } from "../integration/greenchat/native-diag-redact.mjs";
import { createNativeCryptoStream } from "../integration/greenchat/native-crypto-stream.mjs";
import { createNativeImageSize } from "../integration/greenchat/native-imagesize.mjs";
import { createNativePow } from "../integration/greenchat/native-pow.mjs";
import { createNativeExactAmount } from "../integration/greenchat/native-exact-amount.mjs";
import { createNativeSolvencyMerkleSum } from "../integration/greenchat/native-solvency-merkle-sum.mjs";
import { createNativeNetGuard } from "../integration/greenchat/native-netguard.mjs";
import { createNativeFeePolicy } from "../integration/greenchat/native-fee-policy.mjs";
import { createNativeGusdRisk } from "../integration/greenchat/native-gusd-risk.mjs";
import { createNativeDeviceLabel } from "../integration/greenchat/native-device-label.mjs";
import { buildNativeGreenchatHttpService } from "../integration/greenchat/native-greenchat-http-service.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HAS_GREENCHAT = fs.existsSync("/srv/projects/green_chat/server/src/core/totp.ts");

test("GreenChat Slice #1: reaction-policy standalone seccomp ELFs", () => {
  const api = createNativeReactionPolicy();
  try {
    assert.equal(api.normalizeReactionEmoji("  👍  "), "👍");
    assert.throws(() => api.normalizeReactionEmoji(""), /emoji required/);
    assert.equal(api.reactionUsersPageInt("42", 10, 1, 100), 42);
    assert.equal(api.reactionPolicyAllows('{"disabled":true}', "👍"), false);
    assert.equal(api.reactionPolicyAllows('{"allowed":["👍","❤️"]}', "👍"), true);
    assert.equal(api.reactionPolicyAllows('{"allowed":["👍","❤️"]}', "🔥"), false);
    assert.equal(api.reactionPolicyAllows("{malformed", "🔥"), true);
  } finally {
    api.close();
  }
});

test("GreenChat Slice #2: TOTP/HOTP/Base32/HMAC-SHA1 + batched native execution", () => {
  const api = createNativeTotp();
  try {
    const rfcKey = Buffer.from("12345678901234567890", "ascii");
    const rfcSecret = api.base32Encode(rfcKey);
    assert.equal(rfcSecret, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    assert.equal(api.hotp(rfcKey, 0), "755224");
    assert.equal(api.hotp(rfcKey, 9), "520489");
    assert.equal(api.totpCode(rfcSecret, 59), "287082");
    assert.equal(api.verifyTotpStep(rfcSecret, "287082", 1, 59), 1);
    assert.equal(api.verifyTotpStep(rfcSecret, "000000", 1, 59), null);

    // Batched native execution matches single-call RFC 4226 / 6238 outputs
    const batchHotp = api.hotpBatch(rfcKey, 0, 10);
    assert.deepEqual(batchHotp, [
      "755224", "287082", "359152", "969429", "338314",
      "254676", "287922", "162583", "399871", "520489",
    ]);
    const batchTotp = api.totpCodeBatch(rfcSecret, 0, 10);
    assert.deepEqual(batchTotp, batchHotp);
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #3: bot_scopes fail-closed JSON capability policy", () => {
  const api = createNativeBotScopes();
  try {
    assert.deepEqual(api.botScopesFromSettings(null), [...BOT_SCOPES]);
    assert.equal(api.botScopeMaskFromSettings("{}"), FULL_SCOPE_MASK);
    assert.deepEqual(api.botScopesFromSettings(""), []);
    assert.deepEqual(api.botScopesFromSettings('{"bot_platform":null}'), []);
    assert.deepEqual(api.botScopesFromSettings('{"bot_platform":{"scopes":["updates","bad"]}}'), []);
    assert.deepEqual(
      api.botScopesFromSettings('{"bot_\\u0070latform":{"scopes":["miniapps","updates","updates"]}}'),
      ["updates", "miniapps"],
    );
    assert.equal(
      api.hasBotScopesFromSettings('{"bot_platform":{"scopes":["updates","messages"]}}', ["updates", "messages"]),
      true,
    );
    assert.equal(
      api.hasBotScopesFromSettings('{"bot_platform":{"scopes":["updates"]}}', ["updates", "payments"]),
      false,
    );
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #4: geo_region pure GS IPv4/IPv6 CIDR parser & batched lookup", () => {
  const api = createNativeGeoRegion();
  try {
    const table = api.parseGeoCidrs(
      "ru:5.16.0.0/12;2a02:6b8::/32;64:ff9b::192.0.2.0/120,de:46.225.216.0/21;fe80::/10",
    );
    assert.equal(table.length, 5);
    assert.deepEqual(
      api.regionForIpsBatch(
        [
          "5.16.0.1",
          "::ffff:5.31.255.254%eth0",
          "2a02:6b8::1",
          "64:ff9b::192.0.2.42",
          "46.225.220.5",
          "fe80::1%en0",
          "8.8.8.8",
          "not-an-ip",
        ],
        table,
      ),
      ["ru", "ru", "ru", "ru", "de", "de", null, null],
    );
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #5: diag_redact deterministic ReDoS-free PII/secret redactor", () => {
  const api = createNativeDiagRedact();
  try {
    assert.equal(api.sanitizeDiagnosticText("  a\u0000\tb\r\nc  "), "a b c");
    assert.equal(
      api.redactDiagnosticText(
        "User alice@test.org hit https://api.greenchat.cc/v1?k=secret from +1 (650) 555-0199 token ABCDEFGHIJKLMNOPQRSTUVWXYZ0123",
        300,
      ),
      "User e***@*** hit <url> from ####### token <blob>",
    );
    assert.equal(api.redactDiagnosticText("Order 123456 vs 1234567", 300), "Order 123456 vs #######");
    assert.equal(api.redactDiagnosticText("Hello world", 5), "Hello");
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #6: streaming SHA-256 & normalizeBackupCode via compileNativeLinuxStream", async () => {
  const api = createNativeCryptoStream({ inputBytes: 4096, isolate: true });
  try {
    assert.equal(
      api.sha256hex("abc"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    const payload = "GreenChat-Streaming-Partition-Invariance-Test-".repeat(120);
    const whole = api.sha256hex(payload);
    const by1 = await api.sha256hexChunked(payload, 1);
    const by7 = await api.sha256hexChunked(payload, 7);
    const by63 = await api.sha256hexChunked(payload, 63);
    assert.equal(by1.hex, whole);
    assert.equal(by7.hex, whole);
    assert.equal(by63.hex, whole);

    const b1 = api.hashNormalizedBackupCode("  A1B2C - 3D4E5 \n ");
    const b2 = await api.hashNormalizedBackupCodeChunked("a1b2c3d4e5", 3);
    assert.equal(b1.hex, b2.hex);
    assert.equal(b1.bytesProcessed, 10);
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #7: imagesize PNG/WebP binary header parser (single + batched)", () => {
  const api = createNativeImageSize({ isolate: true });
  try {
    const png = Buffer.alloc(24);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
    png.writeUInt32BE(13, 8);
    png.write("IHDR", 12, "ascii");
    png.writeUInt32BE(1920, 16);
    png.writeUInt32BE(1080, 20);
    const d = api.imageDims(png);
    assert.equal(d.width, 1920);
    assert.equal(d.height, 1080);
    assert.equal(api.imageDims(Buffer.from("not-an-image")), null);
    const batch = api.imageDimsBatch([png, Buffer.from("bad")]);
    assert.equal(batch[0].width, 1920);
    assert.equal(batch[0].height, 1080);
    assert.equal(batch[1], null);
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #8: SHA-256 PoW single/batched verifier + native seccomp-BPF solver", () => {
  const api = createNativePow({ isolate: true });
  try {
    const salt = "0123456789abcdef";
    const solved = api.solveNative(salt, 12, 100000);
    assert.ok(solved && solved.found, "Expected native PoW solver to find a 12-bit solution");
    assert.ok(solved.leadingZeroBits >= 12);
    assert.equal(api.verifyOne(salt, solved.nonce, 12).valid, true);
    assert.equal(api.verifyOne("INVALID_SALT", solved.nonce, 12).valid, false);
    const batch = api.verifyBatch([
      { salt, nonce: solved.nonce, bits: 12 },
      { salt, nonce: solved.nonce, bits: 32 },
    ]);
    assert.deepEqual(batch.map((r) => r.valid), [true, false]);
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #9: exact_amount arbitrary-precision financial decimal arithmetic", () => {
  const api = createNativeExactAmount({ isolate: true });
  try {
    assert.equal(api.parseExactUnits("12345"), "12345");
    assert.throws(() => api.parseExactUnits("00012345"));
    assert.equal(api.parseAssetDecimal("123.45", 9), "123450000000");
    assert.equal(api.formatAssetDecimal("123450000000", 9), "123.45");
    assert.equal(api.rescaleAssetUnitsExact("1000000000", 9, 2), "100");
    assert.equal(api.assertSqliteInt64("9223372036854775807"), "9223372036854775807");
    assert.throws(() => api.assertSqliteInt64("9223372036854775808"));
    assert.equal(
      api.assetNotionalNano("12345678901234567890", 9, "98765432109876543210"),
      "1219326311370217952237463801111",
    );
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #10: solvency_merkle_sum fail-closed cryptographic verifier", () => {
  const api = createNativeSolvencyMerkleSum({ isolate: true });
  try {
    const empty = api.emptySolvencyLiabilityCommitment({
      snapshot_id: "snap-test-1",
      asset_id: "USD",
      ledger_audit_head: "0".repeat(64),
    });
    assert.equal(empty.liability_root.length, 64);
    assert.equal(empty.commitment_hash.length, 64);
    assert.equal(empty.total_liabilities_nano, "0");
    const bad = api.verifySolvencyLiabilityProof({
      version: 1,
      snapshot_id: "snap-test-1",
      asset_id: "USD",
      ledger_audit_head: "0".repeat(64),
      liability_root: empty.liability_root,
      commitment_hash: empty.commitment_hash,
      total_liabilities_nano: "0",
      leaf_count: 1,
      leaf_index: 0,
      leaf_commitment: "a".repeat(64),
      amount_nano: "100",
      path: [],
    });
    assert.equal(bad.ok, false);
  } finally {
    api.dispose();
  }
});

test("GreenChat Slice #11: netguard SSRF IPv4/IPv6 guard (single + batched)", () => {
  const api = createNativeNetGuard();
  try {
    assert.equal(api.isForbiddenIp("127.0.0.1"), true);
    assert.equal(api.isForbiddenIp("169.254.169.254"), true);
    assert.equal(api.isForbiddenIp("::ffff:10.0.0.1"), true);
    assert.equal(api.isForbiddenIp("8.8.8.8"), false);
    assert.equal(api.isForbiddenIp("2001:4860:4860::8888%eth0"), false);
    assert.equal(api.isForbiddenIp("1:2:3:4:5:6:7:8:9"), true);
    assert.deepEqual(
      api.isForbiddenIpBatch(["10.0.0.1", "1.1.1.1", "fe80::1", "2606:4700:4700::1111"]),
      [true, false, true, false],
    );
  } finally {
    api.dispose?.();
    api.close?.();
  }
});

test("GreenChat Slice #12: fee_policy exact 96-bit financial splits & conservation", () => {
  const api = createNativeFeePolicy();
  try {
    assert.equal(api.feeAssetClass("gcoin"), "gcoin");
    assert.equal(api.feeAssetClass("gfiat"), "stable");
    assert.equal(api.feeAssetClass("demo"), "demo");
    assert.deepEqual(api.splitFee("gcoin", 1500000n), { toFees: 1250000n, toRevenue: 250000n });
    assert.deepEqual(api.splitFee("stable", 1000000n), { toFees: 800000n, toRevenue: 200000n });
    const wd = api.splitWithdrawalFee("gcoin", 1500000000n, 5000);
    assert.equal(wd.networkCoverage + wd.toFees + wd.toRevenue + wd.toBuybackFund, 1500000000n);
  } finally {
    api.dispose?.();
    api.close?.();
  }
});

test("GreenChat Slice #13: gusd_risk fail-closed reserve & oracle halt guard", () => {
  const api = createNativeGusdRisk();
  try {
    const ok = api.evaluateRisk({
      circulationGusd: 1000000000000n,
      stableReserve: 1050000000000n,
      stableAvailable: 1050000000000n,
      primary: { price: 1000000000n, fetchedAt: 1700000000 },
      backup: { price: 1000500000n, fetchedAt: 1700000000 },
      now: 1700000010,
      staleSec: 300,
      maxDepegBp: 100,
      maxDivergenceBp: 75,
    });
    assert.equal(ok.healthy, true);
    assert.equal(ok.reason, "ok");

    const depeg = api.evaluateRisk({
      circulationGusd: 1000000000000n,
      stableReserve: 1050000000000n,
      stableAvailable: 1050000000000n,
      primary: { price: 980000000n, fetchedAt: 1700000000 },
      backup: { price: 980000000n, fetchedAt: 1700000000 },
      now: 1700000010,
      staleSec: 300,
      maxDepegBp: 100,
      maxDivergenceBp: 75,
    });
    assert.equal(depeg.healthy, false);
    assert.equal(depeg.reason, "stable_depeg");
  } finally {
    api.dispose?.();
    api.close?.();
  }
});

test("GreenChat Slice #14: deviceLabel Unicode sanitizer & surrogate-safe truncation", () => {
  const api = createNativeDeviceLabel();
  try {
    assert.equal(api.deviceLabel(""), "Unknown device");
    assert.equal(api.deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1"), "Safari on iOS");
    assert.equal(api.deviceLabel("GreenChat/2.1 (Darwin; arm64)"), "Green Chat on macOS");
    assert.equal(api.deviceLabel("A".repeat(63) + "\ud83d\ude80" + "tail"), "A".repeat(63));
  } finally {
    api.close();
  }
});

test("GreenChat Slice #15: zero-libc native Linux HTTP/1.1 guard microservice ELF", () => {
  const svc = buildNativeGreenchatHttpService({ transport: "stdio" });
  try {
    assert.equal(svc.verified.verification.header, "independently-decoded");
    assert.equal(svc.verified.verification.body, "canonical-reproduction");
    assert.equal(svc.verified.runtime.libc, false);
    assert.equal(svc.verified.runtime.node, false);
    const req = Buffer.from(
      "POST /v1/netguard HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 15\r\nConnection: close\r\n\r\n169.254.169.254",
      "ascii",
    );
    const out = execFileSync(svc.elfPath, [], { input: req, env: { PATH: "" } }).toString("utf8");
    assert.ok(out.startsWith("HTTP/1.1 200 "));
    assert.ok(out.endsWith('{"forbidden":true}'));
  } finally {
    svc.close();
  }
});

test("GreenChat differential verifier scripts pass against committed oracle", { skip: !HAS_GREENCHAT }, () => {
  for (const script of [
    "integration/greenchat/verify-bot-scopes.mjs",
    "integration/greenchat/verify-geo-region.mjs",
    "integration/greenchat/verify-diag-redact.mjs",
    "integration/greenchat/verify-crypto-stream.mjs",
    "integration/greenchat/verify-imagesize.mjs",
    "integration/greenchat/verify-pow.mjs",
    "integration/greenchat/verify-exact-amount.mjs",
    "integration/greenchat/verify-solvency-merkle-sum.mjs",
    "integration/greenchat/verify-netguard.mjs",
    "integration/greenchat/verify-fee-policy.mjs",
    "integration/greenchat/verify-gusd-risk.mjs",
    "integration/greenchat/verify-device-label.mjs",
    "integration/greenchat/verify-greenchat-http-service.mjs",
    "integration/greenchat/verify-chain-destination.mjs",
    "integration/greenchat/verify-qr-login-link.mjs",
    "integration/greenchat/verify-yield-eligibility.mjs",
    "integration/greenchat/verify-evm-fee-components.mjs",
    "integration/greenchat/verify-offgrid-keys.mjs",
    "integration/greenchat/verify-conference-auth.mjs",
    "integration/greenchat/verify-notify-render.mjs",
    "integration/greenchat/verify-social-content.mjs",
    "integration/greenchat/verify-economic-policy.mjs",
    "integration/greenchat/verify-util-text.mjs",
    "integration/greenchat/verify-greenchat-guard-hub.mjs",
  ]) {
    const out = execFileSync("node", [path.join(ROOT, script)], {
      cwd: ROOT,
      encoding: "utf8",
      timeout: 60000,
    });
    const parsed = JSON.parse(out);
    assert.ok(
      parsed.ok === true ||
        (parsed.proof?.status === "proven" && parsed.elf?.status === "reproduced") ||
        (parsed.proofs && parsed.elf?.status === "reproduced") ||
        (parsed.proofs && parsed.verifyStatus === "reproduced") ||
        (parsed.tcpChecks >= 5 && parsed.stdioChecks >= 16),
      `${script} did not report passing proof + reproduction`,
    );
  }
});
