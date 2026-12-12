export class StorageService {
  constructor(tg) {
    this.tg = tg;
    this.hasCloud = Boolean(tg && tg.CloudStorage && tg.initData);
    this.cache = {};
  }

  getModeDescription() {
    return this.hasCloud
      ? "Синхронизация: Telegram CloudStorage"
      : "Локальный режим (браузер): localStorage";
  }

  async getMonth(monthKey) {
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
    const json = JSON.stringify(dataObj);
    if (json.length > 4096) {
      alert("Превышен лимит 4096 символов за месяц в CloudStorage. Сократи комментарии.");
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