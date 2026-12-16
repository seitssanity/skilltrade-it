// Простое хранилище данных в JSON-файле. Подходит для демонстрации и локального запуска.
const fs = require('node:fs');
const path = require('node:path');

class Store {
  constructor(file) {
    this.file = file;
    this.data = null;
  }

  load() {
    if (!fs.existsSync(this.file)) {
      const { createSeedData } = require('./seed');
      this.data = createSeedData();
      this.save();
    } else {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    }
    return this.data;
  }

  save() {
    const dir = path.dirname(this.file);
    if (dir && dir !== '.' && !fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const temp = `${this.file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(temp, this.file);
  }

  id(prefix) {
    this.data.meta = this.data.meta || {};
    this.data.meta.seq = (this.data.meta.seq || 1000) + 1;
    return `${prefix}${this.data.meta.seq}`;
  }
}

module.exports = Store;
