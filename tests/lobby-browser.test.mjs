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
  } finally {
    await browser.close();
  }
});
