/* ============================================
   App - Main application controller
   ============================================ */

class BlueprintApp {
  constructor() {
    this.elements = [];
    this.history = new History();
    this.renderer = new CanvasRenderer(
      document.getElementById('drawing-canvas'),
      document.getElementById('overlay-canvas')
    );
    this.tools = new ToolManager(this);
    this.generator = new BlueprintGenerator();
    this.selectedElement = null;

    this.initEvents();
    this.initToolbar();
    this.initModals();
    this.initFixtures();

    // Initial history state
    this.saveState();

    // Initial render
    this.render();

    // Center view
    this.renderer.panX = this.renderer.width / 2;
    this.renderer.panY = this.renderer.height / 2;
    this.render();
  }

  // ==========================================
  // Element management
  // ==========================================

  addElement(el) {
    this.elements.push(el);
    this.saveState();
    this.render();
  }

  removeElement(el) {
    const idx = this.elements.indexOf(el);
    if (idx !== -1) {
      this.elements.splice(idx, 1);
      this.saveState();
      this.render();
    }
  }

  saveState() {
    const state = this.elements.map(el => {
      const obj = {};
      for (const key in el) {
        if (typeof el[key] !== 'function') {
          obj[key] = el[key];
        }
      }
      return obj;
    });
    this.history.push(state);
  }

  restoreState(state) {
    this.elements = state.map(data => {
      let el;
      switch (data.type) {
        case 'wall':
          el = new WallElement(data.x1, data.y1, data.x2, data.y2, data.thickness);
          break;
        case 'room':
          el = new RoomElement(data.x, data.y, data.w, data.h, data.wallThickness);
          el.label = data.label || '';
          break;
        case 'door':
          el = new DoorElement(data.x, data.y, data.width, data.angle, data.swing);
          break;
        case 'window':
          el = new WindowElement(data.x, data.y, data.width, data.angle);
          break;
        case 'dimension':
          el = new DimensionElement(data.x1, data.y1, data.x2, data.y2, data.label, data.offset);
          el.unit = data.unit || 'ft';
          break;
        case 'text':
          el = new TextElement(data.x, data.y, data.text, data.fontSize);
          break;
        case 'fixture':
          el = new FixtureElement(data.fixtureType, data.x, data.y, data.w, data.h, data.angle);
          break;
        default:
          return null;
      }
      el.id = data.id;
      el.selected = false;
      el.locked = data.locked || false;
      return el;
    }).filter(Boolean);
    this.render();
  }

  undo() {
    const state = this.history.undo();
    if (state) this.restoreState(state);
  }

  redo() {
    const state = this.history.redo();
    if (state) this.restoreState(state);
  }

  render() {
    this.renderer.render(this.elements);
    this.updateZoomDisplay();
  }

  updateZoomDisplay() {
    document.getElementById('zoom-level').textContent =
      Math.round(this.renderer.zoom * 100) + '%';
  }

  // ==========================================
  // Event handling
  // ==========================================

  initEvents() {
    const canvas = document.getElementById('drawing-canvas');
    let isPanning = false;
    let lastPanX = 0, lastPanY = 0;
    let pinchDistance = 0;

    // Mouse events
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        // Middle click or Alt+click = pan
        isPanning = true;
        lastPanX = e.clientX;
        lastPanY = e.clientY;
        canvas.style.cursor = 'grabbing';
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.renderer.screenToWorld(sx, sy);
      this.tools.onPointerDown(world.x, world.y, e);
    });

    canvas.addEventListener('mousemove', (e) => {
      if (isPanning) {
        this.renderer.panX += e.clientX - lastPanX;
        this.renderer.panY += e.clientY - lastPanY;
        lastPanX = e.clientX;
        lastPanY = e.clientY;
        this.render();
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.renderer.screenToWorld(sx, sy);
      this.tools.onPointerMove(world.x, world.y, e);
    });

    canvas.addEventListener('mouseup', (e) => {
      if (isPanning) {
        isPanning = false;
        this.tools.setTool(this.tools.currentTool); // Reset cursor
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.renderer.screenToWorld(sx, sy);
      this.tools.onPointerUp(world.x, world.y, e);
      this.saveState();
    });

    // Mouse wheel zoom
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (e.deltaY < 0) {
        this.renderer.zoomIn(sx, sy);
      } else {
        this.renderer.zoomOut(sx, sy);
      }
      this.render();
    }, { passive: false });

    // Touch events
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();

      if (e.touches.length === 2) {
        // Pinch zoom start
        isPanning = true;
        pinchDistance = Utils.distance(
          e.touches[0].clientX, e.touches[0].clientY,
          e.touches[1].clientX, e.touches[1].clientY
        );
        lastPanX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        lastPanY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        return;
      }

      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      const sx = touch.clientX - rect.left;
      const sy = touch.clientY - rect.top;
      const world = this.renderer.screenToWorld(sx, sy);

      // Detect two-finger pan vs single-finger draw
      if (e.touches.length === 1) {
        this.tools.onPointerDown(world.x, world.y, e);
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();

      if (e.touches.length === 2) {
        // Pinch zoom
        const newDist = Utils.distance(
          e.touches[0].clientX, e.touches[0].clientY,
          e.touches[1].clientX, e.touches[1].clientY
        );
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

        const scale = newDist / pinchDistance;
        this.renderer.setZoom(this.renderer.zoom * scale, midX, midY);

        // Pan
        this.renderer.panX += midX - lastPanX;
        this.renderer.panY += midY - lastPanY;

        pinchDistance = newDist;
        lastPanX = midX;
        lastPanY = midY;
        this.render();
        return;
      }

      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      const sx = touch.clientX - rect.left;
      const sy = touch.clientY - rect.top;
      const world = this.renderer.screenToWorld(sx, sy);
      this.tools.onPointerMove(world.x, world.y, e);
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      isPanning = false;

      if (e.changedTouches.length > 0) {
        const touch = e.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        const sx = touch.clientX - rect.left;
        const sy = touch.clientY - rect.top;
        const world = this.renderer.screenToWorld(sx, sy);
        this.tools.onPointerUp(world.x, world.y, e);
        this.saveState();
      }
    }, { passive: false });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Don't capture when typing in inputs
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'z':
            e.preventDefault();
            this.undo();
            break;
          case 'y':
            e.preventDefault();
            this.redo();
            break;
          case 's':
            e.preventDefault();
            this.saveProject();
            break;
          case 'o':
            e.preventDefault();
            this.loadProject();
            break;
          case 'e':
            e.preventDefault();
            this.showExportModal();
            break;
        }
        return;
      }

      switch (e.key) {
        case 'v': case 'V': this.tools.setTool('select'); break;
        case 'w': case 'W': this.tools.setTool('wall'); break;
        case 'r': case 'R': this.tools.setTool('room'); break;
        case 'd': case 'D': this.tools.setTool('door'); break;
        case 'n': case 'N': this.tools.setTool('window'); break;
        case 'm': case 'M': this.tools.setTool('dimension'); break;
        case 't': case 'T': this.tools.setTool('text'); break;
        case 'f': case 'F': this.tools.setTool('fixture'); break;
        case 'Delete':
        case 'Backspace':
          this.deleteSelected();
          break;
        case 'Escape':
          this.tools.isDrawing = false;
          this.renderer.drawOverlay({});
          for (const el of this.elements) el.selected = false;
          this.hideProperties();
          this.render();
          break;
        case 'g': case 'G':
          this.renderer.showGrid = !this.renderer.showGrid;
          this.render();
          break;
      }
    });

    // Prevent context menu on canvas
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ==========================================
  // Toolbar
  // ==========================================

  initToolbar() {
    // Desktop toolbar buttons
    const toolButtons = {
      'btn-select': 'select',
      'btn-wall': 'wall',
      'btn-room': 'room',
      'btn-door': 'door',
      'btn-window': 'window',
      'btn-dimension': 'dimension',
      'btn-text': 'text',
      'btn-fixture': 'fixture'
    };

    for (const [id, tool] of Object.entries(toolButtons)) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => this.tools.setTool(tool));
      }
    }

    // Action buttons
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-redo').addEventListener('click', () => this.redo());
    document.getElementById('btn-generate').addEventListener('click', () => this.generateBlueprint());
    document.getElementById('btn-export').addEventListener('click', () => this.showExportModal());
    document.getElementById('btn-save').addEventListener('click', () => this.saveProject());
    document.getElementById('btn-load').addEventListener('click', () => this.loadProject());

    document.getElementById('btn-grid-toggle').addEventListener('click', () => {
      this.renderer.showGrid = !this.renderer.showGrid;
      document.getElementById('btn-grid-toggle').classList.toggle('active', this.renderer.showGrid);
      this.render();
    });

    document.getElementById('btn-snap-toggle').addEventListener('click', () => {
      this.renderer.snapToGrid = !this.renderer.snapToGrid;
      document.getElementById('btn-snap-toggle').classList.toggle('active', this.renderer.snapToGrid);
    });

    // Zoom controls
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.renderer.zoomIn();
      this.render();
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.renderer.zoomOut();
      this.render();
    });
    document.getElementById('btn-zoom-fit').addEventListener('click', () => {
      this.renderer.fitToContent(this.elements);
      this.render();
    });

    // Panel close buttons
    document.getElementById('btn-close-properties').addEventListener('click', () => {
      document.getElementById('properties-panel').classList.remove('open');
    });
    document.getElementById('btn-close-fixtures').addEventListener('click', () => {
      document.getElementById('fixtures-panel').classList.remove('open');
    });

    // Mobile toolbar
    document.querySelectorAll('.mobile-tool').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        if (tool === 'more') {
          document.getElementById('mobile-more-menu').classList.toggle('hidden');
          return;
        }
        document.getElementById('mobile-more-menu').classList.add('hidden');
        this.tools.setTool(tool);
      });
    });

    document.querySelectorAll('.mobile-more-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        document.getElementById('mobile-more-menu').classList.add('hidden');
        switch (tool) {
          case 'generate': this.generateBlueprint(); break;
          case 'export': this.showExportModal(); break;
          case 'save': this.saveProject(); break;
          case 'load': this.loadProject(); break;
          default: this.tools.setTool(tool); break;
        }
      });
    });

    // Initial states
    document.getElementById('btn-grid-toggle').classList.add('active');
    document.getElementById('btn-snap-toggle').classList.add('active');
  }

  // ==========================================
  // Properties Panel
  // ==========================================

  showProperties(el) {
    this.selectedElement = el;
    const body = document.getElementById('properties-body');
    const panel = document.getElementById('properties-panel');
    panel.classList.add('open');

    let html = '';

    switch (el.type) {
      case 'wall':
        html = `
          <div class="prop-group"><label>Type</label><input value="Wall" disabled></div>
          <div class="prop-row">
            <div class="prop-group"><label>X1</label><input type="number" data-prop="x1" value="${Math.round(el.x1)}"></div>
            <div class="prop-group"><label>Y1</label><input type="number" data-prop="y1" value="${Math.round(el.y1)}"></div>
          </div>
          <div class="prop-row">
            <div class="prop-group"><label>X2</label><input type="number" data-prop="x2" value="${Math.round(el.x2)}"></div>
            <div class="prop-group"><label>Y2</label><input type="number" data-prop="y2" value="${Math.round(el.y2)}"></div>
          </div>
          <div class="prop-group"><label>Thickness</label><input type="number" data-prop="thickness" value="${el.thickness}" min="1" max="20"></div>
          <div class="prop-group"><label>Length</label><input value="${Utils.formatDimension(el.length, 'ft')}" disabled></div>
        `;
        break;
      case 'room':
        html = `
          <div class="prop-group"><label>Type</label><input value="Room" disabled></div>
          <div class="prop-group"><label>Label</label><input type="text" data-prop="label" value="${el.label || ''}" placeholder="e.g. Living Room"></div>
          <div class="prop-row">
            <div class="prop-group"><label>X</label><input type="number" data-prop="x" value="${Math.round(el.x)}"></div>
            <div class="prop-group"><label>Y</label><input type="number" data-prop="y" value="${Math.round(el.y)}"></div>
          </div>
          <div class="prop-row">
            <div class="prop-group"><label>Width</label><input type="number" data-prop="w" value="${Math.round(el.w)}" min="10"></div>
            <div class="prop-group"><label>Height</label><input type="number" data-prop="h" value="${Math.round(el.h)}" min="10"></div>
          </div>
          <div class="prop-group"><label>Wall Thickness</label><input type="number" data-prop="wallThickness" value="${el.wallThickness}" min="1" max="20"></div>
          <div class="prop-group"><label>Dimensions</label><input value="${Utils.formatDimension(el.w, 'ft')} x ${Utils.formatDimension(el.h, 'ft')}" disabled></div>
        `;
        break;
      case 'door':
        html = `
          <div class="prop-group"><label>Type</label><input value="Door" disabled></div>
          <div class="prop-row">
            <div class="prop-group"><label>X</label><input type="number" data-prop="x" value="${Math.round(el.x)}"></div>
            <div class="prop-group"><label>Y</label><input type="number" data-prop="y" value="${Math.round(el.y)}"></div>
          </div>
          <div class="prop-group"><label>Width</label><input type="number" data-prop="width" value="${Math.round(el.width)}" min="10" max="80"></div>
          <div class="prop-group"><label>Angle (deg)</label><input type="number" data-prop="angle" value="${Math.round(el.angle * 180 / Math.PI)}" step="15"></div>
          <div class="prop-group"><label>Swing</label>
            <select data-prop="swing">
              <option value="left" ${el.swing === 'left' ? 'selected' : ''}>Left</option>
              <option value="right" ${el.swing === 'right' ? 'selected' : ''}>Right</option>
            </select>
          </div>
        `;
        break;
      case 'window':
        html = `
          <div class="prop-group"><label>Type</label><input value="Window" disabled></div>
          <div class="prop-row">
            <div class="prop-group"><label>X</label><input type="number" data-prop="x" value="${Math.round(el.x)}"></div>
            <div class="prop-group"><label>Y</label><input type="number" data-prop="y" value="${Math.round(el.y)}"></div>
          </div>
          <div class="prop-group"><label>Width</label><input type="number" data-prop="width" value="${Math.round(el.width)}" min="10" max="120"></div>
          <div class="prop-group"><label>Angle (deg)</label><input type="number" data-prop="angle" value="${Math.round(el.angle * 180 / Math.PI)}" step="15"></div>
        `;
        break;
      case 'dimension':
        html = `
          <div class="prop-group"><label>Type</label><input value="Dimension" disabled></div>
          <div class="prop-group"><label>Custom Label</label><input type="text" data-prop="label" value="${el.label || ''}" placeholder="Auto-calculated if empty"></div>
          <div class="prop-group"><label>Unit</label>
            <select data-prop="unit">
              <option value="cm" ${el.unit === 'cm' ? 'selected' : ''}>cm</option>
              <option value="m" ${el.unit === 'm' ? 'selected' : ''}>m</option>
              <option value="ft" ${el.unit === 'ft' ? 'selected' : ''}>ft</option>
              <option value="in" ${el.unit === 'in' ? 'selected' : ''}>in</option>
            </select>
          </div>
          <div class="prop-group"><label>Offset</label><input type="number" data-prop="offset" value="${el.offset}" min="10" max="60"></div>
          <div class="prop-group"><label>Measured Length</label><input value="${Utils.formatDimension(el.length, el.unit)}" disabled></div>
        `;
        break;
      case 'text':
        html = `
          <div class="prop-group"><label>Type</label><input value="Text Label" disabled></div>
          <div class="prop-group"><label>Text</label><input type="text" data-prop="text" value="${el.text}"></div>
          <div class="prop-group"><label>Font Size</label><input type="number" data-prop="fontSize" value="${el.fontSize}" min="8" max="72"></div>
        `;
        break;
      case 'fixture':
        html = `
          <div class="prop-group"><label>Type</label><input value="${el.fixtureType}" disabled></div>
          <div class="prop-row">
            <div class="prop-group"><label>X</label><input type="number" data-prop="x" value="${Math.round(el.x)}"></div>
            <div class="prop-group"><label>Y</label><input type="number" data-prop="y" value="${Math.round(el.y)}"></div>
          </div>
          <div class="prop-row">
            <div class="prop-group"><label>Width</label><input type="number" data-prop="w" value="${Math.round(el.w)}" min="5"></div>
            <div class="prop-group"><label>Height</label><input type="number" data-prop="h" value="${Math.round(el.h)}" min="5"></div>
          </div>
          <div class="prop-group"><label>Angle (deg)</label><input type="number" data-prop="angle" value="${Math.round((el.angle || 0) * 180 / Math.PI)}" step="15"></div>
        `;
        break;
    }

    html += `<button class="prop-delete" id="btn-delete-selected">Delete</button>`;
    body.innerHTML = html;

    // Bind property change events
    body.querySelectorAll('input[data-prop], select[data-prop]').forEach(input => {
      input.addEventListener('change', () => {
        const prop = input.dataset.prop;
        let val = input.value;

        if (prop === 'angle') {
          val = parseFloat(val) * Math.PI / 180;
        } else if (input.type === 'number') {
          val = parseFloat(val);
        }

        el[prop] = val;
        this.saveState();
        this.render();
      });
    });

    document.getElementById('btn-delete-selected').addEventListener('click', () => {
      this.removeElement(el);
      this.hideProperties();
    });
  }

  hideProperties() {
    this.selectedElement = null;
    const body = document.getElementById('properties-body');
    body.innerHTML = '<p class="hint-text">Select an element to edit its properties</p>';
    // Don't close panel on desktop, only on mobile
    if (window.innerWidth <= 768) {
      document.getElementById('properties-panel').classList.remove('open');
    }
  }

  deleteSelected() {
    const selected = this.elements.filter(el => el.selected);
    for (const el of selected) {
      this.removeElement(el);
    }
    this.hideProperties();
  }

  // ==========================================
  // Modals
  // ==========================================

  initModals() {
    // Dimension modal
    document.getElementById('dim-cancel').addEventListener('click', () => {
      document.getElementById('dimension-modal').classList.add('hidden');
    });
    document.getElementById('dim-apply').addEventListener('click', () => {
      this.applyDimension();
    });

    // Text modal
    document.getElementById('text-cancel').addEventListener('click', () => {
      document.getElementById('text-modal').classList.add('hidden');
    });
    document.getElementById('text-apply').addEventListener('click', () => {
      this.applyText();
    });
    document.getElementById('text-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.applyText();
    });

    // Export modal
    document.getElementById('export-cancel').addEventListener('click', () => {
      document.getElementById('export-modal').classList.add('hidden');
    });
    document.getElementById('export-apply').addEventListener('click', () => {
      this.doExport();
    });
  }

  showDimensionModal(dim) {
    this._pendingDimension = dim;
    const modal = document.getElementById('dimension-modal');
    modal.classList.remove('hidden');

    const lengthInput = document.getElementById('dim-length');
    const unitSelect = document.getElementById('dim-unit');
    lengthInput.value = parseFloat(Utils.convertUnit(dim.length, 'cm', unitSelect.value).toFixed(1));
    lengthInput.focus();
    lengthInput.select();

    // Update length when unit changes
    unitSelect.onchange = () => {
      lengthInput.value = parseFloat(Utils.convertUnit(dim.length, 'cm', unitSelect.value).toFixed(1));
    };
  }

  applyDimension() {
    const dim = this._pendingDimension;
    if (!dim) return;

    const lengthVal = parseFloat(document.getElementById('dim-length').value);
    const unit = document.getElementById('dim-unit').value;

    if (lengthVal > 0) {
      dim.label = `${lengthVal} ${unit}`;
      dim.unit = unit;
    }

    this.addElement(dim);
    document.getElementById('dimension-modal').classList.add('hidden');
    this._pendingDimension = null;
  }

  applyText() {
    const text = document.getElementById('text-input').value.trim();
    const fontSize = parseInt(document.getElementById('text-size').value) || 14;

    if (text) {
      const el = new TextElement(this.tools.textX, this.tools.textY, text, fontSize);
      this.addElement(el);
    }

    document.getElementById('text-modal').classList.add('hidden');
  }

  showExportModal() {
    document.getElementById('export-modal').classList.remove('hidden');
  }

  doExport() {
    const format = document.getElementById('export-format').value;
    const paperSize = document.getElementById('export-paper').value;
    const blueprintStyle = document.getElementById('export-blueprint-style').checked;

    const paperSizes = {
      a4: { w: 1190, h: 842 },
      a3: { w: 1684, h: 1190 },
      letter: { w: 1100, h: 850 },
      tabloid: { w: 1700, h: 1100 }
    };

    const size = paperSizes[paperSize];

    if (format === 'png') {
      const canvas = this.generator.renderBlueprint(this.elements, this.renderer, {
        width: size.w,
        height: size.h,
        blueprintStyle,
        title: 'Floor Plan'
      });
      const link = document.createElement('a');
      link.download = 'blueprint.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } else if (format === 'svg') {
      const svg = this.generator.exportSVG(this.elements, size.w, size.h, blueprintStyle);
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const link = document.createElement('a');
      link.download = 'blueprint.svg';
      link.href = URL.createObjectURL(blob);
      link.click();
    } else if (format === 'pdf') {
      // Render to canvas then export as image (basic PDF)
      const canvas = this.generator.renderBlueprint(this.elements, this.renderer, {
        width: size.w,
        height: size.h,
        blueprintStyle,
        title: 'Floor Plan'
      });
      // Open in new tab for printing
      const dataUrl = canvas.toDataURL('image/png');
      const win = window.open();
      if (win) {
        win.document.write(`
          <html><head><title>Blueprint - Print to PDF</title>
          <style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#333;}
          img{max-width:100%;height:auto;}
          @media print{body{background:white;}}</style></head>
          <body><img src="${dataUrl}"><script>setTimeout(()=>window.print(),500)</script></body></html>
        `);
      }
    }

    document.getElementById('export-modal').classList.add('hidden');
  }

  // ==========================================
  // Generate Blueprint
  // ==========================================

  generateBlueprint() {
    if (this.elements.length === 0) {
      alert('Draw some walls or rooms first, then generate a blueprint.');
      return;
    }

    // Generate cleaned-up blueprint
    const blueprintElements = this.generator.generate(this.elements, this.renderer);

    // Restore as new elements
    this.restoreState(blueprintElements);
    this.saveState();
    this.render();

    // Auto-open export dialog
    this.showExportModal();
  }

  // ==========================================
  // Fixtures
  // ==========================================

  initFixtures() {
    // Initialize fixture preview icons
    Symbols.initFixturePreviews();

    // Drag and click handling for fixtures
    document.querySelectorAll('.fixture-item').forEach(item => {
      item.addEventListener('click', () => {
        this.tools.fixtureType = item.dataset.fixture;
        this.tools.setTool('fixture');

        // Highlight
        document.querySelectorAll('.fixture-item').forEach(fi => fi.style.borderColor = '');
        item.style.borderColor = '#4a9eff';
      });

      // Touch drag support
      item.addEventListener('touchstart', (e) => {
        this.tools.fixtureType = item.dataset.fixture;
        this.tools.setTool('fixture');
      });
    });
  }

  // ==========================================
  // Save / Load
  // ==========================================

  saveProject() {
    const data = {
      version: 1,
      elements: this.elements.map(el => {
        const obj = {};
        for (const key in el) {
          if (typeof el[key] !== 'function') {
            obj[key] = el[key];
          }
        }
        return obj;
      }),
      view: {
        zoom: this.renderer.zoom,
        panX: this.renderer.panX,
        panY: this.renderer.panY
      }
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = 'blueprint-project.blueprint';
    link.href = URL.createObjectURL(blob);
    link.click();
  }

  loadProject() {
    const input = document.getElementById('file-load-input');
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.elements) {
            this.restoreState(data.elements);
            this.history.clear();
            this.saveState();
          }
          if (data.view) {
            this.renderer.zoom = data.view.zoom || 1;
            this.renderer.panX = data.view.panX || 0;
            this.renderer.panY = data.view.panY || 0;
          }
          this.render();
        } catch (err) {
          alert('Failed to load project file.');
        }
      };
      reader.readAsText(file);
      input.value = '';
    };
    input.click();
  }
}

// ==========================================
// Initialize app when DOM is ready
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  window.app = new BlueprintApp();
});
