// 进度跟踪器
class ProgressTracker {
    constructor(totalTests = 15) {
        this.totalTests = totalTests;
        this.currentTest = 0;
        this.startTime = null;
        this.estimates = [];
        this.lastUpdateTime = null;
    }

    start() {
        this.startTime = Date.now();
        this.lastUpdateTime = this.startTime;
        console.log('开始测试 - 计划执行次数:', this.totalTests);
    }

    update(completed) {
        this.currentTest = completed;
        const currentTime = Date.now();
        
        // 计算进度
        const progress = (completed / this.totalTests * 100).toFixed(1);
        
        // 计算已用时间
        const elapsed = (currentTime - this.startTime) / 1000;
        
        // 计算速度（测试/秒）
        const rate = completed / elapsed;
        
        // 估算剩余时间
        const remaining = (this.totalTests - completed) / rate;
        
        // 记录这次更新的时间间隔
        const updateInterval = (currentTime - this.lastUpdateTime) / 1000;
        this.lastUpdateTime = currentTime;
        
        // 记录本次估算
        this.estimates.push({
            progress: progress,
            rate: rate,
            remaining: remaining,
            interval: updateInterval
        });
        
        // 生成报告
        this.report(progress, elapsed, remaining, rate);
    }

    report(progress, elapsed, remaining, rate) {
        console.log(
            `进度: ${progress}% | ` +
            `已用时间: ${elapsed.toFixed(1)}s | ` +
            `预计剩余: ${remaining.toFixed(1)}s | ` +
            `速度: ${rate.toFixed(2)}次/秒`
        );
    }

    complete() {
        const totalTime = (Date.now() - this.startTime) / 1000;
        const avgRate = this.totalTests / totalTime;
        
        console.log(
            `\n测试完成!\n` +
            `总耗时: ${totalTime.toFixed(1)}秒\n` +
            `平均速度: ${avgRate.toFixed(2)}次/秒\n` +
            `实际执行: ${this.currentTest}次`
        );
        
        return {
            totalTime: totalTime,
            avgRate: avgRate,
            actualTests: this.currentTest,
            estimates: this.estimates
        };
    }
}

// 导出进度跟踪器
window.ProgressTracker = ProgressTracker;