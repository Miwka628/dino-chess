import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const url=process.env.DINO_URL??'http://127.0.0.1:4179/';
const executablePath=process.env.DINO_BROWSER??[
  'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
const browser=await chromium.launch({executablePath});
const views=[[360,640],[390,844],[412,915],[430,932],[768,1024],[1920,1080],[844,390]];
async function noOverflow(page,screen) {
  await page.locator('.main .screen').waitFor();
  const size=await page.evaluate(()=>({window:innerWidth,document:document.documentElement.scrollWidth}));
  assert.ok(size.document<=size.window+1,screen+': '+JSON.stringify(size));
}
try {
  for(const [width,height] of views) {
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,isMobile:width<900});
    const page=await context.newPage();page.setDefaultTimeout(7000);
    async function nav(label) {
      const toggle=page.getByRole('button',{name:'Меню',exact:true});
      if(await toggle.isVisible()&&await page.locator('.sidebar:not(.open)').count())await toggle.click();
      await page.locator('.sidebar .nav-item').filter({hasText:label}).click();
    }
    await page.goto(url);
    await page.locator('.main .screen').waitFor();
    for(const screen of ['Главная','Научиться играть','Шахматные задачки','Приключения с Дино','Статистика','Достижения','Настройки']) {
      await nav(screen);await noOverflow(page,screen);
    }
    await nav('Игра вдвоём');
    await page.getByRole('button',{name:'Начать партию',exact:true}).click();
    await page.locator('.board').waitFor();
    await noOverflow(page,'Доска');
    const squares=await page.locator('.square').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect();return Math.abs(r.width-r.height);
    }));
    assert.ok(Math.max(...squares)<=1,'squares at '+width);
    if(width===390) {
      const cdp=await context.newCDPSession(page);
      const from=await page.locator('[data-square=e2]').boundingBox(),to=await page.locator('[data-square=e4]').boundingBox();
      assert.ok(from&&to);
      const point=(box)=>({x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2),id:1});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(from)]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(to)]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.locator('.move-list button').filter({hasText:'e4'}).waitFor();
      const black=page.locator('[data-square=e7]');
      await black.tap();
      await page.locator('[data-square=e7].selected').waitFor();
      await page.locator('[data-square=e5]').tap();
      await page.locator('.move-list button').filter({hasText:'e5'}).waitFor();
      await nav('Настройки');
      const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Экспорт сохранения'}).click()]);
      const file=await download.path();
      const exported=readFileSync(file);
      assert.deepEqual(JSON.parse(exported).progress.active.moves,['e2e4','e7e5']);
      await context.close();
      const second=await browser.newContext({viewport:{width,height}});
      const imported=await second.newPage();
      await imported.goto(url);
      await imported.getByRole('button',{name:'Меню',exact:true}).click();
      await imported.locator('.sidebar .nav-item').filter({hasText:'Настройки'}).click();
      // The second browser context has separate IndexedDB and local storage.
      const input=imported.locator('input[type=file]');
      await input.setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{}')});
      await imported.getByText('Не удалось прочитать сохранение Dino Chess.').waitFor();
      await input.setInputFiles({name:'dino-save.json',mimeType:'application/json',buffer:exported});
      await imported.getByRole('button',{name:'Заменить сохранение'}).click();
      await imported.getByText('Сохранение импортировано.').waitFor();
      await imported.reload();
      await imported.getByRole('button',{name:'Продолжить партию'}).click();
      await imported.locator('.move-list button').nth(1).waitFor();
      assert.equal(await imported.locator('.move-list button').count(),2);
      assert.equal(await imported.locator('.xp-pill').innerText(),'0 XP');
      await second.close();
    }
    await context.close();
    console.log(width+'×'+height+' screens verified');
  }
  const context=await chromium.launchPersistentContext('',{executablePath});
  try {
  const page=context.pages()[0]??await context.newPage();
  await page.goto(url);
  const cdp=await context.newCDPSession(page);
  const manifest=await cdp.send('Page.getAppManifest');
  assert.equal(JSON.parse(manifest.data).display,'standalone');
  assert.equal(JSON.parse(manifest.data).name,'Dino Chess');
  assert.equal(manifest.errors.filter(error=>error.critical).length,0);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const installability=await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installability.installabilityErrors,[]);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Начать обучение'}).click();
  await page.locator('[data-square=e2]').click();
  await page.locator('[data-square=e4]').click();
  await page.getByRole('button',{name:'Забрать награду'}).waitFor();
  console.log('PWA manifest, Chromium installability and offline first lesson verified');
  } finally {await context.close();}
} finally {
  await browser.close();
}

