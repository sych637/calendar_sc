export class StorageService {
  constructor(tg) {
    this.tg = tg;
    this.hasCloud = Boolean(tg && tg.CloudStorage && tg.initData);
    this.cache = {};
    this.configCache = null;
  }

  getModeDescription() {
    return this.hasCloud
      ? "Синхронизация: Telegram CloudStorage"
      : "Локальный режим (браузер): localStorage";
  }

  isAllowedYear(year) {
    const currentYear = new Date().getFullYear();
    return year >= currentYear - 1 && year <= currentYear + 1;
  }

  isAllowedMonthKey(monthKey) {
    const match = /^(\d{4})-\d{2}$/.exec(monthKey);
    if (!match) return false;
    return this.isAllowedYear(Number(match[1]));
  }

  // Удаляет все месяцы, которые не входят в [прошлый год, текущий год, следующий год]
  async cleanupOldYears() {
    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 1;
    const maxYear = currentYear + 1;

    if (this.hasCloud) {
      const keys = await new Promise((resolve) => {
        this.tg.CloudStorage.getKeys((err, list) => {
          resolve(!err && Array.isArray(list) ? list : []);
        });
      });

      const keysToDelete = keys.filter((key) => {
        const match = /^(\d{4})-\d{2}$/.exec(key);
        if (!match) return false;
        const y = Number(match[1]);
        return y < minYear || y > maxYear;
      });

      if (keysToDelete.length > 0) {
        await new Promise((resolve) => {
          this.tg.CloudStorage.removeItems(keysToDelete, () => resolve());
        });
        for (const k of keysToDelete) {
          delete this.cache[k];
        }
      }
      return;
    }

    // Очистка localStorage для локального режима
    const prefix = "shift_cal_";
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const fullKey = localStorage.key(i);
      if (!fullKey || !fullKey.startsWith(prefix)) continue;
      const shortKey = fullKey.slice(prefix.length);
      const match = /^(\d{4})-\d{2}$/.exec(shortKey);
      if (match) {
        const y = Number(match[1]);
        if (y < minYear || y > maxYear) {
          toRemove.push(fullKey);
          delete this.cache[shortKey];
        }
      }
    }
    for (const fullKey of toRemove) {
      localStorage.removeItem(fullKey);
    }
  }

  async getConfig() {
    if (this.configCache) {
      return this.configCache;
    }

    let cfg = {};
    if (this.hasCloud) {
      cfg = await new Promise((resolve) => {
        this.tg.CloudStorage.getItem("shift_cfg", (err, val) => {
          if (err || !val) return resolve({});
          try {
            resolve(JSON.parse(val));
          } catch {
            resolve({});
          }
        });
      });
    } else {
      const raw = localStorage.getItem("shift_cal_shift_cfg");
      cfg = raw ? JSON.parse(raw) : {};
    }

    this.configCache = {
      bindings: cfg.bindings && typeof cfg.bindings === "object" ? cfg.bindings : {},
      vacation: cfg.vacation && typeof cfg.vacation === "object" ? cfg.vacation : { from: "", to: "" }
    };
    return this.configCache;
  }

  async saveConfig(cfgObj) {
    const normalized = {
      bindings: cfgObj.bindings && typeof cfgObj.bindings === "object" ? cfgObj.bindings : {},
      vacation: cfgObj.vacation && typeof cfgObj.vacation === "object" ? cfgObj.vacation : { from: "", to: "" }
    };
    const json = JSON.stringify(normalized);

    if (json.length > 4096) {
      alert("Слишком много настроек или мест работы для CloudStorage.");
      return false;
    }

    if (this.hasCloud) {
      const saved = await new Promise((resolve) => {
        this.tg.CloudStorage.setItem("shift_cfg", json, (err, ok) => {
          if (err) {
            alert("Ошибка сохранения настроек в Telegram CloudStorage");
            resolve(false);
          } else {
            resolve(Boolean(ok));
          }
        });
      });
      if (saved) this.configCache = normalized;
      return saved;
    }

    localStorage.setItem("shift_cal_shift_cfg", json);
    this.configCache = normalized;
    return true;
  }

  async getMonth(monthKey) {
    if (!this.isAllowedMonthKey(monthKey)) {
      return {};
    }

    if (this.cache[monthKey]) {
      return this.cache[monthKey];
    }

    let data = {};
    if (this.hasCloud) {
      data = await new Promise((resolve) => {
        this.tg.CloudStorage.getItem(monthKey, (err, val) => {
          if (err || !val) return resolve({});
          try {
            resolve(JSON.parse(val));
          } catch {
            resolve({});
          }
        });
      });
    } else {
      const raw = localStorage.getItem("shift_cal_" + monthKey);
      data = raw ? JSON.parse(raw) : {};
    }

    this.cache[monthKey] = data;
    return data;
  }

  async saveMonth(monthKey, dataObj) {
    // Если год выходит за пределы [прошлый, текущий, следующий] — не сохраняем
    if (!this.isAllowedMonthKey(monthKey)) {
      const currentYear = new Date().getFullYear();
      alert(`Сохранение доступно только за ${currentYear - 1}, ${currentYear} и ${currentYear + 1} годы.`);
      return false;
    }

    const json = JSON.stringify(dataObj);
    if (json.length > 4096) {
      alert("Превышен лимит 4096 символов за месяц в CloudStorage. Сократи комментарии или описания.");
      return false;
    }

    if (this.hasCloud) {
      const saved = await new Promise((resolve) => {
        this.tg.CloudStorage.setItem(monthKey, json, (err, ok) => {
          if (err) {
            alert("Ошибка сохранения в Telegram CloudStorage");
            resolve(false);
          } else {
            resolve(Boolean(ok));
          }
        });
      });
      if (saved) this.cache[monthKey] = dataObj;
      return saved;
    }

    localStorage.setItem("shift_cal_" + monthKey, json);
    this.cache[monthKey] = dataObj;
    return true;
  }
}
