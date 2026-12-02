(function () {
    // 觸控裝置不啟用
    if ('ontouchstart' in window) return;

    // 層級放在所有 Modal 上面（AI 工作流 Modal 9999、風格練習大預覽 10000）
    // 軌跡畫布如果壓在 Modal 底下，Modal 背景的模糊效果每一格都要跟著重算，開 Modal 會卡
    const Z_TRAIL = '10001';
    const Z_DOT = '10002';

    // 建立 canvas 畫墨水軌跡
    const canvas = document.createElement('canvas');
    Object.assign(canvas.style, {
        position: 'fixed', top: '0', left: '0',
        pointerEvents: 'none', zIndex: Z_TRAIL
    });
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // 建立圓點游標元素（以圓心對齊滑鼠，offset -6px）
    const cursorEl = document.createElement('div');
    cursorEl.id = 'custom-cursor';
    Object.assign(cursorEl.style, {
        position: 'fixed', top: '0', left: '0',
        width: '12px', height: '12px',
        borderRadius: '50%',
        background: '#FFCC00',
        pointerEvents: 'none', zIndex: Z_DOT,
        opacity: '0'
    });
    document.body.appendChild(cursorEl);

    // 隱藏系統游標
    document.body.style.cursor = 'none';

    // GSAP 平滑跟隨（圓心 offset: -6px）
    const xTo = gsap.quickTo(cursorEl, 'x', { duration: 0.15, ease: 'power3.out' });
    const yTo = gsap.quickTo(cursorEl, 'y', { duration: 0.15, ease: 'power3.out' });

    // 滑過連結/按鈕時游標放大
    document.addEventListener('mouseover', (e) => {
        if (e.target.closest('a, button')) {
            gsap.to(cursorEl, { scale: 1.4, duration: 0.2 });
        }
    });
    document.addEventListener('mouseout', (e) => {
        if (e.target.closest('a, button')) {
            gsap.to(cursorEl, { scale: 1, duration: 0.2 });
        }
    });

    // 滑鼠離開網頁、或移進 iframe（例如風格練習預覽）時，先把圓點藏起來
    // 這兩種情況 relatedTarget 都會是 null
    let visible = false;
    document.addEventListener('mouseout', (e) => {
        if (e.relatedTarget || !visible) return;
        visible = false;
        gsap.to(cursorEl, { opacity: 0, duration: 0.15 });
    });

    // 墨水軌跡陣列
    const trail = [];
    let lastX = -999, lastY = -999, initialized = false;

    document.addEventListener('mousemove', (e) => {
        if (modalOpen) return;
        const { clientX: x, clientY: y } = e;

        // 第一次進入：直接設定位置，不播動畫
        if (!initialized) {
            gsap.set(cursorEl, { x: x - 6, y: y - 6, opacity: 1 });
            initialized = true;
            visible = true;
        } else if (!visible) {
            // 從網頁外、iframe 或關掉 Modal 後移回來：直接跳到滑鼠位置再顯示，這時才藏系統游標
            document.body.style.cursor = 'none';
            gsap.set(cursorEl, { x: x - 6, y: y - 6 });
            gsap.to(cursorEl, { opacity: 1, duration: 0.15 });
            visible = true;
        }

        xTo(x - 6);
        yTo(y - 6);

        // 移動超過 2px 才加軌跡點（避免密集重疊）
        const dx = x - lastX, dy = y - lastY;
        if (dx * dx + dy * dy > 4) {
            const speed = Math.sqrt(dx * dx + dy * dy);
            trail.push({
                x, y,
                opacity: 0.65,
                width: Math.max(1.5, 5 - speed * 0.08)
            });
            lastX = x;
            lastY = y;
            startRender();
        }
    });

    // 渲染迴圈：有軌跡才畫，軌跡淡完就停下來，滑鼠不動時不重畫整張畫布
    let rendering = false;

    function startRender() {
        if (rendering) return;
        rendering = true;
        requestAnimationFrame(render);
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 每個點都要變淡（包含第一個點），淡到看不見就移除，陣列才不會越積越多
        for (const point of trail) point.opacity -= 0.022;
        while (trail.length > 0 && trail[0].opacity <= 0) trail.shift();

        for (let i = 1; i < trail.length; i++) {
            const curr = trail[i];
            const prev = trail[i - 1];
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(curr.x, curr.y);
            ctx.strokeStyle = `rgba(255, 204, 0, ${curr.opacity})`;
            ctx.lineWidth = curr.width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
        }

        if (trail.length > 0) {
            requestAnimationFrame(render);
        } else {
            rendering = false;
        }
    }

    // 開著 Modal 時不顯示圓點和軌跡，改回系統游標
    // 風格練習預覽是 iframe，外層收不到裡面的滑鼠位置，圓點會卡在原地、跟系統游標同時出現
    let modalOpen = false;
    const modals = document.querySelectorAll('.html-modal, .practice-preview');

    function syncModal() {
        modalOpen = Array.from(modals).some((m) => m.classList.contains('active'));
        if (!modalOpen) return;
        // 系統游標先留著，關掉 Modal 後第一次移動滑鼠，圓點才出現在滑鼠位置
        document.body.style.cursor = '';
        visible = false;
        gsap.to(cursorEl, { opacity: 0, duration: 0.15 });
        trail.length = 0;
    }

    const observer = new MutationObserver(syncModal);
    modals.forEach((m) => observer.observe(m, { attributes: true, attributeFilter: ['class'] }));
})();
