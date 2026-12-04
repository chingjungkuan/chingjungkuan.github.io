// 風格練習大預覽
// 在首頁 AI 工作流 Modal 的「風格練習」分頁點卡片，疊一層預覽在上面：
// 768px 以上是四周留白的大框（看得到桌機版，也能切成 375px 看手機版），手機是滿版（真正的手機寬度）
// 手機按返回鍵或往回滑，會關掉預覽、回到 AI 工作流 Modal
document.addEventListener('DOMContentLoaded', () => {
  // 鎖住背景捲動。捲軸消失會讓可用寬度變寬，畫面往右跳，
  // 所以補一塊和捲軸等寬的 padding（樣式見 style.css 的 .scroll-locked）
  const lockScroll = () => {
    if (document.body.classList.contains('scroll-locked')) return; // 已經鎖著就別重算，這時量到的會是 0
    document.documentElement.style.setProperty('--sbw', (window.innerWidth - document.documentElement.clientWidth) + 'px');
    document.body.classList.add('scroll-locked');
  };
  const unlockScroll = () => {
    document.body.classList.remove('scroll-locked');
    document.documentElement.style.removeProperty('--sbw');
  };

  const preview = document.getElementById('practice-preview');
  if (!preview) return;

  const box = preview.querySelector('.practice-preview-box');
  const frame = document.getElementById('practice-preview-frame');
  const guideFrame = document.getElementById('practice-preview-guide');
  const title = document.getElementById('practice-preview-title');
  const openLink = document.getElementById('practice-preview-open');
  const switcher = preview.querySelector('.practice-preview-switch');
  const switchBtns = switcher.querySelectorAll('button');
  const deviceBtns = preview.querySelectorAll('.practice-preview-device button');
  let pageSrc = '';
  let guideSrc = '';
  let guideLoaded = '';
  // 桌機或手機寬度；換看別的練習時維持上次選的，方便連續比較手機版
  let device = 'desktop';

  // GA：practice_name 用網址裡的資料夾名稱（例：/practice/firmstep/ → firmstep），view 是 page 或 guide
  function track(eventName, extra) {
    if (typeof gtag !== 'function') return;
    const practiceName = pageSrc.split('/').filter(Boolean).pop() || '';
    gtag('event', eventName, Object.assign({ practice_name: practiceName, view: currentView() }, extra));
  }
  function currentView() {
    return guideFrame.hidden ? 'page' : 'guide';
  }

  // 切換桌機／手機寬度：手機是 375px，iframe 裡的網頁會照手機版排版
  function setDevice(d) {
    device = d;
    box.classList.toggle('is-mobile', d === 'mobile');
    deviceBtns.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.device === d)));
  }

  // 重新整理時如果停在預覽留下的那一筆瀏覽紀錄，先清掉，避免之後按返回跳錯頁
  if (history.state && history.state.practicePreview) history.replaceState(null, '');

  // iframe 換網址用 replace，不會多出瀏覽紀錄，按返回才會直接關掉預覽
  function load(f, url) {
    f.contentWindow.location.replace(new URL(url, location.href).href);
  }

  // 切換「網頁」和「設計規範」
  // 兩個畫面各用一個 iframe，來回切換時各自停在原本捲到的位置，方便對照
  function showView(view) {
    const isGuide = view === 'guide';
    // 規範頁第一次切過去才載入
    if (isGuide && guideLoaded !== guideSrc) {
      load(guideFrame, guideSrc);
      guideLoaded = guideSrc;
    }
    frame.hidden = isGuide;
    guideFrame.hidden = !isGuide;
    switchBtns.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.view === view)));
    // 「開新分頁」開的是目前看到的畫面
    openLink.href = isGuide ? guideSrc : pageSrc;
  }

  function openPreview(card, view) {
    const name = card.getAttribute('data-practice-title') || '';
    pageSrc = card.getAttribute('href');
    guideSrc = card.getAttribute('data-practice-guide') || '';
    title.textContent = name;
    frame.title = name;
    load(frame, pageSrc);
    // 還沒做設計規範的練習，不顯示切換
    switcher.hidden = !guideSrc;
    showView(view === 'guide' && guideSrc ? 'guide' : 'page');
    track('practice_preview_open');
    preview.classList.add('active');
    preview.setAttribute('aria-hidden', 'false');
    lockScroll();
    // 多留一筆瀏覽紀錄：按返回時只會關掉預覽，不會離開首頁
    history.pushState({ practicePreview: true }, '');
  }

  function closePreview() {
    preview.classList.remove('active');
    preview.setAttribute('aria-hidden', 'true');
    load(frame, 'about:blank');
    load(guideFrame, 'about:blank');
    guideLoaded = '';
    // 底下的 AI 工作流 Modal 還開著，背景維持不能捲動
    const htmlModal = document.getElementById('html-modal');
    const stillOpen = htmlModal && htmlModal.classList.contains('active');
    if (stillOpen) lockScroll(); else unlockScroll();
  }

  // 按 ×、Esc 或點外面關閉：退回上一筆瀏覽紀錄，由 popstate 關掉預覽，紀錄才不會越積越多
  function requestClose() {
    if (history.state && history.state.practicePreview) history.back();
    else closePreview();
  }

  window.addEventListener('popstate', () => {
    if (preview.classList.contains('active')) closePreview();
  });

  document.addEventListener('click', (e) => {
    // 卡片上的「設計規範」小連結：開預覽並直接切到規範
    const guideLink = e.target.closest('.practice-card-guide');
    if (guideLink) {
      e.preventDefault();
      openPreview(guideLink.closest('.practice-item').querySelector('.practice-card'), 'guide');
      return;
    }
    const card = e.target.closest('.practice-card');
    // 截圖卡片（連到圖片檔）不開網頁預覽，照連結在新分頁開原圖
    if (card && /\.(jpe?g|png|webp)$/i.test(card.getAttribute('href') || '')) return;
    if (card) {
      e.preventDefault();
      openPreview(card, 'page');
      return;
    }
    if (!preview.classList.contains('active')) return;
    const switchBtn = e.target.closest('.practice-preview-switch button');
    if (switchBtn) {
      // 點目前已經在看的那一邊不算切換
      if (switchBtn.dataset.view !== currentView()) {
        showView(switchBtn.dataset.view);
        track('practice_preview_switch');
      }
      return;
    }
    const deviceBtn = e.target.closest('.practice-preview-device button');
    if (deviceBtn) {
      if (deviceBtn.dataset.device !== device) {
        setDevice(deviceBtn.dataset.device);
        track('practice_preview_device', { preview_device: device });
      }
      return;
    }
    // 「開新分頁」照常開連結，只多記一筆事件
    if (e.target.closest('#practice-preview-open')) {
      track('practice_open_new_tab');
      return;
    }
    if (e.target === preview || e.target.closest('.practice-preview-close')) requestClose();
  });

  // Esc 只關大預覽，不要連底下的 AI 工作流 Modal 一起關掉
  // 用捕獲階段先攔下，modal.js 的 Esc 就不會收到
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !preview.classList.contains('active')) return;
    e.stopPropagation();
    requestClose();
  }, true);

  [frame, guideFrame].forEach((f) => {
    f.addEventListener('load', () => {
      let doc;
      try {
        doc = f.contentDocument;
      } catch (err) {
        return; // 不同網域的頁面讀不到，略過
      }
      if (!doc) return;
      // 滑鼠點進預覽網頁後，鍵盤焦點會在 iframe 裡，也要能按 Esc 關閉
      f.contentWindow.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && preview.classList.contains('active')) requestClose();
      });
      // 網頁裡的錨點連結（例如導覽列跳到某個區塊）改成直接捲過去，
      // 不留瀏覽紀錄，按返回才會關掉預覽，而不是在網頁裡跳來跳去
      doc.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented) return;
        e.preventDefault();
        const id = decodeURIComponent(a.getAttribute('href').slice(1));
        const target = id && doc.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
        else f.contentWindow.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  });
});
