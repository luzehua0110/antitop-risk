/**
 * 宏观经济数据分析模块 v2.0
 * 负责宏观数据获取与分析
 */

const MacroData = (function(){
    // 模拟数据源
    const mockData = {
        monetary: {
            // 货币政策数据
            rates: {
                current: {
                    date: '2025-10-22',
                    MLF: 2.5,        // MLF利率
                    LPR: 3.45,       // LPR利率
                    repo7d: 2.0,     // 7天逆回购利率
                    DR: 1.6          // 存款准备金率
                },
                history: [
                    {date: '2025-09-22', MLF: 2.5, LPR: 3.45, repo7d: 2.0, DR: 1.6},
                    {date: '2025-08-22', MLF: 2.5, LPR: 3.45, repo7d: 2.0, DR: 1.65}
                ]
            },
            m2: {
                current: {
                    date: '2025-09-30',
                    value: 287.8,     // 万亿
                    yoy: 10.3         // 同比增速
                },
                history: [
                    {date: '2025-08-31', value: 286.5, yoy: 10.2},
                    {date: '2025-07-31', value: 285.2, yoy: 10.1}
                ]
            }
        },
        economy: {
            // 经济增长数据
            gdp: {
                current: {
                    date: '2025-09-30',
                    value: 89.6,      // 万亿
                    yoy: 5.3          // 同比增速
                },
                history: [
                    {date: '2025-06-30', value: 88.2, yoy: 5.4},
                    {date: '2025-03-31', value: 86.5, yoy: 5.5}
                ]
            },
            pmi: {
                current: {
                    date: '2025-09-30',
                    manufacturing: 50.2,   // 制造业PMI
                    nonManufacturing: 51.5 // 非制造业PMI
                },
                history: [
                    {date: '2025-08-31', manufacturing: 50.1, nonManufacturing: 51.3},
                    {date: '2025-07-31', manufacturing: 49.9, nonManufacturing: 51.0}
                ]
            }
        },
        market: {
            // 市场指标
            bondYield: {
                current: {
                    date: '2025-10-22',
                    y10: 2.85,    // 10年期国债收益率
                    y3: 2.45,     // 3年期
                    y1: 2.15      // 1年期
                },
                history: [
                    {date: '2025-10-21', y10: 2.83, y3: 2.44, y1: 2.14},
                    {date: '2025-10-20', y10: 2.82, y3: 2.43, y1: 2.13}
                ]
            },
            riskPremium: {
                current: {
                    date: '2025-10-22',
                    value: 3.8    // 股债风险溢价
                },
                history: [
                    {date: '2025-10-21', value: 3.7},
                    {date: '2025-10-20', value: 3.6}
                ]
            }
        }
    };

    class MacroAnalyzer {
        constructor() {
            this.cache = new Map();
            this.lastUpdate = null;
        }

        /**
         * 分析货币政策状态
         */
        analyzeMonetaryPolicy() {
            const rates = mockData.monetary.rates.current;
            const m2 = mockData.monetary.m2.current;
            
            const stance = this._calculatePolicyStance(rates, m2);
            const pressure = this._calculateMonetaryPressure(rates, m2);
            
            return {
                rates: {
                    MLF: rates.MLF,
                    LPR: rates.LPR,
                    DR: rates.DR
                },
                m2Growth: m2.yoy,
                stance: stance,
                pressure: pressure,
                score: this._scoreMonetaryPolicy(stance, pressure)
            };
        }

        /**
         * 分析经济基本面
         */
        analyzeEconomicFundamentals() {
            const gdp = mockData.economy.gdp.current;
            const pmi = mockData.economy.pmi.current;
            
            return {
                gdp: {
                    value: gdp.value,
                    growth: gdp.yoy,
                    trend: this._getGDPTrend(gdp)
                },
                pmi: {
                    manufacturing: pmi.manufacturing,
                    nonManufacturing: pmi.nonManufacturing,
                    composite: (pmi.manufacturing + pmi.nonManufacturing) / 2
                },
                status: this._getEconomicStatus(gdp, pmi),
                score: this._scoreEconomicStatus(gdp, pmi)
            };
        }

        /**
         * 分析市场利率环境
         */
        analyzeMarketRates() {
            const bonds = mockData.market.bondYield.current;
            const premium = mockData.market.riskPremium.current;
            
            return {
                yields: {
                    y10: bonds.y10,
                    y3: bonds.y3,
                    y1: bonds.y1,
                    spread: bonds.y10 - bonds.y1
                },
                riskPremium: premium.value,
                signal: this._getMarketRateSignal(bonds, premium),
                score: this._scoreMarketRates(bonds, premium)
            };
        }

        /**
         * 生成宏观环境评分
         */
        generateMacroScore() {
            const monetary = this.analyzeMonetaryPolicy();
            const economic = this.analyzeEconomicFundamentals();
            const market = this.analyzeMarketRates();

            // 权重配置
            const weights = {
                monetary: 0.35,
                economic: 0.35,
                market: 0.30
            };

            // 计算总分
            const totalScore = 
                monetary.score * weights.monetary +
                economic.score * weights.economic +
                market.score * weights.market;

            return {
                totalScore,
                detail: {
                    monetary: monetary.score,
                    economic: economic.score,
                    market: market.score
                },
                riskLevel: this._mapScoreToRiskLevel(totalScore),
                timestamp: new Date().getTime()
            };
        }

        // 私有辅助方法
        _calculatePolicyStance(rates, m2) {
            if (m2.yoy > 11 && rates.DR > 1.7) return 'tight';
            if (m2.yoy < 8.5 && rates.DR < 1.5) return 'loose';
            return 'neutral';
        }

        _calculateMonetaryPressure(rates, m2) {
            if (m2.yoy > 12) return 'high';
            if (m2.yoy < 8) return 'low';
            return 'moderate';
        }

        _getGDPTrend(gdp) {
            if (gdp.yoy > 6) return 'strong';
            if (gdp.yoy < 4.5) return 'weak';
            return 'stable';
        }

        _getEconomicStatus(gdp, pmi) {
            if (gdp.yoy > 5.5 && pmi.manufacturing > 51) return 'expanding';
            if (gdp.yoy < 4.5 || pmi.manufacturing < 49) return 'contracting';
            return 'stable';
        }

        _getMarketRateSignal(bonds, premium) {
            if (bonds.y10 > 3.2 || premium.value < 3) return 'risk';
            if (bonds.y10 < 2.5 || premium.value > 4) return 'opportunity';
            return 'neutral';
        }

        _mapScoreToRiskLevel(score) {
            if (score >= 80) return 4; // 极险
            if (score >= 60) return 3; // 危险
            if (score >= 40) return 2; // 警惕
            if (score >= 20) return 1; // 关注
            return 0; // 安全
        }

        // 评分方法
        _scoreMonetaryPolicy(stance, pressure) {
            let score = 50;
            if (stance === 'tight') score += 25;
            if (pressure === 'high') score += 25;
            return Math.min(100, score);
        }

        _scoreEconomicStatus(gdp, pmi) {
            let score = 50;
            if (gdp.yoy < 4.5) score += 25;
            if (pmi.manufacturing < 49) score += 25;
            return Math.min(100, score);
        }

        _scoreMarketRates(bonds, premium) {
            let score = 50;
            if (bonds.y10 > 3.2) score += 25;
            if (premium.value < 3) score += 25;
            return Math.min(100, score);
        }
    }

    // 创建分析器实例
    const analyzer = new MacroAnalyzer();

    // 导出公共接口
    return {
        // 数据获取接口
        getData() {
            return {
                monetary: {
                    rates: mockData.monetary.rates.current,
                    m2: mockData.monetary.m2.current
                },
                economy: {
                    gdp: mockData.economy.gdp.current,
                    pmi: mockData.economy.pmi.current
                },
                market: {
                    bonds: mockData.market.bondYield.current,
                    premium: mockData.market.riskPremium.current
                }
            };
        },
        
        // 分析接口
        analyze() {
            return {
                monetary: analyzer.analyzeMonetaryPolicy(),
                economic: analyzer.analyzeEconomicFundamentals(),
                market: analyzer.analyzeMarketRates(),
                score: analyzer.generateMacroScore()
            };
        },
        
        // 更新检查
        checkUpdate() {
            // 实际项目中应该检查数据源更新时间
            return true;
        }
    };
})();

// 导出到全局
window.MacroData = MacroData;