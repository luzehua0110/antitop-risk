// utils.js - 通用工具函数
// 大量注释以方便C++背景的工程师阅读

/*
说明：
 - 本文件提供常用的辅助函数：时间、日志、JSONP 拉取、深拷贝等。
 - 尽量不依赖外部库以保证可移植性。
*/

/**
 * 在右侧运行信息面板打印调试信息
 * @param {string} msg 需要打印的信息
 */
function logRun(msg){
  try{
    const el = document.getElementById('runLog');
    const time = new Date().toLocaleTimeString();
    if(el){
      el.textContent = `[${time}] ${msg}\n` + el.textContent;
    } else {
      console.log(`[${time}] ${msg}`);
    }
  }catch(e){ console.log('logRun error:', e); }
}

/**
 * 在异常面板打印错误信息
 * @param {string} msg 错误描述
 */
function logError(msg){
  try{
    const el = document.getElementById('errorLog');
    const time = new Date().toLocaleTimeString();
    if(el){
      el.textContent = `[${time}] ${msg}\n` + el.textContent;
    } else {
      console.error(`[${time}] ${msg}`);
    }
  }catch(e){ console.error('logError error:', e); }
}

/**
 * JSONP 请求辅助（通过动态插入 <script> 来避免 CORS）
 * 返回 Promise，超时时间可指定
 */
function jsonp(url, callbackNameOrOptions, timeoutMs=8000){
  // callbackNameOrOptions 可为字符串（回调名或全局变量名）或对象：{ callbackName, globalVar, timeoutMs }
  const opts = (typeof callbackNameOrOptions === 'string') ? { callbackName: callbackNameOrOptions } : (callbackNameOrOptions || {});
  const callbackName = opts.callbackName;
  const globalVar = opts.globalVar;
  const timeout = (opts.timeoutMs || timeoutMs) | 0 || timeoutMs;

  return new Promise((resolve, reject) =>{
    // 新浪和腾讯的API要求Referer，我们通过后备方案处理
    const script = document.createElement('script');
    const id = 'jsonp_' + Math.random().toString(36).slice(2);
    script.id = id;
    
    // 添加时间戳避免缓存
    const timestampedUrl = url + (url.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now();
    script.src = timestampedUrl;
    script.async = true;
    
    // 设置crossorigin属性以获取更详细的错误信息
    script.crossOrigin = "anonymous";

    let timer = null;
    const cleanup = () => {
      if(timer) { clearTimeout(timer); timer = null; }
      try{ const el = document.getElementById(id); if(el) el.remove(); }catch(e){}
      if(callbackName && window[callbackName]){ try{ delete window[callbackName]; }catch(e){} }
    };

    // 超时处理
    timer = setTimeout(()=>{
      cleanup();
      reject(new Error('JSONP timeout'));
    }, timeout);

    // 如果提供了 callbackName（标准 JSONP），挂载临时回调
    if(callbackName){
      window[callbackName] = function(data){
        cleanup();
        resolve(data);
      };
    }

    script.onerror = (e)=>{
      cleanup();
      reject(new Error('JSONP load error'));
    };

    script.onload = ()=>{
      // 如果调用方使用回调或全局变量，等待其产生；否则直接 resolve
      if(callbackName){
        // 等待回调执行（回调将 resolve）——这里仅保持脚本存在直到超时或回调触发
        return;
      }

      if(globalVar){
        // 轮询等待 globalVar 出现
        const start = Date.now();
        const poll = () => {
          if(window[globalVar] !== undefined){
            cleanup();
            resolve(window[globalVar]);
            return;
          }
          if(Date.now() - start >= timeout){
            cleanup();
            reject(new Error('JSONP timeout (global var missing)'));
            return;
          }
          setTimeout(poll, 50);
        };
        poll();
        return;
      }

      // 默认行为：脚本加载成功，解析时机由调用方决定；我们 resolve with no payload
      cleanup();
      resolve();
    };

    document.head.appendChild(script);
  });
}

/**
 * 深拷贝（简单实现，适用于数据对象）
 */
function deepCopy(obj){
  return JSON.parse(JSON.stringify(obj));
}

/**
 * 简单的颜色映射，返回 CSS 类名
 */
function riskClass(level){
  if(level < 0 || level > 4) return '';
  return `risk-level-${level}`;
}

/**
 * 汇总错误信息并在页面侧栏显示
 */
function markFieldError(fieldId, msg){
  const el = document.getElementById(fieldId);
  if(!el) return;
  el.title = msg;
  el.dataset.error = '1';
}

/**
 * 检查页面状态，确保所有必需元素都存在且正确初始化
 * @returns {Object} 状态检查结果
 */
function checkPageState() {
  const required = {
    progress: '进度显示',
    todo: '待办列表',
    indicators: '指标容器',
    sentimentTable: '市场情绪表格',
    technicalTable: '技术分析表格',
    macroTable: '宏观指标表格',
    riskLevel: '风险等级',
    riskLevelText: '风险等级文本',
    riskDetail: '风险详情',
    chart: '图表容器',
    runLog: '运行日志',
    errorLog: '错误日志'
  };

  const missing = [];
  const errors = [];

  // 检查必需元素
  Object.entries(required).forEach(([id, name]) => {
    const el = document.getElementById(id);
    if (!el) {
      missing.push(name);
    }
  });

  // 检查样式加载
  if (!document.querySelector('link[href*="style.css"]')) {
    errors.push('样式表未加载');
  }

  // 检查ECharts
  if (typeof echarts === 'undefined') {
    errors.push('ECharts未加载');
  }

  // 检查数据源
  if (typeof DataSources === 'undefined') {
    errors.push('数据源模块未加载');
  }

  // 检查指标系统
  if (typeof Indicators === 'undefined') {
    errors.push('指标系统未加载');
  }

  const hasErrors = missing.length > 0 || errors.length > 0;
  if (hasErrors) {
    const errorMsg = [
      ...missing.map(m => `缺少${m}`),
      ...errors
    ].join('\n');
    logError('页面状态检查失败：\n' + errorMsg);
  }

  return {
    ok: !hasErrors,
    missing,
    errors
  };
}

// 导出模块接口
window.utils = { 
  logRun, 
  logError, 
  jsonp, 
  deepCopy, 
  riskClass, 
  markFieldError,
  checkPageState 
};
