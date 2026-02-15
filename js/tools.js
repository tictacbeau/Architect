/* ============================================
   Tools - Drawing tool implementations
   ============================================ */

class ToolManager {
  constructor(app) {
    this.app = app;
    this.currentTool = 'select';
    this.isDrawing = false;
    this.startX = 0;
    this.startY = 0;
    this.dragTarget = null;
    this.dragOffset = { x: 0, y: 0 };
    this.dragEndpoint = null;
    this.dragCorner = null;
    this.fixtureType = null;
  }

  setTool(tool) {
    this.currentTool = tool;
    this.isDrawing = false;
    this.dragTarget = null;

    // Update cursor
    const container = document.getElementById('canvas-container');
    switch (tool) {
      case 'select':
        container.style.cursor = 'default';
        break;
      case 'wall':
      case 'room':
      case 'dimension':
        container.style.cursor = 'crosshair';
        break;
      case 'door':
      case 'window':
      case 'fixture':
        container.style.cursor = 'copy';
        break;
      case 'text':
        container.style.cursor = 'text';
        break;
    }

    // Update UI buttons
    document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
    const btnId = `btn-${tool}`;
    const btn = document.getElementById(btnId);
    if (btn) btn.classList.add('active');

    // Mobile
    document.querySelectorAll('.mobile-tool').forEach(btn => btn.classList.remove('active'));
    const mobileBtn = document.querySelector(`.mobile-tool[data-tool="${tool}"]`);
    if (mobileBtn) mobileBtn.classList.add('active');

    // Toggle fixtures panel for fixture tool
    const fixturesPanel = document.getElementById('fixtures-panel');
    if (tool === 'fixture') {
      fixturesPanel.classList.add('open');
    }
  }

  // Mouse/Touch event handlers
  onPointerDown(worldX, worldY, event) {
    const renderer = this.app.renderer;
    const wx = renderer.snap(worldX);
    const wy = renderer.snap(worldY);

    switch (this.currentTool) {
      case 'select':
        this.handleSelectDown(worldX, worldY);
        break;
      case 'wall':
        this.isDrawing = true;
        this.startX = wx;
        this.startY = wy;
        break;
      case 'room':
        this.isDrawing = true;
        this.startX = wx;
        this.startY = wy;
        break;
      case 'door':
        this.placeDoor(wx, wy);
        break;
      case 'window':
        this.placeWindow(wx, wy);
        break;
      case 'dimension':
        if (!this.isDrawing) {
          this.isDrawing = true;
          this.startX = wx;
          this.startY = wy;
        } else {
          this.finishDimension(wx, wy);
        }
        break;
      case 'text':
        this.showTextModal(wx, wy);
        break;
      case 'fixture':
        if (this.fixtureType) {
          this.placeFixture(wx, wy);
        }
        break;
    }
  }

  onPointerMove(worldX, worldY, event) {
    const renderer = this.app.renderer;
    const wx = renderer.snap(worldX);
    const wy = renderer.snap(worldY);

    // Update cursor position display
    document.getElementById('cursor-pos').textContent =
      `${Math.round(worldX)}, ${Math.round(worldY)}`;

    switch (this.currentTool) {
      case 'select':
        if (this.isDrawing && this.dragTarget) {
          this.handleDrag(worldX, worldY);
        }
        break;
      case 'wall':
        if (this.isDrawing) {
          // Constrain to orthogonal if shift is held
          let ex = wx, ey = wy;
          if (event && event.shiftKey) {
            const angle = Utils.angle(this.startX, this.startY, wx, wy);
            const constrained = Utils.constrainAngle(angle);
            const len = Utils.distance(this.startX, this.startY, wx, wy);
            ex = this.startX + Math.cos(constrained) * len;
            ey = this.startY + Math.sin(constrained) * len;
          }
          renderer.drawOverlay({
            type: 'wall-preview',
            x1: this.startX, y1: this.startY,
            x2: ex, y2: ey
          });
        } else {
          renderer.drawOverlay({ type: 'crosshair', x: wx, y: wy });
        }
        break;
      case 'room':
        if (this.isDrawing) {
          renderer.drawOverlay({
            type: 'room-preview',
            x: Math.min(this.startX, wx),
            y: Math.min(this.startY, wy),
            w: Math.abs(wx - this.startX),
            h: Math.abs(wy - this.startY)
          });
        } else {
          renderer.drawOverlay({ type: 'crosshair', x: wx, y: wy });
        }
        break;
      case 'dimension':
        if (this.isDrawing) {
          renderer.drawOverlay({
            type: 'dimension-preview',
            x1: this.startX, y1: this.startY,
            x2: wx, y2: wy
          });
        } else {
          renderer.drawOverlay({ type: 'crosshair', x: wx, y: wy });
        }
        break;
      default:
        renderer.drawOverlay({ type: 'crosshair', x: wx, y: wy });
        break;
    }
  }

  onPointerUp(worldX, worldY, event) {
    const renderer = this.app.renderer;
    const wx = renderer.snap(worldX);
    const wy = renderer.snap(worldY);

    switch (this.currentTool) {
      case 'select':
        this.isDrawing = false;
        this.dragTarget = null;
        this.dragEndpoint = null;
        this.dragCorner = null;
        break;
      case 'wall':
        if (this.isDrawing) {
          let ex = wx, ey = wy;
          if (event && event.shiftKey) {
            const angle = Utils.angle(this.startX, this.startY, wx, wy);
            const constrained = Utils.constrainAngle(angle);
            const len = Utils.distance(this.startX, this.startY, wx, wy);
            ex = renderer.snap(this.startX + Math.cos(constrained) * len);
            ey = renderer.snap(this.startY + Math.sin(constrained) * len);
          }
          const wallLen = Utils.distance(this.startX, this.startY, ex, ey);
          if (wallLen > 5) {
            this.app.addElement(new WallElement(this.startX, this.startY, ex, ey));
          }
          this.isDrawing = false;
          renderer.drawOverlay({});
        }
        break;
      case 'room':
        if (this.isDrawing) {
          const rw = Math.abs(wx - this.startX);
          const rh = Math.abs(wy - this.startY);
          if (rw > 10 && rh > 10) {
            const rx = Math.min(this.startX, wx);
            const ry = Math.min(this.startY, wy);
            this.app.addElement(new RoomElement(rx, ry, rw, rh));
          }
          this.isDrawing = false;
          renderer.drawOverlay({});
        }
        break;
    }
  }

  // Select tool logic
  handleSelectDown(wx, wy) {
    const elements = this.app.elements;
    let found = null;

    // Check in reverse order (top elements first)
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.containsPoint(wx, wy)) {
        found = el;
        break;
      }
    }

    // Deselect all
    for (const el of elements) {
      el.selected = false;
    }

    if (found) {
      found.selected = true;
      this.isDrawing = true;
      this.dragTarget = found;

      // Check if near endpoint/corner for resize
      if (found.type === 'wall') {
        this.dragEndpoint = found.nearEndpoint(wx, wy);
      } else if (found.type === 'room') {
        this.dragCorner = found.nearCorner(wx, wy);
      }

      if (!this.dragEndpoint && !this.dragCorner) {
        // Calculate drag offset
        const b = found.getBounds();
        this.dragOffset = { x: wx - b.x, y: wy - b.y };
      }

      this.app.showProperties(found);
    } else {
      this.app.hideProperties();
    }

    this.app.render();
  }

  handleDrag(wx, wy) {
    const el = this.dragTarget;
    if (!el) return;

    const renderer = this.app.renderer;
    const sx = renderer.snap(wx);
    const sy = renderer.snap(wy);

    if (el.type === 'wall') {
      if (this.dragEndpoint === 'start') {
        el.x1 = sx;
        el.y1 = sy;
      } else if (this.dragEndpoint === 'end') {
        el.x2 = sx;
        el.y2 = sy;
      } else {
        const dx = sx - renderer.snap(el.x1 + this.dragOffset.x - (el.getBounds().x - el.x1));
        const dy = sy - renderer.snap(el.y1 + this.dragOffset.y - (el.getBounds().y - el.y1));
        // Move whole wall by delta from start
        const bx = renderer.snap(wx - this.dragOffset.x);
        const by = renderer.snap(wy - this.dragOffset.y);
        const dxx = bx - (el.x1 - el.thickness);
        const dyy = by - (el.y1 - el.thickness);
        el.x1 += dxx;
        el.y1 += dyy;
        el.x2 += dxx;
        el.y2 += dyy;
        this.dragOffset = { x: wx - (el.x1 - el.thickness), y: wy - (el.y1 - el.thickness) };
      }
    } else if (el.type === 'room') {
      if (this.dragCorner) {
        const { x, y, w, h } = el;
        switch (this.dragCorner) {
          case 'tl':
            el.w += el.x - sx;
            el.h += el.y - sy;
            el.x = sx;
            el.y = sy;
            break;
          case 'tr':
            el.w = sx - el.x;
            el.h += el.y - sy;
            el.y = sy;
            break;
          case 'br':
            el.w = sx - el.x;
            el.h = sy - el.y;
            break;
          case 'bl':
            el.w += el.x - sx;
            el.x = sx;
            el.h = sy - el.y;
            break;
        }
      } else {
        el.x = renderer.snap(wx - this.dragOffset.x);
        el.y = renderer.snap(wy - this.dragOffset.y);
      }
    } else if (el.type === 'door' || el.type === 'window') {
      el.x = sx;
      el.y = sy;
    } else if (el.type === 'fixture') {
      el.x = renderer.snap(wx - this.dragOffset.x);
      el.y = renderer.snap(wy - this.dragOffset.y);
    } else if (el.type === 'text') {
      el.x = sx;
      el.y = sy;
    } else if (el.type === 'dimension') {
      // Move whole dimension
      const dx = sx - renderer.snap(this.dragOffset.x);
      const dy = sy - renderer.snap(this.dragOffset.y);
      el.x1 = renderer.snap(wx - this.dragOffset.x);
      el.y1 = renderer.snap(wy - this.dragOffset.y);
      const lenX = el.x2 - el.x1;
      const lenY = el.y2 - el.y1;
    }

    this.app.render();
    this.app.showProperties(el);
  }

  // Place door on nearest wall
  placeDoor(wx, wy) {
    // Find nearest wall
    const wall = this.findNearestWall(wx, wy, 30);
    if (wall) {
      const angle = wall.angle;
      const door = new DoorElement(wx, wy, 36, angle);
      this.app.addElement(door);
    } else {
      // Place freestanding
      const door = new DoorElement(wx, wy, 36, 0);
      this.app.addElement(door);
    }
  }

  placeWindow(wx, wy) {
    const wall = this.findNearestWall(wx, wy, 30);
    if (wall) {
      const angle = wall.angle;
      const win = new WindowElement(wx, wy, 40, angle);
      this.app.addElement(win);
    } else {
      const win = new WindowElement(wx, wy, 40, 0);
      this.app.addElement(win);
    }
  }

  findNearestWall(wx, wy, maxDist) {
    let nearest = null;
    let minDist = maxDist;

    for (const el of this.app.elements) {
      if (el.type === 'wall') {
        const dist = Utils.pointToSegmentDist(wx, wy, el.x1, el.y1, el.x2, el.y2);
        if (dist < minDist) {
          minDist = dist;
          nearest = el;
        }
      }
      if (el.type === 'room') {
        for (const w of el.getWalls()) {
          const dist = Utils.pointToSegmentDist(wx, wy, w.x1, w.y1, w.x2, w.y2);
          if (dist < minDist) {
            minDist = dist;
            nearest = { angle: Utils.angle(w.x1, w.y1, w.x2, w.y2) };
          }
        }
      }
    }

    return nearest;
  }

  finishDimension(wx, wy) {
    const len = Utils.distance(this.startX, this.startY, wx, wy);
    if (len > 5) {
      const dim = new DimensionElement(this.startX, this.startY, wx, wy);

      // Show modal to set custom length
      this.app.showDimensionModal(dim);
    }
    this.isDrawing = false;
    this.app.renderer.drawOverlay({});
  }

  showTextModal(wx, wy) {
    this.textX = wx;
    this.textY = wy;
    const modal = document.getElementById('text-modal');
    modal.classList.remove('hidden');
    document.getElementById('text-input').value = '';
    document.getElementById('text-input').focus();
  }

  placeFixture(wx, wy) {
    const size = FIXTURE_SIZES[this.fixtureType] || { w: 40, h: 40 };
    const fixture = new FixtureElement(
      this.fixtureType,
      wx - size.w / 2,
      wy - size.h / 2,
      size.w,
      size.h
    );
    this.app.addElement(fixture);
  }
}
