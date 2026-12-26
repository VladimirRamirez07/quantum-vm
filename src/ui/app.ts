/**
 * Web playground: a .qvm code editor that compiles, optimizes and runs on every
 * keystroke, showing the circuit diagram, an optimizer diff, the probability
 * spectrum and a measurement histogram. Parser/assembler errors are shown inline
 * with their position. The editor shell is built once; only the results update.
 */
import { Circuit, Operation, circuitDepth, operationQubits } from "../circuit";
import { bitString } from "../quantum/measure";
import { execute } from "../pipeline";

const EXAMPLES: Record<string, string> = {
  Bell: "# Bell state\nqreg 2\nh q0\ncx q0 q1\nmeasure\n",
  GHZ: "# GHZ state\nqreg 3\nh q0\ncx q0 q1\ncx q1 q2\nmeasure\n",
  Redundant: "# Redundant - turn on Optimize\nqreg 2\nh q0\nh q0\ncx q0 q1\ncx q0 q1\nrz 0.5 q1\nrz -0.5 q1\nmeasure\n",
};

const SVGNS = "http://www.w3.org/2000/svg";
const LABELW = 46;
const PADX = 18;
const COLW = 52;
const ROWH = 52;
const TOPH = 16;

function svgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function wireY(q: number): number {
  return TOPH + ROWH / 2 + q * ROWH;
}
function colX(i: number): number {
  return LABELW + PADX + i * COLW + COLW / 2;
}

function renderCircuit(container: HTMLElement, circuit: Circuit): void {
  const n = circuit.numQubits;
  const ops = circuit.operations;
  const ncols = Math.max(ops.length, 1);
  const width = LABELW + PADX + ncols * COLW + PADX;
  const height = TOPH + n * ROWH + 8;
  const svg = svgEl("svg", { class: "circuit-svg", width, height, viewBox: `0 0 ${width} ${height}` });

  for (let q = 0; q < n; q += 1) {
    const y = wireY(q);
    svg.appendChild(svgEl("line", { class: "wire", x1: LABELW, y1: y, x2: width - PADX, y2: y }));
    const label = svgEl("text", { class: "qlabel", x: 10, y: y + 4 });
    label.textContent = `q${q}`;
    svg.appendChild(label);
  }

  ops.forEach((op: Operation, i) => {
    const x = colX(i);
    const box = (q: number, name: string): void => {
      const y = wireY(q);
      svg.appendChild(svgEl("rect", { class: "gate-box", x: x - 18, y: y - 18, width: 36, height: 36, rx: 7 }));
      const text = svgEl("text", { class: "gate-text", x, y });
      text.textContent = name.toUpperCase();
      svg.appendChild(text);
    };
    if (op.kind === "gate") {
      box(op.target, op.gate.name);
    } else if (op.kind === "swap") {
      const ya = wireY(op.a);
      const yb = wireY(op.b);
      svg.appendChild(svgEl("line", { class: "link", x1: x, y1: ya, x2: x, y2: yb }));
      for (const y of [ya, yb]) {
        svg.appendChild(svgEl("line", { class: "mark", x1: x - 7, y1: y - 7, x2: x + 7, y2: y + 7 }));
        svg.appendChild(svgEl("line", { class: "mark", x1: x - 7, y1: y + 7, x2: x + 7, y2: y - 7 }));
      }
    } else {
      const ys = operationQubits(op).map(wireY);
      svg.appendChild(svgEl("line", { class: "link", x1: x, y1: Math.min(...ys), x2: x, y2: Math.max(...ys) }));
      for (const c of op.controls) {
        svg.appendChild(svgEl("circle", { class: "dot", cx: x, cy: wireY(c), r: 5 }));
      }
      const ty = wireY(op.target);
      if (op.gate.name === "x") {
        svg.appendChild(svgEl("circle", { class: "open", cx: x, cy: ty, r: 11 }));
        svg.appendChild(svgEl("line", { class: "mark", x1: x - 8, y1: ty, x2: x + 8, y2: ty }));
        svg.appendChild(svgEl("line", { class: "mark", x1: x, y1: ty - 8, x2: x, y2: ty + 8 }));
      } else if (op.gate.name === "z") {
        svg.appendChild(svgEl("circle", { class: "dot", cx: x, cy: ty, r: 5 }));
      } else {
        box(op.target, op.gate.name);
      }
    }
  });
  container.innerHTML = "";
  container.appendChild(svg);
}

export function mountApp(root: HTMLElement): void {
  root.innerHTML = `
    <header class="app-header">
      <h1><span>quantum</span>-vm</h1>
      <p>Write quantum assembly; it is parsed, optimized and run as you type.</p>
    </header>
    <div class="layout">
      <section class="panel">
        <div class="editor-toolbar">
          <span class="label">Examples</span>
          ${Object.keys(EXAMPLES)
            .map((name) => `<button class="btn" data-example="${name}">${name}</button>`)
            .join("")}
        </div>
        <textarea class="code-editor" id="editor" spellcheck="false"></textarea>
        <div class="controls">
          <label class="toggle"><input type="checkbox" id="optimize" /> Optimize</label>
          <div class="field"><span>Shots</span><input type="number" id="shots" min="0" value="1024" /></div>
        </div>
      </section>

      <section class="stage">
        <div class="panel">
          <h2>Circuit</h2>
          <div id="status" class="metric-row"></div>
          <div id="diff"></div>
          <div id="error"></div>
          <div class="circuit-wrap" id="circuit"></div>
        </div>
        <div class="panel">
          <h2>Probabilities</h2>
          <div id="probs"></div>
        </div>
        <div class="panel" id="counts-panel">
          <h2>Measurement</h2>
          <div id="counts"></div>
        </div>
      </section>
    </div>
  `;

  const editor = root.querySelector<HTMLTextAreaElement>("#editor")!;
  const optimizeToggle = root.querySelector<HTMLInputElement>("#optimize")!;
  const shotsInput = root.querySelector<HTMLInputElement>("#shots")!;
  const statusEl = root.querySelector<HTMLElement>("#status")!;
  const diffEl = root.querySelector<HTMLElement>("#diff")!;
  const errorEl = root.querySelector<HTMLElement>("#error")!;
  const circuitEl = root.querySelector<HTMLElement>("#circuit")!;
  const probsEl = root.querySelector<HTMLElement>("#probs")!;
  const countsEl = root.querySelector<HTMLElement>("#counts")!;
  const countsPanel = root.querySelector<HTMLElement>("#counts-panel")!;

  function update(): void {
    const source = editor.value;
    const shots = Math.max(0, Math.floor(Number(shotsInput.value) || 0));
    const optimize = optimizeToggle.checked;

    let exec;
    try {
      exec = execute(source, { optimize, shots });
    } catch (err) {
      errorEl.innerHTML = `<div class="error-box">${(err as Error).message}</div>`;
      statusEl.textContent = "";
      diffEl.textContent = "";
      circuitEl.innerHTML = "";
      probsEl.innerHTML = "";
      countsEl.innerHTML = "";
      countsPanel.style.display = "none";
      return;
    }

    errorEl.innerHTML = "";
    const { circuit, optimization, result } = exec;

    statusEl.innerHTML = `<span><b>${circuit.numQubits}</b> qubits</span><span><b>${circuit.operations.length}</b> gates</span><span>depth <b>${circuitDepth(circuit)}</b></span>`;

    diffEl.innerHTML = optimization
      ? `<div class="diff">Optimized: size <span class="down">${optimization.before.size} &rarr; ${optimization.after.size}</span>, depth <span class="down">${optimization.before.depth} &rarr; ${optimization.after.depth}</span></div>`
      : "";

    if (circuit.operations.length === 0) {
      circuitEl.innerHTML = '<p class="empty-note">No gates.</p>';
    } else {
      renderCircuit(circuitEl, circuit);
    }

    const n = circuit.numQubits;
    probsEl.innerHTML = result.probabilities
      .map((p, i) =>
        p > 1e-6
          ? `<div class="prob-row"><span class="ket">|${bitString(i, n)}&rang;</span><span class="track"><span class="fill" style="width:${(p * 100).toFixed(2)}%"></span></span><span class="val">${(p * 100).toFixed(1)}%</span></div>`
          : "",
      )
      .join("");

    if (result.counts && result.counts.size > 0) {
      countsPanel.style.display = "";
      const max = Math.max(...result.counts.values());
      countsEl.innerHTML = [...result.counts.keys()]
        .sort()
        .map((key) => {
          const c = result.counts!.get(key)!;
          return `<div class="count-row"><span class="ket">|${key}&rang;</span><span class="track"><span class="fill" style="width:${((c / max) * 100).toFixed(1)}%"></span></span><span class="val">${c}</span></div>`;
        })
        .join("");
    } else {
      countsPanel.style.display = "none";
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const debouncedUpdate = (): void => {
    clearTimeout(timer);
    timer = setTimeout(update, 120);
  };

  editor.addEventListener("input", debouncedUpdate);
  optimizeToggle.addEventListener("change", update);
  shotsInput.addEventListener("input", debouncedUpdate);
  root.querySelectorAll<HTMLElement>("[data-example]").forEach((btn) => {
    btn.addEventListener("click", () => {
      editor.value = EXAMPLES[btn.dataset.example as string];
      update();
    });
  });

  editor.value = EXAMPLES.Bell;
  update();
}
