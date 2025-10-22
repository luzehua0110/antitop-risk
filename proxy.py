from http.server import HTTPServer, BaseHTTPRequestHandler
import urllib.request
import json
from urllib.parse import urlparse, parse_qs

class ProxyHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        # 处理静态文件请求
        if not self.path.startswith('/proxy/'):
            try:
                # 移除URL参数
                file_path = self.path.split('?')[0]
                # 移除开头的/
                if file_path.startswith('/'):
                    file_path = file_path[1:]
                # 默认页面
                if file_path == '' or file_path.endswith('/'):
                    file_path += 'index.html'
                
                # 获取文件类型
                content_type = 'text/html'
                if file_path.endswith('.js'):
                    content_type = 'application/javascript'
                elif file_path.endswith('.css'):
                    content_type = 'text/css'
                
                # 读取文件内容
                with open(file_path, 'rb') as f:
                    content = f.read()
                
                self.send_response(200)
                self.send_header('Content-Type', content_type)
                self.end_headers()
                self.wfile.write(content)
                return
            except Exception as e:
                print(f"Error serving {self.path}: {str(e)}")
                self.send_response(404)
                self.end_headers()
                return
        
        # 处理代理请求
        if self.path.startswith('/proxy/'):
            # 移除 /proxy/ 前缀
            target_url = self.path[7:]
            parsed = urlparse(target_url)
            
            # 构建新的请求头
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Referer': 'http://finance.sina.com.cn',
                'Accept': '*/*',
                'Connection': 'keep-alive'
            }
            
            # 针对新浪接口添加特殊处理
            if 'sinajs.cn' in parsed.netloc:
                # 确保不带查询参数
                clean_path = parsed.path
                if parsed.query:
                    params = parse_qs(parsed.query)
                    if '_' in params:  # 移除时间戳参数
                        del params['_']
                    if params:
                        clean_path = f"{parsed.path}?{'&'.join(f'{k}={v[0]}' for k,v in params.items())}"
                target_url = f"{parsed.scheme}://{parsed.netloc}{clean_path}"
                
            try:
                req = urllib.request.Request(target_url, headers=headers)
                with urllib.request.urlopen(req) as response:
                    content = response.read()
                    content_type = response.getheader('Content-Type', 'application/javascript')
                    
                    # 针对 JSONP 响应特殊处理
                    if 'sinajs.cn' in parsed.netloc:
                        # 确保响应是正确的 JavaScript，新浪接口返回GBK编码
                        try:
                            content_str = content.decode('gbk')
                            # 确保返回的是有效的JavaScript变量赋值
                            if not content_str.startswith('var hq_str_'):
                                # 如果不是标准格式，尝试构造
                                if '=' in content_str:
                                    parts = content_str.split('=', 1)
                                    if len(parts) == 2:
                                        var_name = parts[0].strip()
                                        var_value = parts[1].strip().rstrip(';')
                                        content_str = f"var {var_name}={var_value};"
                            content = content_str.encode('utf-8')
                        except UnicodeDecodeError:
                            # 如果GBK解码失败，尝试UTF-8
                            content_str = content.decode('utf-8')
                            content = content_str.encode('utf-8')
                    elif 'sina.com.cn' in parsed.netloc and 'json' in content_type.lower():
                        # K线数据接口特殊处理
                        try:
                            # 尝试规范化 JSON 响应
                            content_str = content.decode('utf-8')
                            if not content_str.startswith('[') and not content_str.startswith('{'):
                                content_str = f"[{content_str}]"
                            content = content_str.encode('utf-8')
                        except:
                            pass

                    self.send_response(200)
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
                    self.send_header('Access-Control-Allow-Headers', '*')
                    self.send_header('Content-Type', content_type)
                    self.end_headers()
                    self.wfile.write(content)
            except Exception as e:
                self.send_response(500)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    'error': str(e),
                    'url': target_url,
                    'headers': dict(headers)
                }).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        if self.path == '/save_result':
            try:
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                
                # 解码并验证JSON数据
                json_data = post_data.decode('utf-8')
                parsed_data = json.loads(json_data)  # 验证JSON格式
                
                # 保存为格式化的JSON文件
                with open('test/latest_result.json', 'w', encoding='utf-8') as f:
                    json.dump(parsed_data, f, ensure_ascii=False, indent=2)
                
                print(f"Saved test result: {len(json_data)} characters")
                
                self.send_response(200)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(b'{"status": "success"}')
            except Exception as e:
                print(f"Error saving result: {e}")
                self.send_response(500)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type')
        self.end_headers()

if __name__ == '__main__':
    server = HTTPServer(('localhost', 8001), ProxyHandler)
    print('Starting proxy server on port 8001...')
    server.serve_forever()