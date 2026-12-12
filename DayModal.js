export class DayModal {
  constructor(onSaveCallback) {
    this.onSave = onSaveCallback;
    this.selectedDay = null;

    this.modalEl = document.getElementById("dayModal");
    this.titleEl = document.getElementById("modalDateTitle");
    this.workCheckboxEl = document.getElementById("workCheckbox");
    this.shadeSelectEl = document.getElementById("shadeSelect");
    this.commentInputEl = document.getElementById("commentInput");

    this.bindEvents();
  }

  bindEvents() {
    document.getElementById("closeModalBtn").addEventListener("click", () => this.close());
    document.getElementById("cancelModalBtn").addEventListener("click", () => this.close());
    document.getElementById("saveDayBtn").addEventListener("click", () => this.handleSave());
  }

  open(year, month, day, entry) {
    this.selectedDay = day;
    const dateLabel = new Date(year, month, day).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      weekday: "short"
    });

    this.titleEl.textContent = dateLabel;
    this.workCheckboxEl.checked = Boolean(entry && entry.w);
    this.shadeSelectEl.value = (entry && entry.t) || "main";
    this.commentInputEl.value = (entry && entry.c) || "";
    this.modalEl.classList.add("open");
  }

  close() {
    this.modalEl.classList.remove("open");
    this.selectedDay = null;
  }

  async handleSave() {
    if (!this.selectedDay) return;

    const payload = {
      day: this.selectedDay,
      w: this.workCheckboxEl.checked ? 1 : 0,
      t: this.shadeSelectEl.value,
      c: this.commentInputEl.value.trim()
    };

    const success = await this.onSave(payload);
    if (success) {
      this.close();
    }
  }
}