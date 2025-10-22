/**
 * 市场情绪分析模块 v2.0
 * 负责市场情绪数据获取与分析
 */

const MarketSentiment = (function(){
    // 模拟数据源
    const mockData = {
        margin: {
            daily: [
                { date: '2025-10-22', value: 18520, change: 40 },
                { date: '2025-10-21', value: 18480, change: 130 },
                { date: '2025-10-20', value: 18350, change: 80 }
            ],
            alert: 19000, // 警戒线
            history: [15200, 16800, 17500, 18000] // 过去分位数计算用
        },
        volume: {
            daily: [
                { date: '2025-10-22', total: 8860, big: 3580, small: 5280 },
                { date: '2025-10-21', total: 8520, big: 3380, small: 5140 },
                { date: '2025-10-20', total: 8120, big: 3180, small: 4940 }
            ],
            ma5: 8320,
            ma20: 7980
        },
        breadth: {
            daily: [
                {
                    date: '2025-10-22',
                    advances: 2156,
                    declines: 1890,
                    unchanged: 354,
                    newHighs: 168,
                    newLows: 45,
                    limitUps: 52,
                    limitDowns: 28
                },
                // 前两日数据...
            ]
        },
        northBound: {
            daily: [
                { date: '2025-10-22', inflow: 68.5, outflow: 52.3 },
                { date: '2025-10-21', inflow: 55.8, outflow: 48.2 },
                { date: '2025-10-20', inflow: 42.3, outflow: 45.6 }
            ],
            ma5: { inflow: 52.6, outflow: 47.8 }
        },
        accounts: {
            weekly: [
                { date: '2025-10-22', new: 285000, active: 3250000 },
                { date: '2025-10-15', new: 276000, active: 3180000 },
                { date: '2025-10-08', new: 268000, active: 3120000 }
            ]
        }
    };

    class SentimentAnalyzer {
        constructor() {
            this.cache = new Map();
            this.lastUpdate = null;
        }

        /**
         * 分析成交量活跃度
         */
        analyzeVolumeActivity() {
            const today = mockData.volume.daily[0];
            const ma5 = mockData.volume.ma5;
            const ma20 = mockData.volume.ma20;

            const bigRatio = today.big / today.total;
            const volumeChange = (today.total - ma5) / ma5;
            
            return {
                value: today.total,
                bigRatio,
                volumeChange,
                ma5Ratio: today.total / ma5,
                ma20Ratio: today.total / ma20,
                signal: this._getVolumeSignal(bigRatio, volumeChange),
                alert: today.total > ma20 * 1.8
            };
        }

        /**
         * 分析市场宽度
         */
        analyzeBreadth() {
            const today = mockData.breadth.daily[0];
            const total = today.advances + today.declines + today.unchanged;
            
            return {
                advanceRatio: today.advances / total,
                declineRatio: today.declines / total,
                newHighRatio: today.newHighs / (today.newHighs + today.newLows),
                limitUpRatio: today.limitUps / total,
                limitDownRatio: today.limitDowns / total,
                signal: this._getBreadthSignal(today)
            };
        }

        /**
         * 分析融资余额
         */
        analyzeMargin() {
            const latest = mockData.margin.daily[0];
            const history = mockData.margin.history;
            const alert = mockData.margin.alert;
            
            return {
                value: latest.value,
                change: latest.change,
                alertLine: alert,
                overAlert: latest.value > alert,
                percentile: this._calculatePercentile(latest.value, history),
                signal: this._getMarginSignal(latest, alert)
            };
        }

        /**
         * 分析北向资金
         */
        analyzeNorthBound() {
            const today = mockData.northBound.daily[0];
            const ma5 = mockData.northBound.ma5;
            
            const netFlow = today.inflow - today.outflow;
            const ma5Flow = ma5.inflow - ma5.outflow;
            
            return {
                netFlow,
                ma5Flow,
                ratio: today.inflow / today.outflow,
                trend: netFlow > ma5Flow ? 'up' : 'down',
                signal: this._getNorthBoundSignal(netFlow, ma5Flow)
            };
        }

        /**
         * 分析开户数据
         */
        analyzeAccounts() {
            const latest = mockData.accounts.weekly[0];
            const prev = mockData.accounts.weekly[1];
            
            const newChange = (latest.new - prev.new) / prev.new;
            const activeChange = (latest.active - prev.active) / prev.active;
            
            return {
                newAccounts: latest.new,
                activeAccounts: latest.active,
                newChange,
                activeChange,
                signal: this._getAccountsSignal(newChange, activeChange)
            };
        }

        /**
         * 生成综合评分
         */
        generateScore() {
            const volume = this.analyzeVolumeActivity();
            const breadth = this.analyzeBreadth();
            const margin = this.analyzeMargin();
            const northBound = this.analyzeNorthBound();
            const accounts = this.analyzeAccounts();

            // 权重配置
            const weights = {
                volume: 0.25,
                breadth: 0.20,
                margin: 0.20,
                northBound: 0.20,
                accounts: 0.15
            };

            // 计算分项得分
            const scores = {
                volume: this._scoreVolume(volume),
                breadth: this._scoreBreadth(breadth),
                margin: this._scoreMargin(margin),
                northBound: this._scoreNorthBound(northBound),
                accounts: this._scoreAccounts(accounts)
            };

            // 计算总分
            const totalScore = Object.keys(weights).reduce((sum, key) => {
                return sum + scores[key] * weights[key];
            }, 0);

            return {
                totalScore,
                detail: scores,
                riskLevel: this._mapScoreToRiskLevel(totalScore),
                timestamp: new Date().getTime()
            };
        }

        // 私有辅助方法
        _getVolumeSignal(bigRatio, change) {
            if (bigRatio > 0.5 && change > 0.3) return 'strongBuy';
            if (bigRatio > 0.4 && change > 0.2) return 'buy';
            if (bigRatio < 0.3 && change < -0.2) return 'sell';
            return 'neutral';
        }

        _getBreadthSignal(data) {
            const total = data.advances + data.declines + data.unchanged;
            const ratio = data.advances / total;
            
            if (ratio > 0.6) return 'veryStrong';
            if (ratio > 0.55) return 'strong';
            if (ratio < 0.4) return 'weak';
            if (ratio < 0.35) return 'veryWeak';
            return 'neutral';
        }

        _getMarginSignal(latest, alert) {
            const ratio = latest.value / alert;
            if (ratio > 1.1) return 'highRisk';
            if (ratio > 1) return 'risk';
            if (ratio > 0.9) return 'warn';
            return 'safe';
        }

        _getNorthBoundSignal(netFlow, ma5Flow) {
            if (netFlow > ma5Flow * 1.5) return 'strongBuy';
            if (netFlow < ma5Flow * -1.5) return 'strongSell';
            if (netFlow > 0) return 'buy';
            return 'sell';
        }

        _getAccountsSignal(newChange, activeChange) {
            if (newChange > 0.1 && activeChange > 0.05) return 'hot';
            if (newChange > 0.05) return 'warm';
            if (newChange < -0.05) return 'cool';
            return 'normal';
        }

        _calculatePercentile(value, history) {
            const sorted = [...history].sort((a, b) => a - b);
            const pos = sorted.findIndex(x => x >= value);
            return pos / sorted.length;
        }

        _mapScoreToRiskLevel(score) {
            if (score >= 80) return 4; // 极险
            if (score >= 60) return 3; // 危险
            if (score >= 40) return 2; // 警惕
            if (score >= 20) return 1; // 关注
            return 0; // 安全
        }

        // 各分项评分方法 (0-100)
        _scoreVolume(volume) {
            let score = 50;
            if (volume.ma20Ratio > 1.8) score += 30;
            if (volume.bigRatio > 0.5) score += 20;
            return Math.min(100, score);
        }

        _scoreBreadth(breadth) {
            let score = 50;
            if (breadth.advanceRatio > 0.6) score += 25;
            if (breadth.newHighRatio > 0.7) score += 25;
            return Math.min(100, score);
        }

        _scoreMargin(margin) {
            let score = 50;
            if (margin.overAlert) score += 30;
            if (margin.percentile > 0.9) score += 20;
            return Math.min(100, score);
        }

        _scoreNorthBound(northBound) {
            let score = 50;
            if (northBound.ratio > 1.3) score += 25;
            if (northBound.trend === 'up') score += 25;
            return Math.min(100, score);
        }

        _scoreAccounts(accounts) {
            let score = 50;
            if (accounts.newChange > 0.1) score += 25;
            if (accounts.activeChange > 0.05) score += 25;
            return Math.min(100, score);
        }
    }

    // 创建分析器实例
    const analyzer = new SentimentAnalyzer();

    // 导出公共接口
    return {
        // 数据获取接口
        getData: function() {
            return {
                volume: mockData.volume.daily[0],
                breadth: mockData.breadth.daily[0],
                margin: mockData.margin.daily[0],
                northBound: mockData.northBound.daily[0],
                accounts: mockData.accounts.weekly[0]
            };
        },
        
        // 分析接口
        analyze: function() {
            return {
                volume: analyzer.analyzeVolumeActivity(),
                breadth: analyzer.analyzeBreadth(),
                margin: analyzer.analyzeMargin(),
                northBound: analyzer.analyzeNorthBound(),
                accounts: analyzer.analyzeAccounts(),
                score: analyzer.generateScore()
            };
        },
        
        // 实时更新检查
        checkUpdate: function() {
            // 实际项目中应该检查数据源更新时间
            return true;
        }
    };
})();

// 导出到全局
window.MarketSentiment = MarketSentiment;