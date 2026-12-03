import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { build } from 'esbuild';

test('bundled lobby lets quiz hosts select seats and keeps duels simple', async () => {
  const bundle = await build({
    entryPoints: ['sdk/multiplayer.js'],
    bundle: true, write: false, globalName: 'sdk',
  });
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:375,height:700}});
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    for (const [maxSeats, action, label] of [
      [8, 'create', 'Создать комнату'],
      [8, 'quick', 'Найти соперника'],
      [8, 'bot', 'Играть с компьютером'],
      [2, 'create', 'Создать комнату'],
    ]) {
      await page.evaluate(maxSeats => {
        const mp = sdk.createMultiplayer({
          game:'test', maxSeats, bots:true,
          request:async body => {
            window.body = body;
            return {status:'matched',code:'ROOM',member:'member',context:{}};
          },
        });
        window.done = mp.openLobby();
      },maxSeats);
      const selector = page.getByLabel('Число игроков', {exact:true});
      assert.equal(await selector.isVisible(), maxSeats > 2);
      if (maxSeats > 2) {
        assert.equal(await selector.locator('option').count(), 7);
        await selector.selectOption('8');
      }
      await page.getByText(label,{exact:true}).click();
      const body = await page.evaluate(async () => { await window.done; return window.body; });
      assert.equal(body.action,action);
      assert.equal(body.seats,maxSeats > 2 && action !== 'bot' ? 8 : undefined);
    }
    for (const [label, seat] of [['Создать комнату', '0'], ['Найти соперника', '1'], ['Играть с компьютером', '']]) {
      await page.evaluate(() => {
        window.done = sdk.createMultiplayer({
          game: 'tic-tac-toe', firstSeatLabels: ['Х', 'О'], bots: true,
          request: async body => {
            window.body = body;
            return {status: 'matched', code: 'ROOM', member: 'member', context: {}};
          },
        }).openLobby();
      });
      const selector = page.getByLabel('Ваша сторона', {exact: true});
      assert.equal(await selector.inputValue(), '');
      await selector.selectOption(seat);
      await page.getByText(label, {exact: true}).click();
      const body = await page.evaluate(async () => { await window.done; return window.body; });
      assert.equal(body.firstSeat, seat === '' ? undefined : Number(seat));
    }
  } finally {
    await browser.close();
  }
});

test('local rematch preserves side and never requests a server room', async () => {
  const bundle = await build({entryPoints:['sdk/multiplayer.js'],bundle:true,write:false,globalName:'sdk'});
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.evaluate(()=>{
      window.calls=[];
      const mp=sdk.createMultiplayer({game:'test',bots:true,firstSeatLabels:['X','O'],request:()=>{throw Error('unexpected network')}});
      const localBot=async fields=>{calls.push(fields);return {local:true,connect:()=>42}};
      window.run=mp.openLobby({localBot}).then(c=>{
        if(mp.connectMatch({context:c})!==42)throw Error('wrong transport');
        return mp.openLobby({localBot,rematch:true});
      });
    });
    await page.getByLabel('Ваша сторона').selectOption('1');
    await page.getByText('Играть с компьютером').click();
    assert.deepEqual(await page.evaluate(async()=>{await run;return calls}),[{firstSeat:1},{firstSeat:1}]);
  } finally {await browser.close();}
});
