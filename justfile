fmt:
    lin fmt -w .

check:
    lin fmt --check .
    lin check --deny-warnings .

test:
    lin test --no-cache -v .
    lin test --no-cache --race -v .

golden:
    lin run cmd/headless

wasm:
    lin build src/client --target wasm32-none -o web/site/build/engine.wasm
    node tests/wasm_smoke.mjs

desktop:
    cd cmd/desktop && lin fetch . && lin test --no-cache -v .
