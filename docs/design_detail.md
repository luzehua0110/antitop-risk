# 市场风险评估系统 v2.0 - 实现细则

## 1. 系统架构

### 1.1 核心模块
- `dataSources.js`: 多源数据获取与管理
- `indicators.js`: 技术指标计算与分析
- `macroData.js`: 宏观经济数据处理
- `marketSentiment.js`: 市场情绪指标分析
- `ui.js`: 用户界面渲染与交互
- `utils.js`: 工具函数与系统服务
- `app.js`: 应用流程与状态管理

### 1.2 系统数据流
1. 数据获取：
   - 实时市场数据（DataSources）
   - 宏观经济指标（MacroData）
   - 情绪指标数据（MarketSentiment）
2. 数据处理：
   - 技术指标计算（Indicators）
   - 情绪指标分析（MarketSentiment）
   - 宏观因素评估（MacroData）
3. 风险评估：
   - 多维度指标整合
   - 加权评分计算
   - 风险等级判定
4. 结果展示：
   - 实时数据更新
   - 风险预警显示
   - 图表动态渲染

## 2. 指标体系实现

### 2.1 技术指标（权重35%）

#### 2.1.1 趋势指标系统
- MA系统分析（权重：9）
  - 多周期均线排列（5/10/20/60日）
  - 均线交叉信号
  - 支撑阻力突破
  - 可靠性：高

- MACD分析（权重：8）
  - 趋势背离检测
  - 柱状量能变化
  - 零轴穿越信号
  - 可靠性：高

- 布林带分析（权重：7）
  - 带宽扩张率
  - 价格位置状态
  - 突破信号确认
  - 可靠性：中高

#### 2.1.2 动量指标组
- RSI系统（权重：8）
  - 多周期RSI（6/14/28日）
  - 超买超卖信号
  - 背离信号确认
  - 可靠性：中高

- KDJ分析（权重：7）
  - 三线交叉信号
  - 超买超卖区域
  - 形态特征识别
  - 可靠性：中等

#### 2.1.3 量价指标组
- 成交量分析（权重：8）
  - 量能突破信号
  - 成交量结构
  - 能量积累/衰竭
  - 可靠性：高

- OBV指标（权重：7）
  - 趋势一致性
  - 背离信号
  - 筹码分布变化
  - 可靠性：中高

### 2.2 市场情绪指标（权重35%）

#### 2.2.1 交易活跃度（权重：9）
- 换手率变化
- 大单成交占比
- 委托价差分布
- 撤单率监测

#### 2.2.2 资金流向（权重：8）
- 北向资金净流入
- 融资融券余额
- 场内杠杆水平
- 增量资金规模

#### 2.2.3 市场结构（权重：8）
- 涨跌比例
- 新高新低家数
- 强弱板块对比
- 个股活跃度

#### 2.2.4 投资者行为（权重：7）
- 新开户数据
- 持仓集中度
- 交易频率
- 情绪指数

### 2.3 宏观经济指标（权重30%）

#### 2.3.1 货币政策（权重：9）
- 利率水平
- 货币供应量
- 公开市场操作
- 信贷投放

#### 2.3.2 经济指标（权重：8）
- GDP增速
- PMI指数
- 工业增加值
- CPI/PPI

#### 2.3.3 外部环境（权重：7）
- 全球市场联动
- 汇率变动
- 大宗商品价格
- 地缘政治风险

### 2.4 风险评估机制

#### 2.4.1 评分体系
- 分数范围：0-100分
- 风险等级：5级预警体系
  - 0级（安全）：0-20分
  - 1级（关注）：21-40分
  - 2级（警惕）：41-60分
  - 3级（危险）：61-80分
  - 4级（极险）：81-100分

#### 2.4.2 计算方法
1. 基础分计算
   - 各维度指标归一化（0-100）
   - 应用预设权重系数
   - 计算加权平均得分

2. 调整因素
   - 市场关键位置：±10分
   - 特殊时期影响：±5分
   - 黑天鹅事件：+20分

3. 动态权重
   - 基于历史准确率调整
   - 考虑市场周期特征
   - 纳入异常波动影响

## 3. 接口规范

### 3.1 数据源接口

#### 3.1.1 市场数据
```typescript
interface MarketData {
  // 基础信息
  source: 'wind' | 'choice' | 'sina' | 'tencent';
  timestamp: number;
  
  // 指数数据
  quote: {
    code: string;           // 代码
    name: string;          // 名称
    price: number;         // 现价
    preclose: number;      // 昨收
    open: number;         // 开盘
    high: number;         // 最高
    low: number;          // 最低
    volume: number;       // 成交量
    amount: number;       // 成交额
    change: number;       // 涨跌幅
  };
  
  // 成交分布
  trades: {
    bigOrders: number;     // 大单
    smallOrders: number;   // 小单
    buyOrders: number;     // 主动买入
    sellOrders: number;    // 主动卖出
  };
  
  // 市场统计
  breadth: {
    advances: number;      // 上涨家数
    declines: number;      // 下跌家数
    unchanged: number;     // 平盘家数
    newHighs: number;      // 创新高
    newLows: number;      // 创新低
    limitUps: number;      // 涨停家数
    limitDowns: number;    // 跌停家数
  };
}

#### 3.1.2 K线数据
```typescript
interface KlineData {
  source: string;
  resolution: '1d' | '1w' | '1m';
  data: Array<{
    time: number;          // 时间戳
    open: number;         // 开盘价
    high: number;         // 最高价
    low: number;          // 最低价
    close: number;        // 收盘价
    volume: number;       // 成交量
    amount: number;       // 成交额
    turnover?: number;    // 换手率
    avgPrice?: number;    // 均价
  }>;
  
  // 技术指标数据
  indicators?: {
    ma: number[];         // 均线
    macd: number[];       // MACD
    kdj: number[];        // KDJ
    rsi: number[];        // RSI
    boll: number[];       // 布林带
  };
}
```

### 3.3 错误处理策略
1. 数据源轮询：优先尝试新浪，失败时切换腾讯
2. 连通性检测：启动时进行3次测试确定最优源
3. 异常标记：在UI上显示数据可靠性与源差异

## 4. 接口文档

### 4.1 DataSources 模块
```javascript
interface DataSources {
  // 获取实时行情
  fetchQuote(code: string): Promise<QuoteResult>;
  // 获取历史K线
  fetchKline(code: string, days?: number): Promise<KlineResult>;
  // 连通性测试
  testSources(code: string, attempts?: number): Promise<SourceStats>;
}
```

### 4.2 Indicators 模块
```javascript
interface Indicators {
  // 分析指标（返回所有指标与整体风险）
  analyze(quote: QuoteResult, kline: KlineResult): AnalysisResult;
}

interface Indicator {
  id: string;         // 指标ID
  name: string;       // 显示名称
  value: string;      // 当前值
  unit: string;       // 单位
  level: number;      // 风险等级(0-4)
  weight: number;     // 权重(5-9)
  meaning: string;    // 指标含义
  method: string;     // 计算方法
  reliability: string; // 可靠性评级
}
```

### 4.3 UI 模块
```javascript
interface UI {
  // 渲染进度
  renderProgress(text: string): void;
  // 渲染待办
  renderTodo(list: string[]): void;
  // 渲染指标
  renderIndicators(result: AnalysisResult): void;
  // 渲染数据源状态
  renderDataSourceStatus(stats: SourceStats): void;
  // 渲染图表
  renderChart(kline: KlineResult): void;
  // 绑定控件事件
  attachControls(onRefresh: Function, onExport: Function): void;
}
```

## 5. 移动端适配建议

### 5.1 响应式设计
- 使用 viewport meta 确保适配
- 弹性布局方案（flex）
- 图表区域高度自适应

### 5.2 触控优化
- 按钮尺寸增大（最小44px）
- 添加下拉刷新
- 面板支持左右滑动

### 5.3 性能考虑
- 减少重绘：使用 transform
- 延迟加载：大数据图表
- 本地存储：测试报告

## 6. 测试方案

### 6.1 稳定性测试
- 位置：`test/stability.html`
- 功能：连续15次数据获取与分析
- 统计：
  - 数据源成功率与误差
  - 指标计算稳定性
  - 导出完整报告

### 6.2 单元测试
- 位置：`test/test.html`
- 范围：
  - 指标计算正确性
  - 阈值判定准确性
  - 权重计算验证