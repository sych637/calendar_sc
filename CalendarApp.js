import { ScheduleGenerator } from "./ScheduleGenerator.js";
import { DayModal } from "./DayModal.js";

const PALETTE = [
  { id: "violet", label: "Фиолетовый" },
  { id: "brown", label: "Коричневый" },
  { id: "yellow", label: "Жёлтый" },
  { id: "blue", label: "Синий" },
  { id: "green", label: "Зелёный" },
  { id: "red", label: "Красный" },
  { id: "orange", label: "Оранжевый" },
  { id: "cyan", label: "Бирюзовый" },
  { id: "pink", label: "Розовый" },
  { id: "white", label: "Белый" }
];

export class CalendarApp {
  constructor(storageService) {
    this.storage = storageService;
    this.tg = this.storage.tg || null;
    this.currentDate = new Date();
    this.currentDate.setDate(1);

    this.bindings = {}; // { [colorId]: "Московский 44" }
    this.vacationRange = { from: "", to: "" };
    this.editingColorId = null;

    this.monthSelectEl = document.getElementById("monthSelect");
    this.yearInputEl = document.getElementById("yearInput");
    this.daysGridEl = document.getElementById("daysGrid");
    this.shiftsCountEl = document.getElementById("shiftsCount");
    this.commentsCountEl = document.getElementById("commentsCount");
    this.scheduleSelectEl = document.getElementById("scheduleSelect");
    this.startDateInputEl = document.getElementById("startDateInput");
    this.scheduleLocationEl = document.getElementById("scheduleLocationInput");
    this.scheduleColorEl = document.getElementById("scheduleColorSelect");
    this.scheduleStartTimeEl = document.getElementById("scheduleStartTimeInput");
    this.scheduleEndTimeEl = document.getElementById("scheduleEndTimeInput");
    this.vacationFromEl = document.getElementById("vacationFromInput");
    this.vacationToEl = document.getElementById("vacationToInput");
    this.legendListEl = document.getElementById("legendList");
    this.datalistEl = document.getElementById("locationsDatalist");
    this.statusEl = document.getElementById("storageStatus");

    this.burgerBtnEl = document.getElementById("burgerBtn");
    this.burgerMenuEl = document.getElementById("burgerMenu");
    this.addHomeScreenBtnEl = document.getElementById("addHomeScreenBtn");
    this.homeScreenHintEl = document.getElementById("homeScreenHint");

    this.bindingModalEl = document.getElementById("bindingModal");
    this.bindingModalTitleEl = document.getElementById("bindingModalTitle");
    this.bindingActionEl = document.getElementById("bindingActionSelect");
    this.bindingColorFieldEl = document.getElementById("bindingColorField");
    this.bindingColorSelectEl = document.getElementById("bindingColorSelect");
    this.bindingLocationFieldEl = document.getElementById("bindingLocationField");
    this.bindingLocationInputEl = document.getElementById("bindingLocationInput");

    this.dayModal = new DayModal({
      colors: PALETTE,
      getBindings: () => this.bindings,
      onSelectColor: (colorId) => this.bindings[colorId] || "",
      onSave: (payload) => this.handleDaySave(payload)
    });
  }

  async init() {
    this.statusEl.textContent = this.storage.getModeDescription();

    if (typeof this.storage.cleanupOldYears === "function") {
      await this.storage.cleanupOldYears();
    }

    const cfg = await this.storage.getConfig();
    this.bindings = { ...cfg.bindings };
    this.vacationRange = { ...cfg.vacation };

    if (this.vacationRange.from) this.vacationFromEl.value = this.vacationRange.from;
    if (this.vacationRange.to) this.vacationToEl.value = this.vacationRange.to;

    await this.initHomeScreenSupport();
    this.bindEvents();
    this.refreshScheduleColorOptions();
    await this.render();
  }

  getColorMeta(colorId) {
    return PALETTE.find((c) => c.id === colorId) || PALETTE[0];
  }

  async initHomeScreenSupport() {
    const canAdd = Boolean(this.tg && typeof this.tg.addToHomeScreen === "function");
    if (!canAdd) {
      this.homeScreenHintEl.textContent =
        "Доступно в мобильном Telegram (Android / iOS) с актуальной версией приложения.";
      return;
    }

    const ver = parseFloat(this.tg.version || "0");
    if (ver < 8 || typeof this.tg.checkHomeScreenStatus !== "function") {
      return;
    }

    try {
      const status = await new Promise((resolve) => {
        let settled = false;
        const done = (val) => {
          if (!settled) {
            settled = true;
            resolve(val || "");
          }
        };

        try {
          const res = this.tg.checkHomeScreenStatus((cbStatus) => done(cbStatus));
          if (res && typeof res.then === "function") {
            res.then(done).catch(() => done(""));
          }
        } catch {
          done("");
        }
      });

      if (status === "added") {
        this.homeScreenHintEl.textContent = "Ярлык уже добавлен на экран.";
      } else if (status === "unsupported") {
        this.homeScreenHintEl.textContent = "На этом устройстве ярлыки не поддерживаются.";
      } else {
        this.homeScreenHintEl.textContent = "";
      }
    } catch {
      this.homeScreenHintEl.textContent = "";
    }
  }

  toggleBurgerMenu(forceState) {
    const isOpen = typeof forceState === "boolean"
      ? forceState
      : !this.burgerMenuEl.classList.contains("open");

    this.burgerMenuEl.classList.toggle("open", isOpen);
    this.burgerBtnEl.setAttribute("aria-expanded", String(isOpen));
  }

  handleAddToHomeScreen() {
    if (this.tg && typeof this.tg.addToHomeScreen === "function") {
      this.tg.addToHomeScreen();
      this.toggleBurgerMenu(false);
    } else {
      const msg = "Добавление ярлыка на главный экран работает в мобильном Telegram (Android / iOS).";
      if (this.tg && typeof this.tg.showAlert === "function") {
        this.tg.showAlert(msg);
      } else {
        alert(msg);
      }
    }
  }

  refreshScheduleColorOptions() {
    const locNorm = (this.scheduleLocationEl.value || "").trim().toLowerCase();
    const prevVal = this.scheduleColorEl.value;

    this.scheduleColorEl.innerHTML = "";
    for (const c of PALETTE) {
      if (c.id === "white") continue;
      const boundLoc = this.bindings[c.id] || "";
      const boundNorm = boundLoc.trim().toLowerCase();
      const isOccupiedByOther = Boolean(boundNorm && locNorm && boundNorm !== locNorm);

      const opt = document.createElement("option");
      opt.value = c.id;
      opt.disabled = isOccupiedByOther;
      opt.textContent = isOccupiedByOther
        ? `${c.label} (занят: ${boundLoc})`
        : boundLoc
          ? `${c.label} — ${boundLoc}`
          : c.label;
      this.scheduleColorEl.appendChild(opt);
    }

    if (prevVal && prevVal !== "white" && !this.scheduleColorEl.querySelector(`option[value="${prevVal}"]`)?.disabled) {
      this.scheduleColorEl.value = prevVal;
    }
  }

  async syncBinding(colorId, locationStr) {
    if (!colorId || colorId === "white") return true;
    const trimmedLoc = (locationStr || "").trim();
    if (!trimmedLoc) return true;

    const existingOwner = this.bindings[colorId];
    if (existingOwner && existingOwner.toLowerCase() !== trimmedLoc.toLowerCase()) {
      alert(`Цвет «${this.getColorMeta(colorId).label}» уже закреплён за местом «${existingOwner}».`);
      return false;
    }

    for (const [key, val] of Object.entries(this.bindings)) {
      if (key !== colorId && val.toLowerCase() === trimmedLoc.toLowerCase()) {
        delete this.bindings[key];
      }
    }

    this.bindings[colorId] = trimmedLoc;
    return await this.storage.saveConfig({
      bindings: this.bindings,
      vacation: this.vacationRange
    });
  }

  bindEvents() {
    this.burgerBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleBurgerMenu();
    });

    this.burgerMenuEl.addEventListener("click", (e) => e.stopPropagation());

    document.addEventListener("click", () => {
      if (this.burgerMenuEl.classList.contains("open")) {
        this.toggleBurgerMenu(false);
      }
    });

    this.addHomeScreenBtnEl.addEventListener("click", () => this.handleAddToHomeScreen());

    this.scheduleLocationEl.addEventListener("input", () => {
      this.refreshScheduleColorOptions();
    });

    this.scheduleColorEl.addEventListener("change", () => {
      const boundLoc = this.bindings[this.scheduleColorEl.value];
      if (boundLoc) {
        this.scheduleLocationEl.value = boundLoc;
        this.refreshScheduleColorOptions();
      }
    });

    this.monthSelectEl.addEventListener("change", () => {
      this.currentDate = new Date(this.currentDate.getFullYear(), Number(this.monthSelectEl.value), 1);
      this.render();
    });

    this.yearInputEl.addEventListener("change", () => this.commitYearInput());
    this.yearInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.commitYearInput();
        this.yearInputEl.blur();
      }
    });

    document.getElementById("prevMonthBtn").addEventListener("click", () => {
      this.currentDate.setMonth(this.currentDate.getMonth() - 1);
      this.render();
    });

    document.getElementById("nextMonthBtn").addEventListener("click", () => {
      this.currentDate.setMonth(this.currentDate.getMonth() + 1);
      this.render();
    });

    document.getElementById("todayBtn").addEventListener("click", () => {
      const now = new Date();
      this.currentDate = new Date(now.getFullYear(), now.getMonth(), 1);
      this.render();
    });

    document.getElementById("applyScheduleBtn").addEventListener("click", () => this.applySchedule());
    document.getElementById("applyVacationBtn").addEventListener("click", () => this.applyVacation());
    document.getElementById("clearVacationBtn").addEventListener("click", () => this.clearVacation());

    document.getElementById("closeBindingModalBtn").addEventListener("click", () => this.closeBindingModal());
    document.getElementById("cancelBindingModalBtn").addEventListener("click", () => this.closeBindingModal());
    document.getElementById("saveBindingBtn").addEventListener("click", () => this.saveBindingModal());
    this.bindingActionEl.addEventListener("change", () => this.toggleBindingModalMode());
  }

  commitYearInput() {
    const parsed = Number(this.yearInputEl.value);
    if (Number.isInteger(parsed) && parsed >= 1970 && parsed <= 2100) {
      if (parsed !== this.currentDate.getFullYear()) {
        this.currentDate = new Date(parsed, this.currentDate.getMonth(), 1);
        this.render();
      }
    } else {
      this.yearInputEl.value = String(this.currentDate.getFullYear());
    }
  }

  formatMonthKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  toIsoDate(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async handleDaySave({ day, w, t, s, e, l, c }) {
    const colorToUse = t === "white" ? "violet" : t;
    const bindingOk = await this.syncBinding(colorToUse, l);
    if (!bindingOk) return false;

    const monthKey = this.formatMonthKey(this.currentDate);
    const currentData = await this.storage.getMonth(monthKey);
    const updatedData = { ...currentData };
    const prev = updatedData[String(day)] || {};

    const hasAnyData = Boolean(w || c || s || e || l || prev.v);
    if (!hasAnyData) {
      delete updatedData[String(day)];
    } else {
      updatedData[String(day)] = {
        ...prev,
        w,
        t: prev.v ? "white" : colorToUse,
        s,
        e,
        l,
        c
      };
    }

    const ok = await this.storage.saveMonth(monthKey, updatedData);
    if (ok) {
      this.refreshScheduleColorOptions();
      await this.render();
    }
    return ok;
  }

  async applySchedule() {
    const schedule = this.scheduleSelectEl.value;
    const startStr = this.startDateInputEl.value;
    if (!startStr) return;

    const chosenColor = this.scheduleColorEl.value === "white" ? "violet" : this.scheduleColorEl.value;
    const chosenLocation = this.scheduleLocationEl.value.trim();
    const startTime = this.scheduleStartTimeEl ? this.scheduleStartTimeEl.value : "";
    const endTime = this.scheduleEndTimeEl ? this.scheduleEndTimeEl.value : "";

    const bindingOk = await this.syncBinding(chosenColor, chosenLocation);
    if (!bindingOk) return;

    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    const monthKey = this.formatMonthKey(this.currentDate);

    const existingData = await this.storage.getMonth(monthKey);
    const updatedData = ScheduleGenerator.generateMonth(
      year,
      month,
      schedule,
      startStr,
      {
        color: chosenColor,
        location: chosenLocation,
        startTime,
        endTime
      },
      existingData
    );

    const ok = await this.storage.saveMonth(monthKey, updatedData);
    if (ok) {
      this.refreshScheduleColorOptions();
      await this.render();
    }
  }

  async applyVacation() {
    const fromStr = this.vacationFromEl.value;
    const toStr = this.vacationToEl.value;
    if (!fromStr || !toStr) {
      alert("Укажи обе даты отпуска: с какого и по какой день.");
      return;
    }
    if (fromStr > toStr) {
      alert("Дата начала отпуска не может быть позже даты окончания.");
      return;
    }

    this.vacationRange = { from: fromStr, to: toStr };
    const cfgSaved = await this.storage.saveConfig({
      bindings: this.bindings,
      vacation: this.vacationRange
    });
    if (!cfgSaved) return;

    await this.paintVacationInMonth(this.currentDate.getFullYear(), this.currentDate.getMonth(), fromStr, toStr, true);
    await this.render();
  }

  async clearVacation() {
    this.vacationRange = { from: "", to: "" };
    this.vacationFromEl.value = "";
    this.vacationToEl.value = "";

    await this.storage.saveConfig({
      bindings: this.bindings,
      vacation: this.vacationRange
    });

    await this.paintVacationInMonth(this.currentDate.getFullYear(), this.currentDate.getMonth(), "", "", false);
    await this.render();
  }

  async paintVacationInMonth(year, month, fromStr, toStr, enable) {
    const monthKey = this.formatMonthKey(new Date(year, month, 1));
    const currentData = await this.storage.getMonth(monthKey);
    const updated = { ...currentData };
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = this.toIsoDate(year, month, day);
      const inRange = enable && fromStr && toStr && iso >= fromStr && iso <= toStr;
      const key = String(day);
      const prev = updated[key];

      if (inRange) {
        updated[key] = {
          ...(prev || {}),
          t: "white",
          v: 1
        };
      } else if (prev && prev.v) {
        const rest = { ...prev };
        delete rest.v;
        if (rest.t === "white") {
          rest.t = rest.w ? "violet" : "";
        }
        const hasOther = Boolean(rest.w || rest.c || rest.s || rest.e || rest.l);
        if (!hasOther) {
          delete updated[key];
        } else {
          updated[key] = rest;
        }
      }
    }

    await this.storage.saveMonth(monthKey, updated);
  }

  openBindingModal(colorId) {
    this.editingColorId = colorId;
    const meta = this.getColorMeta(colorId);
    const currentLoc = this.bindings[colorId] || "";

    this.bindingModalTitleEl.textContent = `${meta.label} — ${currentLoc || "без места"}`;
    this.bindingActionEl.value = "color";
    this.bindingLocationInputEl.value = currentLoc;

    this.bindingColorSelectEl.innerHTML = "";
    for (const c of PALETTE) {
      if (c.id === "white") continue;
      const occupiedByOther = Boolean(this.bindings[c.id] && c.id !== colorId);
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.disabled = occupiedByOther;
      opt.textContent = occupiedByOther
        ? `${c.label} (занят: ${this.bindings[c.id]})`
        : c.label;
      this.bindingColorSelectEl.appendChild(opt);
    }
    this.bindingColorSelectEl.value = colorId;

    this.toggleBindingModalMode();
    this.bindingModalEl.classList.add("open");
  }

  toggleBindingModalMode() {
    const mode = this.bindingActionEl.value;
    this.bindingColorFieldEl.style.display = mode === "color" ? "flex" : "none";
    this.bindingLocationFieldEl.style.display = mode === "location" ? "flex" : "none";
  }

  closeBindingModal() {
    this.bindingModalEl.classList.remove("open");
    this.editingColorId = null;
  }

  async saveBindingModal() {
    const oldColor = this.editingColorId;
    if (!oldColor) return;

    const mode = this.bindingActionEl.value;
    const oldLoc = this.bindings[oldColor] || "";
    const monthKey = this.formatMonthKey(this.currentDate);
    const monthData = { ...(await this.storage.getMonth(monthKey)) };

    if (mode === "color") {
      const newColor = this.bindingColorSelectEl.value;
      if (newColor && newColor !== oldColor) {
        delete this.bindings[oldColor];
        this.bindings[newColor] = oldLoc;

        for (const [dayKey, entry] of Object.entries(monthData)) {
          if (entry && entry.t === oldColor && !entry.v) {
            monthData[dayKey] = { ...entry, t: newColor };
          }
        }
        await this.storage.saveMonth(monthKey, monthData);
      }
    } else {
      const newLoc = this.bindingLocationInputEl.value.trim();
      if (!newLoc) {
        alert("Введи название места работы.");
        return;
      }
      this.bindings[oldColor] = newLoc;

      for (const [dayKey, entry] of Object.entries(monthData)) {
        if (entry && (entry.t === oldColor || (oldLoc && entry.l === oldLoc)) && !entry.v) {
          monthData[dayKey] = { ...entry, l: newLoc, t: oldColor };
        }
      }
      await this.storage.saveMonth(monthKey, monthData);
    }

    await this.storage.saveConfig({
      bindings: this.bindings,
      vacation: this.vacationRange
    });

    this.closeBindingModal();
    this.refreshScheduleColorOptions();
    await this.render();
  }

  renderLegend(monthData) {
    const uniqueLocations = new Set(Object.values(this.bindings).filter(Boolean));
    for (const entry of Object.values(monthData)) {
      if (entry && entry.l && !entry.v) {
        uniqueLocations.add(entry.l.trim());
      }
    }

    this.datalistEl.innerHTML = "";
    for (const loc of uniqueLocations) {
      const opt = document.createElement("option");
      opt.value = loc;
      this.datalistEl.appendChild(opt);
    }

    this.legendListEl.innerHTML = "";

    for (const [colorId, loc] of Object.entries(this.bindings)) {
      if (!loc || colorId === "white") continue;
      const meta = this.getColorMeta(colorId);

      const item = document.createElement("div");
      item.className = "legend-item";
      item.innerHTML = `
        <div class="legend-left">
          <span class="color-swatch swatch-${colorId}"></span>
          <span class="legend-text">${this.escapeHtml(meta.label)} квадрат — ${this.escapeHtml(loc)}</span>
        </div>
        <button type="button" class="legend-edit-btn" data-color="${colorId}">Изменить</button>
      `;
      item.querySelector(".legend-edit-btn").addEventListener("click", () => this.openBindingModal(colorId));
      this.legendListEl.appendChild(item);
    }

    const vacItem = document.createElement("div");
    vacItem.className = "legend-item";
    const rangeText = this.vacationRange.from && this.vacationRange.to
      ? ` (${this.vacationRange.from} — ${this.vacationRange.to})`
      : "";
    vacItem.innerHTML = `
      <div class="legend-left">
        <span class="color-swatch swatch-white"></span>
        <span class="legend-text">Белый квадрат — Отпуск${this.escapeHtml(rangeText)} (нельзя поменять)</span>
      </div>
    `;
    this.legendListEl.appendChild(vacItem);
  }

  async render() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    const monthKey = this.formatMonthKey(this.currentDate);

    this.monthSelectEl.value = String(month);
    this.yearInputEl.value = String(year);

    if (!this.startDateInputEl.value) {
      this.startDateInputEl.value = this.toIsoDate(year, month, 1);
    }

    if (this.vacationRange.from && this.vacationRange.to) {
      await this.paintVacationInMonth(year, month, this.vacationRange.from, this.vacationRange.to, true);
    }

    const data = await this.storage.getMonth(monthKey);
    this.daysGridEl.innerHTML = "";

    const firstDayOfMonth = new Date(year, month, 1);
    let startWeekday = firstDayOfMonth.getDay() - 1;
    if (startWeekday < 0) startWeekday = 6;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const now = new Date();
    const isCurrentRealMonth = now.getFullYear() === year && now.getMonth() === month;

    let shiftTotal = 0;
    let commentTotal = 0;

    for (let i = 0; i < startWeekday; i++) {
      const emptyCell = document.createElement("div");
      emptyCell.className = "day-cell empty";
      this.daysGridEl.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const entry = data[String(day)] || null;
      const isVacation = Boolean(entry && entry.v);
      const isWorking = Boolean(entry && entry.w) && !isVacation;
      const colorId = isVacation ? "white" : ((entry && entry.t) || "violet");
      const comment = (entry && entry.c) || "";

      if (isWorking) shiftTotal++;
      if (comment.trim()) commentTotal++;

      const cell = this.createDayCell(day, entry, isWorking, isVacation, colorId, isCurrentRealMonth && now.getDate() === day);
      cell.addEventListener("click", () => this.dayModal.open(year, month, day, entry));
      this.daysGridEl.appendChild(cell);
    }

    this.shiftsCountEl.textContent = shiftTotal;
    this.commentsCountEl.textContent = commentTotal;
    this.renderLegend(data);
  }

  createDayCell(day, entry, isWorking, isVacation, colorId, isToday) {
    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (isToday) cell.classList.add("today");

    if (isVacation) {
      cell.classList.add("color-white");
    } else if (isWorking) {
      cell.classList.add(`color-${colorId}`);
    }

    const mark = isVacation ? "✈" : (isWorking ? "✓" : "");
    const top = document.createElement("div");
    top.className = "day-top";
    top.innerHTML = `<span>${day}</span><span class="check-mark">${mark}</span>`;

    cell.appendChild(top);
    return cell;
  }
}
