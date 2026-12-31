/* 登录门禁：校验用户名/密码，验证通过后才加载题库脚本（manifest + app）。
   说明：本文件只是静态站点的访问门禁，凭据以哈希形式保存在代码中。*/
(function(){
  'use strict';
  var USER = 'ltgj';                       // 用户名（不区分大小写）
  var PASS_HASH = '15d5218553a95ae9e9974f57b7ae2cdb53636b5d5fb589480d10731f39fd1c68'; // sha256('map:teacher:' + 密码)
  var KEY = 'map_auth_v1';
  var DAYS = 30;

  // ---- 纯 JS SHA-256（用于校验密码，不依赖 crypto.subtle，file:// 也能用）----
  function sha256(str){
    var ascii = unescape(encodeURIComponent(str));
    function rr(v, a){ return (v >>> a) | (v << (32 - a)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32), result = '', words = [], asciiBitLength = ascii.length * 8;
    var hash = sha256.h = sha256.h || [], k = sha256.k = sha256.k || [], primeCounter = k.length, isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++){
      if (!isComposite[candidate]){
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++){
      var j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (j = 0; j < words.length;){
      var w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++){
        var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        var temp1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i]
          + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++){
      for (j = 3; j + 1; j--){
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function readAuth(){
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.ok && d.exp > Date.now() && d.sig === sha256('ok:' + d.exp)) return true;
    } catch (e){}
    return false;
  }
  function writeAuth(){
    var exp = Date.now() + DAYS * 86400000;
    try { localStorage.setItem(KEY, JSON.stringify({ ok: 1, exp: exp, sig: sha256('ok:' + exp) })); } catch (e){}
  }
  function clearAuth(){ try { localStorage.removeItem(KEY); } catch (e){} }

  // 只加载一次题库脚本
  function loadApp(){
    if (loadApp.started) return;
    loadApp.started = true;
    document.documentElement.classList.remove('auth-locked');
    var ov = document.getElementById('authScreen');
    if (ov) ov.remove();
    var boot = document.getElementById('authBoot');
    function next(){
      var sc = document.createElement('script');
      sc.src = 'app.js';
      sc.onload = function(){ if (boot) boot.remove(); };
      document.body.appendChild(sc);
    }
    var m = document.createElement('script');
    m.src = 'data/manifest.js';
    m.onload = next;
    if (boot) boot.style.display = 'block';
    document.body.appendChild(m);
  }

  function lockScreen(){
    document.documentElement.classList.add('auth-locked');
    var wrap = document.createElement('div');
    wrap.className = 'auth-screen';
    wrap.id = 'authScreen';
    wrap.innerHTML =
      '<form class="auth-card" id="authForm" autocomplete="off">' +
        '<div class="auth-brand"><span class="auth-mark">MAP</span><span><b>MAP 考试题库</b><em>官方原卷 · 教师版</em></span></div>' +
        '<div class="auth-title">教师登录</div>' +
        '<label class="auth-field"><span>用户名</span><input id="authUser" name="username" type="text" autocapitalize="off" autocomplete="username" placeholder="请输入用户名" required></label>' +
        '<label class="auth-field"><span>密码</span><input id="authPass" name="password" type="password" autocomplete="current-password" placeholder="请输入密码" required></label>' +
        '<div class="auth-error" id="authError" role="alert"></div>' +
        '<button class="auth-submit" type="submit">登录</button>' +
        '<div class="auth-tip">登录后本机 ' + DAYS + ' 天内免登录 · 请勿将账号密码外传</div>' +
      '</form>';
    document.body.appendChild(wrap);
    var form = wrap.querySelector('#authForm');
    var u = wrap.querySelector('#authUser');
    var p = wrap.querySelector('#authPass');
    var err = wrap.querySelector('#authError');
    setTimeout(function(){ u.focus(); }, 30);
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var okUser = u.value.trim().toLowerCase() === USER;
      var okPass = sha256('map:teacher:' + p.value) === PASS_HASH;
      if (okUser && okPass){
        writeAuth();
        loadApp();
      } else {
        err.textContent = '用户名或密码不正确，请重新输入';
        wrap.querySelector('.auth-card').classList.remove('shake');
        void wrap.offsetWidth;
        wrap.querySelector('.auth-card').classList.add('shake');
        p.value = '';
        p.focus();
      }
    });
  }

  // 退出登录（事件委托，按钮在题库加载后才存在）
  document.addEventListener('click', function(e){
    var t = e.target && e.target.closest ? e.target.closest('#logoutBtn') : null;
    if (!t) return;
    clearAuth();
    location.hash = '';
    location.reload();
  });

  // 启动
  if (readAuth()){
    // 已验证：直接放行并加载题库
    document.documentElement.classList.remove('auth-locked');
    loadApp();
  } else {
    if (document.readyState === 'loading'){
      document.addEventListener('DOMContentLoaded', lockScreen);
    } else {
      lockScreen();
    }
  }
})();
