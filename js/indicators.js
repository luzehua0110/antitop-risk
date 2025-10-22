/**
 * 市场风险指标计算模块 v2.0
 * 负责计算和评估各类技术分析指标
 */

const Indicators = (function(){
    // 指标分组及权重
    const INDICATOR_GROUPS = {
        PRICE_TREND: {
            id: "price_trend",
            name: "价格趋势",
            weight: 0.3
        },
        VOLUME_MOMENTUM: {
            id: "volume_momentum",
            name: "量能动量",
            weight: 0.25
        },
        MARKET_BREADTH: {
            id: "market_breadth", 
            name: "市场宽度",
            weight: 0.25
        },
        VOLATILITY: {
            id: "volatility",
            name: "波动特征",
            weight: 0.2
        }
    };

    // 工具函数
    const utils = {
        // 移动平均线
        ma(data, period) {
            if (!data || data.length < period) return null;
            const result = [];
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
                sum += data[i];
                if (i >= period) sum -= data[i - period];
                if (i >= period - 1) result.push(sum / period);
            }
            return result;
        },

        // 指数移动平均线
        ema(data, period) {
            if (!data || data.length < period) return null;
            const k = 2 / (period + 1);
            const result = [data[0]];
            for (let i = 1; i < data.length; i++) {
                result.push(data[i] * k + result[i-1] * (1-k));
            }
            return result;
        },

        // MACD
        macd(data, fast=12, slow=26, signal=9) {
            const fastEMA = this.ema(data, fast);
            const slowEMA = this.ema(data, slow);
            if (!fastEMA || !slowEMA) return null;

            const diff = fastEMA.map((f, i) => f - slowEMA[i]);
            const dea = this.ema(diff, signal);
            const hist = diff.map((d, i) => d - dea[i]);

            return { diff, dea, hist };
        },

        // RSI
        rsi(data, period=14) {
            if (!data || data.length < period) return null;
            const changes = data.slice(1).map((price, i) => price - data[i]);
            const gains = changes.map(c => c > 0 ? c : 0);
            const losses = changes.map(c => c < 0 ? -c : 0);

            const avgGain = this.ma(gains, period);
            const avgLoss = this.ma(losses, period);
            if (!avgGain || !avgLoss) return null;

            return avgGain.map((gain, i) => {
                const rs = gain / (avgLoss[i] || 0.01);
                return 100 - (100 / (1 + rs));
            });
        },

        // 布林带
        bollinger(data, period=20, multiplier=2) {
            const ma = this.ma(data, period);
            if (!ma) return null;

            const stdDev = ma.map((avg, i) => {
                const slice = data.slice(i - period + 1, i + 1);
                const variance = slice.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / period;
                return Math.sqrt(variance);
            });

            const upper = ma.map((avg, i) => avg + multiplier * stdDev[i]);
            const lower = ma.map((avg, i) => avg - multiplier * stdDev[i]);

            return { middle: ma, upper, lower };
        },

        // KDJ
        kdj(high, low, close, period=9) {
            if (!high || !low || !close || Math.min(high.length, low.length, close.length) < period) {
                return null;
            }

            const rsv = close.map((c, i) => {
                if (i < period - 1) return 50;
                const slice = {
                    high: high.slice(i - period + 1, i + 1),
                    low: low.slice(i - period + 1, i + 1),
                    close: c
                };
                const hh = Math.max(...slice.high);
                const ll = Math.min(...slice.low);
                return (slice.close - ll) / (hh - ll) * 100;
            });

            const k = this.ema(rsv, 3);
            const d = this.ema(k, 3);
            const j = k.map((k, i) => 3 * k - 2 * d[i]);

            return { k, d, j };
        }
    };

    // 分析器类
    class TechnicalAnalyzer {
        constructor(data) {
            this.data = data;
        }

        // 价格趋势分析
        analyzePriceTrend() {
            const { close, volume } = this.data;
            if (!close || !volume) return null;

            // 计算均线
            const ma5 = utils.ma(close, 5);
            const ma10 = utils.ma(close, 10);
            const ma20 = utils.ma(close, 20);
            const ma60 = utils.ma(close, 60);

            // 计算MACD
            const macd = utils.macd(close);

            return [
                {
                    id: "ma_system",
                    name: "均线系统",
                    group: "PRICE_TREND",
                    value: this._getMAAlignment(close[0], ma5, ma10, ma20, ma60),
                    unit: "",
                    weight: 9,
                    level: this._getMALevel(close[0], ma5, ma10, ma20, ma60),
                    meaning: "均线系统反映价格趋势结构",
                    method: "分析MA5/10/20/60交叉与排列",
                    reliability: "高",
                    trend: this._getMATrend(ma5, ma20)
                },
                {
                    id: "macd",
                    name: "MACD",
                    group: "PRICE_TREND", 
                    value: macd ? macd.hist[macd.hist.length-1].toFixed(2) : "N/A",
                    unit: "",
                    weight: 8,
                    level: this._getMACDLevel(macd),
                    meaning: "MACD反映中期趋势动能",
                    method: "计算快慢线差值",
                    reliability: "高",
                    trend: this._getMACDTrend(macd)
                }
            ];
        }

        // 量能动量分析
        analyzeVolumeAndMomentum() {
            const { close, volume, high, low } = this.data;
            if (!close || !volume || !high || !low) return null;

            // 计算RSI
            const rsi = utils.rsi(close);

            // 计算量能
            const volMA5 = utils.ma(volume, 5);
            const volMA20 = utils.ma(volume, 20);

            return [
                {
                    id: "volume_trend",
                    name: "量能趋势",
                    group: "VOLUME_MOMENTUM",
                    value: this._getVolumeRatio(volume, volMA5, volMA20),
                    unit: "倍",
                    weight: 8,
                    level: this._getVolumeLevel(volume, volMA5, volMA20),
                    meaning: "成交量变化反映市场活跃度",
                    method: "对比短期均量与长期均量",
                    reliability: "中",
                    trend: this._getVolumeTrend(volume, volMA5)
                },
                {
                    id: "rsi",
                    name: "RSI",
                    group: "VOLUME_MOMENTUM",
                    value: rsi ? rsi[rsi.length-1].toFixed(1) : "N/A",
                    unit: "",
                    weight: 7,
                    level: this._getRSILevel(rsi),
                    meaning: "RSI反映价格动能强度",
                    method: "计算超买超卖指标",
                    reliability: "中",
                    trend: this._getRSITrend(rsi)
                }
            ];
        }

        // 市场宽度分析
        analyzeMarketBreadth() {
            const { advances, declines, newHighs, newLows } = this.data;
            if (!advances || !declines) return null;

            const adRatio = advances / (advances + declines);
            const hlRatio = newHighs / (newHighs + newLows || 1);

            return [
                {
                    id: "advance_decline",
                    name: "涨跌比例",
                    group: "MARKET_BREADTH",
                    value: (adRatio * 100).toFixed(1),
                    unit: "%",
                    weight: 8,
                    level: this._getADLevel(adRatio),
                    meaning: "涨跌比例反映市场健康度",
                    method: "上涨家数/总家数",
                    reliability: "高",
                    trend: this._getADTrend(adRatio)
                },
                {
                    id: "new_highs_lows",
                    name: "新高新低比",
                    group: "MARKET_BREADTH",
                    value: hlRatio.toFixed(2),
                    unit: "",
                    weight: 7,
                    level: this._getHLLevel(hlRatio),
                    meaning: "新高新低比反映市场强度",
                    method: "新高家数/新高新低总数",
                    reliability: "高",
                    trend: this._getHLTrend(hlRatio)
                }
            ];
        }

        // 波动特征分析
        analyzeVolatility() {
            const { close, high, low } = this.data;
            if (!close || !high || !low) return null;

            // 计算布林带
            const boll = utils.bollinger(close);

            // 计算波动率
            const volatility = this._calculateVolatility(high, low, close);

            return [
                {
                    id: "bollinger",
                    name: "布林带状态",
                    group: "VOLATILITY",
                    value: this._getBollPosition(close[0], boll),
                    unit: "",
                    weight: 7,
                    level: this._getBollLevel(close[0], boll),
                    meaning: "布林带反映价格波动区间",
                    method: "计算标准差通道",
                    reliability: "中",
                    trend: this._getBollTrend(close, boll)
                },
                {
                    id: "volatility",
                    name: "波动率",
                    group: "VOLATILITY",
                    value: volatility ? volatility.current.toFixed(2) : "N/A",
                    unit: "%",
                    weight: 6,
                    level: this._getVolatilityLevel(volatility),
                    meaning: "波动率反映市场情绪",
                    method: "计算价格波动幅度",
                    reliability: "中",
                    trend: this._getVolatilityTrend(volatility)
                }
            ];
        }

        // 生成综合评分
        generateScore() {
            const analyses = [
                this.analyzePriceTrend(),
                this.analyzeVolumeAndMomentum(),
                this.analyzeMarketBreadth(),
                this.analyzeVolatility()
            ];

            // 合并所有有效指标
            const validIndicators = analyses
                .filter(a => a)
                .flat()
                .filter(i => i.level !== null);

            // 按组计算分数
            const groupScores = {};
            for (const indicator of validIndicators) {
                const group = indicator.group;
                if (!groupScores[group]) {
                    groupScores[group] = {
                        sum: 0,
                        weight: 0
                    };
                }
                groupScores[group].sum += indicator.level * indicator.weight;
                groupScores[group].weight += indicator.weight;
            }

            // 计算加权总分
            let totalScore = 0;
            let totalWeight = 0;
            for (const [group, score] of Object.entries(groupScores)) {
                const groupWeight = INDICATOR_GROUPS[group].weight;
                totalScore += (score.sum / score.weight) * groupWeight;
                totalWeight += groupWeight;
            }

            const finalScore = totalScore / totalWeight;

            return {
                score: Math.round(finalScore * 25), // 转换为0-100分
                riskLevel: Math.round(finalScore),  // 0-4风险等级
                detail: groupScores,
                indicators: validIndicators
            };
        }

        // 私有辅助方法
        _getMAAlignment(price, ma5, ma10, ma20, ma60) {
            if (!ma5 || !ma10 || !ma20 || !ma60) return "N/A";
            const last = {
                price: price,
                ma5: ma5[ma5.length-1],
                ma10: ma10[ma10.length-1],
                ma20: ma20[ma20.length-1],
                ma60: ma60[ma60.length-1]
            };
            if (last.price > last.ma5 && last.ma5 > last.ma10 && last.ma10 > last.ma20) {
                return "多头排列";
            }
            if (last.price < last.ma5 && last.ma5 < last.ma10 && last.ma10 < last.ma20) {
                return "空头排列";
            }
            return "交叉整理";
        }

        _getMALevel(price, ma5, ma10, ma20, ma60) {
            if (!ma5 || !ma10 || !ma20 || !ma60) return null;
            const last = {
                price: price,
                ma5: ma5[ma5.length-1],
                ma10: ma10[ma10.length-1],
                ma20: ma20[ma20.length-1],
                ma60: ma60[ma60.length-1]
            };
            if (last.price < last.ma60 && last.ma5 < last.ma20) return 4;  // 极度看空
            if (last.price < last.ma20 && last.ma5 < last.ma10) return 3;  // 看空
            if (last.price < last.ma10) return 2;                          // 偏空
            if (last.price < last.ma5) return 1;                           // 偏弱
            return 0;                                                       // 看多
        }

        _getMATrend(ma5, ma20) {
            if (!ma5 || !ma20) return "neutral";
            const ma5Slope = (ma5[ma5.length-1] - ma5[ma5.length-5]) / ma5[ma5.length-5];
            const ma20Slope = (ma20[ma20.length-1] - ma20[ma20.length-5]) / ma20[ma20.length-5];
            if (ma5Slope > 0.02 && ma20Slope > 0) return "up";
            if (ma5Slope < -0.02 && ma20Slope < 0) return "down";
            return "neutral";
        }

        _getMACDLevel(macd) {
            if (!macd) return null;
            const { hist, diff, dea } = macd;
            const last = hist.length - 1;
            
            // 检查背离
            const divergence = this._checkDivergence(this.data.close, diff);
            if (divergence) return 4;  // 顶背离

            // 检查MACD柱状
            if (hist[last] < 0 && hist[last-1] < 0 && hist[last-2] < 0) return 3;  // 持续卖出
            if (hist[last] < 0 && diff[last] < dea[last]) return 2;                // 卖出信号
            if (hist[last] > 0 && hist[last] < hist[last-1]) return 1;            // 动能减弱

            return 0;  // 上升趋势
        }

        _getMACDTrend(macd) {
            if (!macd) return "neutral";
            const { hist } = macd;
            const last = hist.length - 1;
            if (hist[last] > 0 && hist[last] > hist[last-1]) return "up";
            if (hist[last] < 0 && hist[last] < hist[last-1]) return "down";
            return "neutral";
        }

        _checkDivergence(price, indicator) {
            const len = Math.min(price.length, indicator.length);
            const period = 20;  // 检查最近20个周期
            if (len < period) return false;

            // 获取最近的高点
            const priceHighs = [], indHighs = [];
            for (let i = len - period; i < len - 1; i++) {
                if (price[i] > price[i-1] && price[i] > price[i+1]) {
                    priceHighs.push({ value: price[i], idx: i });
                }
                if (indicator[i] > indicator[i-1] && indicator[i] > indicator[i+1]) {
                    indHighs.push({ value: indicator[i], idx: i });
                }
            }

            // 需要至少两个高点来判断背离
            if (priceHighs.length < 2 || indHighs.length < 2) return false;

            // 检查最近两个高点是否背离
            const ph1 = priceHighs[priceHighs.length-1];
            const ph2 = priceHighs[priceHighs.length-2];
            const ih1 = indHighs[indHighs.length-1];
            const ih2 = indHighs[indHighs.length-2];

            return (ph1.value > ph2.value && ih1.value < ih2.value);
        }

        _getVolumeRatio(volume, ma5, ma20) {
            if (!volume || !ma5 || !ma20) return "N/A";
            return (volume[volume.length-1] / ma20[ma20.length-1]).toFixed(2);
        }

        _getVolumeLevel(volume, ma5, ma20) {
            if (!volume || !ma5 || !ma20) return null;
            const last = {
                vol: volume[volume.length-1],
                ma5: ma5[ma5.length-1],
                ma20: ma20[ma20.length-1]
            };
            const ratio = last.vol / last.ma20;
            if (ratio > 2.5) return 4;    // 量能爆发
            if (ratio > 2.0) return 3;    // 量能放大
            if (ratio > 1.5) return 2;    // 量能活跃
            if (ratio > 1.0) return 1;    // 量能正常
            return 0;                      // 量能萎缩
        }

        _getVolumeTrend(volume, ma5) {
            if (!volume || !ma5) return "neutral";
            const volChange = (volume[volume.length-1] - volume[volume.length-5]) / volume[volume.length-5];
            if (volChange > 0.2) return "up";
            if (volChange < -0.2) return "down";
            return "neutral";
        }

        _getRSILevel(rsi) {
            if (!rsi) return null;
            const last = rsi[rsi.length-1];
            if (last > 85) return 4;      // 极度超买
            if (last > 75) return 3;      // 超买
            if (last < 25) return 2;      // 超卖
            if (last < 35) return 1;      // 偏弱
            return 0;                      // 中性
        }

        _getRSITrend(rsi) {
            if (!rsi) return "neutral";
            const last = rsi[rsi.length-1];
            const prev = rsi[rsi.length-2];
            if (last > prev && last > 50) return "up";
            if (last < prev && last < 50) return "down";
            return "neutral";
        }

        _getADLevel(ratio) {
            if (ratio > 0.8) return 4;    // 过度乐观
            if (ratio > 0.7) return 3;    // 偏强
            if (ratio < 0.3) return 2;    // 超卖
            if (ratio < 0.4) return 1;    // 偏弱
            return 0;                      // 平衡
        }

        _getADTrend(ratio) {
            const neutral = 0.5;
            if (ratio > neutral + 0.1) return "up";
            if (ratio < neutral - 0.1) return "down";
            return "neutral";
        }

        _getHLLevel(ratio) {
            if (ratio > 5) return 4;      // 极度扩散
            if (ratio > 3) return 3;      // 明显扩散
            if (ratio < 0.2) return 2;    // 市场低迷
            if (ratio < 0.5) return 1;    // 市场疲软
            return 0;                      // 平衡
        }

        _getHLTrend(ratio) {
            if (ratio > 2) return "up";
            if (ratio < 0.5) return "down";
            return "neutral";
        }

        _getBollPosition(price, boll) {
            if (!boll) return "N/A";
            const { upper, lower, middle } = boll;
            const last = upper.length - 1;
            if (price > upper[last]) return "突破上轨";
            if (price < lower[last]) return "跌破下轨";
            if (price > middle[last]) return "上轨区间";
            return "下轨区间";
        }

        _getBollLevel(price, boll) {
            if (!boll) return null;
            const { upper, lower, middle } = boll;
            const last = upper.length - 1;
            const position = (price - lower[last]) / (upper[last] - lower[last]);
            if (position > 1.2) return 4;     // 严重超买
            if (position > 1.0) return 3;     // 超买
            if (position < 0) return 2;       // 超卖
            if (position < 0.2) return 1;     // 偏弱
            return 0;                         // 中性
        }

        _getBollTrend(close, boll) {
            if (!boll) return "neutral";
            const { middle } = boll;
            const slope = (middle[middle.length-1] - middle[middle.length-5]) / middle[middle.length-5];
            if (slope > 0.02) return "up";
            if (slope < -0.02) return "down";
            return "neutral";
        }

        _calculateVolatility(high, low, close) {
            const period = 20;
            if (high.length < period) return null;

            // 计算真实波幅TR和ATR
            const tr = high.map((h, i) => {
                if (i === 0) return h - low[i];
                const ych = Math.abs(h - close[i-1]);
                const ycl = Math.abs(low[i] - close[i-1]);
                return Math.max(h - low[i], ych, ycl);
            });

            const atr = utils.ma(tr, period);
            if (!atr) return null;

            const current = (atr[atr.length-1] / close[close.length-1]) * 100;
            const prev = (atr[atr.length-2] / close[close.length-2]) * 100;

            return { current, prev };
        }

        _getVolatilityLevel(volatility) {
            if (!volatility) return null;
            if (volatility.current > 4) return 4;     // 剧烈波动
            if (volatility.current > 3) return 3;     // 高波动
            if (volatility.current > 2) return 2;     // 中等波动
            if (volatility.current > 1) return 1;     // 低波动
            return 0;                                 // 平稳
        }

        _getVolatilityTrend(volatility) {
            if (!volatility) return "neutral";
            const change = (volatility.current - volatility.prev) / volatility.prev;
            if (change > 0.2) return "up";
            if (change < -0.2) return "down";
            return "neutral";
        }
    }

    // 导出公共接口
    return {
        analyze(data) {
            const analyzer = new TechnicalAnalyzer(data);
            return analyzer.generateScore();
        }
    };
})();

// 导出到全局
window.Indicators = Indicators;
