export class ScheduleGenerator {
  static parseIsoDate(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  static generateMonth(year, month, scheduleType, startDateStr, existingMonthData = {}) {
    const updatedData = { ...existingMonthData };
    const startDate = this.parseIsoDate(startDateStr);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const targetDate = new Date(year, month, day);
      const isWork = this.isWorkingDay(targetDate, scheduleType, startDate);

      const key = String(day);
      const existingComment = (updatedData[key] && updatedData[key].c) || "";
      const existingShade = (updatedData[key] && updatedData[key].t) || "main";

      if (isWork) {
        updatedData[key] = { w: 1, t: existingShade, c: existingComment };
      } else if (!existingComment) {
        delete updatedData[key];
      } else {
        updatedData[key] = { w: 0, t: existingShade, c: existingComment };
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