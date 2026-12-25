// Node smoke test verifying wasm32-none determinism matches native WorldHash64
// and that Greedy Meshing + SoftRenderer3d produce valid RGBA8888 output.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const wasmPath = path.join(root, "web/site/build/engine.wasm");
const nativeHashPath = path.join(root, "out/world_hash.txt");

const wasmBytes = fs.readFileSync(wasmPath);
const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;

assert.equal(ex.Init(), 1, "WASM Init() must return 1");

const gq = ex.GreedyQuadCount();
const nq = ex.NaiveQuadCount();
console.log(`wasm32-none quads: greedy=${gq}, naive=${nq}, savings=${((1 - gq / nq) * 100).toFixed(1)}%`);
assert.ok(gq > 0 && nq > gq, "Greedy meshing must emit strictly fewer quads than naive meshing");

const hi = (ex.WorldHashHi() >>> 0).toString(16).padStart(8, "0");
const lo = (ex.WorldHashLo() >>> 0).toString(16).padStart(8, "0");
const wasmHash = `0x${hi}${lo}`;
console.log(`wasm32-none base WorldHash64 = ${wasmHash}`);

if (fs.existsSync(nativeHashPath)) {
  const nativeHash = fs.readFileSync(nativeHashPath, "utf8").trim();
  console.log(`native      base WorldHash64 = ${nativeHash}`);
  assert.equal(wasmHash, nativeHash, "WASM and Native base WorldHash64 must match bit-for-bit");
  console.log("PASS: WASM === Native bit-exact WorldHash64 match!");
}

ex.Render();
const w = ex.Width();
const h = ex.Height();
const ptr = ex.RgbaPtr();
const rgba = new Uint8Array(ex.memory.buffer, ptr, w * h * 4);
let nonBg = 0;
for (let i = 0; i < rgba.length; i += 4) {
  if (rgba[i] !== 0 || rgba[i + 1] !== 0 || rgba[i + 2] !== 0) nonBg++;
}
assert.ok(nonBg > w * h * 0.5, `Expected >50% non-black pixels, got ${nonBg}/${w * h}`);
console.log(`PASS: WASM Render() produced ${nonBg}/${w * h} non-black pixels.`);
