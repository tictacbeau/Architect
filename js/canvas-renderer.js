/* ============================================
   Canvas Renderer - Drawing and display engine
   ============================================ */

class CanvasRenderer {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlay = overlayCanvas;
    this.ctx = canvas.getContext('2d');
    this.octx = overlayCanvas.getContext('2d');

    // View state
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.gridSize = 20;
    this.showGrid = true;
    this.snapToGrid = true;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const container = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const w = container.clientWidth;
    const h = container.clientHeight;

    for (const c of [this.canvas, this.overlay]) {
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.getContext('2d').scale(dpr, dpr);
    }

    this.width = w;
    this.height = h;
  }

  // Convert screen coords to world coords
  screenToWorld(sx, sy) {
    return {
      x: (sx - this.panX) / this.zoom,
      y: (sy - this.panY) / this.zoom
    };
  }

  // Convert world coords to screen coords
  worldToScreen(wx, wy) {
    return {
      x: wx * this.zoom + this.panX,
      y: wy * this.zoom + this.panY
    };
  }

  // Snap to grid if enabled
  snap(val) {
    if (!this.snapToGrid) return val;
    return Utils.snapToGrid(val, this.gridSize);
  }

  snapPoint(x, y) {
    return {
      x: this.snap(x),
      y: this.snap(y)
    };
  }

  // Clear and draw everything
  render(elements, options = {}) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#1a1d23';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoom, this.zoom);

    // Grid
    if (this.showGrid) {
      this.drawGrid(ctx);
    }

    // Draw elements in order: rooms, walls, doors, windows, fixtures, dimensions, text
    const order = ['room', 'wall', 'door', 'window', 'fixture', 'dimension', 'text'];
    for (const type of order) {
      for (const el of elements) {
        if (el.type === type) {
          this.drawElement(ctx, el);
        }
      }
    }

    // Selection highlights
    for (const el of elements) {
      if (el.selected) {
        this.drawSelection(ctx, el);
      }
    }

    ctx.restore();
  }

  drawGrid(ctx) {
    const gs = this.gridSize;
    const viewLeft = -this.panX / this.zoom;
    const viewTop = -this.panY / this.zoom;
    const viewRight = viewLeft + this.width / this.zoom;
    const viewBottom = viewTop + this.height / this.zoom;

    const startX = Math.floor(viewLeft / gs) * gs;
    const startY = Math.floor(viewTop / gs) * gs;

    // Minor grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 0.5 / this.zoom;
    ctx.beginPath();
    for (let x = startX; x <= viewRight; x += gs) {
      ctx.moveTo(x, viewTop);
      ctx.lineTo(x, viewBottom);
    }
    for (let y = startY; y <= viewBottom; y += gs) {
      ctx.moveTo(viewLeft, y);
      ctx.lineTo(viewRight, y);
    }
    ctx.stroke();

    // Major grid (every 5)
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1 / this.zoom;
    ctx.beginPath();
    const majorGs = gs * 5;
    const majorStartX = Math.floor(viewLeft / majorGs) * majorGs;
    const majorStartY = Math.floor(viewTop / majorGs) * majorGs;
    for (let x = majorStartX; x <= viewRight; x += majorGs) {
      ctx.moveTo(x, viewTop);
      ctx.lineTo(x, viewBottom);
    }
    for (let y = majorStartY; y <= viewBottom; y += majorGs) {
      ctx.moveTo(viewLeft, y);
      ctx.lineTo(viewRight, y);
    }
    ctx.stroke();

    // Origin crosshair
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1 / this.zoom;
    ctx.beginPath();
    ctx.moveTo(0, viewTop);
    ctx.lineTo(0, viewBottom);
    ctx.moveTo(viewLeft, 0);
    ctx.lineTo(viewRight, 0);
    ctx.stroke();
  }

  drawElement(ctx, el) {
    switch (el.type) {
      case 'wall':
        this.drawWall(ctx, el);
        break;
      case 'room':
        this.drawRoom(ctx, el);
        break;
      case 'door':
        Symbols.drawDoor(ctx, el.x, el.y, el.width, el.angle, { swing: el.swing });
        break;
      case 'window':
        Symbols.drawWindow(ctx, el.x, el.y, el.width, el.angle);
        break;
      case 'dimension':
        this.drawDimensionElement(ctx, el);
        break;
      case 'text':
        this.drawText(ctx, el);
        break;
      case 'fixture':
        Symbols.drawFixture(ctx, el.fixtureType, el.x, el.y, el.w, el.h, el.angle);
        break;
    }
  }

  drawWall(ctx, wall) {
    ctx.strokeStyle = '#e8eaed';
    ctx.lineWidth = wall.thickness;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();

    // Wall fill pattern for thickness
    if (wall.thickness >= 6) {
      ctx.strokeStyle = '#c0c4ca';
      ctx.lineWidth = wall.thickness - 2;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();

      ctx.strokeStyle = '#d8dadd';
      ctx.lineWidth = wall.thickness - 4;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    }

    // Endpoints
    ctx.fillStyle = '#e8eaed';
    ctx.beginPath();
    ctx.arc(wall.x1, wall.y1, wall.thickness / 2, 0, Math.PI * 2);
    ctx.arc(wall.x2, wall.y2, wall.thickness / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRoom(ctx, room) {
    const { x, y, w, h, wallThickness } = room;

    // Room fill
    ctx.fillStyle = 'rgba(74,158,255,0.03)';
    ctx.fillRect(x, y, w, h);

    // Walls
    ctx.strokeStyle = '#e8eaed';
    ctx.lineWidth = wallThickness;
    ctx.lineJoin = 'miter';
    ctx.strokeRect(x, y, w, h);

    // Inner wall line
    if (wallThickness >= 6) {
      ctx.strokeStyle = '#c0c4ca';
      ctx.lineWidth = wallThickness - 2;
      ctx.strokeRect(x, y, w, h);

      ctx.strokeStyle = '#d8dadd';
      ctx.lineWidth = wallThickness - 4;
      ctx.strokeRect(x, y, w, h);
    }

    // Room label
    if (room.label) {
      ctx.fillStyle = 'rgba(232,234,237,0.6)';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(room.label, x + w / 2, y + h / 2);
    }
  }

  drawDimensionElement(ctx, dim) {
    const lengthPx = dim.length;
    // 1px = 1cm, convert to display unit
    const label = dim.label || Utils.formatDimension(lengthPx, dim.unit);
    Symbols.drawDimension(ctx, dim.x1, dim.y1, dim.x2, dim.y2, label, { offset: dim.offset });
  }

  drawText(ctx, el) {
    ctx.fillStyle = '#e8eaed';
    ctx.font = `${el.fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(el.text, el.x, el.y);
  }

  drawSelection(ctx, el) {
    const b = el.getBounds();
    const pad = 6;

    ctx.save();
    ctx.strokeStyle = '#4a9eff';
    ctx.lineWidth = 1.5 / this.zoom;
    ctx.setLineDash([4 / this.zoom, 4 / this.zoom]);
    ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
    ctx.setLineDash([]);

    // Resize handles
    ctx.fillStyle = '#4a9eff';
    const hs = 5 / this.zoom;
    const handles = [
      { x: b.x - pad, y: b.y - pad },
      { x: b.x + b.w + pad, y: b.y - pad },
      { x: b.x + b.w + pad, y: b.y + b.h + pad },
      { x: b.x - pad, y: b.y + b.h + pad }
    ];

    for (const h of handles) {
      ctx.fillRect(h.x - hs, h.y - hs, hs * 2, hs * 2);
    }

    ctx.restore();
  }

  // Draw overlay for active tool feedback
  drawOverlay(data = {}) {
    const octx = this.octx;
    octx.clearRect(0, 0, this.width, this.height);

    if (!data.type) return;

    octx.save();
    octx.translate(this.panX, this.panY);
    octx.scale(this.zoom, this.zoom);

    switch (data.type) {
      case 'wall-preview':
        octx.strokeStyle = 'rgba(74,158,255,0.6)';
        octx.lineWidth = 6;
        octx.lineCap = 'round';
        octx.setLineDash([8, 4]);
        octx.beginPath();
        octx.moveTo(data.x1, data.y1);
        octx.lineTo(data.x2, data.y2);
        octx.stroke();
        octx.setLineDash([]);

        // Length indicator
        const len = Utils.distance(data.x1, data.y1, data.x2, data.y2);
        if (len > 5) {
          const label = Utils.formatDimension(len, 'ft');
          const mx = (data.x1 + data.x2) / 2;
          const my = (data.y1 + data.y2) / 2;
          octx.fillStyle = 'rgba(74,158,255,0.9)';
          octx.font = '12px sans-serif';
          octx.textAlign = 'center';
          octx.fillText(label, mx, my - 12);
        }
        break;

      case 'room-preview':
        octx.strokeStyle = 'rgba(74,158,255,0.6)';
        octx.lineWidth = 6;
        octx.setLineDash([8, 4]);
        octx.strokeRect(data.x, data.y, data.w, data.h);
        octx.setLineDash([]);

        // Dimensions
        octx.fillStyle = 'rgba(74,158,255,0.9)';
        octx.font = '12px sans-serif';
        octx.textAlign = 'center';
        const wLabel = Utils.formatDimension(Math.abs(data.w), 'ft');
        const hLabel = Utils.formatDimension(Math.abs(data.h), 'ft');
        octx.fillText(wLabel, data.x + data.w / 2, data.y - 10);
        octx.fillText(hLabel, data.x + data.w + 15, data.y + data.h / 2);
        break;

      case 'dimension-preview':
        Symbols.drawDimension(octx, data.x1, data.y1, data.x2, data.y2, '', { offset: 25 });
        break;

      case 'crosshair':
        octx.strokeStyle = 'rgba(74,158,255,0.3)';
        octx.lineWidth = 0.5 / this.zoom;
        const viewLeft = -this.panX / this.zoom;
        const viewTop = -this.panY / this.zoom;
        const viewRight = viewLeft + this.width / this.zoom;
        const viewBottom = viewTop + this.height / this.zoom;
        octx.beginPath();
        octx.moveTo(data.x, viewTop);
        octx.lineTo(data.x, viewBottom);
        octx.moveTo(viewLeft, data.y);
        octx.lineTo(viewRight, data.y);
        octx.stroke();
        break;
    }

    octx.restore();
  }

  // Zoom methods
  setZoom(newZoom, centerX, centerY) {
    const oldZoom = this.zoom;
    this.zoom = Utils.clamp(newZoom, 0.1, 5);

    if (centerX !== undefined && centerY !== undefined) {
      this.panX = centerX - (centerX - this.panX) * (this.zoom / oldZoom);
      this.panY = centerY - (centerY - this.panY) * (this.zoom / oldZoom);
    }
  }

  zoomIn(centerX, centerY) {
    this.setZoom(this.zoom * 1.15, centerX || this.width / 2, centerY || this.height / 2);
  }

  zoomOut(centerX, centerY) {
    this.setZoom(this.zoom / 1.15, centerX || this.width / 2, centerY || this.height / 2);
  }

  fitToContent(elements) {
    if (elements.length === 0) {
      this.zoom = 1;
      this.panX = this.width / 2;
      this.panY = this.height / 2;
      return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of elements) {
      const b = el.getBounds();
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }

    const contentW = maxX - minX + 100;
    const contentH = maxY - minY + 100;
    const scaleX = this.width / contentW;
    const scaleY = this.height / contentH;
    this.zoom = Math.min(scaleX, scaleY, 2);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.panX = this.width / 2 - cx * this.zoom;
    this.panY = this.height / 2 - cy * this.zoom;
  }
}
