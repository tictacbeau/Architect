/* ============================================
   Elements - Data model for drawing elements
   ============================================ */

class DrawingElement {
  constructor(type, props = {}) {
    this.id = Utils.uid();
    this.type = type;
    this.selected = false;
    this.locked = false;
    Object.assign(this, props);
  }

  getBounds() {
    return { x: 0, y: 0, w: 0, h: 0 };
  }

  containsPoint(px, py) {
    const b = this.getBounds();
    return Utils.pointInRect(px, py, b.x, b.y, b.w, b.h);
  }
}

class WallElement extends DrawingElement {
  constructor(x1, y1, x2, y2, thickness = 6) {
    super('wall', { x1, y1, x2, y2, thickness });
  }

  get length() {
    return Utils.distance(this.x1, this.y1, this.x2, this.y2);
  }

  get angle() {
    return Utils.angle(this.x1, this.y1, this.x2, this.y2);
  }

  getBounds() {
    const t = this.thickness;
    return {
      x: Math.min(this.x1, this.x2) - t,
      y: Math.min(this.y1, this.y2) - t,
      w: Math.abs(this.x2 - this.x1) + t * 2,
      h: Math.abs(this.y2 - this.y1) + t * 2
    };
  }

  containsPoint(px, py) {
    return Utils.pointToSegmentDist(px, py, this.x1, this.y1, this.x2, this.y2) <= this.thickness + 4;
  }

  nearEndpoint(px, py, threshold = 10) {
    if (Utils.nearPoint(px, py, this.x1, this.y1, threshold)) return 'start';
    if (Utils.nearPoint(px, py, this.x2, this.y2, threshold)) return 'end';
    return null;
  }
}

class RoomElement extends DrawingElement {
  constructor(x, y, w, h, wallThickness = 6) {
    super('room', { x, y, w, h, wallThickness, label: '' });
  }

  getBounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  getWalls() {
    const { x, y, w, h } = this;
    return [
      { x1: x, y1: y, x2: x + w, y2: y },         // top
      { x1: x + w, y1: y, x2: x + w, y2: y + h },  // right
      { x1: x + w, y1: y + h, x2: x, y2: y + h },  // bottom
      { x1: x, y1: y + h, x2: x, y2: y }            // left
    ];
  }

  containsPoint(px, py) {
    const walls = this.getWalls();
    for (const wall of walls) {
      if (Utils.pointToSegmentDist(px, py, wall.x1, wall.y1, wall.x2, wall.y2) <= this.wallThickness + 4) {
        return true;
      }
    }
    // Also check interior
    return Utils.pointInRect(px, py, this.x, this.y, this.w, this.h);
  }

  nearCorner(px, py, threshold = 10) {
    const { x, y, w, h } = this;
    const corners = [
      { name: 'tl', cx: x, cy: y },
      { name: 'tr', cx: x + w, cy: y },
      { name: 'br', cx: x + w, cy: y + h },
      { name: 'bl', cx: x, cy: y + h }
    ];
    for (const c of corners) {
      if (Utils.nearPoint(px, py, c.cx, c.cy, threshold)) return c.name;
    }
    return null;
  }
}

class DoorElement extends DrawingElement {
  constructor(x, y, width = 36, angle = 0, swing = 'left') {
    super('door', { x, y, width, angle, swing });
  }

  getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.width / 2,
      w: this.width,
      h: this.width
    };
  }

  containsPoint(px, py) {
    return Utils.distance(px, py, this.x, this.y) <= this.width;
  }
}

class WindowElement extends DrawingElement {
  constructor(x, y, width = 40, angle = 0) {
    super('window', { x, y, width, angle });
  }

  getBounds() {
    return {
      x: this.x - 5,
      y: this.y - 5,
      w: this.width + 10,
      h: 10
    };
  }

  containsPoint(px, py) {
    // Transform point to local coords
    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    const dx = px - this.x;
    const dy = py - this.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return lx >= -5 && lx <= this.width + 5 && ly >= -10 && ly <= 10;
  }
}

class DimensionElement extends DrawingElement {
  constructor(x1, y1, x2, y2, label = '', offset = 25) {
    super('dimension', { x1, y1, x2, y2, label, offset, unit: 'ft' });
  }

  get length() {
    return Utils.distance(this.x1, this.y1, this.x2, this.y2);
  }

  getBounds() {
    return {
      x: Math.min(this.x1, this.x2) - 30,
      y: Math.min(this.y1, this.y2) - 30,
      w: Math.abs(this.x2 - this.x1) + 60,
      h: Math.abs(this.y2 - this.y1) + 60
    };
  }

  containsPoint(px, py) {
    return Utils.pointToSegmentDist(px, py, this.x1, this.y1, this.x2, this.y2) <= 15;
  }
}

class TextElement extends DrawingElement {
  constructor(x, y, text = '', fontSize = 14) {
    super('text', { x, y, text, fontSize });
  }

  getBounds() {
    const w = this.text.length * this.fontSize * 0.6;
    const h = this.fontSize * 1.4;
    return { x: this.x, y: this.y - h, w, h };
  }
}

class FixtureElement extends DrawingElement {
  constructor(fixtureType, x, y, w, h, angle = 0) {
    super('fixture', { fixtureType, x, y, w, h, angle });
  }

  getBounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  containsPoint(px, py) {
    // Handle rotated bounds
    if (this.angle) {
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      const rp = Utils.rotatePoint(px, py, cx, cy, -this.angle);
      return Utils.pointInRect(rp.x, rp.y, this.x, this.y, this.w, this.h);
    }
    return Utils.pointInRect(px, py, this.x, this.y, this.w, this.h);
  }
}

// Default fixture sizes (in pixels at 1:1 zoom, roughly cm)
const FIXTURE_SIZES = {
  'sink': { w: 50, h: 40 },
  'stove': { w: 60, h: 60 },
  'fridge': { w: 60, h: 70 },
  'counter': { w: 80, h: 30 },
  'toilet': { w: 40, h: 55 },
  'bathtub': { w: 70, h: 170 },
  'shower': { w: 90, h: 90 },
  'basin': { w: 50, h: 40 },
  'bed-single': { w: 90, h: 190 },
  'bed-double': { w: 140, h: 190 },
  'table': { w: 100, h: 80 },
  'sofa': { w: 180, h: 80 },
  'outlet': { w: 20, h: 20 },
  'switch': { w: 20, h: 20 },
  'light': { w: 24, h: 24 },
  'ceiling-fan': { w: 40, h: 40 }
};
