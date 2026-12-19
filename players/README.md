# 玩家愿望单

每个公开玩家使用一个 `代号.public.json`。只有已授权公开的备注和摊位号才放入此目录。版本保存在 Git 历史中。个人清单请用主站的本地图层。

参考 [xhsioi](xhsioi.public.json)。下一个玩家可直接新增独立文件，dickton 的位置预留给本人提供的清单。

- public 必须为 true。name 是唯一的玩家代号，使用 1–24 个英文字母、数字、下划线或连字符。
- color 使用[图层调色板](../src/layers.js)中尚未使用的颜色。
- marks 按摊位号保存备注。每条最多 240 字，不同版本共用。
- plans 按方案名列出摊位号数组。每个方案内编号唯一，所有方案的并集必须与 marks 一致。

在仓库根目录运行 `python scripts/build.py` 和 `node scripts/test.cjs`，打开 dist/index.html 检查标注。只提交本人负责的公开文件。
