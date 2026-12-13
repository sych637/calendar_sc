import { StorageService } from "./StorageService.js";
import { CalendarApp } from "./CalendarApp.js";

const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

if (tg) {
  tg.ready();
  tg.expand();
}

const storageService = new StorageService(tg);
const app = new CalendarApp(storageService);
app.init();
