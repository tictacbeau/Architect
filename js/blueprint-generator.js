/* ============================================
   Blueprint Generator - Converts rough drawings
   into proper architectural blueprints
   ============================================ */

class BlueprintGenerator {
  constructor() {
    this.blueprintBg = '#1a3a5c';
    this.blueprintLine = '#4a9eff';
    this.blueprintText = '#ffffff';
    this.blueprintDim = '#ffffff';
  }

  // Main generate method - takes rough elements and produces clean blueprint
  generate(elements, renderer) {
    // 1. Clean up geometry - straighten walls, align to grid
    const cleaned = this.cleanGeometry(elements);

    // 2. Auto-detect and add dimensions where missing
    const withDims = this.addAutoDimensions(cleaned);

    // 3. Ensure proper architectural symbols
    const final = this.normalizeSymbols(withDims);

    return final;
  }

  // Clean geometry - snap to orthogonal, join walls, etc.
  cleanGeometry(elements) {
    const result = [];

    for (const el of elements) {
      const clean = Utils.clone(el);

      if (el.type === 'wall') {
        // Straighten near-orthogonal walls
        const angle = Utils.angle(el.x1, el.y1, el.x2, el.y2);
        const snapAngle = this.snapToOrthogonal(angle);

        if (Math.abs(angle - snapAngle) < 0.15) {
          const len = Utils.distance(el.x1, el.y1, el.x2, el.y2);
          clean.x2 = clean.x1 + Math.cos(snapAngle) * len;
          clean.y2 = clean.y1 + Math.sin(snapAngle) * len;
        }

        // Snap endpoints to grid
        clean.x1 = Utils.snapToGrid(clean.x1, 10);
        clean.y1 = Utils.snapToGrid(clean.y1, 10);
        clean.x2 = Utils.snapToGrid(clean.x2, 10);
        clean.y2 = Utils.snapToGrid(clean.y2, 10);
      }

      if (el.type === 'room') {
        // Snap room to grid
        clean.x = Utils.snapToGrid(clean.x, 10);
        clean.y = Utils.snapToGrid(clean.y, 10);
        clean.w = Utils.snapToGrid(clean.w, 10);
        clean.h = Utils.snapToGrid(clean.h, 10);
      }

      result.push(clean);
    }

    // Join nearby wall endpoints
    this.joinWallEndpoints(result);

    return result;
  }

  snapToOrthogonal(angle) {
    const targets = [0, Math.PI / 2, Math.PI, -Math.PI / 2, -Math.PI];
    let closest = targets[0];
    let minDiff = Infinity;

    for (const t of targets) {
      const diff = Math.abs(angle - t);
      if (diff < minDiff) {
        minDiff = diff;
        closest = t;
      }
    }
    return closest;
  }

  joinWallEndpoints(elements, threshold = 15) {
    const walls = elements.filter(e => e.type === 'wall');

    for (let i = 0; i < walls.length; i++) {
      for (let j = i + 1; j < walls.length; j++) {
        const a = walls[i];
        const b = walls[j];

        // Check all endpoint combinations
        const pairs = [
          { ax: 'x1', ay: 'y1', bx: 'x1', by: 'y1' },
          { ax: 'x1', ay: 'y1', bx: 'x2', by: 'y2' },
          { ax: 'x2', ay: 'y2', bx: 'x1', by: 'y1' },
          { ax: 'x2', ay: 'y2', bx: 'x2', by: 'y2' }
        ];

        for (const p of pairs) {
          const dist = Utils.distance(a[p.ax], a[p.ay], b[p.bx], b[p.by]);
          if (dist < threshold && dist > 0) {
            const mx = (a[p.ax] + b[p.bx]) / 2;
            const my = (a[p.ay] + b[p.by]) / 2;
            const sx = Utils.snapToGrid(mx, 10);
            const sy = Utils.snapToGrid(my, 10);
            a[p.ax] = sx;
            a[p.ay] = sy;
            b[p.bx] = sx;
            b[p.by] = sy;
          }
        }
      }
    }
  }

  // Auto-add dimension lines for walls and rooms that don't have them
  addAutoDimensions(elements) {
    const result = [...elements];
    const existingDims = elements.filter(e => e.type === 'dimension');

    // Add dimensions for rooms
    for (const el of elements) {
      if (el.type === 'room') {
        // Check if width dimension exists
        const hasWidthDim = existingDims.some(d =>
          Math.abs(Utils.distance(d.x1, d.y1, d.x2, d.y2) - el.w) < 20
        );
        if (!hasWidthDim) {
          result.push({
            id: Utils.uid(),
            type: 'dimension',
            x1: el.x, y1: el.y + el.h + 5,
            x2: el.x + el.w, y2: el.y + el.h + 5,
            label: '',
            offset: 20,
            unit: 'ft',
            selected: false,
            locked: false,
            get length() { return Utils.distance(this.x1, this.y1, this.x2, this.y2); }
          });
        }

        // Height dimension
        const hasHeightDim = existingDims.some(d =>
          Math.abs(Utils.distance(d.x1, d.y1, d.x2, d.y2) - el.h) < 20
        );
        if (!hasHeightDim) {
          result.push({
            id: Utils.uid(),
            type: 'dimension',
            x1: el.x - 5, y1: el.y,
            x2: el.x - 5, y2: el.y + el.h,
            label: '',
            offset: 20,
            unit: 'ft',
            selected: false,
            locked: false,
            get length() { return Utils.distance(this.x1, this.y1, this.x2, this.y2); }
          });
        }
      }

      // Add dimension for standalone walls
      if (el.type === 'wall') {
        const wallLen = Utils.distance(el.x1, el.y1, el.x2, el.y2);
        const hasDim = existingDims.some(d =>
          Math.abs(Utils.distance(d.x1, d.y1, d.x2, d.y2) - wallLen) < 20
        );
        if (!hasDim && wallLen > 30) {
          result.push({
            id: Utils.uid(),
            type: 'dimension',
            x1: el.x1, y1: el.y1,
            x2: el.x2, y2: el.y2,
            label: '',
            offset: 25,
            unit: 'ft',
            selected: false,
            locked: false,
            get length() { return Utils.distance(this.x1, this.y1, this.x2, this.y2); }
          });
        }
      }
    }

    return result;
  }

  // Normalize all symbols to proper architectural standard
  normalizeSymbols(elements) {
    for (const el of elements) {
      if (el.type === 'door') {
        // Ensure door width is reasonable
        if (el.width < 20) el.width = 30;
        if (el.width > 60) el.width = 40;
      }
      if (el.type === 'window') {
        if (el.width < 20) el.width = 36;
        if (el.width > 80) el.width = 48;
      }
    }
    return elements;
  }

  // Render blueprint to a canvas for export
  renderBlueprint(elements, renderer, options = {}) {
    const {
      width = 1200,
      height = 900,
      blueprintStyle = true,
      paperSize = 'a4',
      title = 'Floor Plan'
    } = options;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;
    const ctx = exportCanvas.getContext('2d');

    // Background
    if (blueprintStyle) {
      ctx.fillStyle = this.blueprintBg;
    } else {
      ctx.fillStyle = '#ffffff';
    }
    ctx.fillRect(0, 0, width, height);

    // Calculate bounds and fit
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of elements) {
      if (el.type === 'wall') {
        minX = Math.min(minX, el.x1, el.x2);
        minY = Math.min(minY, el.y1, el.y2);
        maxX = Math.max(maxX, el.x1, el.x2);
        maxY = Math.max(maxY, el.y1, el.y2);
      } else if (el.type === 'room') {
        minX = Math.min(minX, el.x);
        minY = Math.min(minY, el.y);
        maxX = Math.max(maxX, el.x + el.w);
        maxY = Math.max(maxY, el.y + el.h);
      } else if (el.type === 'fixture') {
        minX = Math.min(minX, el.x);
        minY = Math.min(minY, el.y);
        maxX = Math.max(maxX, el.x + el.w);
        maxY = Math.max(maxY, el.y + el.h);
      }
    }

    if (minX === Infinity) {
      return exportCanvas;
    }

    // Add margins
    const margin = 80;
    const titleBarHeight = 60;
    const contentW = maxX - minX;
    const contentH = maxY - minY;
    const availW = width - margin * 2;
    const availH = height - margin * 2 - titleBarHeight;
    const scale = Math.min(availW / contentW, availH / contentH, 2);

    const offsetX = margin + (availW - contentW * scale) / 2 - minX * scale;
    const offsetY = margin + (availH - contentH * scale) / 2 - minY * scale;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Draw elements in blueprint style
    const lineColor = blueprintStyle ? this.blueprintLine : '#333333';
    const textColor = blueprintStyle ? this.blueprintText : '#333333';

    // Rooms
    for (const el of elements) {
      if (el.type !== 'room') continue;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = el.wallThickness / scale;
      ctx.strokeRect(el.x, el.y, el.w, el.h);

      if (el.label) {
        ctx.fillStyle = textColor;
        ctx.font = `${14 / scale}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.label, el.x + el.w / 2, el.y + el.h / 2);
      }
    }

    // Walls
    for (const el of elements) {
      if (el.type !== 'wall') continue;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = el.thickness / scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(el.x1, el.y1);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();
    }

    // Doors
    for (const el of elements) {
      if (el.type !== 'door') continue;
      Symbols.drawDoor(ctx, el.x, el.y, el.width, el.angle, {
        blueprint: blueprintStyle,
        swing: el.swing
      });
    }

    // Windows
    for (const el of elements) {
      if (el.type !== 'window') continue;
      Symbols.drawWindow(ctx, el.x, el.y, el.width, el.angle, {
        blueprint: blueprintStyle
      });
    }

    // Fixtures
    for (const el of elements) {
      if (el.type !== 'fixture') continue;
      Symbols.drawFixture(ctx, el.fixtureType, el.x, el.y, el.w, el.h, el.angle, {
        blueprint: blueprintStyle
      });
    }

    // Dimensions
    for (const el of elements) {
      if (el.type !== 'dimension') continue;
      const len = Utils.distance(el.x1, el.y1, el.x2, el.y2);
      const label = el.label || Utils.formatDimension(len, el.unit || 'ft');
      Symbols.drawDimension(ctx, el.x1, el.y1, el.x2, el.y2, label, {
        blueprint: blueprintStyle,
        offset: el.offset || 25
      });
    }

    // Text labels
    for (const el of elements) {
      if (el.type !== 'text') continue;
      ctx.fillStyle = textColor;
      ctx.font = `${el.fontSize}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(el.text, el.x, el.y);
    }

    ctx.restore();

    // Title block
    this.drawTitleBlock(ctx, width, height, title, blueprintStyle);

    // Border
    ctx.strokeStyle = blueprintStyle ? this.blueprintLine : '#333';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, width - 8, height - 8);
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, width - 16, height - 16);

    return exportCanvas;
  }

  drawTitleBlock(ctx, canvasW, canvasH, title, blueprintStyle) {
    const blockH = 50;
    const blockW = 300;
    const x = canvasW - blockW - 12;
    const y = canvasH - blockH - 12;

    ctx.strokeStyle = blueprintStyle ? this.blueprintLine : '#333';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, blockW, blockH);

    // Divider
    ctx.beginPath();
    ctx.moveTo(x, y + 25);
    ctx.lineTo(x + blockW, y + 25);
    ctx.stroke();

    // Title
    ctx.fillStyle = blueprintStyle ? this.blueprintText : '#333';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 10, y + 12);

    // Date and scale
    ctx.font = '11px sans-serif';
    ctx.fillText(`Date: ${new Date().toLocaleDateString()}`, x + 10, y + 37);
    ctx.fillText('Scale: Not to Scale', x + 160, y + 37);
  }

  // Export to different formats
  exportPNG(canvas) {
    return canvas.toDataURL('image/png');
  }

  exportSVG(elements, width, height, blueprintStyle) {
    let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    svg += `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`;

    const bg = blueprintStyle ? '#1a3a5c' : '#ffffff';
    const stroke = blueprintStyle ? '#4a9eff' : '#333333';
    const text = blueprintStyle ? '#ffffff' : '#333333';

    svg += `<rect width="100%" height="100%" fill="${bg}"/>\n`;

    // Elements
    for (const el of elements) {
      if (el.type === 'wall') {
        svg += `<line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" stroke="${stroke}" stroke-width="${el.thickness}" stroke-linecap="round"/>\n`;
      }
      if (el.type === 'room') {
        svg += `<rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="none" stroke="${stroke}" stroke-width="${el.wallThickness}"/>\n`;
        if (el.label) {
          svg += `<text x="${el.x + el.w / 2}" y="${el.y + el.h / 2}" fill="${text}" text-anchor="middle" dominant-baseline="middle" font-size="14">${el.label}</text>\n`;
        }
      }
      if (el.type === 'text') {
        svg += `<text x="${el.x}" y="${el.y}" fill="${text}" font-size="${el.fontSize}">${el.text}</text>\n`;
      }
    }

    // Border
    svg += `<rect x="4" y="4" width="${width - 8}" height="${height - 8}" fill="none" stroke="${stroke}" stroke-width="2"/>\n`;

    svg += `</svg>`;
    return svg;
  }
}
