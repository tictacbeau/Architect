/* ============================================
   History - Undo/Redo system
   ============================================ */

class History {
  constructor(maxSize = 50) {
    this.states = [];
    this.index = -1;
    this.maxSize = maxSize;
  }

  push(state) {
    // Remove any redo states
    this.states = this.states.slice(0, this.index + 1);

    // Add new state
    this.states.push(Utils.clone(state));
    this.index++;

    // Trim if exceeding max
    if (this.states.length > this.maxSize) {
      this.states.shift();
      this.index--;
    }
  }

  undo() {
    if (this.index > 0) {
      this.index--;
      return Utils.clone(this.states[this.index]);
    }
    return null;
  }

  redo() {
    if (this.index < this.states.length - 1) {
      this.index++;
      return Utils.clone(this.states[this.index]);
    }
    return null;
  }

  canUndo() {
    return this.index > 0;
  }

  canRedo() {
    return this.index < this.states.length - 1;
  }

  clear() {
    this.states = [];
    this.index = -1;
  }
}
