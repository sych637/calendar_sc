import { ScheduleGenerator } from "./ScheduleGenerator.js";
import { DayModal } from "./DayModal.js";

export class CalendarApp {
  constructor(storageService) {
    this.storage = storageService;
    this.tg = this.storage.tg || null;
    this.currentDate = new Date();
    this.currentDate.setDate(1);

    this.monthSelectEl = document.getElementById("monthSelect");
    this.yearInputEl = document.getElementById("yearInput");
    this.daysGridEl = document.getElementById("daysGrid");
    this.shiftsCountEl = document.getElementById("shiftsCount");
    this.commentsCountEl = document.getElementById("commentsCount");
    this.scheduleSelectEl = document.getElementById("scheduleSelect");
    this.startDateInputEl = document.getElementById("startDateInput");
    this.statusEl = document.getElementById("storageStatus");

    this.burgerBtnEl = document.getElementById("burgerBtn");
    this.burgerMenuEl = document.getElementById("burgerMenu");
    this.addHomeScreenBtnEl = document.getElementById("addHomeScreenBtn");
    this.homeScreenHintEl = document.getElementById("homeScreenHint");

    this.dayModal = new DayModal((payload) => this.handleDaySave(payload));
  }

  init() {
    this.statusEl.textContent = this.storage.getModeDescription();
    this.initHomeScreenSupport();
    this.bindEvents();
    this.render();
  }

  initHomeScreenSupport() {
    const canAdd = Boolean(this.tg && typeof this.tg.addToHomeScreen === "function");

    if (!canAdd) {
      this.homeScreenHintEl.textContent =
        "Доступно в мобильном Telegram (Android / iOS) с актуальной версией приложения.";
      return;
    }

    if (typeof this.tg.checkHomeScreenStatus === "function") {
      this.tg.checkHomeScreenStatus((status) => {
        if (status === "added") {
          this.homeScreenHintEl.textContent = "Ярлык уже добавлен на экран.";
        } else if (status === "unsupported") {
          this.homeScreenHintEl.textContent = "На этом устройстве ярлыки не поддерживаются.";
        } else {
          this.homeScreenHintEl.textContent = "";
        }
      });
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
    } else if (this.tg && typeof this.tg.showAlert === "function") {
      this.tg.showAlert(
        "Добавление ярлыка на главный экран работает в мобильном клиенте Telegram (Android / iOS)."
      );
    } else {
      alert(
        "Добавление ярлыка на главный экран работает внутри мобильного Telegram (Android / iOS)."
      );
    }
  }

  bindEvents() {
    this.burgerBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleBurgerMenu();
    });

    this.burgerMenuEl.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    document.addEventListener("click", () => {
      if (this.burgerMenuEl.classList.contains("open")) {
        this.toggleBurgerMenu(false);
      }
    });

    this.addHomeScreenBtnEl.addEventListener("click", () => {
      this.handleAddToHomeScreen();
    });

    this.monthSelectEl.addEventListener("change", () => {
      const newMonth = Number(this.monthSelectEl.value);
      this.currentDate = new Date(this.currentDate.getFullYear(), newMonth, 1);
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
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async handleDaySave({ day, w, t, c }) {
    const monthKey = this.formatMonthKey(this.currentDate);
    const currentData = await this.storage.getMonth(monthKey);
    const updatedData = { ...currentData };

    if (!w && !c) {
      delete updatedData[String(day)];
    } else {
      updatedData[String(day)] = { w, t, c };
    }

    const ok = await this.storage.saveMonth(monthKey, updatedData);
    if (ok) {
      await this.render();
    }
    return ok;
  }

  async applySchedule() {
    const schedule = this.scheduleSelectEl.value;
    const startStr = this.startDateInputEl.value;
    if (!startStr) return;

    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    const monthKey = this.formatMonthKey(this.currentDate);

    const existingData = await this.storage.getMonth(monthKey);
    const updatedData = ScheduleGenerator.generateMonth(year, month, schedule, startStr, existingData);

    const ok = await this.storage.saveMonth(monthKey, updatedData);
    if (ok) {
      await this.render();
    }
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
      const isWorking = Boolean(entry && entry.w);
      const shade = (entry && entry.t) || "main";
      const comment = (entry && entry.c) || "";

      if (isWorking) shiftTotal++;
      if (comment.trim()) commentTotal++;

      const cell = this.createDayCell(day, entry, isWorking, shade, comment, isCurrentRealMonth && now.getDate() === day);
      cell.addEventListener("click", () => this.dayModal.open(year, month, day, entry));
      this.daysGridEl.appendChild(cell);
    }

    this.shiftsCountEl.textContent = shiftTotal;
    this.commentsCountEl.textContent = commentTotal;
  }

  createDayCell(day, entry, isWorking, shade, comment, isToday) {
    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (isToday) cell.classList.add("today");

    if (isWorking) {
      cell.classList.add(
        shade === "alt" ? "shift-alt" : shade === "deep" ? "shift-deep" : "shift-main"
      );
    }

    const top = document.createElement("div");
    top.className = "day-top";
    top.innerHTML = `<span>${day}</span><span class="check-mark">${isWorking ? "✓" : ""}</span>`;

    const bottom = document.createElement("div");
    bottom.className = "day-bottom";
    if (comment.trim()) {
      bottom.innerHTML = `<span class="comment-dot"></span><span class="comment-preview">${this.escapeHtml(comment.trim())}</span>`;
    }

    cell.appendChild(top);
    cell.appendChild(bottom);
    return cell;
  }
}
