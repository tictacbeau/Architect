/* ============================================
   Symbols - Architectural symbol rendering
   ============================================ */

const Symbols = {
  // Draw a door symbol on canvas context
  drawDoor(ctx, x, y, width, angle, options = {}) {
    const { blueprint = false, swing = 'left' } = options;
    const color = blueprint ? '#4a9eff' : '#e8eaed';

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Door opening (break in wall)
    ctx.strokeStyle = blueprint ? '#1a3a5c' : '#1a1d23';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.stroke();

    // Door leaf
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (swing === 'left') {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -width);
      // Swing arc
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, width, -Math.PI / 2, 0, false);
    } else {
      ctx.moveTo(width, 0);
      ctx.lineTo(width, -width);
      ctx.moveTo(width, 0);
      ctx.arc(width, 0, width, -Math.PI, -Math.PI / 2, false);
    }
    ctx.stroke();

    // Door hinge markers
    ctx.fillStyle = color;
    if (swing === 'left') {
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(width, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  },

  // Draw a window symbol
  drawWindow(ctx, x, y, width, angle, options = {}) {
    const { blueprint = false } = options;
    const color = blueprint ? '#4a9eff' : '#e8eaed';

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Window opening (break in wall)
    ctx.strokeStyle = blueprint ? '#1a3a5c' : '#1a1d23';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.stroke();

    // Window symbol - two parallel lines
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    // Outer lines
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(width, -4);
    ctx.moveTo(0, 4);
    ctx.lineTo(width, 4);
    ctx.stroke();

    // Glass panes (center line)
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // End caps
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 4);
    ctx.moveTo(width, -4);
    ctx.lineTo(width, 4);
    ctx.stroke();

    ctx.restore();
  },

  // Draw dimension line
  drawDimension(ctx, x1, y1, x2, y2, label, options = {}) {
    const { blueprint = false, offset = 20 } = options;
    const color = blueprint ? '#ffffff' : '#ff9800';

    const angle = Utils.angle(x1, y1, x2, y2);
    const perpAngle = angle + Math.PI / 2;
    const ox = Math.cos(perpAngle) * offset;
    const oy = Math.sin(perpAngle) * offset;

    const sx = x1 + ox;
    const sy = y1 + oy;
    const ex = x2 + ox;
    const ey = y2 + oy;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    // Extension lines
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(sx, sy);
    ctx.moveTo(x2, y2);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dimension line
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Arrowheads / ticks
    const tickLen = 6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(angle - Math.PI / 4) * tickLen, sy - Math.sin(angle - Math.PI / 4) * tickLen);
    ctx.lineTo(sx + Math.cos(angle - Math.PI / 4) * tickLen, sy + Math.sin(angle - Math.PI / 4) * tickLen);
    ctx.moveTo(ex - Math.cos(angle - Math.PI / 4) * tickLen, ey - Math.sin(angle - Math.PI / 4) * tickLen);
    ctx.lineTo(ex + Math.cos(angle - Math.PI / 4) * tickLen, ey + Math.sin(angle - Math.PI / 4) * tickLen);
    ctx.stroke();

    // Label
    if (label) {
      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2;

      ctx.save();
      ctx.translate(mx, my);

      let textAngle = angle;
      if (textAngle > Math.PI / 2 || textAngle < -Math.PI / 2) {
        textAngle += Math.PI;
      }
      ctx.rotate(textAngle);

      // Background
      const textW = ctx.measureText(label).width + 8;
      ctx.fillStyle = blueprint ? '#1a3a5c' : '#1a1d23';
      ctx.fillRect(-textW / 2, -16, textW, 16);

      ctx.fillStyle = color;
      ctx.fillText(label, 0, -2);
      ctx.restore();
    }

    ctx.restore();
  },

  // Draw fixture symbols
  drawFixture(ctx, type, x, y, w, h, angle, options = {}) {
    const { blueprint = false, preview = false } = options;
    const color = blueprint ? '#4a9eff' : '#e8eaed';
    const fillColor = blueprint ? 'rgba(74,158,255,0.1)' : 'rgba(232,234,237,0.05)';

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.strokeStyle = color;
    ctx.fillStyle = fillColor;
    ctx.lineWidth = preview ? 1 : 1.5;

    const drawW = preview ? 40 : w;
    const drawH = preview ? 40 : h;
    const cx = preview ? 0 : drawW / 2;
    const cy = preview ? 0 : drawH / 2;
    const hw = drawW / 2;
    const hh = drawH / 2;

    switch (type) {
      case 'sink':
        // Oval sink
        ctx.beginPath();
        ctx.ellipse(cx, cy, hw * 0.8, hh * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Drain
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Faucet
        ctx.beginPath();
        ctx.arc(cx, cy - hh * 0.5, 4, 0, Math.PI, true);
        ctx.stroke();
        break;

      case 'stove':
        // Outer rect
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // 4 burners
        const br = Math.min(hw, hh) * 0.3;
        ctx.beginPath();
        ctx.arc(cx - hw * 0.4, cy - hh * 0.4, br, 0, Math.PI * 2);
        ctx.arc(cx + hw * 0.4, cy - hh * 0.4, br, 0, Math.PI * 2);
        ctx.arc(cx - hw * 0.4, cy + hh * 0.4, br, 0, Math.PI * 2);
        ctx.arc(cx + hw * 0.4, cy + hh * 0.4, br, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'fridge':
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy - hh * 0.2);
        ctx.lineTo(cx + hw, cy - hh * 0.2);
        ctx.stroke();
        // Handle
        ctx.beginPath();
        ctx.moveTo(cx + hw * 0.6, cy - hh * 0.8);
        ctx.lineTo(cx + hw * 0.6, cy - hh * 0.3);
        ctx.moveTo(cx + hw * 0.6, cy + hh * 0.1);
        ctx.lineTo(cx + hw * 0.6, cy + hh * 0.8);
        ctx.stroke();
        break;

      case 'counter':
        ctx.fillRect(cx - hw, cy - hh, drawW, drawH);
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        break;

      case 'toilet':
        // Tank
        ctx.strokeRect(cx - hw * 0.7, cy - hh, drawW * 0.7, drawH * 0.35);
        // Bowl
        ctx.beginPath();
        ctx.ellipse(cx, cy + hh * 0.2, hw * 0.65, hh * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Seat
        ctx.beginPath();
        ctx.ellipse(cx, cy + hh * 0.2, hw * 0.5, hh * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'bathtub':
        // Outer rounded rect
        const r = Math.min(hw, hh) * 0.3;
        ctx.beginPath();
        ctx.moveTo(cx - hw + r, cy - hh);
        ctx.arcTo(cx + hw, cy - hh, cx + hw, cy + hh, r);
        ctx.arcTo(cx + hw, cy + hh, cx - hw, cy + hh, r);
        ctx.arcTo(cx - hw, cy + hh, cx - hw, cy - hh, r);
        ctx.arcTo(cx - hw, cy - hh, cx + hw, cy - hh, r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner shape
        ctx.beginPath();
        const ir = r * 0.5;
        const m = 6;
        ctx.moveTo(cx - hw + m + ir, cy - hh + m);
        ctx.arcTo(cx + hw - m, cy - hh + m, cx + hw - m, cy + hh - m, ir);
        ctx.arcTo(cx + hw - m, cy + hh - m, cx - hw + m, cy + hh - m, ir);
        ctx.arcTo(cx - hw + m, cy + hh - m, cx - hw + m, cy - hh + m, ir);
        ctx.arcTo(cx - hw + m, cy - hh + m, cx + hw - m, cy - hh + m, ir);
        ctx.closePath();
        ctx.stroke();
        // Drain
        ctx.beginPath();
        ctx.arc(cx + hw * 0.5, cy, 3, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'shower':
        // Square base
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // Diagonal line (door)
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy - hh);
        ctx.lineTo(cx + hw, cy + hh);
        ctx.stroke();
        ctx.setLineDash([]);
        // Shower head
        ctx.beginPath();
        ctx.arc(cx - hw * 0.5, cy - hh * 0.5, 5, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'basin':
        // Small oval sink
        ctx.beginPath();
        ctx.ellipse(cx, cy, hw * 0.7, hh * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Counter
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // Drain
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 2, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'bed-single':
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // Pillow
        ctx.strokeRect(cx - hw * 0.7, cy - hh * 0.8, drawW * 0.7, drawH * 0.2);
        break;

      case 'bed-double':
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // Two pillows
        ctx.strokeRect(cx - hw * 0.9, cy - hh * 0.8, drawW * 0.4, drawH * 0.2);
        ctx.strokeRect(cx + hw * 0.1, cy - hh * 0.8, drawW * 0.4, drawH * 0.2);
        break;

      case 'table':
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH);
        // X pattern
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy - hh);
        ctx.lineTo(cx + hw, cy + hh);
        ctx.moveTo(cx + hw, cy - hh);
        ctx.lineTo(cx - hw, cy + hh);
        ctx.stroke();
        ctx.setLineDash([]);
        break;

      case 'sofa':
        // Back
        ctx.strokeRect(cx - hw, cy - hh, drawW, drawH * 0.3);
        // Seat
        ctx.strokeRect(cx - hw, cy - hh * 0.4, drawW, drawH * 0.7);
        // Arms
        ctx.strokeRect(cx - hw, cy - hh * 0.4, drawW * 0.15, drawH * 0.7);
        ctx.strokeRect(cx + hw * 0.7, cy - hh * 0.4, drawW * 0.15, drawH * 0.7);
        break;

      case 'outlet':
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(hw, hh) * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        // Prongs
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 4);
        ctx.lineTo(cx - 4, cy + 2);
        ctx.moveTo(cx + 4, cy - 4);
        ctx.lineTo(cx + 4, cy + 2);
        ctx.moveTo(cx - 2, cy + 5);
        ctx.arc(cx, cy + 5, 2, Math.PI, 0, true);
        ctx.stroke();
        break;

      case 'switch':
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(hw, hh) * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        // S
        ctx.font = `${Math.min(hw, hh) * 0.8}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText('S', cx, cy);
        break;

      case 'light':
        // Circle with X
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(hw, hh) * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        const lr = Math.min(hw, hh) * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - lr, cy - lr);
        ctx.lineTo(cx + lr, cy + lr);
        ctx.moveTo(cx + lr, cy - lr);
        ctx.lineTo(cx - lr, cy + lr);
        ctx.stroke();
        break;

      case 'ceiling-fan':
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(hw, hh) * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        // Blades
        for (let i = 0; i < 4; i++) {
          const ba = (i * Math.PI) / 2;
          const bx = cx + Math.cos(ba) * hw * 0.4;
          const by = cy + Math.sin(ba) * hh * 0.4;
          ctx.beginPath();
          ctx.ellipse(bx, by, 3, hw * 0.3, ba, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Center
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  },

  // Draw all fixture previews in the panel
  initFixturePreviews() {
    document.querySelectorAll('.fixture-item').forEach(item => {
      const canvas = item.querySelector('.fixture-preview');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const type = item.dataset.fixture;
      ctx.clearRect(0, 0, 48, 48);
      this.drawFixture(ctx, type, 24, 24, 40, 40, 0, { preview: true });
    });
  }
};
