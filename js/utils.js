/* ============================================
   Utils - Math and geometry helpers
   ============================================ */

const Utils = {
  // Distance between two points
  distance(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
  },

  // Angle between two points (radians)
  angle(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  },

  // Snap value to grid
  snapToGrid(val, gridSize) {
    return Math.round(val / gridSize) * gridSize;
  },

  // Point to line segment distance
  pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return this.distance(px, py, x1, y1);

    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));

    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return this.distance(px, py, projX, projY);
  },

  // Check if point is inside rectangle
  pointInRect(px, py, rx, ry, rw, rh) {
    return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
  },

  // Check if point is near a line endpoint
  nearPoint(px, py, x, y, threshold = 8) {
    return this.distance(px, py, x, y) <= threshold;
  },

  // Clamp value
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  // Generate unique ID
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  },

  // Deep clone
  clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  // Convert units
  convertUnit(value, from, to) {
    // Everything internally in cm
    const toCm = { cm: 1, m: 100, ft: 30.48, in: 2.54 };
    const cmValue = value * toCm[from];
    return cmValue / toCm[to];
  },

  // Format dimension text
  formatDimension(valueCm, unit) {
    const converted = this.convertUnit(valueCm, 'cm', unit);
    if (unit === 'ft') {
      const feet = Math.floor(converted);
      const inches = Math.round((converted - feet) * 12);
      if (inches === 0) return `${feet}'`;
      if (feet === 0) return `${inches}"`;
      return `${feet}'-${inches}"`;
    }
    return `${converted.toFixed(1)}${unit}`;
  },

  // Rotate point around center
  rotatePoint(px, py, cx, cy, angleRad) {
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const dx = px - cx;
    const dy = py - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    };
  },

  // Line intersection
  lineIntersection(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 0.001) return null;

    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return {
        x: x1 + t * (x2 - x1),
        y: y1 + t * (y2 - y1)
      };
    }
    return null;
  },

  // Check if walls are parallel (within tolerance)
  areParallel(angle1, angle2, tolerance = 0.1) {
    const diff = Math.abs(angle1 - angle2) % Math.PI;
    return diff < tolerance || Math.abs(diff - Math.PI) < tolerance;
  },

  // Constrain angle to 0, 45, 90, 135, 180 degrees
  constrainAngle(angle) {
    const snapAngles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI,
      -(3 * Math.PI) / 4, -Math.PI / 2, -Math.PI / 4];
    let closest = snapAngles[0];
    let minDiff = Math.abs(angle - snapAngles[0]);

    for (const sa of snapAngles) {
      const diff = Math.abs(angle - sa);
      if (diff < minDiff) {
        minDiff = diff;
        closest = sa;
      }
    }
    return closest;
  }
};
