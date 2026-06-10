# 小雨厨房 🌧️👩‍🍳（PWA 版）

可安装到 iPhone 主屏幕的网页 App：记录菜谱、食材产地溯源、和 AI 大厨小雨聊天。
所有数据（菜谱、照片、食材库、API Key）只存在手机本地，无服务器、无账号。

图标是一颗戴厨师帽的小雨滴——按主人的八字设计：乙木日主生于盛夏午月，喜癸水（小雨）；
水蓝主体 + 白帽（酉金生水）+ 乙木绿叶 + 金色星星。

## 在电脑上先试试

```bash
cd ~/xiaoyu-kitchen-web
python3 -m http.server 8080
```

浏览器打开 http://localhost:8080

## 手机同网快速预览（不装也能玩）

Mac 和 iPhone 连同一个 Wi-Fi，查出 Mac 的 IP（系统设置 → Wi-Fi → 详细信息），
iPhone Safari 访问 `http://<Mac的IP>:8080`。

> 注意：这种方式没有 HTTPS，不能离线使用，仅用于预览。正式安装走下面 GitHub Pages。

## 正式部署到 GitHub Pages（免费，一次搞定）

1. 注册 [github.com](https://github.com) 账号
2. 新建仓库，名字随意（如 `xiaoyu-kitchen`），选 Public
3. 上传本文件夹所有文件（网页上直接拖拽即可：Add file → Upload files）
4. 仓库 Settings → Pages → Source 选 `main` 分支根目录 → Save
5. 几分钟后访问 `https://<你的用户名>.github.io/xiaoyu-kitchen/`

## 安装到 iPhone 主屏幕

1. iPhone Safari 打开上面的 GitHub Pages 地址
2. 点分享按钮 → **添加到主屏幕**
3. 主屏幕出现「小雨厨房」图标，点开就是全屏 App，支持离线

## 启用小雨聊天

在 [open.bigmodel.cn](https://open.bigmodel.cn) 注册 → 创建 API Key → 填到 App 的「设置」页。
默认模型 `glm-4-flash` 免费。

## 文件说明

```
index.html            页面结构（四个 Tab：食谱/食材库/问小雨/设置）
styles.css            雨水蓝主题样式
app.js                全部逻辑（食谱、溯源、聊天、备份导入导出）
db.js                 IndexedDB 封装
sw.js                 离线缓存（改代码后记得把 CACHE 版本号 +1）
manifest.webmanifest  PWA 清单
make-icons.js         图标生成脚本（node make-icons.js 重新生成）
icons/                生成的图标
```

## 数据安全

- 「设置」页有**导出备份**，建议每隔一段时间导出一次 JSON 文件存好
- iOS 对长期不用的网页 App 可能清理本地数据，常用 + 有备份就完全不用担心
