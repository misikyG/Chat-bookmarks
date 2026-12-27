# Chat Bookmarks

[繁體中文](#繁體中文) | [English](#english)

---

<h2 id="繁體中文">繁體中文</h2>

這是一個 SillyTavern 擴充功能，讓你可以在聊天訊息上標記書籤，方便日後快速回顧重要對話。

### 功能特色

#### 訊息書籤標記
- 在每則訊息都有按鈕，點擊即可標記/取消書籤
- 已標記的書籤會顯示為有色實心圖樣

#### 書籤瀏覽面板
- 從左下角的擴展功能選單（魔杖圖示）中點選「書籤」
- 可查看當前聊天的所有書籤
- 支援篩選顯示當前聊天或其他聊天視窗的書籤

#### 標籤管理
- 建立自訂標籤並設定顏色
- 為書籤添加標籤以便分類
- 透過標籤篩選書籤（支援多選）
- **標籤範圍說明**：
  - 「**全域**」：通用標籤，在所有角色的書籤中都可以使用
  - 「**角色**」：僅此角色標籤，只在當前角色的書籤中顯示

#### 訊息預覽
- 點擊任何書籤項目可預覽該訊息
- 以 SillyTavern 的 Markdown 轉換器呈現（是否開啟「顯示為 HTML」都一樣）
- 「顯示為 HTML」開啟時，訊息內的 `<style>` 會影響整個頁面

#### 分支、檢查點與群組
- 首次打開分支或檢查點時，會詢問是否繼承分支點以前的書籤；不繼承的會移到暫存箱，按 Esc 則下次再問
- 聊天改名後書籤會跟著新名稱
- 群組聊天可查看其他聊天的書籤，也可從暫存箱回溯
- 預覽會顯示書籤訊息後的訊息（可設定範圍）
- 支援向上及向下載入更多預覽訊息
- 目標訊息高亮顯示

#### 快速跳轉
- 可直接跳轉到任何書籤訊息
- 支援跨聊天視窗跳轉
- 快速操作面板可透過訊息編號跳轉/書籤

#### 書籤 Regex
- 面板上的 `</>` 按鈕可新增規則，只改變書籤的顯示內容，不會修改聊天檔案
- 寫法與原版 SillyTavern 的 Regex 相同：`/pattern/flags`、`{{match}}`、`$0`、`$1`、`$<name>`、`{{user}}` 等巨集
- 沒有寫 `g` 旗標時只取代第一個符合處；`$&` 不支援
- 「將處理結果顯示為 HTML」：讓取代內容中的 HTML 生效（會先淨化）

#### 引用文字著色
- 預設開啟，可在書籤 Regex 面板關閉
- 預覽中的引號與引號內文字套用主題的引用文字顏色（`"" “” „“ «» ‹› 「」 『』 ﹁﹂ ﹃﹄ 〝〞 ＂＂ 《》 ‘’ ''`）

#### 自訂設定
- 強調色選擇
- 多種書籤圖示樣式（星星、愛心、書籤、旗幟）
- 可設定預覽範圍與內容行數限制
- 多種排序選項（按訊息順序或書籤時間）
- 重置只還原外觀與顯示設定，保留標籤、暫存箱、快照、Regex 規則與已開啟的分頁

### 斜線指令

| 指令 | 別名 | 說明 | 範例 |
|------|------|------|------|
| `/bookmark-panel` | `/bookmarks`<br>`/bm-panel` | 打開書籤管理面板 | `/bookmark-panel` |
| `/bookmark` | `/bm` | 為最後一則訊息添加書籤 | `/bookmark` |
| `/bookmark-add <編號>` | `/bm-add` | 為指定編號的訊息添加書籤 | `/bookmark-add 5` |
| `/bookmark-remove <編號>` | `/bm-remove`<br>`/bm-del` | 移除指定編號訊息的書籤 | `/bookmark-remove 5` |
| `/bookmark-preview <編號>` | `/bm-preview` | 預覽指定編號的訊息 | `/bookmark-preview 5` |
| `/bookmark-goto <編號>` | `/bm-goto`<br>`/bm-jump` | 跳轉至指定編號的訊息 | `/bookmark-goto 5` |

**提示：** 可以在快速回覆（Quick Reply）或 STscript 腳本中使用這些指令。

### 注意事項
- 當聊天視窗太多，打開「新增其他聊天」清單的速度會變慢（需載入時間）
- 跨窗跳轉或者跳轉太過長遠的訊息時需要載入時間，避免資訊消失請勿在此時隨意操作
- 書籤儲存在各聊天檔案的 metadata。
- 擴充會保留最近 5 組暫存紀錄與 100 組書籤快照（快照不含內文，復原時由原訊息重建），供意外資料異常時從書籤面板復原。
- SillyTavern 的訊息刪除事件不會提供被刪除的訊息編號，因此擴充不會自動刪除書籤，避免刪除聊天中間訊息時誤刪其他書籤。

---

<h2 id="english">English</h2>

A SillyTavern extension that allows you to mark bookmarks on chat messages for quick review of important conversations.

### Features

#### Message Bookmarking
- Every message has a button to toggle bookmarks
- Bookmarked messages display with a colored solid icon

#### Bookmark Panel
- Access from the extension menu (wand icon) in the bottom left corner → select "Bookmarks"
- View all bookmarks in the current chat
- Support for filtering and viewing bookmarks across different chat sessions

#### Tag Management
- Create custom tags with custom colors
- Assign tags to bookmarks for better organization
- Filter bookmarks by tags (supports multiple tag selection)
- **Tag Scope Explained**:
  - "**Global**": Universal tags, available across all characters
  - "**Char**": Character-specific tags, only visible for the current character

#### Message Preview
- Click any bookmark item to preview that message
- Rendered with SillyTavern's Markdown converter, with or without "Render as HTML"
- With "Render as HTML" on, `<style>` in a message applies to the whole page

#### Branches, checkpoints and groups
- The first time you open a branch or checkpoint, you are asked whether to keep the bookmarks made before the branch point; the ones you don't keep go to the Bookmark Cache, and Esc asks again next time
- Bookmarks follow a chat when it is renamed
- Group chats can show bookmarks from other chats and restore from the Bookmark Cache
- Preview shows messages after the bookmarked message (configurable range)
- Support for loading more preview messages (both up and down)
- Target message is highlighted

#### Quick Jump
- Jump directly to any bookmarked message
- Support cross-chat jumping
- Quick action panel for jumping/bookmarking by message number

#### Bookmark Regex
- The `</>` button in the panel adds rules that change bookmark display text only and never modify chat files
- Same syntax as SillyTavern's Regex extension: `/pattern/flags`, `{{match}}`, `$0`, `$1`, `$<name>`, and macros such as `{{user}}`
- Without the `g` flag only the first match is replaced; `$&` is not supported
- "Render the result as HTML": applies HTML from the replacement (sanitized first)

#### Color quoted text
- On by default; turn it off in the Bookmark Regex panel
- Quotation marks and the text inside them use the theme's quote color in previews (`"" “” „“ «» ‹› 「」 『』 ﹁﹂ ﹃﹄ 〝〞 ＂＂ 《》 ‘’ ''`)

#### Customization
- Accent color selection
- Multiple bookmark icon styles (Star, Heart, Bookmark, Flag)
- Configurable preview range and content line clamp
- Multiple sort options (by message order or bookmark time)
- Reset restores appearance and display settings only; tags, cache, snapshots, Regex rules and open tabs are kept

### Slash Commands

| Command | Aliases | Description | Example |
|---------|---------|-------------|---------|
| `/bookmark-panel` | `/bookmarks`<br>`/bm-panel` | Open bookmark management panel | `/bookmark-panel` |
| `/bookmark` | `/bm` | Bookmark the last message | `/bookmark` |
| `/bookmark-add <id>` | `/bm-add` | Bookmark a specific message | `/bookmark-add 5` |
| `/bookmark-remove <id>` | `/bm-remove`<br>`/bm-del` | Remove bookmark from a message | `/bookmark-remove 5` |
| `/bookmark-preview <id>` | `/bm-preview` | Preview a specific message | `/bookmark-preview 5` |
| `/bookmark-goto <id>` | `/bm-goto`<br>`/bm-jump` | Jump to a specific message | `/bookmark-goto 5` |

**Tip:** These commands can be used in Quick Reply or STscript.

### Notes
- Having many chat sessions may slow down the "add other chats" list
- Cross-chat jumping or jumping to distant messages requires loading time; avoid operating during this process
- Bookmarks are stored in each chat file's metadata.
- The extension retains the most recent 5 cache entries and 100 bookmark snapshots (without message text, which is rebuilt on recovery) for unexpected data issues.
- SillyTavern's message deletion event does not identify the deleted message, so the extension never automatically removes bookmarks and avoids deleting unrelated bookmarks when a middle message is removed.

