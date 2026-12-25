import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {
  nativeAes256GcmSeal,
  nativeAes256GcmOpen,
  nativeSha256,
  nativeHmacSha256,
  nativeHkdfSha256,
  nativeSha3,
  nativeShake
} from "../src/native-crypto.mjs";

const hex=s=>Buffer.from(s,"hex");
const readGs=name=>readFileSync(new URL("../src/selfhost/"+name,import.meta.url),"utf8");

test("NIST SP 800-38D AES-256-GCM official Test Cases 13-16 and 64-bit length block split",()=>{
  // TC 13: zero key, zero IV, empty PT, empty AAD
  assert.deepEqual(
    nativeAes256GcmSeal(Buffer.alloc(32),Buffer.alloc(12),Buffer.alloc(0),Buffer.alloc(0)),
    {ciphertext:Buffer.alloc(0),tag:hex("530f8afbc74536b9a963b4f1c4cb738b")}
  );
  // TC 14: zero key, zero IV, 16-byte zero PT, empty AAD
  const tc14=nativeAes256GcmSeal(Buffer.alloc(32),Buffer.alloc(12),Buffer.alloc(0),Buffer.alloc(16));
  assert.deepEqual(tc14.ciphertext,hex("cea7403d4d606b6e074ec5d3baf39d18"));
  assert.deepEqual(tc14.tag,hex("d0d1c8a799996bf0265b98b5d48ab919"));
  assert.deepEqual(nativeAes256GcmOpen(Buffer.alloc(32),Buffer.alloc(12),Buffer.alloc(0),tc14.ciphertext,tc14.tag),Buffer.alloc(16));
  // TC 15: 64-byte PT, empty AAD
  const k15=hex("feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308");
  const iv15=hex("cafebabefacedbaddecaf888");
  const p15=hex("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255");
  const c15=hex("522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662898015ad");
  const t15=hex("b094dac5d93471bdec1a502270e3cc6c");
  assert.deepEqual(nativeAes256GcmSeal(k15,iv15,Buffer.alloc(0),p15),{ciphertext:c15,tag:t15});
  assert.deepEqual(nativeAes256GcmOpen(k15,iv15,Buffer.alloc(0),c15,t15),p15);
  // TC 16: 60-byte PT, 20-byte AAD
  const p16=hex("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39");
  const a16=hex("feedfacedeadbeeffeedfacedeadbeefabaddad2");
  const c16=hex("522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662");
  const t16=hex("76fc6ece0f4e1768cddf8853bb2d551b");
  assert.deepEqual(nativeAes256GcmSeal(k15,iv15,a16,p16),{ciphertext:c16,tag:t16});
  assert.deepEqual(nativeAes256GcmOpen(k15,iv15,a16,c16,t16),p16);
  // Reject 1-bit flip in tag, ciphertext, and AAD
  const badTag=Buffer.from(t16);badTag[15]^=1;
  const badCt=Buffer.from(c16);badCt[59]^=1;
  const badAad=Buffer.from(a16);badAad[19]^=1;
  assert.throws(()=>nativeAes256GcmOpen(k15,iv15,a16,c16,badTag),/authentication failed/);
  assert.throws(()=>nativeAes256GcmOpen(k15,iv15,a16,badCt,t16),/authentication failed/);
  assert.throws(()=>nativeAes256GcmOpen(k15,iv15,badAad,c16,t16),/authentication failed/);

  // Verify gcm_length_block splits >= 2^29 byte counts into exact 64-bit bit-lengths (no 32-bit wrap)
  const aesProg=compileNative(readGs("arena-ops.gs")+"\n"+readGs("aes-gcm.gs"));
  const state=Array(104).fill(0);
  // Set H = 0 so GHASH_H(X) = 0, and inspect the staged length block words [84..87].
  // With H = 0, gcm_hash_block writes X into [84..87] after XORing with Y=0.
  const aadBytes=0x20000001; // 2^29 + 1 -> bits = 0x100000008 (hi=1, lo=8)
  const dataBytes=0x40000002; // 2^30 + 2 -> bits = 0x200000010 (hi=2, lo=16)
  const out=runNativeProgram(aesProg,"gcm_length_block",{s:state,aad_bytes:aadBytes,data_bytes:dataBytes});
  assert.equal(out[84],1n);
  assert.equal(out[85],8n);
  assert.equal(out[86],2n);
  assert.equal(out[87],16n);
});

test("FIPS 180-4 SHA-256 official KAT vectors and padding boundaries",()=>{
  assert.deepEqual(nativeSha256(Buffer.alloc(0)),hex("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"));
  assert.deepEqual(nativeSha256(Buffer.from("abc")),hex("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
  assert.deepEqual(
    nativeSha256(Buffer.from("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")),
    hex("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1")
  );
  assert.deepEqual(
    nativeSha256(Buffer.from("abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu")),
    hex("cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1")
  );
});

test("RFC 4231 HMAC-SHA-256 and RFC 5869 HKDF-SHA-256 official vectors",()=>{
  // RFC 4231 Test Case 1 (20-byte key)
  assert.deepEqual(
    nativeHmacSha256(Buffer.alloc(20,0x0b),Buffer.from("Hi There")),
    hex("b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")
  );
  // RFC 4231 Test Case 2 (Jefe)
  assert.deepEqual(
    nativeHmacSha256(Buffer.from("Jefe"),Buffer.from("what do ya want for nothing?")),
    hex("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")
  );
  // RFC 4231 Test Case 6 (131-byte key > 64-byte block size)
  assert.deepEqual(
    nativeHmacSha256(
      Buffer.alloc(131,0xaa),
      Buffer.from("Test Using Larger Than Block-Size Key - Hash Key First")
    ),
    hex("60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54")
  );
  // RFC 4231 Test Case 7 (131-byte key, 152-byte data)
  assert.deepEqual(
    nativeHmacSha256(
      Buffer.alloc(131,0xaa),
      Buffer.from("This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm.")
    ),
    hex("9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2")
  );
  // Empty key, empty data HMAC-SHA-256
  assert.deepEqual(
    nativeHmacSha256(Buffer.alloc(0),Buffer.alloc(0)),
    hex("b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad")
  );
  // RFC 5869 Test Case 1
  assert.deepEqual(
    nativeHkdfSha256(Buffer.alloc(22,0x0b),{
      salt:hex("000102030405060708090a0b0c"),
      info:hex("f0f1f2f3f4f5f6f7f8f9"),
      length:42
    }),
    hex("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865")
  );
  // RFC 5869 Test Case 3 (empty salt, empty info)
  assert.deepEqual(
    nativeHkdfSha256(Buffer.alloc(22,0x0b),{salt:Buffer.alloc(0),info:Buffer.alloc(0),length:42}),
    hex("8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8")
  );
});

test("FIPS 202 SHA-3 and SHAKE official empty-message and abc vectors",()=>{
  assert.deepEqual(nativeSha3(Buffer.alloc(0),224),hex("6b4e03423667dbb73b6e15454f0eb1abd4597f9a1b078e3f5b5a6bc7"));
  assert.deepEqual(nativeSha3(Buffer.alloc(0),256),hex("a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a"));
  assert.deepEqual(nativeSha3(Buffer.alloc(0),384),hex("0c63a75b845e4f7d01107d852e4c2485c51a50aaaa94fc61995e71bbee983a2ac3713831264adb47fb6bd1e058d5f004"));
  assert.deepEqual(nativeSha3(Buffer.alloc(0),512),hex("a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a615b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26"));
  assert.deepEqual(nativeShake(Buffer.alloc(0),32,128),hex("7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26"));
  assert.deepEqual(nativeShake(Buffer.alloc(0),64,256),hex("46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762fd75dc4ddd8c0f200cb05019d67b592f6fc821c49479ab48640292eacb3b7c4be"));
  assert.deepEqual(nativeSha3(Buffer.from("abc"),256),hex("3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532"));
});

test("ML-KEM, ML-DSA and pq-packed boundary arithmetic and constant-time selection",()=>{
  const mlkem=compileNative(readGs("arena-ops.gs")+"\n"+readGs("mlkem-polynomial.gs"));
  assert.equal(runNativeProgram(mlkem,"mlkem_reduce_product",{n:0n}),0n);
  assert.equal(runNativeProgram(mlkem,"mlkem_reduce_product",{n:3328n*3328n}),1n);
  assert.equal(runNativeProgram(mlkem,"mlkem_quotient",{n:3328n*3328n}),3327n);

  const mldsa=compileNative(readGs("arena-ops.gs")+"\n"+readGs("mldsa-polynomial.gs"));
  for(const gamma of [95232n,261888n]){
    assert.equal(runNativeProgram(mldsa,"mldsa_high",{a:0n,gamma}),0n);
    assert.equal(runNativeProgram(mldsa,"mldsa_high",{a:8380416n,gamma}),0n);
    assert.equal(runNativeProgram(mldsa,"mldsa_high",{a:gamma,gamma}),0n);
    assert.equal(runNativeProgram(mldsa,"mldsa_high",{a:gamma+1n,gamma}),1n);
  }
  assert.equal(runNativeProgram(mldsa,"mldsa_mul",{a:8380416n,b:8380416n}),1n);

  const kemProto=compileNative(readGs("arena-ops.gs")+"\n"+readGs("mlkem-protocol.gs")+"\n"+readGs("mlkem-polynomial.gs")+"\n"+readGs("pq-packed.gs")+"\n"+readGs("keccak.gs"));
  // Verify constant-time implicit rejection selector on d=0, 1, 0x80000000, 0xffffffff
  for(const [d,expected] of [[0n,0xaaaa5555n],[1n,0x12345678n],[0x80000000n,0x12345678n],[0xffffffffn,0x12345678n]]){
    const arena=Array(4400).fill(0);
    arena[970]=Number(d);
    arena[1000]=0xaaaa5555;
    arena[1024]=0x12345678;
    const out=runNativeProgram(kemProto,"kem_select_word",{s:arena,i:0n});
    assert.equal(out[4301],expected);
  }

  const pq=compileNative(readGs("arena-ops.gs")+"\n"+readGs("keccak.gs")+"\n"+readGs("pq-packed.gs"));
  for(const rate of [18n,26n,34n,36n,42n]){
    for(const n of [0n,rate-1n,rate,rate+1n,0x7fffffffn,0xffffffffn]){
      assert.equal(runNativeProgram(pq,"pq_rate_quotient",{n,rate}),n/rate);
    }
  }
});

test("curve.gs Bernstein cubic and quadratic identities hold at extreme coordinates",()=>{
  const curve=compileNative(readGs("curve.gs"));
  assert.equal(runNativeProgram(curve,"curve_defect",{a:10n,b:20n,d:40n}),0n);
  assert.equal(runNativeProgram(curve,"curve_mid",{a:1n,b:2n,c:3n,d:4n}),20n);
  assert.equal(runNativeProgram(curve,"curve_quad_mid",{a:100n,b:200n,c:300n}),800n);
  assert.equal(runNativeProgram(curve,"curve_chord_difference",{a:0n,b:1n,c:2n,d:3n,t:2n,u:3n}),0n);
});
