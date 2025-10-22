// 分析工具类
class StabilityAnalyzer {
    constructor(results) {
        this.results = results;
    }

    // 分析数据源性能
    analyzeSourcePerformance() {
        const sourceData = {
            sina: {
                requests: 0,
                successful: 0,
                failures: 0,
                responseTimes: []
            },
            tencent: {
                requests: 0,
                successful: 0,
                failures: 0,
                responseTimes: []
            }
        };

        this.results.forEach(result => {
            ['sina', 'tencent'].forEach(source => {
                if (result.data[source]) {
                    sourceData[source].requests++;
                    if (!result.data[source].error) {
                        sourceData[source].successful++;
                        sourceData[source].responseTimes.push(result.data[source].responseTime);
                    } else {
                        sourceData[source].failures++;
                    }
                }
            });
        });

        // 计算统计数据
        return Object.keys(sourceData).reduce((acc, source) => {
            const data = sourceData[source];
            acc[source] = {
                successRate: (data.successful / data.requests) * 100,
                avgResponseTime: this.average(data.responseTimes),
                reliability: this.calculateReliability(data)
            };
            return acc;
        }, {});
    }

    // 分析指标稳定性
    analyzeIndicatorStability() {
        const indicators = ['ma5', 'ma20', 'macd', 'rsi'];
        const stability = {};

        indicators.forEach(ind => {
            const values = this.results
                .filter(r => r.data[ind])
                .map(r => parseFloat(r.data[ind]));

            stability[ind] = {
                variance: this.calculateVariance(values),
                consistency: this.calculateConsistency(values),
                reliability: this.calculateIndicatorReliability(values)
            };
        });

        return stability;
    }

    // 分析错误模式
    analyzeErrorPatterns() {
        const errorTypes = {
            network: 0,
            timeout: 0,
            data: 0,
            calculation: 0,
            unknown: 0
        };

        this.results.forEach(result => {
            if (result.data.error) {
                const errorMsg = result.data.error.toLowerCase();
                if (errorMsg.includes('network') || errorMsg.includes('fetch')) {
                    errorTypes.network++;
                } else if (errorMsg.includes('timeout')) {
                    errorTypes.timeout++;
                } else if (errorMsg.includes('data') || errorMsg.includes('parse')) {
                    errorTypes.data++;
                } else if (errorMsg.includes('calculation') || errorMsg.includes('compute')) {
                    errorTypes.calculation++;
                } else {
                    errorTypes.unknown++;
                }
            }
        });

        return {
            types: errorTypes,
            totalErrors: Object.values(errorTypes).reduce((a, b) => a + b, 0),
            errorRate: (Object.values(errorTypes).reduce((a, b) => a + b, 0) / this.results.length) * 100
        };
    }

    // 辅助方法
    average(arr) {
        return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    }

    calculateVariance(arr) {
        if (!arr.length) return 0;
        const mean = this.average(arr);
        return this.average(arr.map(x => Math.pow(x - mean, 2)));
    }

    calculateConsistency(arr) {
        if (arr.length < 2) return 1;
        let changes = 0;
        for (let i = 1; i < arr.length; i++) {
            if (Math.abs(arr[i] - arr[i-1]) > arr[i-1] * 0.05) { // 5%阈值
                changes++;
            }
        }
        return 1 - (changes / (arr.length - 1));
    }

    calculateReliability(data) {
        const successRate = data.successful / data.requests;
        const avgResponseTime = this.average(data.responseTimes);
        const responseVariance = this.calculateVariance(data.responseTimes);

        // 综合评分 (0-100)
        return Math.round(
            (successRate * 50) + // 成功率权重50%
            (Math.min(1, 2000 / avgResponseTime) * 30) + // 响应时间权重30%
            (Math.min(1, 1000000 / responseVariance) * 20) // 稳定性权重20%
        );
    }

    calculateIndicatorReliability(values) {
        if (!values.length) return 0;
        const variance = this.calculateVariance(values);
        const consistency = this.calculateConsistency(values);
        
        // 综合评分 (0-100)
        return Math.round(
            (Math.min(1, 1 / variance) * 60) + // 方差权重60%
            (consistency * 40) // 一致性权重40%
        );
    }
}

// 导出分析器
window.StabilityAnalyzer = StabilityAnalyzer;