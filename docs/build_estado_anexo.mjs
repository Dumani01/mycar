import { chromium } from "playwright";
import { resolve } from "node:path";
const executablePath = process.env.MYCAR_CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({ headless: true, executablePath });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1800 }, deviceScaleFactor: 1 });
  await page.goto(`file:///${resolve("docs/entregables/MyCar_Anexo_Estado_Implementacion_2026-12-12.html").replaceAll("\\", "/")}`);
  await page.pdf({ path: "docs/entregables/MyCar_Anexo_Estado_Implementacion_2026-12-12.pdf", format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, margin: { top: "14mm", right: "15mm", bottom: "14mm", left: "15mm" } });
  const title = await page.title();
  console.log(JSON.stringify({ title, output: "docs/entregables/MyCar_Anexo_Estado_Implementacion_2026-12-12.pdf" }));
} finally {
  await browser.close();
}
