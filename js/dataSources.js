// dataSources.js - 数据源层
// 负责和新浪、腾讯等公共数据源交互，优先使用国内可达接口

/* 设计要点：
 - 采用 JSONP / script 注入以规避部分 CORS 限制（若接口返回 JS 变量）。
 - 提供统一接口 fetchQuote(code) 和 fetchKline(code, days)
 - 在出错时返回带有 error 字段的结果，调用者负责降级展示。
 - 记录各数据源连通性（success/fail）用于页面展示与选择最优源。
*/

const DataSources = (function(){
  // 内部函数：解析新浪实时行情字符串
  function parseSinaRealtime(str){
    // 格式示例: var hq_str_sh000001="上证指数,3474.37,3470.92,3476.03,3476.03,...")
    try{
      const m = str.match(/hq_str_([\w]+)="([^"]*)"/);
      if(!m) return null;
      const key = m[1];
      const parts = m[2].split(',');
      return { key, name: parts[0], price: parseFloat(parts[3]), open: parseFloat(parts[1]), preclose: parseFloat(parts[2]), high: parseFloat(parts[4]), low: parseFloat(parts[5]), volume: parseFloat(parts[8]) };
    }catch(e){
      return null;
    }
  }

  // fetch realtime via 新浪 hq.sinajs.cn（直接HTTP请求）
  async function fetchSinaRealtime(code, retryCount = 2){
    // 通过本地代理服务器访问
    const baseUrl = `http://localhost:8001/proxy/https://hq.sinajs.cn/list=${code}`;
    try{
      for(let i = 0; i <= retryCount; i++) {
        try{
          const response = await fetch(baseUrl);
          const text = await response.text();
          
          if(!text || text.trim() === ''){
            if(i < retryCount) {
              window.utils.logRun(`新浪数据为空，重试 ${i+1}/${retryCount}`);
              await new Promise(res => setTimeout(res, 1000));
              continue;
            }
            return { error: 'empty_response', source: 'sina' };
          }

          // 解析返回的数据
          let dataStr = text.trim();
          
          // 如果是JavaScript变量格式，提取数据部分
          if(dataStr.startsWith('var hq_str_')){
            const match = dataStr.match(/var hq_str_[^=]+=["']([^"']+)["'];?/);
            if(match) {
              dataStr = match[1];
            }
          } else if(dataStr.includes('=')){
            // 处理其他格式的赋值语句
            const parts = dataStr.split('=');
            if(parts.length >= 2){
              dataStr = parts[1].replace(/["';]/g, '').trim();
            }
          }

          // 解析CSV格式的数据
          const parts = dataStr.split(',');
          if(parts.length < 9){
            if(i < retryCount) {
              window.utils.logRun(`新浪数据格式异常，重试 ${i+1}/${retryCount}`);
              await new Promise(res => setTimeout(res, 1000));
              continue;
            }
            return { error: 'invalid_format', source: 'sina', raw: dataStr };
          }

          return { 
            source: 'sina', 
            name: parts[0], 
            price: parseFloat(parts[3]) || null, 
            open: parseFloat(parts[1]) || null, 
            preclose: parseFloat(parts[2]) || null, 
            high: parseFloat(parts[4]) || null, 
            low: parseFloat(parts[5]) || null, 
            volume: parseFloat(parts[8]) || null 
          };
        }catch(e){
          window.utils.logError(`新浪数据获取失败 (${i+1}/${retryCount+1}): ${e.message}`);
          if(i < retryCount) {
            await new Promise(res => setTimeout(res, 1000));
            continue;
          }
          return { error: e.message, source: 'sina' };
        }
      }
    }catch(err){
      return { error: err.message, source: 'sina' };
    }
  }

  // fetch realtime via 腾讯 qt.gtimg.cn
  async function fetchTencentRealtime(code, retryCount = 2){
    // 腾讯的接口以 qt= 前缀，返回 var v_<code> = "..." 或 hq_str_<code> = "..."
    const url = `https://qt.gtimg.cn/q=${code}`;
    try{
      // 尝试使用 jsonp 并等待全局变量出现
      const possibleVarNames = [`v_${code}`, `hq_str_${code}`];
      for(let i = 0; i <= retryCount; i++) {
        try{
          await window.utils.jsonp(url, { globalVar: possibleVarNames, timeoutMs: 3000 });
          // 检查是否有任何一个变量名成功
          if(possibleVarNames.some(name => window[name])) break;
          if(i < retryCount) {
            await new Promise(res => setTimeout(res, 1000));
            continue;
          }
        }catch(e){
          if(i < retryCount) {
            await new Promise(res => setTimeout(res, 1000));
            continue;
          }
          // 继续后备解析
        }
      }

      // 检查所有可能的变量名
      let found = null;
      for(const name of possibleVarNames) {
        if(window[name]) {
          found = window[name];
          break;
        }
      }
      
      if(!found) {
        // 后备：在 script 标签中查找包含 hq_str 或 qt 返回内容的行
        const scripts = Array.from(document.scripts).reverse();
        for(const s of scripts){
          if(!s.innerText) continue;
          
          // 检查腾讯格式
          if(s.innerText.indexOf(code) >= 0 && s.innerText.indexOf('~') >= 0){
            const m1 = s.innerText.match(new RegExp(code + '[^\n\r]*["\']([^"\']*~[^"\']*)["\']'));
            if(m1){ found = m1[1]; break; }
          }
          
          // 检查新浪格式
          if(s.innerText.indexOf('hq_str_')>=0 && s.innerText.indexOf(code) >= 0){
            const m2 = s.innerText.match(/hq_str_[^=]*=["']([^"']*)["']/);
            if(m2){ found = m2[1]; break; }
          }
        }
      }

      if(!found) return { error:'no_var_found', source:'tencent' };
      // 兼容不同格式，分隔符为 ~ 或 ,
      const parts = found.indexOf('~')>=0? found.split('~') : found.split(',');
      return { source:'tencent', name: parts[1]||'', price: parseFloat(parts[3])||null, open: parseFloat(parts[5])||null, preclose: parseFloat(parts[4])||null, high: parseFloat(parts[33])||null, low: parseFloat(parts[34])||null };
    }catch(err){
      return { error: err.message, source: 'tencent' };
    }
  }

  // 获取历史 K 线数据（尝试新浪的 getKLineData 接口）
  async function fetchSinaKline(code, days=15){
    // 通过本地代理服务器访问
    const url = `http://localhost:8001/proxy/https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${code}&scale=240&ma=5&datalen=${days}`;
    try{
      const resp = await fetch(url);
      if(!resp.ok) {
        return { error: 'http_error', status: resp.status, source: 'sina' };
      }
      
      const text = await resp.text();
      try {
        // 首先尝试直接解析
        const data = JSON.parse(text);
        if(Array.isArray(data)) {
          return { source:'sina', data };
        }
      } catch(e) {
        // 如果直接解析失败，尝试清理数据
        try {
          const cleaned = text
            .replace(/(\w+)?:/g, '"$1":')
            .replace(/'/g, '"')
            .replace(/\s*([{,])\s*([a-zA-Z0-9_]+):/g, '$1"$2":');
          const data = JSON.parse(cleaned);
          if(Array.isArray(data)) {
            return { source:'sina', data };
          }
        } catch(e2) {
          window.utils.logError(`K线数据解析失败: ${e2.message}`);
        }
      }
      
      // 如果所有解析尝试都失败
      return { 
        source:'sina', 
        data: [], 
        error: 'parse_failed',
        rawResponse: text.substring(0, 100) // 保存部分原始响应用于调试
      };
    } catch(err) {
      return { error: err.message, source:'sina' };
    }
  }

  // 公共 fetchQuote，按优先级尝试多个源
  async function fetchQuote(code){
    if (!code) {
      return { error: 'invalid_code', message: '股票代码不能为空', source: 'internal' };
    }
    window.utils.logRun(`尝试从新浪获取实时：${code}`);
    const s1 = await fetchSinaRealtime(code);
    // 保存原始返回，便于对比
    const result = { raw: { sina: s1 }, comparisons: [] };
    if(!s1.error) return Object.assign(result, { preferred: 'sina', ...s1 });
    window.utils.logError(`新浪抓取失败: ${s1.error}`);
    window.utils.logRun(`尝试从腾讯获取实时：${code}`);
    const s2 = await fetchTencentRealtime(code);
    result.raw.tencent = s2;
    if(!s2.error){
      // 做简单对比
      if(s1 && !s1.error && s1.price && s2.price){
        result.comparisons.push({ metric:'price_diff_pct', sina:s1.price, tencent:s2.price, diff_pct: ((s1.price - s2.price)/((s1.price + s2.price)/2))*100 });
      }
      return Object.assign(result, { preferred: s1 && !s1.error? 'sina' : 'tencent', ...s2 });
    }
    window.utils.logError(`腾讯抓取失败: ${s2.error}`);
    // 所有主流数据源均失败，返回回退示例数据以保证页面能渲染
    window.utils.logError('所有实时数据源均失败，使用回退样本数据');
    const fallback = {
      source: 'fallback',
      name: '回退样本数据',
      price: 3500.00,
      open: 3490.00,
      preclose: 3480.00,
      high: 3510.00,
      low: 3470.00,
      volume: 1000000
    };
    return Object.assign(result, { preferred: 'fallback', ...fallback, error: 'all_failed' });
  }

  // 连通性检测：对每个主流来源连续抓取 n 次，统计成功率、平均价格与标准差
  async function testSources(code, attempts=3){
    const sources = ['sina','tencent'];
    const stats = {};
    for(const s of sources) stats[s] = { attempts:0, success:0, prices:[], errors:[] };
    for(let i=0;i<attempts;i++){
      for(const s of sources){
        try{
          let r = null;
          if(s==='sina') r = await fetchSinaRealtime(code);
          else if(s==='tencent') r = await fetchTencentRealtime(code);
          stats[s].attempts++;
          if(!r.error && r.price!=null){ stats[s].success++; stats[s].prices.push(r.price); }
          else stats[s].errors.push(r.error||'unknown');
        }catch(e){ stats[s].attempts++; stats[s].errors.push(e.message); }
      }
      // 等一小会再试，避免短时间被限流
      await new Promise(res=>setTimeout(res, 500));
    }
    // 计算均值和标准差
    for(const s of sources){
      const arr = stats[s].prices;
      if(arr.length>0){
        const mean = arr.reduce((a,b)=>a+b,0)/arr.length;
        const sd = Math.sqrt(arr.reduce((a,b)=>a + (b-mean)*(b-mean),0)/arr.length);
        stats[s].mean = mean; stats[s].sd = sd; stats[s].successRate = stats[s].success / stats[s].attempts;
      } else { stats[s].mean = null; stats[s].sd = null; stats[s].successRate = 0; }
    }
    return stats;
  }

  // 公共 fetchKline
  async function fetchKline(code, days=15, retryCount=2){
    window.utils.logRun(`尝试获取 ${code} 的 ${days} 日 K 线（优先新浪）`);
    
    // 尝试多次获取新浪数据
    for(let i = 0; i <= retryCount; i++) {
      const r = await fetchSinaKline(code, days);
      if(!r.error) return r;
      
      if(i < retryCount) {
        window.utils.logRun(`第${i+1}次获取K线失败: ${r.error}，准备重试...`);
        await new Promise(res => setTimeout(res, 1000));
        continue;
      }
      
      window.utils.logError(`获取K线失败: ${r.error}，所有重试均失败`);
    }

    // 尝试备用数据源（如果有历史数据缓存可以在这里使用）
    
    // 返回一个有意义的回退数据结构，使用合理的模拟数据
    window.utils.logError('K线抓取失败，返回模拟 K 线数据');
    const fallbackData = [];
    const basePrice = 3500; // 基准价格
    const now = new Date();
    
    // 生成看起来更真实的模拟数据
    for(let i = days-1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dayStr = date.toISOString().split('T')[0];
      const randomChange = (Math.random() - 0.5) * 20; // 随机涨跌
      const open = basePrice + randomChange;
      const close = open + (Math.random() - 0.5) * 10;
      const high = Math.max(open, close) + Math.random() * 5;
      const low = Math.min(open, close) - Math.random() * 5;
      const volume = Math.floor(Math.random() * 1000000 + 500000);
      
      fallbackData.push({
        day: dayStr,
        open: open.toFixed(2),
        close: close.toFixed(2),
        high: high.toFixed(2),
        low: low.toFixed(2),
        volume: volume
      });
    }
    return { source: 'fallback', data: fallbackData, error: 'all_failed' };
  }

  return { fetchQuote, fetchKline, testSources };
})();

window.DataSources = DataSources;