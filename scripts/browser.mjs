import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
const url = process.env.DINO_URL ?? 'http://127.0.0.1:4174/';
const executablePath = process.env.DINO_BROWSER ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
const browser = await chromium.launch({headless:true,executablePath});
const screenshots = process.env.DINO_SCREENSHOTS;
const screen = async (page,name) => {
  if (screenshots) await page.screenshot({path:join(screenshots,name+'.png'),fullPage:true,animations:'disabled'});
};
const failures = [];
async function move(page,from,to) {
  await page.getByRole('button',{name:new RegExp('^'+from+' ·')}).click();
  await page.getByRole('button',{name:new RegExp('^'+to+'(?: ·|$)')}).click();
}
try {
  const context = await browser.newContext({viewport:{width:1440,height:1040},locale:'ru-RU'});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>failures.push(error.message));
  await page.goto(url);
  await page.getByRole('heading',{name:/Привет, я Дино/}).waitFor();
  await screen(page,'Dino-Chess');
  await page.getByRole('button',{name:'Начать обучение'}).click();
  await move(page,'e2','e4');
  await page.getByRole('button',{name:'Забрать награду'}).click();
  assert.equal(await page.locator('.xp-pill').innerText(),'30 XP');

  await page.locator('.nav-item').filter({hasText:'Играть против бота'}).click();
  await page.getByLabel('Соперник').selectOption('5');
  const wasm = page.waitForResponse(r=>r.url().endsWith('.wasm'));
  await page.getByRole('button',{name:'Начать партию',exact:true}).click();
  await move(page,'e2','e4');
  await page.waitForFunction(()=>document.querySelectorAll('.move-list button').length===2);
  assert.equal((await wasm).headers()['content-type'],'application/wasm');
  assert.equal(await page.getByText('Локальный резервный движок').count(),0);
  await page.getByRole('button',{name:'Подсказка',exact:true}).click();
  await page.waitForSelector('.board-arrow');
  const rows = await page.locator('.square').evaluateAll(cells=>cells.map(cell=>Math.round(cell.getBoundingClientRect().height)));
  assert.ok(Math.max(...rows)-Math.min(...rows)<=1);
  await screen(page,'Dino-Chess-game');
  await page.getByRole('button',{name:'Главное меню'}).click();
  await page.reload();
  await page.getByRole('button',{name:'Продолжить партию',exact:true}).click();
  await page.locator('.move-list button').nth(1).waitFor();
  assert.equal(await page.locator('.move-list button').count(),2);
  await page.getByRole('button',{name:'Сдаться',exact:true}).click();
  await page.getByRole('button',{name:'Да',exact:true}).click();
  await page.getByRole('button',{name:'Разбор партии'}).click();
  await page.getByText('Анализ готов').waitFor();
  assert.match(await page.locator('.review-score').innerText(),/\d+%/);

  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading',{name:/Привет, я Дино/}).waitFor();
  await page.locator('.nav-item').filter({hasText:'Настройки'}).click();
  await page.getByLabel('Язык',{exact:true}).selectOption('en');
  await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  await page.getByRole('button',{name:'Dark',exact:true}).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  await page.locator('.nav-item').filter({hasText:'Play the computer'}).click();
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  await move(page,'d2','d4');
  await page.waitForFunction(()=>document.querySelectorAll('.move-list button').length===2);
  assert.equal(await page.getByText('Local fallback engine').count(),0);
  console.log('Desktop: lessons, Stockfish, legal-square layout, hints, save and resume, review, themes, offline play and locale verified.');
  assert.deepEqual(failures,[]);

  const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await mobile.goto(url);
  await screen(mobile,'Dino-Chess-mobile');
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await mobile.getByRole('button',{name:'Меню',exact:true}).click();
  await mobile.locator('.nav-item').filter({hasText:'Приключения с Дино'}).click();
  await screen(mobile,'Dino-Chess-map');
  await mobile.getByRole('button',{name:/Долина пешек/}).click();
  await mobile.getByRole('heading',{name:'Долина пешек',exact:true}).waitFor();
  await mobile.getByRole('button',{name:/Пешка Урок/}).click();
  for (const [from,to] of [['e2','e3'],['d2','d4'],['e4','d5']]) {
    await move(mobile,from,to);
    const next=mobile.getByRole('button',{name:'Дальше',exact:true});
    if(await next.count()) await next.click();
  }
  await mobile.getByRole('button',{name:'Забрать награду'}).click();
  await mobile.getByRole('button',{name:/Испытание/}).click();
  await move(mobile,'e5','d6');
  await mobile.getByRole('button',{name:'Забрать награду'}).click();
  await mobile.getByRole('button',{name:/Топот/}).click();
  await mobile.getByRole('heading',{name:'Топот',exact:true}).waitFor();
  console.log('Mobile: layout, world map, pawn lesson, en passant trial and guardian unlock verified.');
} finally {
  await browser.close();
}
