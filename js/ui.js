// ui.js - UI 渲染与交互

/*
 - 渲染指标列表，按照 weight 排序
 - 显示进度与待办清单
 - 支持手动刷新、导出
 - 显示运行信息与异常面板
*/

async function renderProgress(text){
  const el = document.getElementById('progress');
  el.textContent = text;
  window.utils.logRun(text);
}

function renderTodo(list){
  const el = document.getElementById('todo');
  el.innerHTML = '<strong>进度/待办：</strong>' + list.map(it=>`<div>${it}</div>`).join('');
}

function renderDataSourceStatus(stats){
  // stats: { sina: { successRate, mean, sd, errors }, tencent: {...} }
  const el = document.getElementById('dataSourceStatus');
  if(!stats) { el.textContent = ''; return; }
  const parts = [];
  for(const k of Object.keys(stats)){
    const s = stats[k];
    parts.push(`${k.toUpperCase()}: 成功率 ${(s.successRate*100).toFixed(0)}% 均价 ${s.mean? s.mean.toFixed(2): 'N/A'} SD ${s.sd? s.sd.toFixed(3): 'N/A'}`);
  }
  el.textContent = '数据源连通性: ' + parts.join(' | ');
}

function renderIndicators(result){
  // result: { indicators: [...], overallLevel }
  if(!result || result.error){
    const msg = result && result.error? result.error : '无可用分析数据';
    document.querySelectorAll('.indicator-group tbody').forEach(el => {
      el.innerHTML = `<tr><td colspan="4">分析失败或无数据：${msg}</td></tr>`;
    });
    return;
  }

  // 按类型分组指标
  const groups = {
    sentiment: [], // 市场情绪
    technical: [], // 技术分析
    macro: []     // 宏观指标
  };

  const list = result.indicators || [];
  list.forEach(indicator => {
    switch(indicator.group) {
      case 'VOLUME_MOMENTUM':
      case 'MARKET_BREADTH':
        groups.sentiment.push(indicator);
        break;
      case 'PRICE_TREND':
      case 'VOLATILITY':
        groups.technical.push(indicator);
        break;
      default:
        groups.macro.push(indicator);
    }
  });

  // 渲染每个分组
  Object.entries(groups).forEach(([group, indicators]) => {
    const tbody = document.getElementById(`${group}Table`);
    if(!tbody) return;

    tbody.innerHTML = indicators.map(it => `
      <tr class="${window.utils.riskClass(it.level)}">
        <td>
          <div><strong>${it.name}</strong></div>
          <div class="tooltip" data-tip="${it.meaning}">${it.method}</div>
        </td>
        <td>${it.value}${it.unit || ''}</td>
        <td>${['安全', '关注', '警惕', '危险', '极险'][it.level] || '未知'}</td>
        <td>${it.trend === 'up' ? '↑' : it.trend === 'down' ? '↓' : '→'}</td>
      </tr>
    `).join('');

    // 添加闪动效果
    indicators.forEach(it => {
      if(it.level >= 4) {
        const tr = tbody.querySelector(`tr:nth-child(${indicators.indexOf(it) + 1})`);
        if(tr) tr.classList.add('flash');
      }
    });
  });

  // 更新综合风险评估
  const riskLevelEl = document.getElementById('riskLevel');
  const riskLevelTextEl = document.getElementById('riskLevelText');
  const riskDetailEl = document.getElementById('riskDetail');
  
  if(riskLevelEl && riskLevelTextEl && riskDetailEl) {
    const riskLevel = result.overallLevel || 0;
    riskLevelEl.className = `risk-level-${riskLevel}`;
    riskLevelTextEl.textContent = ['安全', '关注', '警惕', '危险', '极险'][riskLevel];
    
    // 生成风险详情
    const highRiskIndicators = list.filter(it => it.level >= 3);
    riskDetailEl.innerHTML = highRiskIndicators.length > 0 ?
      `<div>主要风险因素：</div>` +
      highRiskIndicators.map(it => 
        `<div>• ${it.name}：${it.value}${it.unit || ''} (${it.meaning})</div>`
      ).join('') :
      '<div>当前未发现重大风险</div>';
  }

  // 顶部显示整体风险
  const riskAssessment = document.getElementById('riskAssessment');
  if (riskAssessment) {
    const overall = document.createElement('div');
    overall.className = 'indicator ' + window.utils.riskClass(result.overallLevel);
    overall.innerHTML = `<div class="meta"><strong>整体牛市见顶风险</strong><div style="font-size:12px;color:#666">评估基于当前指标加权平均</div></div><div class="value">${['安全','偏高','注意','高','紧急'][result.overallLevel]}</div>`;
    riskAssessment.insertBefore(overall, riskAssessment.firstChild);
  }
}

function attachControls(onRefresh, onExport, onStability){
  document.getElementById('refreshBtn').addEventListener('click', ()=> onRefresh());
  document.getElementById('exportBtn').addEventListener('click', ()=> onExport());
  // 稳定性检测按钮（动态创建以便兼容）
  let btn = document.getElementById('stabilityBtn');
  if(!btn){
    btn = document.createElement('button'); btn.id='stabilityBtn'; btn.textContent='稳定性检测';
    document.getElementById('controls').appendChild(btn);
  }
  btn.addEventListener('click', ()=> onStability());
}

// 使用 ECharts 渲染近15日价格与成交量图
function renderChart(kline){
  try{
    const chartDom = document.getElementById('chart');
    if(!chartDom) return;
    const myChart = echarts.init(chartDom);
    // kline.data: 最近在前的数组，我们需要反转为时间升序
    const arr = kline && kline.data && kline.data.length? kline.data.slice().reverse() : [];
    if(!arr.length){
      // 渲染空占位
      myChart.setOption({
        title:{ text: '无可用 K 线数据' },
        xAxis: [{ type:'category', data: [] }],
        yAxis: [{ type:'value' }],
        series: []
      });
      return;
    }
    const dates = arr.map(x=>x.day || x.date || '');
    const closes = arr.map(x=>parseFloat(x.close));
    const volumes = arr.map(x=>parseFloat(x.volume));
    const option = {
      tooltip: { trigger: 'axis' },
      xAxis: [{ type: 'category', data: dates }],
      yAxis: [{ type: 'value', name: '价格' }, { type: 'value', name: '成交量', position: 'right' }],
      series: [
        { name: '收盘价', type: 'line', data: closes, yAxisIndex:0 },
        { name: '成交量', type: 'bar', data: volumes, yAxisIndex:1 }
      ]
    };
    myChart.setOption(option);
  }catch(e){ window.utils.logError('图表渲染失败: ' + e.message); }
}

// 渲染稳定性检测结果（简洁）
function renderStabilityResult(res){
  const panel = document.getElementById('runLog');
  panel.textContent = `稳定性检测结果:\n` + JSON.stringify(res, null, 2) + '\n' + panel.textContent;
}

window.UI = { renderProgress, renderTodo, renderIndicators, attachControls, renderDataSourceStatus, renderChart, renderStabilityResult };
