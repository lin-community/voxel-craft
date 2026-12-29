# voxel-craft

[English](README.md) | 简体中文

基于 [Lin](https://github.com/linlang-dev/lin)（`>=0.22.0`）构建的原创纯 Lin 3D 体素沙盒 Showcase，核心层零 FFI，串联 9 个官方注册表包，支持无头黄金图回归、浏览器 `wasm32-none` 运行与隔离的原生桌面窗口 / OpenGL 3.3 Core 可选后端。

> 独立 Showcase 仓库，**不**注册至 `linlang-dev/packages`。所有体素纹理均在运行时通过纯代码生成，零第三方版权资产。

## 核心特性

- **多区块程序化地形（`noise`）**：3×3 区块（`48 × 32 × 48` 体素），包含 `Fbm2D` / `Ridged2D` 海拔与山脊、草地/沙滩/岩石/雪峰生物群系、`Perlin3D` 地下洞穴雕刻、海平面半透明水面、橡树/松树、青色晶矿以及中央砖石水晶拱门地标。
- **贪心网格合并（Greedy Meshing）与差分校验**：按面方向与材质做 2D 矩形合并，配合 `repeatWrap` 像素风纹理无缝平铺；单元测试与朴素逐面网格化器逐一比对，校验**可见单位面集合完全一致**（128 位顺序无关指纹），并断言显著降低四边形数量。
- **3D DDA 体素射线拾取（`vecmath.Ray3`）**：Amanatides & Woo 精确网格步进，支持青色线框高亮、左键破坏与右键相邻放置（阻止嵌入玩家 AABB）。
- **玩家 AABB 物理碰撞**：三轴分离碰撞检测、重力、跳跃、着地判定及 8 格快捷栏选块。
- **`gzip` 区块持久化**：RFC 1952 `gzip` 压缩的 `VCHK` v1 二进制编解码，附带魔数/版本/体积/解压上限校验与截断/损坏数据对抗测试。
- **`render3d.SoftRenderer3d` 与视锥剔除**：`BlinnPhong` 方向光阴影、半球填充光、线性雾效、半透明水体与 `vecmath.Frustum3` 区块视锥剔除。
- **`gui` 与 `font` 界面**：遵循 `Lin Cyan Editorial` 暗色配色，左上角状态卡使用内置 Apache-2.0 `hud_subset.ttf`（`RasterWorkspace` + `RasterizeGlyphInto`），底部居中绘制 8 格体素快捷栏。
- **多端架构**：
  - `cmd/headless`：输出 `tests/golden/frame_*.png`、`out/metrics.json` 与 `out/world_hash.txt`。
  - `src/client` + `web/`：`wasm32-none` 浏览器端及 `tests/wasm_smoke.mjs`（校验 Native 与 WASM `WorldHash64` 逐位一致）。
  - `cmd/desktop`：独立依赖 `window` 与 `gfx_ffi`（OpenGL 3.3 Core，无 GL 时打印 `[fallback] OpenGL unavailable, using SoftRenderer3d`），通过 `Window.OpenMock` 在无显示服务器环境下完成单测。

## 常用命令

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

## 性能基线（Performance Baselines）

历史基线，空闲单队列串行实测（`lin bench . --samples 5 --time 200ms`，`Lin 0.21.3`，`aarch64-macos`，`samples=5`，`warmup=50ms`，`time=200ms`），对比初始基线（`render3d@0.1.0`）与 Spec 76 终态（`render3d@0.1.2` + `18×34×18` 填充缓冲 `MesherWorkspace`）：

| 基准项 | 优化前（`render3d@0.1.0`） | 优化后（`render3d@0.1.2`） | 提速比 | +/- | Mean | B/op | allocs/op |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `BenchGreedyMeshing3x3Chunks` | `31.3 ms`（`2.2 MB`, `3816`） | **`4.4 ms`** | **7.11x** | `0.3%` | `4.4 ms` | **`0 B`** | **`0`** |
| `BenchSoftRender640x360Shadowed` | `277.6 ms`（`render3d@0.1.1`: `303.1 ms`） | **`116.3 ms`** | **2.39x**（vs `0.1.0`）/ **2.61x**（vs `0.1.1`） | `0.3%` | `116.3 ms` | **`0 B`** | **`0`** |
| `BenchGzipChunkRoundTrip` | `323.5 us`（`347.1 KB`, `46`） | **`319.7 us`** | **1.01x** | `0.2%` | `319.6 us` | `347.2 KB` | `46` |

## 已知限制（Known Limitations）

- **单线程 CPU 软光栅耗时**：`BenchSoftRender640x360Shadowed`（`116.3 ms`，`0 B / 0 allocs/op`）相对 `render3d@0.1.0`（`277.6 ms`）提速 **2.39x**、相对 `render3d@0.1.1`（`303.1 ms`）提速 **2.61x**，但仍高于 `< 65 ms` 的拉伸目标；桌面端交互帧率建议使用 OpenGL 3.3 Core 后端（`--backend gl`）或后续引入行条带并行光栅化。
- **CI 无头测试环境**：`cmd/desktop` 单元测试基于 `window.Window.OpenMock` 与确定性 Mock GL 分发表，无需 GPU 或显示服务器。
- **默认世界规模**：默认采用 3×3 区块（`48 × 32 × 48` 体素），兼顾软光栅浏览器 WASM 与 CI 验证速度。
- **OpenGL 桌面端呈现**：`cmd/desktop` 已保留 `GlBackendState`、实现区块 `GlMesh` 上传/增量重建与不透明/半透明 GL33 提交（无 GL 自动回退至 `SoftRenderer3d`）。当前 `window@0.1.0` 尚未暴露 `SwapBuffers()` 接口用于交换硬件 GL 后缓冲。
