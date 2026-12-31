/* Render the exact, already URL-encoded link. All processing stays in this page. */
(() => {
  'use strict';
  window.makeGiftQR = function makeGiftQR(url) {
    if (typeof url !== 'string' || !/^https:\/\/[!-~]+$/i.test(url)) {
      throw new TypeError('请使用完整的网址，并对昵称和署名进行网址编码。');
    }
    if (typeof window.qrcode !== 'function') {
      throw new Error('二维码组件未加载，请确认网站文件完整。');
    }
    // Version 40, byte mode, level M holds at most 2331 bytes.
    if (url.length > 2331) throw new RangeError('链接太长，请缩短网址后重试。');
    const code = window.qrcode(0, 'M');
    code.addData(url, 'Byte');
    code.make();
    const count = code.getModuleCount();
    const margin = 4;
    const units = count + 2 * margin;
    const step = Math.floor(1000 / units);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = units * step;
    canvas.dataset.units = String(units);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器无法绘制二维码，请使用复制链接。');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#000';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (code.isDark(row, col)) {
          context.fillRect((col + margin) * step, (row + margin) * step, step, step);
        }
      }
    }
    return canvas;
  };
})();
