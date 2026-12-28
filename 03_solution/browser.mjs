import { chromium } from "playwright";
import { existsSync } from "node:fs";
export function launch() {
  const executablePath = [
    process.env.CHROME,
    chromium.executablePath(),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find((x) => x && existsSync(x));
  return chromium.launch({
    executablePath,
    headless: true,
    args: ["--disable-background-timer-throttling", "--disable-gpu"],
  });
}
