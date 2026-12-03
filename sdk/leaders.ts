type Row = { name: string; score: number };
export function resultLeaderboard(read: () => Promise<Row[] | null>) {
  const trigger = document.createElement('button');
  const dialog = document.createElement('dialog');
  const list = document.createElement('ol'),
    title = document.createElement('h2'),
    close = document.createElement('button');
  const ru = document.documentElement.lang.startsWith('ru');
  title.textContent = ru ? 'Таблица лидеров' : 'Leaderboard';
  close.textContent = ru ? 'Закрыть' : 'Close';
  trigger.textContent = title.textContent;
  trigger.type = close.type = 'button';
  trigger.style.cssText =
    'position:fixed;right:max(1rem,env(safe-area-inset-right));bottom:max(1rem,env(safe-area-inset-bottom));z-index:10;padding:.6em 1em;border-radius:1em;background:#fff;color:#253245;border:1px solid currentColor;cursor:pointer';
  dialog.style.cssText =
    'max-width:min(90vw,28rem);max-height:75dvh;padding:1.3rem;border-radius:1rem';
  dialog.setAttribute('aria-label', title.textContent);
  dialog.append(title, list, close);
  close.onclick = () => dialog.close();
  trigger.onclick = async () => {
    trigger.disabled = true;
    try {
      const rows = await read();
      if (!trigger.isConnected || !rows) return;
      list.replaceChildren(
        ...rows.map(({ name, score }) => {
          const li = document.createElement('li');
          li.textContent = name + ' · ' + score;
          return li;
        }),
      );
      if (!rows.length)
        list.textContent = ru ? 'Пока нет результатов.' : 'No scores yet.';
      dialog.showModal();
    } catch {
      if (trigger.isConnected) {
        list.textContent = ru
          ? 'Таблица временно недоступна.'
          : 'Leaderboard unavailable.';
        dialog.showModal();
      }
    } finally {
      trigger.disabled = false;
    }
  };
  document.body.append(trigger, dialog);
  return () => {
    trigger.remove();
    dialog.remove();
  };
}
