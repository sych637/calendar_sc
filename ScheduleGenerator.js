export class ScheduleGenerator {
  static parseIsoDate(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  static generateMonth(year, month, scheduleType, startDateStr, options = {}, existingMonthData = {}) {
    const updatedData = { ...existingMonthData };
    const startDate = this.parseIsoDate(startDateStr);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const color = options.color && options.color !== "white" ? options.color : "violet";
    const location = (options.location || "").trim();
    const startTime = options.startTime || "";
    const endTime = options.endTime || "";

    for (let day = 1; day <= daysInMonth; day++) {
      const targetDate = new Date(year, month, day);
      const key = String(day);
      const prev = updatedData[key] || {};

      if (prev.v) {
        continue;
      }

      const isWork = this.isWorkingDay(targetDate, scheduleType, startDate);
      const existingComment = prev.c || "";

      if (isWork) {
        updatedData[key] = {
          w: 1,
          t: color,
          l: location,
          s: startTime || prev.s || "",
          e: endTime || prev.e || "",
          c: existingComment
        };
      } else if (!existingComment && !prev.s && !prev.e && !prev.l) {
        delete updatedData[key];
      } else {
        updatedData[key] = {
          w: 0,
          t: prev.t === "white" ? "violet" : (prev.t || "violet"),
          l: prev.l || "",
          s: prev.s || "",
          e: prev.e || "",
          c: existingComment
        };
      }
    }

    return updatedData;
  }

  static isWorkingDay(targetDate, scheduleType, startDate) {
    if (scheduleType === "5/2") {
      const dow = targetDate.getDay();
      return dow >= 1 && dow <= 5;
    }

    const workLen = scheduleType === "2/2" ? 2 : 3;
    const cycleLen = workLen * 2;
    const diffDays = Math.floor((targetDate - startDate) / (1000 * 60 * 60 * 24));
    const pos = ((diffDays % cycleLen) + cycleLen) % cycleLen;
    return pos < workLen;
  }
}
