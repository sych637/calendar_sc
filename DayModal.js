export class DayModal {
  constructor({ colors, getBindings, onSelectColor, onSave }) {
    this.colors = colors;
    this.getBindings = getBindings;
    this.onSelectColor = onSelectColor;
    this.onSave = onSave;
    this.selectedDay = null;

    this.modalEl = document.getElementById("dayModal");
    this.titleEl = document.getElementById("modalDateTitle");
    this.workCheckboxEl = document.getElementById("workCheckbox");
    this.startTimeEl = document.getElementById("startTimeInput");
    this.endTimeEl = document.getElementById("endTimeInput");
    this.locationEl = document.getElementById("locationInput");
    this.shadeSelectEl = document.getElementById("shadeSelect");
    this.commentInputEl = document.getElementById("commentInput");

    this.bindEvents();
  }

  bindEvents() {
    document.getElementById("closeModalBtn").addEventListener("click", () => this.close());
    document.getElementById("cancelModalBtn").addEventListener("click", () => this.close());
    document.getElementById("saveDayBtn").addEventListener("click", () => this.handleSave());

    this.shadeSelectEl.addEventListener("change", () => {
      const chosenColor = this.shadeSelectEl.value;
      const boundLocation = this.onSelectColor(chosenColor, this.locationEl.value);
      if (boundLocation) {
        this.locationEl.value = boundLocation;
      }
    });
  }

  populateColors(currentLocation, selectedColor) {
    const bindings = this.getBindings();
    const locNorm = (currentLocation || "").trim().toLowerCase();

    this.shadeSelectEl.innerHTML = "";
    for (const c of this.colors) {
      if (c.id === "white") continue; // белый только для отпуска

      const boundLoc = bindings[c.id] || "";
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

      this.shadeSelectEl.appendChild(opt);
    }

    const fallback = this.colors.find((c) => c.id !== "white")?.id || "violet";
    this.shadeSelectEl.value = selectedColor && selectedColor !== "white" ? selectedColor : fallback;
  }

  open(year, month, day, entry) {
    this.selectedDay = day;
    const dateLabel = new Date(year, month, day).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      weekday: "short"
    });

    const loc = (entry && entry.l) || "";
    const shade = (entry && entry.t) || "violet";

    this.titleEl.textContent = dateLabel;
    this.workCheckboxEl.checked = Boolean(entry && entry.w);
    this.startTimeEl.value = (entry && entry.s) || "";
    this.endTimeEl.value = (entry && entry.e) || "";
    this.locationEl.value = loc;
    this.commentInputEl.value = (entry && entry.c) || "";

    this.populateColors(loc, shade);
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
      s: this.startTimeEl.value,
      e: this.endTimeEl.value,
      l: this.locationEl.value.trim(),
      c: this.commentInputEl.value.trim()
    };

    const success = await this.onSave(payload);
    if (success) {
      this.close();
    }
  }
}
