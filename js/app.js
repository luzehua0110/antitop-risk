// app.js - 主程序入口

/* 流程：
 - 页面加载 -> 检测数据源连通性 -> 获取实时与历史 -> 计算指标 -> 渲染页面
 - 展示步骤和待办清单
*/

async function runOnce(){
  // 防止重复执行
  if(window.app && window.app.isRunning) {
    window.utils.logRun('检测到重复执行，跳过本次运行');
    return;
  }
  if(window.app) window.app.isRunning = true;

  UI.renderProgress('开始一次完整抓取与分析');
  UI.renderTodo(['检测数据源', '获取实时行情', '获取15日K线', '计算指标', '渲染结果']);
  const code = document.getElementById('indexSelect').value;

  try{
    // 0. 先检测数据源连通性（连续3次）
    UI.renderProgress('正在检测数据源连通性（3次）...');
    const dsStats = await DataSources.testSources(code, 3);
    window.utils.logRun('数据源检测完成');
    // 将结果渲染到页面
    UI.renderDataSourceStatus(dsStats);
    // 选择主数据源（成功率更高者）
    const preferred = (dsStats.sina.successRate >= dsStats.tencent.successRate)? 'sina' : 'tencent';
    window.utils.logRun('首选数据源: ' + preferred);
    
    // 1. 获取实时行情（优化：复用连通性检测的结果，避免重复请求）
    UI.renderProgress('正在获取实时行情...');
    let quote = null;
    
    // 尝试从连通性检测结果中获取最新价格
    if(dsStats[preferred] && dsStats[preferred].prices && dsStats[preferred].prices.length > 0) {
      const latestPrice = dsStats[preferred].prices[dsStats[preferred].prices.length - 1];
      quote = {
        source: preferred,
        price: latestPrice,
        name: `${code} (来自连通性检测)`,
        preferred: preferred
      };
      window.utils.logRun(`复用连通性检测结果，获取到${preferred}价格: ${latestPrice}`);
    } else {
      // 如果连通性检测没有获取到有效价格，再单独请求
      window.utils.logRun('连通性检测未获取到有效价格，单独请求实时行情');
      quote = await DataSources.fetchQuote(code);
    }
    
    if(quote.error){
      window.utils.logError('实时行情均失败');
      if(window.utils && typeof window.utils.markFieldError === 'function'){
        window.utils.markFieldError('indicators', '实时行情获取失败');
      }
    }

    // 2. 获取K线
    UI.renderProgress('正在获取历史K线(15天)...');
    const kline = await DataSources.fetchKline(code, 15);
    if(kline.error){
      window.utils.logError('K线获取失败');
      if(window.utils && typeof window.utils.markFieldError === 'function'){
        window.utils.markFieldError('indicators', '历史K线获取失败');
      }
    }

    // 3. 计算指标
    UI.renderProgress('正在分析指标...');
    const analysis = Indicators.analyze(quote, kline);

    // 4. 渲染
    UI.renderProgress('正在渲染结果...');
    UI.renderIndicators(analysis);
    // 渲染近15日图表
    if(!kline.error) UI.renderChart(kline);
    UI.renderProgress('完成。双击指标可查看方法论（后续实现）');
    console.log('---AUTOMATION: RUN_ONCE_SUCCESS---');

  }catch(e){
    const errorMessage = e instanceof Error ? e.message : JSON.stringify(e);
    window.utils.logError('运行失败：' + errorMessage);
    if (e instanceof Error && e.stack) {
        window.utils.logError('Stack trace: ' + e.stack);
    }
    UI.renderProgress('运行出现异常，查看异常面板');
    console.log('---AUTOMATION: RUN_ONCE_FAILURE---');
  } finally {
    // 重置运行状态标志
    if(window.app) window.app.isRunning = false;
  }
}

// 导出数据（简单导出为 JSON 文件）
function exportData(){
  const code = document.getElementById('indexSelect').value;
  const payload = { time: new Date().toISOString(), index: code };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `antitop_${code}_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// 页面初始化
async function onStability(){
  UI.renderProgress('正在执行稳定性检测（连续15次，可能耗时）...');
  const code = document.getElementById('indexSelect').value;
  const res = await DataSources.testSources(code, 15);
  window.utils.logRun('稳定性检测完成');
  UI.renderStabilityResult(res);
  // 导出检测报告
  const blob = new Blob([JSON.stringify({ time:new Date().toISOString(), code, result: res }, null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `stability_${code}_${Date.now()}.json`; a.click(); URL.revokeObjectURL(url);
}

window.addEventListener('DOMContentLoaded', ()=>{
  // 首先检查页面状态
  const state = window.utils.checkPageState();
  if (!state.ok) {
    console.error('页面状态检查失败，应用无法启动');
    return;
  }

  UI.renderProgress('页面加载完成，初始化控件');
  UI.attachControls(runOnce, exportData, onStability);
  UI.renderTodo(['等待用户操作或自动刷新']);
  
  // 将 runOnce 函数暴露到 window.app 对象，供自动化测试使用
  window.app = {
    runOnce: runOnce,
    exportData: exportData,
    onStability: onStability,
    isRunning: false  // 初始化运行状态标志
  };
  
  // 首次自动运行一次
  setTimeout(()=>{ runOnce(); }, 300);
});
