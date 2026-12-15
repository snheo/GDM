// 드래그앤드롭으로 목록 순서 바꾸기 (마우스와 터치 모두 동작해요)
//  - 손잡이(.grip)를 누른 채 위/아래로 끌면, 끌고 있는 카드가 따라다니고 빈자리가 이동해요.
//  - 손을 떼면 onReorder(새 순서의 id 배열)가 호출돼요.
//  - 끌다가 화면 위/아래 끝에 가면 자동으로 스크롤돼요.
export function makeSortable(list, { item = 'li', handle = '.grip', scroller, onReorder }) {
  list.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest(handle);
    if (!grip || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = grip.closest(item);
    if (!el || !list.contains(el)) return;
    e.preventDefault();
    try { grip.setPointerCapture(e.pointerId); } catch { /* 일부 환경에서는 필요 없어요 */ }

    const box = el.getBoundingClientRect();
    const grabY = e.clientY - box.top;          // 카드의 어느 지점을 잡았는지
    const ghost = el.cloneNode(true);           // 손가락을 따라다니는 복사본
    ghost.classList.add('drag-ghost');
    Object.assign(ghost.style, { position: 'fixed', left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', pointerEvents: 'none', zIndex: 50 });
    document.body.appendChild(ghost);
    el.classList.add('drag-gap');               // 원래 자리는 흐리게(빈자리 표시)
    document.body.classList.add('dragging');

    let y = e.clientY, scrollTimer = 0;
    const sc = scroller || list.closest('.scr');

    const place = () => {
      ghost.style.top = (y - grabY) + 'px';
      const mid = y - grabY + box.height / 2;
      const others = [...list.querySelectorAll(`:scope > ${item}`)].filter((x) => x !== el);
      const before = others.find((s) => { const r = s.getBoundingClientRect(); return mid < r.top + r.height / 2; });
      if (before) { if (el.nextElementSibling !== before) list.insertBefore(el, before); }
      else if (list.lastElementChild !== el) list.appendChild(el);
    };
    const autoScroll = () => {
      if (!sc) return;
      const r = sc.getBoundingClientRect();
      if (y < r.top + 50) sc.scrollTop -= 10; else if (y > r.bottom - 50) sc.scrollTop += 10;
      place();
    };
    scrollTimer = setInterval(autoScroll, 30);

    const move = (ev) => { y = ev.clientY; place(); };
    const finish = (ev) => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', finish);
      clearInterval(scrollTimer);
      ghost.remove(); el.classList.remove('drag-gap'); document.body.classList.remove('dragging');
      if (ev.type === 'pointerup') onReorder?.([...list.querySelectorAll(`:scope > ${item}`)].map((x) => x.dataset.id));
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
    place();
  });
}
