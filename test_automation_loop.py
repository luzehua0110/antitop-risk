#!/usr/bin/env python3
"""
自动化测试-分析-修复循环脚本
"""

import json
import time
import subprocess
import os
import sys
from pathlib import Path

class TestAutomationLoop:
    def __init__(self):
        self.test_url = "http://localhost:8000/test/automated_test.html"
        self.result_file = "test/latest_result.json"
        self.max_iterations = 10
        self.wait_time = 15  # 等待测试完成的时间（秒）
        
    def trigger_test(self):
        """触发自动化测试"""
        print("🚀 触发自动化测试...")
        try:
            # 使用PowerShell的Invoke-WebRequest来避免编码问题
            result = subprocess.run([
                "powershell", "-Command", 
                f"Invoke-WebRequest -Uri '{self.test_url}' -UseBasicParsing | Out-Null"
            ], capture_output=True, text=True, timeout=10)
            
            if result.returncode == 0:
                print("✅ 测试页面加载成功")
                return True
            else:
                print(f"❌ 测试页面加载失败: {result.stderr}")
                return False
        except Exception as e:
            print(f"❌ 触发测试时出错: {e}")
            return False
    
    def wait_for_results(self):
        """等待测试结果"""
        print(f"⏳ 等待 {self.wait_time} 秒让测试完成...")
        time.sleep(self.wait_time)
    
    def read_test_results(self):
        """读取测试结果"""
        try:
            if not os.path.exists(self.result_file):
                print(f"❌ 结果文件不存在: {self.result_file}")
                return None
                
            with open(self.result_file, 'r', encoding='utf-8') as f:
                results = json.load(f)
            
            print(f"📊 读取到测试结果: {len(results.get('console', []))} 条控制台日志")
            return results
        except Exception as e:
            print(f"❌ 读取测试结果时出错: {e}")
            return None
    
    def analyze_results(self, results):
        """分析测试结果"""
        if not results:
            return {"status": "no_results", "issues": ["无法获取测试结果"]}
        
        console_logs = results.get('console', [])
        run_logs = results.get('runLog', [])
        error_logs = results.get('errorLog', [])
        
        analysis = {
            "status": "unknown",
            "issues": [],
            "success_indicators": [],
            "error_indicators": []
        }
        
        # 检查成功/失败标记
        success_found = False
        failure_found = False
        
        for log in console_logs:
            if "RUN_ONCE_SUCCESS" in log:
                success_found = True
                analysis["success_indicators"].append("找到成功标记")
            elif "RUN_ONCE_FAILURE" in log:
                failure_found = True
                analysis["error_indicators"].append("找到失败标记")
            elif "Error" in log or "error" in log:
                analysis["error_indicators"].append(f"控制台错误: {log}")
        
        # 检查错误日志
        if error_logs:
            for error in error_logs:
                analysis["error_indicators"].append(f"运行时错误: {error}")
        
        # 确定状态
        if success_found and not failure_found and not error_logs:
            analysis["status"] = "success"
        elif failure_found or error_logs:
            analysis["status"] = "failure"
        elif not console_logs and not run_logs:
            analysis["status"] = "no_activity"
            analysis["issues"].append("没有检测到任何活动")
        else:
            analysis["status"] = "partial"
            analysis["issues"].append("测试部分完成但状态不明确")
        
        return analysis
    
    def suggest_fixes(self, analysis):
        """根据分析结果建议修复方案"""
        fixes = []
        
        if analysis["status"] == "no_results":
            fixes.append("检查代理服务器是否正常运行")
            fixes.append("检查HTTP服务器是否正常运行")
            fixes.append("验证测试页面是否可以正常访问")
        
        elif analysis["status"] == "no_activity":
            fixes.append("检查JavaScript是否正常执行")
            fixes.append("验证app.runOnce函数是否被正确调用")
            fixes.append("检查console.log重载是否工作正常")
        
        elif analysis["status"] == "failure":
            for error in analysis["error_indicators"]:
                if "undefined" in error.lower():
                    fixes.append("检查变量定义和初始化")
                elif "network" in error.lower() or "fetch" in error.lower():
                    fixes.append("检查网络连接和API端点")
                elif "cors" in error.lower():
                    fixes.append("检查CORS配置")
                else:
                    fixes.append(f"修复错误: {error}")
        
        return fixes
    
    def print_analysis_report(self, iteration, analysis, fixes):
        """打印分析报告"""
        print(f"\n📋 第 {iteration} 次迭代分析报告")
        print("=" * 50)
        print(f"状态: {analysis['status']}")
        
        if analysis["success_indicators"]:
            print("\n✅ 成功指标:")
            for indicator in analysis["success_indicators"]:
                print(f"  • {indicator}")
        
        if analysis["error_indicators"]:
            print("\n❌ 错误指标:")
            for indicator in analysis["error_indicators"]:
                print(f"  • {indicator}")
        
        if analysis["issues"]:
            print("\n⚠️ 问题:")
            for issue in analysis["issues"]:
                print(f"  • {issue}")
        
        if fixes:
            print("\n🔧 建议修复:")
            for fix in fixes:
                print(f"  • {fix}")
        
        print("=" * 50)
    
    def run_loop(self):
        """运行完整的测试-分析-修复循环"""
        print("🔄 开始自动化测试-分析-修复循环")
        print(f"最大迭代次数: {self.max_iterations}")
        
        for iteration in range(1, self.max_iterations + 1):
            print(f"\n🔄 第 {iteration} 次迭代开始")
            
            # 1. 触发测试
            if not self.trigger_test():
                print("❌ 测试触发失败，跳过此次迭代")
                continue
            
            # 2. 等待结果
            self.wait_for_results()
            
            # 3. 读取结果
            results = self.read_test_results()
            
            # 4. 分析结果
            analysis = self.analyze_results(results)
            
            # 5. 建议修复
            fixes = self.suggest_fixes(analysis)
            
            # 6. 打印报告
            self.print_analysis_report(iteration, analysis, fixes)
            
            # 7. 检查是否成功
            if analysis["status"] == "success":
                print(f"\n🎉 测试在第 {iteration} 次迭代中成功完成！")
                break
            
            # 8. 自动继续下一次迭代（移除手动交互）
            if iteration < self.max_iterations:
                print(f"\n⏭️ 自动继续第 {iteration + 1} 次迭代...")
                time.sleep(2)  # 短暂暂停以便观察
        
        print("\n🏁 自动化循环结束")

def main():
    """主函数"""
    if len(sys.argv) > 1 and sys.argv[1] == "--help":
        print("自动化测试-分析-修复循环脚本")
        print("使用方法: python test_automation_loop.py")
        print("确保代理服务器(端口8001)和HTTP服务器(端口8000)正在运行")
        return
    
    # 检查必要的服务是否运行
    print("🔍 检查服务状态...")
    
    loop = TestAutomationLoop()
    loop.run_loop()

if __name__ == "__main__":
    main()