#!/usr/bin/env bash
# Reproduce the real editor-host suite without modifying the working tree,
# installing extensions globally, or retaining downloaded editor binaries.
set -euo pipefail
root=$(cd -- "$(dirname -- "$0")/../.." && pwd)
tmp=$(mktemp -d /tmp/gs-editor-host.XXXXXX)
server_pid=
cleanup(){
  if [[ -n "$server_pid" ]]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
mkdir -p "$tmp/project/integration" "$tmp/home" "$tmp/runtime" "$tmp/workspace" "$tmp/user-data" "$tmp/extensions"
chmod 700 "$tmp/runtime"
cp -a --reflink=auto "$root/src" "$root/node_modules" "$root/package.json" "$tmp/project/"
cp -a "$root/integration/vscode" "$tmp/project/integration/"
test_file=test-host.cjs
if [[ -n "${GS_TEST_GGUF:-}" ]]; then
  : "${GS_TEST_LLAMA_SERVER:?Set GS_TEST_LLAMA_SERVER to an existing inference binary}"
  test_file=test-live-model.cjs
  python3 -c 'import json,sys; p=sys.argv[1]; j=json.load(open(p)); j["contributes"]["languageModelChatProviders"]=[{"vendor":"gs-local-test","displayName":"GS isolated model test"}]; json.dump(j,open(p,"w"),indent=2)' "$tmp/project/integration/vscode/package.json"
fi
code="${GS_TEST_CODE:-}"
if [[ -z "$code" ]]; then
  curl -fsSL --retry 1 --max-time 150 https://update.code.visualstudio.com/latest/linux-x64/stable -o "$tmp/code.tar.gz"
  tar -xzf "$tmp/code.tar.gz" -C "$tmp"
  rm "$tmp/code.tar.gz"
  code="$tmp/VSCode-linux-x64/code"
fi
runner=()
if [[ $(id -u) == 0 ]]; then
  chown -R nobody:nogroup "$tmp"
  runner=(runuser -u nobody --)
fi
endpoint=
if [[ -n "${GS_TEST_GGUF:-}" ]]; then
  port=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')
  threads=${GS_TEST_MODEL_THREADS:-2}
  endpoint="http://127.0.0.1:$port"
  echo "GS_HOST local inference on loopback, $threads CPU threads"
  nice -n 10 "$GS_TEST_LLAMA_SERVER" -m "$GS_TEST_GGUF" --host 127.0.0.1 --port "$port" -c 2048 -t "$threads" -tb "$threads" -np 1 -ngl 0 --no-warmup --reasoning off --alias gs-local-test-qwen > "$tmp/model.log" 2>&1 &
  server_pid=$!
  ready=0
  for i in $(seq 1 90); do
    if curl -fsS --max-time 2 "$endpoint/health" >/dev/null 2>&1; then ready=1; break; fi
    kill -0 "$server_pid" 2>/dev/null || break
    sleep 1
  done
  if [[ $ready != 1 ]]; then tail -15 "$tmp/model.log"; exit 1; fi
fi
"${runner[@]}" env HOME="$tmp/home" XDG_RUNTIME_DIR="$tmp/runtime" GS_CODE_EVOLUTION_STORE="$tmp/evolution" GS_TEST_LOCAL_MODEL_ENDPOINT="$endpoint" xvfb-run -a "$code" \
  --disable-gpu --disable-extensions --disable-telemetry --disable-workspace-trust --skip-welcome --skip-release-notes \
  --user-data-dir="$tmp/user-data" --extensions-dir="$tmp/extensions" \
  --extensionDevelopmentPath="$tmp/project/integration/vscode" \
  --extensionTestsPath="$tmp/project/integration/vscode/$test_file" "$tmp/workspace" > "$tmp/host.log" 2>&1 || {
  grep -E 'GS_HOST|GS_LIVE_MODEL|AssertionError|Timed out|test-(host|live-model).cjs|GS Code:' "$tmp/host.log" | tail -25 | cut -c1-800 || true
  if [[ -f "$tmp/model.log" ]]; then tail -8 "$tmp/model.log" | cut -c1-220; fi
  exit 1
}
grep -E 'GS_HOST|GS_LIVE_MODEL|extension tests|tests.*passed' "$tmp/host.log" | cut -c1-1000 || true
