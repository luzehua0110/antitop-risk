// 测试结果收集器
let testCollector = {
    results: [],
    startTime: null,
    endTime: null,
    
    init() {
        this.startTime = new Date();
        this.results = [];
        this.errors = [];
        console.log('Test collector initialized at:', this.startTime);
        
        // 添加错误监听
        window.addEventListener('error', (event) => {
            this.errors.push({
                timestamp: new Date(),
                message: event.message,
                source: event.filename,
                line: event.lineno
            });
        });
    },
    
    addResult(result) {
        // 错误分类和处理
        const errorType = this.classifyError(result.error);
        
        // 添加性能指标
        const performance = window.performance.getEntries().pop();
        const perfMetrics = {
            networkTime: performance ? performance.duration : null,
            domComplete: performance ? performance.domComplete : null,
            memory: window.performance.memory ? {
                usedJSHeapSize: window.performance.memory.usedJSHeapSize,
                totalJSHeapSize: window.performance.memory.totalJSHeapSize
            } : null
        };
        
        // 计算数据质量分数
        const dataQuality = this.calculateDataQuality(result);

        // 扩展结果数据
        const extendedResult = {
            timestamp: new Date(),
            iteration: this.results.length + 1,
            data: result,
            metrics: {
                performance: perfMetrics,
                timing: {
                    start: Date.now(),
                    dataFetch: null,
                    calculation: null,
                    total: null
                }
            }
        };

        // 记录时间点
        extendedResult.metrics.timing.dataFetch = Date.now() - extendedResult.metrics.timing.start;
        extendedResult.metrics.timing.total = Date.now() - extendedResult.metrics.timing.start;

        this.results.push(extendedResult);
        console.log(`Test iteration ${this.results.length} completed:`, {
            responseTime: result.responseTime,
            memoryUsage: perfMetrics.memory ? Math.round(perfMetrics.memory.usedJSHeapSize / 1024 / 1024) + 'MB' : 'N/A'
        });
        
        // 如果达到15次，自动生成报告
        if(this.results.length >= 15) {
            this.generateReport();
        }
    },
    
    generateReport() {
        this.endTime = new Date();
        
        // 初始化分析器
        const analyzer = new StabilityAnalyzer(this.results);
        
        // 计算测试持续时间
        const duration = this.endTime - this.startTime;
        
        // 使用分析器进行深入分析
        const sourcePerformance = analyzer.analyzeSourcePerformance();
        const indicatorStability = analyzer.analyzeIndicatorStability();
        const errorPatterns = analyzer.analyzeErrorPatterns();
        
        const report = {
            meta: {
                startTime: this.startTime,
                endTime: this.endTime,
                duration: duration,
                totalTests: this.results.length
            },
            performance: {
                successRate: this.calculateSuccessRate(),
                avgResponseTime: this.calculateAvgResponseTime(),
                dataConsistency: this.analyzeDataConsistency()
            },
            analysis: {
                sourcePerformance: sourcePerformance,
                indicatorStability: indicatorStability,
                errorPatterns: errorPatterns
            },
            details: {
                errors: this.collectErrors(),
                rawResults: this.results
            }
        };
        
        console.log('Test Report:', JSON.stringify(report, null, 2));
        
        // 将报告保存到localStorage
        localStorage.setItem('stabilityTestReport', JSON.stringify(report));
    },
    
    calculateSuccessRate() {
        const successful = this.results.filter(r => !r.data.error).length;
        return (successful / this.results.length * 100).toFixed(2);
    },
    
    calculateAvgResponseTime() {
        const times = this.results.map(r => r.data.responseTime).filter(t => t);
        return (times.reduce((a,b) => a + b, 0) / times.length).toFixed(2);
    },
    
    analyzeDataConsistency() {
        // 分析数据一致性
        return {
            priceVariance: this.calculateVariance('price'),
            volumeVariance: this.calculateVariance('volume'),
            indicatorStability: this.checkIndicatorStability()
        };
    },
    
    calculateVariance(metric) {
        const values = this.results.map(r => r.data[metric]).filter(v => v);
        if(!values.length) return 0;
        const avg = values.reduce((a,b) => a + b, 0) / values.length;
        const variance = values.reduce((a,b) => a + Math.pow(b - avg, 2), 0) / values.length;
        return Math.sqrt(variance);
    },
    
    checkIndicatorStability() {
        // 检查指标稳定性
        const indicators = ['ma5', 'ma20', 'macd', 'rsi'];
        return indicators.reduce((acc, ind) => {
            acc[ind] = this.calculateVariance(ind);
            return acc;
        }, {});
    },
    
    classifyError(error) {
        if (!error) return null;
        
        const errorMessage = error.toString().toLowerCase();
        
        // 网络错误
        if (errorMessage.includes('network') || 
            errorMessage.includes('fetch') || 
            errorMessage.includes('connection')) {
            return 'network';
        }
        
        // 超时
        if (errorMessage.includes('timeout') || 
            errorMessage.includes('timed out')) {
            return 'timeout';
        }
        
        // 数据错误
        if (errorMessage.includes('data') || 
            errorMessage.includes('parse') || 
            errorMessage.includes('format')) {
            return 'data';
        }
        
        // 计算错误
        if (errorMessage.includes('calculation') || 
            errorMessage.includes('compute') || 
            errorMessage.includes('math')) {
            return 'calculation';
        }
        
        // 未知错误
        return 'unknown';
    },
    
    calculateDataQuality(result) {
        if (!result || result.error) return 0;
        
        let score = 100;
        
        // 检查数据完整性
        if (!result.price || !result.volume) {
            score -= 30;
        }
        
        // 检查指标数据
        ['ma5', 'ma20', 'macd', 'rsi'].forEach(indicator => {
            if (!result[indicator]) {
                score -= 10;
            }
        });
        
        // 检查数据一致性
        if (this.results.length > 1) {
            const lastResult = this.results[this.results.length - 1].data;
            const priceChange = Math.abs((result.price - lastResult.price) / lastResult.price);
            if (priceChange > 0.1) { // 10%的变化阈值
                score -= 20;
            }
        }
        
        return Math.max(0, score);
    },
    
    collectErrors() {
        return this.results
            .filter(r => r.data.error)
            .map(r => ({
                timestamp: r.timestamp,
                type: this.classifyError(r.data.error),
                error: r.data.error
            }));
    }
};

// 导出收集器
window.testCollector = testCollector;