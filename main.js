// ========== 全局工具函数 & 页面基础逻辑 ==========

// HTML 转义（全局通用，其他文件不再重复定义）
window.escapeHtml = function(str) {
  if (!str) return '';
  return str.replace(/[&<>]/g, m => m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;');
};

// 图片压缩（防 localStorage 爆满）
window.compressImage = function(base64, maxWidth = 400, quality = 0.6) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxWidth) { resolve(base64); return; }
      const canvas = document.createElement('canvas');
      const ratio = maxWidth / img.width;
      canvas.width = maxWidth;
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(base64);
    img.src = base64;
  });
};

window.fileToCompressedBase64 = function(file, maxWidth = 400, quality = 0.6) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = ev => window.compressImage(ev.target.result, maxWidth, quality).then(resolve);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
};

// 时间更新
function updateTime() {
  const now = new Date();
  const timeEl = document.getElementById('current-time');
  if (timeEl) timeEl.textContent = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}
updateTime();
setInterval(updateTime, 60000);

// 头像上传
const avatarBox = document.getElementById('banner-avatar-box');
const avatarInput = document.getElementById('banner-avatar-input');
const avatarImg = document.getElementById('banner-avatar-img');
const avatarPlaceholder = document.getElementById('banner-avatar-placeholder');
if (avatarBox) {
  avatarBox.addEventListener('click', () => avatarInput.click());
  avatarInput.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await window.fileToCompressedBase64(file, 200, 0.5);
    if (compressed) {
      avatarImg.src = compressed;
      avatarImg.classList.remove('hidden');
      avatarPlaceholder.classList.add('hidden');
    }
  });
}

// ===== 修复后的图片上传（点按更灵敏，不会被遮挡） =====
function setupPicUpload(boxId) {
  const box = document.getElementById(boxId);
  if (!box) return;
  // 用 '-box' 替换，这样就能正确得到 'top-img-input' / 'top-img'
  const input = document.getElementById(boxId.replace('-box', '-input'));
  const img = document.getElementById(boxId.replace('-box', ''));
  if (!input || !img) return;

  // ✅ 绑定点击（pointerdown 更灵敏）
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    input.click();
  });

  // ✅ 选择文件后压缩并显示
  input.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await window.fileToCompressedBase64(file, 400, 0.6);
    if (compressed) {
      img.src = compressed;
      img.classList.remove('hidden');
    }
  });
}

setupPicUpload('top-img-box');
setupPicUpload('bottom-img-box');

// 单击改昵称
const nameEl = document.getElementById('banner-username');
if (nameEl) {
  nameEl.addEventListener('click', () => {
    const old = nameEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = old;
    input.style.cssText = 'font-size:14px;font-weight:600;text-align:center;background:transparent;border:none;outline:none;';
    nameEl.textContent = '';
    nameEl.appendChild(input);
    input.focus();
    input.select();
    input.addEventListener('blur', () => {
      nameEl.textContent = input.value.trim() || old;
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') input.blur();
    });
  });
}

// 页面切换
const pages = {
  home: document.getElementById('home-page'),
  chat: document.getElementById('chat-page'),
  settings: document.getElementById('settings-page')
};

function showPage(pageId) {
  Object.values(pages).forEach(page => {
    if (page) page.classList.remove('active');
  });
  const target = pages[pageId];
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === 'home' && pageId === 'home');
  });

  if (pageId === 'chat') {
    setTimeout(() => {
      const container = document.getElementById('chat-messages');
      if (container) container.scrollTop = container.scrollHeight;
    }, 50);
  }
}

document.getElementById('to-chat-btn')?.addEventListener('click', () => showPage('chat'));
document.getElementById('settings-btn')?.addEventListener('click', () => showPage('settings'));

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.nav === 'home') showPage('home');
    else Modal.alert('功能暂未开放');
  });
});

document.addEventListener('click', e => {
  const backBtn = e.target.closest('[data-back]');
  if (backBtn && pages[backBtn.dataset.back]) showPage(backBtn.dataset.back);
});

window.app = window.app || {};
window.app.showPage = showPage;

// ========== 通用弹窗组件 ==========
window.Modal = {
  currentOverlay: null,

  hide: function() {
    if (this.currentOverlay) {
      this.currentOverlay.classList.remove('show');
      setTimeout(() => {
        if (this.currentOverlay?.parentNode) this.currentOverlay.remove();
        this.currentOverlay = null;
      }, 200);
    }
  },

  show: function(options) {
    if (this.currentOverlay) this.hide();

    const { title, content, onConfirm, onCancel, showConfirm = true, showCancel = true, confirmText = '确定', cancelText = '取消' } = options;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.addEventListener('click', e => {
      if (e.target === overlay) {
        this.hide();
        onCancel?.();
      }
    });

    const container = document.createElement('div');
    container.className = 'modal-container';
    container.addEventListener('click', e => e.stopPropagation());

    const closeBtn = document.createElement('div');
    closeBtn.className = 'modal-close';
    closeBtn.innerHTML = '✕';
    closeBtn.addEventListener('click', () => {
      this.hide();
      onCancel?.();
    });
    container.appendChild(closeBtn);

    if (title) {
      const titleEl = document.createElement('div');
      titleEl.className = 'modal-title';
      titleEl.textContent = title;
      container.appendChild(titleEl);
    }

    const contentDiv = document.createElement('div');
    contentDiv.className = 'modal-content';
    if (typeof content === 'string') {
      contentDiv.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      contentDiv.appendChild(content);
    }
    container.appendChild(contentDiv);

    const btnsDiv = document.createElement('div');
    btnsDiv.className = 'modal-buttons';
    if (showCancel) {
      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = cancelText;
      cancelBtn.className = 'modal-btn cancel';
      cancelBtn.addEventListener('click', () => {
        this.hide();
        onCancel?.();
      });
      btnsDiv.appendChild(cancelBtn);
    }
    if (showConfirm) {
      const confirmBtn = document.createElement('button');
      confirmBtn.textContent = confirmText;
      confirmBtn.className = 'modal-btn confirm';
      confirmBtn.addEventListener('click', () => {
        // 如果 onConfirm 返回 false，则不关闭弹窗
        const shouldClose = onConfirm ? onConfirm() : true;
        if (shouldClose !== false) {
          this.hide();
        }
      });
      btnsDiv.appendChild(confirmBtn);
    }
    if (btnsDiv.children.length) container.appendChild(btnsDiv);

    overlay.appendChild(container);
    document.body.appendChild(overlay);
    this.currentOverlay = overlay;
    setTimeout(() => overlay.classList.add('show'), 10);
  },

  alert: function(message, title = '提示') {
    this.show({ title, content: message, showConfirm: true, showCancel: false });
  },

  confirm: function(message, onConfirm, onCancel, title = '确认') {
    this.show({ title, content: message, onConfirm, onCancel });
  },

  prompt: function(message, defaultValue = '', callback, title = '输入') {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = defaultValue;
    input.placeholder = message;
    input.className = 'modal-input';
    this.show({
      title,
      content: input,
      onConfirm: () => callback(input.value),
      onCancel: () => callback(null)
    });
  }
};
// ===== 解决 PWA 下拉空白 & 高度自适应 =====
// 1. 禁止下拉刷新（防止重新加载导致高度计算错误）
document.addEventListener('touchstart', function() {}, {passive: true});
document.addEventListener('touchmove', function(e) {
  if (e.target === document.body || e.target === document.documentElement) {
    e.preventDefault();
  }
}, { passive: false });

// 2. 动态修正 .phone 高度（应对系统导航栏变化）
function setAppHeight() {
  const phone = document.querySelector('.phone');
  if (phone) {
    phone.style.height = window.innerHeight + 'px';
  }
}
window.addEventListener('load', setAppHeight);
window.addEventListener('resize', setAppHeight);
window.addEventListener('orientationchange', function() {
  setTimeout(setAppHeight, 100);
});
// ===== 右上角文字可自定义 =====
const topTextEl = document.getElementById('top-custom-text');
if (topTextEl) {
  topTextEl.addEventListener('click', () => {
    const old = topTextEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = old;
    input.style.cssText = 'font-size:15px;font-weight:500;text-align:center;background:transparent;border:none;outline:none;width:100%;';
    topTextEl.textContent = '';
    topTextEl.appendChild(input);
    input.focus();
    input.select();
    input.addEventListener('blur', () => {
      topTextEl.textContent = input.value.trim() || old;
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') input.blur();
    });
  });
}

// ===== 左下角文字可自定义 =====
const bottomTextEl = document.getElementById('bottom-custom-text');
if (bottomTextEl) {
  bottomTextEl.addEventListener('click', () => {
    const old = bottomTextEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = old;
    input.style.cssText = 'font-size:15px;font-weight:500;text-align:center;background:transparent;border:none;outline:none;width:100%;font-style:italic;';
    bottomTextEl.textContent = '';
    bottomTextEl.appendChild(input);
    input.focus();
    input.select();
    input.addEventListener('blur', () => {
      bottomTextEl.textContent = input.value.trim() || old;
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') input.blur();
    });
  });
}
const statusBar = document.querySelector('.status-bar');
const hideSwitch = document.getElementById('hide-statusbar-switch');

if (statusBar && hideSwitch) {
  const hidden = localStorage.getItem('statusBarHidden') === 'true';
  hideSwitch.checked = hidden;
  statusBar.style.display = hidden ? 'none' : 'flex';

  hideSwitch.addEventListener('change', (e) => {
    const isHidden = e.target.checked;
    statusBar.style.display = isHidden ? 'none' : 'flex';
    localStorage.setItem('statusBarHidden', isHidden);
  });
}