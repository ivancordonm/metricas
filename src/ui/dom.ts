export interface UIRefs {
  canvas: HTMLCanvasElement;
  preferenceButton: HTMLButtonElement;
  preferenceDropdown: HTMLDivElement;
  metricButton: HTMLButtonElement;
  metricDropdown: HTMLDivElement;
  xInput: HTMLInputElement;
  yInput: HTMLInputElement;
  distanceInput: HTMLInputElement;
  xMaxInput: HTMLInputElement;
  yMaxInput: HTMLInputElement;
  radiusInput: HTMLInputElement;
  qualitySelect: HTMLSelectElement;
  infoBox: HTMLTextAreaElement;
  saveButton: HTMLButtonElement;
  loadInput: HTMLInputElement;
  clearButton: HTMLButtonElement;
  exampleSelect: HTMLSelectElement;
  exampleButton: HTMLButtonElement;
  undoButton: HTMLButtonElement;
  redoButton: HTMLButtonElement;
  gridCheckbox: HTMLInputElement;
}

function queryRequired<T extends HTMLElement>(root: HTMLElement, selector: string): T {
  const element = root.querySelector(selector);
  if (!element) {
    throw new Error(`Elemento no encontrado: ${selector}`);
  }
  return element as T;
}

export function mountApp(root: HTMLElement): UIRefs {
  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand">Metricas</div>
        <nav class="tabs">
          <button class="tab">General</button>
          <button class="tab">Editar</button>

          <div class="menu-wrapper">
            <button id="preferenceButton" class="tab menu-tab">Preferencias</button>
            <div id="preferenceDropdown" class="menu-dropdown hidden"></div>
          </div>

          <div class="menu-wrapper">
            <button id="metricButton" class="tab menu-tab active-tab">Métricas</button>
            <div id="metricDropdown" class="menu-dropdown hidden"></div>
          </div>
        </nav>
      </header>

      <main class="workspace">
        <section class="canvas-wrap">
          <canvas id="mainCanvas"></canvas>
        </section>

        <aside class="panel">
          <div class="control-grid">
            <label>x=</label><input id="xInput" type="number" step="0.001" readonly />
            <label>y=</label><input id="yInput" type="number" step="0.001" readonly />
          </div>

          <div class="control-column">
            <label>Distancia</label>
            <input id="distanceInput" type="text" readonly />
          </div>

          <div class="control-grid limits-grid">
            <label>-Xmax &lt; x &lt; Xmax</label>
            <input id="xMaxInput" type="number" min="0.5" step="0.5" value="10" />
            <label>-Ymax &lt; y &lt; Ymax</label>
            <input id="yMaxInput" type="number" min="0.5" step="0.5" value="10" />
          </div>

          <div class="control-column">
            <label>Radio Bola</label>
            <input id="radiusInput" type="number" min="0" step="0.1" value="1" />
          </div>

          <div class="control-column">
            <label>Calidad Bola</label>
            <select id="qualitySelect">
              <option value="64">64</option>
              <option value="128" selected>128</option>
              <option value="256">256</option>
            </select>
          </div>

          <div class="control-row">
            <label><input id="gridCheckbox" type="checkbox" checked /> Mostrar rejilla</label>
          </div>

          <div class="button-grid">
            <button id="undoButton">Undo</button>
            <button id="redoButton">Redo</button>
            <button id="clearButton">Limpiar</button>
            <button id="saveButton">Guardar JSON</button>
            <input id="loadInput" type="file" accept="application/json" />
          </div>

          <div class="example-row">
            <select id="exampleSelect">
              <option value="comparacion">Ejemplo 1: Euclídea vs Correos</option>
              <option value="tierra-mar">Ejemplo 2: Tierra-Mar</option>
              <option value="puerta">Ejemplo 3: Puerta</option>
            </select>
            <button id="exampleButton">Ejemplos</button>
          </div>

          <div class="control-column">
            <label>Información</label>
            <textarea id="infoBox" readonly></textarea>
          </div>
        </aside>
      </main>
    </div>
  `;

  return {
    canvas: queryRequired<HTMLCanvasElement>(root, '#mainCanvas'),
    preferenceButton: queryRequired<HTMLButtonElement>(root, '#preferenceButton'),
    preferenceDropdown: queryRequired<HTMLDivElement>(root, '#preferenceDropdown'),
    metricButton: queryRequired<HTMLButtonElement>(root, '#metricButton'),
    metricDropdown: queryRequired<HTMLDivElement>(root, '#metricDropdown'),
    xInput: queryRequired<HTMLInputElement>(root, '#xInput'),
    yInput: queryRequired<HTMLInputElement>(root, '#yInput'),
    distanceInput: queryRequired<HTMLInputElement>(root, '#distanceInput'),
    xMaxInput: queryRequired<HTMLInputElement>(root, '#xMaxInput'),
    yMaxInput: queryRequired<HTMLInputElement>(root, '#yMaxInput'),
    radiusInput: queryRequired<HTMLInputElement>(root, '#radiusInput'),
    qualitySelect: queryRequired<HTMLSelectElement>(root, '#qualitySelect'),
    infoBox: queryRequired<HTMLTextAreaElement>(root, '#infoBox'),
    saveButton: queryRequired<HTMLButtonElement>(root, '#saveButton'),
    loadInput: queryRequired<HTMLInputElement>(root, '#loadInput'),
    clearButton: queryRequired<HTMLButtonElement>(root, '#clearButton'),
    exampleSelect: queryRequired<HTMLSelectElement>(root, '#exampleSelect'),
    exampleButton: queryRequired<HTMLButtonElement>(root, '#exampleButton'),
    undoButton: queryRequired<HTMLButtonElement>(root, '#undoButton'),
    redoButton: queryRequired<HTMLButtonElement>(root, '#redoButton'),
    gridCheckbox: queryRequired<HTMLInputElement>(root, '#gridCheckbox')
  };
}
