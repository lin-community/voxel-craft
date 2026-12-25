// Browser WASM host for VoxelCraft (`wasm32-none` SoftRenderer3d).
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

async function main() {
  const resp = await fetch("./site/build/engine.wasm");
  const bytes = await resp.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const ex = instance.exports;

  const w = ex.Width();
  const h = ex.Height();
  canvas.width = w;
  canvas.height = h;
  ex.Init();

  const imgData = ctx.createImageData(w, h);
  const elFps = document.getElementById("m-fps");
  const elGreedy = document.getElementById("m-greedy");
  const elNaive = document.getElementById("m-naive");
  const elSavings = document.getElementById("m-savings");
  const elHash = document.getElementById("m-hash");

  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code.startsWith("Digit")) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx >= 0 && idx < 8) {
        ex.SelectSlot(idx);
        updateActiveSlot(idx);
      }
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  function updateActiveSlot(slot) {
    document.querySelectorAll("[data-slot]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.slot) === slot);
    });
  }

  document.querySelectorAll("[data-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = Number(btn.dataset.slot);
      ex.SelectSlot(s);
      updateActiveSlot(s);
    });
  });
  document.getElementById("btn-break").addEventListener("click", () => ex.BreakBlock());
  document.getElementById("btn-place").addEventListener("click", () => ex.PlaceBlock());

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let moved = 0;
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    moved = 0;
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.hypot(dx, dy);
    ex.LookDelta(dx * 0.005, -dy * 0.005);
  });
  window.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 4) {
      if (e.button === 2) ex.PlaceBlock();
      else ex.BreakBlock();
    }
  });

  let lastT = performance.now();
  let acc = 0;
  const fixedDt = 1 / 60;
  let frames = 0;
  let fpsTimer = lastT;

  function blitFrame() {
    const ptr = ex.RgbaPtr();
    const view = new Uint8Array(ex.memory.buffer, ptr, w * h * 4);
    imgData.data.set(view);
    ctx.putImageData(imgData, 0, 0);
  }

  function frame(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    acc += dt;
    while (acc >= fixedDt) {
      const fwd = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
      const right = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      const jump = keys.has("Space") ? 1 : 0;
      ex.Step(fwd, right, jump);
      acc -= fixedDt;
    }
    ex.Render();
    blitFrame();
    frames += 1;
    if (now - fpsTimer >= 500) {
      elFps.textContent = ((frames * 1000) / (now - fpsTimer)).toFixed(1);
      const gq = ex.GreedyQuadCount();
      const nq = ex.NaiveQuadCount();
      elGreedy.textContent = String(gq);
      elNaive.textContent = String(nq);
      elSavings.textContent = nq > 0 ? `${((1 - gq / nq) * 100).toFixed(1)}%` : "--";
      const hHi = (ex.WorldHashHi() >>> 0).toString(16).padStart(8, "0");
      const hLo = (ex.WorldHashLo() >>> 0).toString(16).padStart(8, "0");
      elHash.textContent = `0x${hHi}${hLo}`;
      frames = 0;
      fpsTimer = now;
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error("voxel-craft failed:", err);
});
