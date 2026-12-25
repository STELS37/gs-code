// Pure-GS spec for dev-js-tests behavioral port
// Covers scripts/dev-js-tests/run-tests.mjs & scripts/dev-js-tests/stdio-fixture.mjs:
//   - recursive test discovery for *.{cjs,mjs,js,cts,mts,ts} (O_NOFOLLOW|O_DIRECTORY)
//   - isolated GS_CODE_EVOLUTION_STORE temp directory lifecycle (mkdir 0700 / rmdir on exit)
//   - explicit --evolution-store / env override preservation
const DEV_TEST_RUNNER_MODES = 3;
const DEV_TEST_EXT_COUNT = 6;
const DEV_TEST_NEG_TESTS = 4;
