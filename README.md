# voxel-craft

English | [简体中文](README.zh-CN.md)

Original 3D voxel sandbox built in pure [Lin](https://github.com/linlang-dev/lin) (`>=0.22.0`), uniting 9 registry packages in a zero-FFI core with deterministic golden PNGs, a `wasm32-none` browser target, and an isolated OpenGL 3.3 Core / native window desktop host.

> Standalone showcase repository — **not** registered in `linlang-dev/packages`. Zero third-party game IP or copyrighted textures; all block textures are procedurally generated at runtime.

## Features

- **Multi-chunk procedural terrain (`noise`)**: 3×3 chunks (`48 × 32 × 48` voxels) with `Fbm2D` + `Ridged2D` elevation, biome selection (grass, sand, stone, snow peaks), `Perlin3D` cave carving, sea-level translucent water, oak/pine trees, cyan crystal ore veins, and a starter brick/crystal landmark arch.
- **Greedy Meshing with differential proof**: 2D rectangle merging per face axis/direction/material with seamless `repeatWrap` pixel-art UVs, verified in unit tests against a reference naive per-face mesher for **identical visible unit-face sets** (order-independent 128-bit fingerprint) and large quad reduction.
- **3D DDA voxel raycast (`vecmath.Ray3`)**: Exact Amanatides & Woo grid traversal with wireframe block highlight, left-click break, and right-click adjacent place (guarded against overlapping the player AABB).
- **Player AABB physics**: Axis-separated collision sweep against the voxel grid, gravity, jump, ground detection, and 8-slot hotbar.
- **`gzip` chunk persistence**: RFC 1952 `gzip`-compressed `VCHK` v1 binary codec with strict header/volume/limit validation and adversarial truncation tests.
- **`render3d.SoftRenderer3d` + frustum culling**: `BlinnPhong` directional shadows, hemisphere fill, linear atmospheric fog, translucent water pass, and `vecmath.Frustum3` chunk visibility culling.
- **`gui` & `font` HUD**: Compact `Lin Cyan Editorial` dark-palette telemetry card using the embedded Apache-2.0 `hud_subset.ttf` rasterized via `RasterWorkspace` + `RasterizeGlyphInto`, plus an 8-slot colored voxel hotbar.
- **Multi-target delivery**:
  - `cmd/headless`: Deterministic golden PNG generator (`tests/golden/frame_*.png`), `out/metrics.json`, and `out/world_hash.txt`.
  - `src/client` + `web/`: `wasm32-none` browser target with `tests/wasm_smoke.mjs` verifying bit-exact Native vs WASM `WorldHash64`.
  - `cmd/desktop`: Isolated native shell depending on `window` and `gfx_ffi` (OpenGL 3.3 Core with graceful `[fallback] OpenGL unavailable, using SoftRenderer3d`), verified headlessly via `Window.OpenMock`.

## Commands

```bash
lin fetch .
lin fmt --check .
lin check --deny-warnings .
lin test --no-cache -v .
lin test --no-cache --race -v .
(cd cmd/headless && lin run . -- --verify-golden --out ../../out --golden-dir ../../tests/golden)
(cd cmd/desktop && lin fetch . && lin check --deny-warnings . && lin test --no-cache -v .)
lin build src/client --target wasm32-none -o web/site/build/engine.wasm
node tests/wasm_smoke.mjs
```

## Performance Baselines

Historical baseline from idle single-queue serial runs (`lin bench . --samples 5 --time 200ms`) on `Lin 0.21.3` (`aarch64-macos`, `samples=5`, `warmup=50ms`, `time=200ms`), comparing initial baseline (`render3d@0.1.0`) vs Spec 76 final (`render3d@0.1.2` + `18×34×18` padded `MesherWorkspace`):

| Benchmark | Before (`render3d@0.1.0`) | After (`render3d@0.1.2`) | Speedup | +/- | Mean | B/op | allocs/op |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `BenchGreedyMeshing3x3Chunks` | `31.3 ms` (`2.2 MB`, `3816`) | **`4.4 ms`** | **7.11x** | `0.3%` | `4.4 ms` | **`0 B`** | **`0`** |
| `BenchSoftRender640x360Shadowed` | `277.6 ms` (`render3d@0.1.1`: `303.1 ms`) | **`116.3 ms`** | **2.39x** (vs `0.1.0`) / **2.61x** (vs `0.1.1`) | `0.3%` | `116.3 ms` | **`0 B`** | **`0`** |
| `BenchGzipChunkRoundTrip` | `323.5 us` (`347.1 KB`, `46`) | **`319.7 us`** | **1.01x** | `0.2%` | `319.6 us` | `347.2 KB` | `46` |

## Known Limitations

- **Single-threaded CPU soft-rasterization**: `BenchSoftRender640x360Shadowed` (`116.3 ms`, `0 B / 0 allocs/op`) achieves **2.39x** speedup vs `render3d@0.1.0` (`277.6 ms`) and **2.61x** vs `render3d@0.1.1` (`303.1 ms`), but trails the `< 65 ms` stretch target on single-threaded CPU; for interactive desktop frame rates use the OpenGL 3.3 Core backend (`--backend gl`) or future row-strip parallel rasterization.
- **CI headless mode**: `cmd/desktop` tests execute against `window.Window.OpenMock` and a deterministic Mock GL dispatch table without requiring a GPU or display server.
- **World size**: Fixed 3×3 chunk region (`48 × 32 × 48` voxels) by default for fast software rasterization in browser WASM and headless CI.
- **OpenGL desktop presentation**: `cmd/desktop` retains `GlBackendState`, uploads chunk `GlMesh` buffers with incremental rebuilds, and submits opaque/transparent GL33 draw passes (gracefully falling back to `SoftRenderer3d` when GL is unavailable). `window@0.1.0` does not yet expose `SwapBuffers()` for presenting a hardware GL backbuffer.
