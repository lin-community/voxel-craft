(() => {
  const root = document.documentElement;
  const isZh = root.dataset.defaultLang === "zh" || root.lang.toLowerCase().startsWith("zh");

  // 1. Theme toggle persisted in localStorage['lin-doc-theme']
  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem("lin-doc-theme", next);
      } catch {}
    });
  }

  // 2. Mobile nav menu toggle
  const menuBtn = document.getElementById("menuBtn");
  const mainNav = document.getElementById("mainNav");
  if (menuBtn && mainNav) {
    menuBtn.addEventListener("click", () => {
      const open = mainNav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  // 3. Copy-to-clipboard buttons
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent || "";
      const done = () => {
        const span = btn.querySelector("span");
        if (!span) return;
        const orig = span.textContent;
        span.textContent = isZh ? "已复制" : "Copied";
        setTimeout(() => { span.textContent = orig; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {});
      }
    });
  });

  // 4. Interactive Voxel Chunk & Greedy Mesh Budget Explorer (Showcase Domain Proof Block)
  const gridBtns = document.querySelectorAll("[data-vc-grid]");
  const heightBtns = document.querySelectorAll("[data-vc-height]");
  const targetBtns = document.querySelectorAll("[data-vc-target]");
  const optGreedy = document.getElementById("vcGreedy");
  const optFrustum = document.getElementById("vcFrustum");
  const optGzip = document.getElementById("vcGzip");

  const outBasis = document.getElementById("vcBasis");
  const outChunks = document.getElementById("vcChunks");
  const outVoxels = document.getElementById("vcVoxels");
  const outQuads = document.getElementById("vcQuads");
  const outTris = document.getElementById("vcTris");
  const outPad = document.getElementById("vcPad");
  const outGzipVal = document.getElementById("vcGzipVal");
  const outBarLabel = document.getElementById("vcBarLabel");
  const outBarFill = document.getElementById("vcBarFill");
  const outCrates = document.getElementById("vcCrates");
  const outCmdTitle = document.getElementById("vcCmdTitle");
  const outCmd = document.getElementById("vcCmd");

  if (!gridBtns.length || !outCmd) return;

  // Verified 3x3 (16x32x16) baseline from showcase/voxel-craft/out/metrics.json
  const BASE = {
    chunks: 9,
    greedyQuads: 5138,
    naiveQuads: 16379,
    reductionPct: 68.63,
    gzipRaw: 73908,
    gzipCompressed: 4504,
    gzipRatioPct: 6.09,
  };

  const CORE_CRATES = [
    "vecmath >=0.3.0",
    "render3d >=0.1.2",
    "noise >=0.1.3",
    "draw2d >=0.2.2",
    "gui >=0.2.1",
    "font >=0.1.6",
    "image >=0.2.3",
    "gzip >=0.3.0",
    "input >=0.1.2",
  ];
  const DESKTOP_CRATES = ["window >=0.1.0", "gfx-ffi >=0.2.0"];

  const state = { grid: 3, height: 32, target: "headless" };

  function fmt(n) {
    return n.toLocaleString("en-US");
  }

  function render() {
    const greedy = !optGreedy || optGreedy.checked;
    const frustum = !optFrustum || optFrustum.checked;
    const gzipOn = !optGzip || optGzip.checked;

    const chunks = state.grid * state.grid;
    const wx = state.grid * 16;
    const wz = state.grid * 16;
    const wy = state.height;
    const totalVoxels = wx * wy * wz;
    const isExact = state.grid === 3 && state.height === 32;

    const scale = (chunks / BASE.chunks) * (state.height / 32);
    const naiveQuads = isExact ? BASE.naiveQuads : Math.round(BASE.naiveQuads * scale);
    const greedyQuads = isExact ? BASE.greedyQuads : Math.round(BASE.greedyQuads * scale);
    const activeQuads = greedy ? greedyQuads : naiveQuads;
    const activeTris = activeQuads * 2;
    const savedPct = greedy ? BASE.reductionPct : 0;

    const padBytes = 18 * (state.height + 2) * 18;
    const rawPerChunk = 20 + 16 * state.height * 16;
    const gzipRaw = isExact ? BASE.gzipRaw : chunks * rawPerChunk;
    const gzipComp = isExact ? BASE.gzipCompressed : Math.round(BASE.gzipCompressed * scale);

    if (outBasis) {
      outBasis.className = isExact ? "basis-pill" : "basis-pill est";
      outBasis.textContent = isExact
        ? (isZh ? "实测基线 · out/metrics.json (3×3 · 16×32×16)" : "Verified Baseline · out/metrics.json (3×3 · 16×32×16)")
        : (isZh ? "按 3×3 实测密度线性估算（非实测基准）" : "Linear Scaling Estimate from 3×3 Baseline");
    }

    if (outChunks) {
      outChunks.textContent = `${chunks} (${state.grid}×${state.grid})`;
    }
    if (outVoxels) {
      const frustumNote = frustum
        ? (isZh ? " · Frustum3 视锥剔除启用" : " · Frustum3 culling ON")
        : (isZh ? " · 全量提交" : " · All chunks submitted");
      outVoxels.textContent = `${wx}×${wy}×${wz} (${fmt(totalVoxels)})${frustumNote}`;
    }
    if (outQuads) {
      outQuads.textContent = fmt(activeQuads);
    }
    if (outTris) {
      outTris.textContent = isZh
        ? `${fmt(activeTris)} 三角面 · 朴素参考 ${fmt(naiveQuads)} 面`
        : `${fmt(activeTris)} tris · naive ref ${fmt(naiveQuads)} quads`;
    }
    if (outPad) {
      outPad.textContent = `${fmt(padBytes)} B`;
    }
    if (outGzipVal) {
      outGzipVal.textContent = gzipOn
        ? `${fmt(gzipComp)} B (${BASE.gzipRatioPct}%)`
        : `${fmt(gzipRaw)} B (100%)`;
    }
    if (outBarLabel) {
      outBarLabel.textContent = greedy ? `-${savedPct.toFixed(2)}%` : "0.00%";
    }
    if (outBarFill) {
      outBarFill.style.width = greedy ? `${savedPct.toFixed(2)}%` : "4%";
    }

    if (outCrates) {
      const chips = CORE_CRATES.map((c) => `<span class="chip">${c}</span>`);
      if (state.target === "desktop") {
        DESKTOP_CRATES.forEach((c) => chips.push(`<span class="chip ffi">${c}</span>`));
      }
      outCrates.innerHTML = chips.join("");
    }

    if (state.target === "headless") {
      if (outCmdTitle) {
        outCmdTitle.textContent = isZh
          ? "无头黄金图与确定性回归（cmd/headless）"
          : "Headless Golden PNG & Determinism Check (cmd/headless)";
      }
      outCmd.textContent = [
        "lin fetch .",
        "lin test --no-cache -v .",
        "(cd cmd/headless && lin run . -- --verify-golden --out ../../out --golden-dir ../../tests/golden)",
      ].join("\n");
    } else if (state.target === "wasm") {
      if (outCmdTitle) {
        outCmdTitle.textContent = isZh
          ? "浏览器 wasm32-none 构建与 WorldHash64 逐位校验"
          : "Browser wasm32-none Build & Bit-Exact WorldHash64 Smoke";
      }
      outCmd.textContent = [
        "lin build src/client --target wasm32-none -o web/site/build/engine.wasm",
        "node tests/wasm_smoke.mjs",
      ].join("\n");
    } else {
      if (outCmdTitle) {
        outCmdTitle.textContent = isZh
          ? "原生桌面壳（cmd/desktop · OpenGL 3.3 / SoftRenderer3d 回退）"
          : "Native Desktop Shell (cmd/desktop · OpenGL 3.3 / SoftRenderer3d Fallback)";
      }
      outCmd.textContent = [
        "(cd cmd/desktop && lin fetch . && lin check --deny-warnings . && lin test --no-cache -v .)",
        "(cd cmd/desktop && lin run . -- --backend gl)",
      ].join("\n");
    }
  }

  gridBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.grid = Number(btn.dataset.vcGrid) || 3;
      gridBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });

  heightBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.height = Number(btn.dataset.vcHeight) || 32;
      heightBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });

  targetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.target = btn.dataset.vcTarget || "headless";
      targetBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });

  [optGreedy, optFrustum, optGzip].forEach((el) => {
    if (el) el.addEventListener("change", render);
  });

  render();
})();
