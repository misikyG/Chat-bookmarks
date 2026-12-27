/**
 * Chat Bookmarks Extension for SillyTavern
 * 在聊天訊息上標記書籤，可以預覽和跳轉到書籤訊息
 * 支援跨聊天視窗瀏覽同角色的所有書籤
 */

import { extension_settings } from "../../../extensions.js";
import { saveSettingsDebounced, characters, this_chid, chat, chat_metadata, converter, getRequestHeaders, saveChatConditional, eventSource, event_types, showMoreMessages, openCharacterChat } from "../../../../script.js";
import { selected_group, groups, openGroupChat } from "../../../group-chats.js";
import { POPUP_RESULT, POPUP_TYPE, Popup } from "../../../popup.js";
import { delay, escapeHtml, flashHighlight, regexFromString, waitUntilCondition } from "../../../utils.js";
import { runRegexScript } from "../../regex/engine.js";
import { debounce_timeout } from "../../../constants.js";
import { SlashCommand } from "../../../slash-commands/SlashCommand.js";
import { ARGUMENT_TYPE, SlashCommandArgument } from "../../../slash-commands/SlashCommandArgument.js";
import { SlashCommandParser } from "../../../slash-commands/SlashCommandParser.js";
import { DOMPurify } from "../../../../lib.js";
import { loadLocale, t } from "./i18n.js";

const extensionName = "Chat-bookmarks";
// 由模組實際網址推算路徑，避免 Linux（區分大小寫）上資料夾名稱不一致導致載入失敗
const extensionFolderPath = new URL('.', import.meta.url).pathname.replace(/\/$/, '');

// SVG 圖樣定義
const BOOKMARK_ICONS = {
    star: {
        nameKey: 'iconName_star',
        solid: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><path fill="currentColor" d="M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329l104.2-103.1c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z"/></svg>',
        regular: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><path fill="currentColor" d="M287.9 0c9.2 0 17.6 5.2 21.6 13.5l68.6 141.3 153.2 22.6c9 1.3 16.5 7.6 19.3 16.3s.5 18.1-6 24.3L433.6 328.4l26.2 155.6c1.5 9-2.2 18.1-9.7 23.5s-17.3 6-25.3 1.7l-137-73.2L151 509.1c-8.1 4.3-17.9 3.7-25.3-1.7s-11.2-14.5-9.7-23.5l26.2-155.6L31.1 217.9c-6.6-6.2-8.9-15.6-6-24.3s10.3-15 19.3-16.3l153.2-22.6L266.3 13.5C270.4 5.2 278.7 0 287.9 0zm0 79L235.4 187.2c-3.5 7.1-10.2 12.1-18.1 13.3L99 217.9l85.9 85.1c5.5 5.5 8 13.3 6.6 21l-20.3 119.7 107.1-57.2c7.1-3.8 15.6-3.8 22.7 0l107.1 57.2-20.3-119.7c-1.4-7.7 1.1-15.5 6.6-21l85.9-85.1-118.3-17.4c-7.8-1.2-14.6-6.1-18.1-13.3L287.9 79z"/></svg>'
    },
    heart: {
        nameKey: 'iconName_heart',
        solid: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z"/></svg>',
        regular: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M225.8 468.2l-2.5-2.3L48.1 303.2C17.4 274.7 0 234.7 0 192.8v-3.3c0-70.4 50-130.8 119.2-144C158.6 37.9 198.9 47 231 69.6c9 6.4 17.4 13.8 25 22.3c4.2-4.8 8.7-9.2 13.5-13.3c3.7-3.2 7.5-6.2 11.5-9c32.1-22.6 72.4-31.7 111.8-23.3C462 57.6 512 118 512 188.5v3.3c0 41.9-17.4 81.9-48.1 110.4L288.7 465.9l-2.5 2.3c-8.2 7.6-19 11.9-30.2 11.9s-22-4.2-30.2-11.9zM239.1 145c-.4-.3-.7-.7-1-1.1l-17.8-20c-23.5-26.3-56.9-41-91.5-41c-40.6 0-77.7 24.1-94.3 61.3c-7.6 17.1-11.5 35.6-11.5 54.6v3.3c0 28.5 11.9 55.8 32.8 75.2L256 468.2l200.3-186.2c20.9-19.5 32.8-46.7 32.8-75.2v-3.3c0-19-3.9-37.5-11.5-54.6c-16.6-37.2-53.7-61.3-94.3-61.3c-34.6 0-68 14.7-91.5 41l-17.8 20c-.3 .4-.7 .7-1 1.1c-4.5 4.5-10.6 7-16.9 7s-12.4-2.5-16.9-7z"/></svg>'
    },
    bookmark: {
        nameKey: 'iconName_bookmark',
        solid: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512"><path fill="currentColor" d="M0 48V487.7C0 501.1 10.9 512 24.3 512c5 0 9.9-1.5 14-4.4L192 400 345.7 507.6c4.1 2.9 9 4.4 14 4.4c13.4 0 24.3-10.9 24.3-24.3V48c0-26.5-21.5-48-48-48H48C21.5 0 0 21.5 0 48z"/></svg>',
        regular: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512"><path fill="currentColor" d="M0 48C0 21.5 21.5 0 48 0l0 48 0 393.4 130.1-92.9c8.3-6 19.6-6 27.9 0L336 441.4 336 48 48 48 48 0 336 0c26.5 0 48 21.5 48 48l0 439.7c0 13.4-10.9 24.3-24.3 24.3c-5 0-9.9-1.5-14-4.4L192 400 38.3 507.6c-4.1 2.9-9 4.4-14 4.4C10.9 512 0 501.1 0 487.7L0 48z"/></svg>'
    },
    flag: {
        nameKey: 'iconName_flag',
        solid: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512"><path fill="currentColor" d="M64 32C64 14.3 49.7 0 32 0S0 14.3 0 32L0 64 0 368 0 480c0 17.7 14.3 32 32 32s32-14.3 32-32l0-128 64.3-16.1c41.1-10.3 84.6-5.5 122.5 13.4c44.2 22.1 95.5 24.8 141.7 7.4l34.7-13c12.5-4.7 20.8-16.6 20.8-30l0-247.7c0-23-24.2-38-44.8-27.7l-9.6 4.8c-46.3 23.2-100.8 23.2-147.1 0c-35.1-17.6-75.4-22-113.5-12.5L64 48l0-16z"/></svg>',
        regular: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512"><path fill="currentColor" d="M48 24C48 10.7 37.3 0 24 0S0 10.7 0 24L0 64 0 350.5 0 400l0 88c0 13.3 10.7 24 24 24s24-10.7 24-24l0-100 80.3-20.1c41.1-10.3 84.6-5.5 122.5 13.4c44.2 22.1 95.5 24.8 141.7 7.4l34.7-13c12.5-4.7 20.8-16.6 20.8-30l0-279.7c0-23-24.2-38-44.8-27.7l-9.6 4.8c-46.3 23.2-100.8 23.2-147.1 0c-35.1-17.6-75.4-22-113.5-12.5L48 52l0-28zm0 77.5l96.6-24.2c27-6.7 55.5-3.6 80.4 8.8c54.9 27.4 118.7 29.7 175 6.8l0 241.8-24.4 9.1c-33.7 12.6-71.2 10.7-103.4-5.4c-48.2-24.1-103.3-30.1-155.6-17.1L48 338.5l0-237z"/></svg>'
    }
};

// 預設設定
const defaultSettings = {
    showNotifications: true,
    previewRange: 10,
    accentColor: '#ffe084',
    bookmarkIcon: 'star',
    selectedChatsByCharacter: {},
    previewLineClamp: 15,
    sortOrder: 'messageAsc',
    customTags: [],
    activeTagFilters: [],
    bookmarkCache: [],
    bookmarkSnapshots: {},
    bookmarkRegexRules: [],
    bookmarkRegexRenderHtml: false,
    colorQuotes: true,
};

// 重置設定時保留的使用者資料
const USER_DATA_KEYS = ['selectedChatsByCharacter', 'customTags', 'bookmarkCache', 'bookmarkSnapshots', 'bookmarkRegexRules'];

const MAX_BOOKMARK_CACHE = 5;
const MAX_BOOKMARK_SNAPSHOTS = 100;

const CACHE_REASON_KEYS = {
    cleanup_branch: 'cache_reasonBranch',
    chat_deleted: 'cache_reasonDeleted',
    data_lost: 'cache_reasonDataLost',
};

// 程式碼與 <details> 原樣保留，非 HTML 模式下其餘的 HTML 標籤顯示為文字
const VERBATIM_REGEX = /(```[\s\S]*?```|~~~[\s\S]*?~~~|``[\s\S]*?``|`[^`\n]*`|<details[^>]*>[\s\S]*?<\/details>)/i;

// 前段分組是要原樣略過的程式碼與 HTML 標籤，其餘為引號範圍
const QUOTE_REGEX = /(```[\s\S]*?```|~~~[\s\S]*?~~~|``[\s\S]*?``|`[^`\n]*`|<(style|pre|code)\b[\s\S]*?<\/\2>|<[a-z\/!](?:[^<>"']|"[^"]*"|'[^']*')*>)|"[^"<>\n]*"|“[^“”<>\n]*”|„[^“”<>\n]*[“”]|«[^«»<>\n]*»|‹[^‹›<>\n]*›|「[^「」<>\n]*」|『[^『』<>\n]*』|﹁[^﹁﹂<>\n]*﹂|﹃[^﹃﹄<>\n]*﹄|〝[^〝〞〟<>\n]*[〞〟]|＂[^＂<>\n]*＂|《[^《》<>\n]*》|‘(?:[^‘’<>\n]|’(?=[A-Za-z]))*’|(?<![A-Za-z0-9])'(?:[^'<>\n]|'(?=[A-Za-z]))+'(?![A-Za-z0-9])/gi;

// 書籤暫存箱 SVG 圖示
const CACHE_BOX_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em"><path fill="currentColor" d="M32 32H480c17.7 0 32 14.3 32 32V96c0 17.7-14.3 32-32 32H32C14.3 128 0 113.7 0 96V64C0 46.3 14.3 32 32 32zm0 128H480V416c0 35.3-28.7 64-64 64H96c-35.3 0-64-28.7-64-64V160zm128 80c0 8.8 7.2 16 16 16H336c8.8 0 16-7.2 16-16s-7.2-16-16-16H176c-8.8 0-16 7.2-16 16z"/></svg>';

const QUICK_ACTION_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M181.3 32.4c17.4 2.9 29.2 19.4 26.3 36.8L197.8 128l95.1 0 11.5-69.3c2.9-17.4 19.4-29.2 36.8-26.3s29.2 19.4 26.3 36.8L357.8 128l58.2 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-68.9 0L323.8 320l60.2 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-70.9 0-11.5 69.3c-2.9 17.4-19.4 29.2-36.8 26.3s-29.2-19.4-26.3-36.8l9.8-58.7-95.1 0-11.5 69.3c-2.9 17.4-19.4 29.2-36.8 26.3s-29.2-19.4-26.3-36.8L90.2 384 32 384c-17.7 0-32-14.3-32-32s14.3-32 32-32l68.9 0 23.3-128L64 192c-17.7 0-32-14.3-32-32s14.3-32 32-32l70.9 0 11.5-69.3c2.9-17.4 19.4-29.2 36.8-26.3zM187.1 192L163.8 320l95.1 0 23.3-128-95.1 0z"/></svg>';
const PLUS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"/></svg>';
const PEN_PATH = '<path fill="currentColor" d="M362.7 19.3L314.3 67.7 444.3 197.7l48.4-48.4c25-25 25-65.5 0-90.5L453.3 19.3c-25-25-65.5-25-90.5 0zm-71 71L58.6 323.5c-10.4 10.4-18 23.3-22.2 37.4L1 480.7c-2.5 8.4-.2 17.5 6.1 23.7s15.3 8.5 23.7 6.1l119.8-35.4c14.1-4.2 27-11.8 37.4-22.2L421.7 219.3 291.7 90.3z"/>';

// 寄件者圖示：書籤卡片、訊息預覽、快速預覽與暫存箱共用
const USER_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em"><path fill="currentColor" d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5 0-9 3-9 7v1h18v-1c0-4-4-7-9-7z"/></svg>';
const CHARACTER_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em"><path fill="currentColor" d="M11 2h2v3h5a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h5V2zM8.5 10a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zm7 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM8 16v2h8v-2H8zM0 10h2v6H0v-6zm22 0h2v6h-2v-6z"/></svg>';

// 記錄前一個聊天的狀態，用於偵測聊天被刪除或改名
let previousChatState = {
    chatFileName: '',
    characterKey: '',
    bookmarks: [],
};

let isAskingInheritance = false;

// ========== 工具函式 ==========

function getSenderName(message) {
    return message.name || (message.is_user ? 'You' : 'Character');
}

/**
 * 正規化聊天檔案名稱，統一移除可選的 .jsonl 副檔名。
 */
function normalizeChatFileName(chatFileName) {
    return typeof chatFileName === 'string' ? chatFileName.replace(/\.jsonl$/i, '') : '';
}

/**
 * 判斷兩個聊天檔案名稱是否指向同一個聊天。
 */
function isSameChatFileName(left, right) {
    return normalizeChatFileName(left) === normalizeChatFileName(right);
}

/**
 * 取得設定值
 */
function getSetting(key) {
    return extension_settings[extensionName]?.[key] ?? defaultSettings[key];
}

/**
 * 設定值
 */
function setSetting(key, value) {
    extension_settings[extensionName][key] = value;
    saveSettingsDebounced();
}

function getRegexRules() {
    const rules = getSetting('bookmarkRegexRules');
    return Array.isArray(rules) ? [...rules] : [];
}

/**
 * 依使用者定義的順序套用書籤專用 Regex，行為與 SillyTavern 的 Regex 擴充相同
 * （{{match}}、$1、$<name>、巨集、旗標）。只影響顯示，不修改聊天或書籤資料。
 */
function applyBookmarkRegexRules(text) {
    return getRegexRules().reduce((result, rule) => runRegexScript({
        findRegex: rule?.pattern,
        replaceString: rule?.replacement ?? '',
        trimStrings: [],
        substituteRegex: 0,
    }, result), text || '');
}

/**
 * 格式化書籤卡片文字。
 */
function formatBookmarkText(text) {
    const formattedText = applyBookmarkRegexRules(text);

    if (getSetting('bookmarkRegexRenderHtml')) {
        return DOMPurify.sanitize(colorQuotes(formattedText));
    }

    // 僅用於元素內容：引號維持原樣，才能套用引用文字顏色
    return colorQuotes(formattedText.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
}

/**
 * 依設定為引號及其內容套用引用文字顏色
 */
function colorQuotes(source) {
    if (!getSetting('colorQuotes')) return source;
    return source.replace(QUOTE_REGEX, (match, skipped) => skipped ? match : `<span class="dialogue-text">${match}</span>`);
}

function getBookmarkIcon() {
    return BOOKMARK_ICONS[getSetting('bookmarkIcon')] || BOOKMARK_ICONS.star;
}

/**
 * 取得當前設定的書籤圖示 SVG
 */
function getBookmarkIconSvg(filled = false) {
    const icon = getBookmarkIcon();
    return filled ? icon.solid : icon.regular;
}

/**
 * 將 #rrggbb / #rgb 轉成 "r, g, b" 字串，供 rgba() 後備樣式使用
 */
function hexToRgbTriplet(hex, fallback = '255, 224, 132') {
    let h = String(hex || '').trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return fallback;
    return `${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}`;
}

/**
 * 重點色底上可讀的文字顏色（依 WCAG 相對亮度）
 */
function getContrastColor(rgbTriplet) {
    const [r, g, b] = rgbTriplet.split(',').map(value => {
        const channel = Number(value) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.198 ? '#171717' : '#ffffff';
}

/**
 * 套用 CSS 變數
 */
function applyCssVariables() {
    const accentColor = getSetting('accentColor');
    const accentRgb = hexToRgbTriplet(accentColor);
    const { style } = document.documentElement;

    style.setProperty('--bookmark-accent-color', accentColor);
    style.setProperty('--bookmark-accent-rgb', accentRgb);
    style.setProperty('--bm-on-accent', getContrastColor(accentRgb));
    style.setProperty('--bookmark-preview-line-clamp', String(getSetting('previewLineClamp')));
}

// ========== 書籤暫存機制 ==========

/**
 * 取得書籤暫存列表
 */
function getBookmarkCache() {
    const cache = getSetting('bookmarkCache');
    if (!Array.isArray(cache)) return [];
    if (cache.length > MAX_BOOKMARK_CACHE) {
        // 修剪舊版遺留的超量暫存（最新的在最前面）
        const trimmed = cache.slice(0, MAX_BOOKMARK_CACHE);
        setSetting('bookmarkCache', trimmed);
        return trimmed;
    }
    return cache;
}

/**
 * 從暫存中移除指定項目
 */
function removeFromBookmarkCache(cacheId) {
    setSetting('bookmarkCache', getBookmarkCache().filter(e => e.id !== cacheId));
}

/**
 * 將被清理的書籤存入暫存箱
 * @param {Array} bookmarks - 要暫存的書籤陣列
 * @param {string} reason - 清理原因
 * @param {string} currentChatFileName - 觸發清理的聊天檔案名稱
 */
function cacheRemovedBookmarks(bookmarks, reason, currentChatFileName) {
    if (!bookmarks || bookmarks.length === 0) return;

    // 依照 originChatFileName 分組
    const byOrigin = {};
    for (const b of bookmarks) {
        const origin = b.originChatFileName ? normalizeChatFileName(b.originChatFileName) : '(unknown)';
        (byOrigin[origin] ||= []).push({ ...b });
    }

    const characterKey = getCurrentCharacterKey();
    const characterName = getCurrentCharacterName();

    for (const [origin, bms] of Object.entries(byOrigin)) {
        const entry = {
            id: String(Date.now()) + '_' + Math.random().toString(36).slice(2, 8),
            timestamp: Date.now(),
            characterKey,
            characterName,
            originChatFileName: origin,
            currentChatFileName: normalizeChatFileName(currentChatFileName),
            reason,
            bookmarks: bms,
        };
        setSetting('bookmarkCache', [entry, ...getBookmarkCache()].slice(0, MAX_BOOKMARK_CACHE));
    }

    console.log(`Chat Bookmarks: 已將 ${bookmarks.length} 個書籤存入暫存箱`);
}

/**
 * 回溯暫存中的書籤到指定聊天
 * @param {string} cacheId - 暫存項目 ID
 * @param {string} targetChatFileName - 目標聊天檔案名稱
 */
async function restoreBookmarksFromCache(cacheId, targetChatFileName) {
    const entry = getBookmarkCache().find(e => e.id === cacheId);
    if (!entry) {
        toastr.error(t('toast_cacheNotFound'), t('toast_bookmarkCache'));
        return false;
    }

    const target = normalizeChatFileName(targetChatFileName);
    const isCurrentChat = isSameChatFileName(target, getCurrentChatFileName());
    const chatData = isCurrentChat ? null : await fetchChatData(target);
    if (!isCurrentChat && !(Array.isArray(chatData) && chatData.length > 0)) {
        toastr.error(t('toast_cacheRestoreFailed'), t('toast_bookmarkCache'));
        return false;
    }

    const bookmarks = isCurrentChat
        ? getCurrentChatBookmarksRaw()
        : ((chatData[0].chat_metadata ||= {}).chat_bookmarks ||= []);
    let restored = 0;
    for (const bookmark of entry.bookmarks) {
        if (!bookmarks.some(b => b.messageId === bookmark.messageId && isSameChatFileName(b.originChatFileName, target))) {
            bookmarks.push({ ...bookmark, originChatFileName: target });
            restored++;
        }
    }

    if (isCurrentChat) {
        await saveChatConditional();
        updateAllBookmarkIcons();
    } else if (!await saveChatData(target, chatData)) {
        toastr.error(t('toast_cacheRestoreFailed'), t('toast_bookmarkCache'));
        return false;
    }

    // 回溯成功後從暫存中移除
    toastr.success(t('toast_cacheRestored', restored, target), t('toast_bookmarkCache'));
    removeFromBookmarkCache(cacheId);
    return true;
}

// ========== 書籤快照機制 ==========

/**
 * 取得快照的鍵值
 * @param {string} characterKey - 角色唯一識別碼
 * @param {string} chatFileName - 聊天檔案名稱
 * @returns {string} 快照鍵值
 */
function getSnapshotKey(characterKey, chatFileName) {
    return `${characterKey}::${normalizeChatFileName(chatFileName)}`;
}

/**
 * 儲存書籤快照（記錄某聊天的已知正常書籤狀態）。
 * 不存內文：資料遺失復原時由原訊息重建，避免 settings.json 膨脹。
 * @param {string} characterKey - 角色識別碼
 * @param {string} chatFileName - 聊天檔案名稱
 * @param {Array} bookmarks - 書籤陣列
 */
function saveBookmarkSnapshot(characterKey, chatFileName, bookmarks) {
    const snapshots = getSetting('bookmarkSnapshots') || {};
    snapshots[getSnapshotKey(characterKey, chatFileName)] = {
        bookmarks: bookmarks.map(b => ({ ...b, text: undefined })),
        timestamp: Date.now(),
    };

    // 超過上限時移除最舊的
    Object.keys(snapshots)
        .sort((a, b) => (snapshots[b].timestamp || 0) - (snapshots[a].timestamp || 0))
        .slice(MAX_BOOKMARK_SNAPSHOTS)
        .forEach(key => delete snapshots[key]);

    setSetting('bookmarkSnapshots', snapshots);
}

/**
 * 取得某聊天的書籤快照
 * @param {string} characterKey - 角色識別碼
 * @param {string} chatFileName - 聊天檔案名稱
 * @returns {object|null} 快照物件或 null
 */
function getBookmarkSnapshot(characterKey, chatFileName) {
    const snapshots = getSetting('bookmarkSnapshots') || {};
    return snapshots[getSnapshotKey(characterKey, chatFileName)] || null;
}

/**
 * 移除某聊天的書籤快照
 * @param {string} characterKey - 角色識別碼
 * @param {string} chatFileName - 聊天檔案名稱
 */
function removeBookmarkSnapshot(characterKey, chatFileName) {
    const snapshots = getSetting('bookmarkSnapshots') || {};
    const key = getSnapshotKey(characterKey, chatFileName);
    if (!(key in snapshots)) return;
    delete snapshots[key];
    setSetting('bookmarkSnapshots', snapshots);
}

/**
 * 記住目前聊天的書籤，供偵測聊天刪除、改名與資料遺失
 */
function rememberCurrentChat() {
    const chatFileName = getCurrentChatFileName();
    const characterKey = getCurrentCharacterKey();
    const bookmarks = (chat_metadata?.chat_bookmarks || []).map(b => ({ ...b }));
    previousChatState = { chatFileName, characterKey, bookmarks, integrity: chat_metadata?.integrity };

    if (!chatFileName || !characterKey) return;
    if (bookmarks.length > 0) {
        saveBookmarkSnapshot(characterKey, chatFileName, bookmarks);
    } else {
        removeBookmarkSnapshot(characterKey, chatFileName);
    }
}

/**
 * 檢查某聊天檔案是否仍然存在
 * @param {string} chatFileName - 要檢查的聊天檔案名稱
 * @returns {Promise<boolean>} 是否存在
 */
async function chatFileExists(chatFileName) {
    return (await getChatList()).some(info => isSameChatFileName(info.file_name, chatFileName));
}

// ========== 聊天資料存取 ==========

/**
 * 取得當前聊天檔案名稱
 */
function getCurrentChatFileName() {
    if (selected_group) {
        const group = groups.find(g => g.id === selected_group);
        return normalizeChatFileName(group?.chat_id);
    }
    return this_chid !== undefined ? normalizeChatFileName(characters[this_chid]?.chat) : '';
}

/**
 * 取得當前角色唯一識別碼
 */
function getCurrentCharacterKey() {
    if (selected_group) return `group_${selected_group}`;
    if (this_chid !== undefined && characters[this_chid]) return `char_${characters[this_chid].avatar}`;
    return '';
}

/**
 * 取得當前角色或群組的名稱
 */
function getCurrentCharacterName() {
    if (selected_group) return groups.find(g => g.id === selected_group)?.name || t('panel_group');
    return characters[this_chid]?.name || '';
}

/**
 * 取得/設定當前角色的已選擇聊天清單
 */
function getSelectedChatsForCurrentCharacter() {
    const key = getCurrentCharacterKey();
    if (!key) return [];

    const chats = getSetting('selectedChatsByCharacter')[key] || [];
    return [...new Set(chats.map(normalizeChatFileName).filter(Boolean))];
}

function setSelectedChatsForCurrentCharacter(chats) {
    const key = getCurrentCharacterKey();
    if (!key) return;
    const allSelected = getSetting('selectedChatsByCharacter') || {};
    allSelected[key] = [...new Set((chats || []).map(normalizeChatFileName).filter(Boolean))];
    setSetting('selectedChatsByCharacter', allSelected);
}

/**
 * 呼叫聊天讀寫 API（自動區分群組與角色聊天）
 */
function requestChat(action, chatFileName, chatData) {
    const id = normalizeChatFileName(chatFileName);
    const character = characters[this_chid];
    const body = selected_group
        ? { id, chat: chatData }
        : { ch_name: character.name, file_name: id, avatar_url: character.avatar, chat: chatData };

    return fetch(`/api/chats/${selected_group ? 'group/' : ''}${action}`, {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify(body),
    });
}

/**
 * 統一的聊天資料讀取 API
 */
async function fetchChatData(chatFileName) {
    if (this_chid === undefined && !selected_group) return null;

    try {
        const response = await requestChat('get', chatFileName);
        if (!response.ok) return null;
        const data = await response.json();
        // 舊格式或匯入的群組聊天沒有表頭，補上後訊息索引才會一致
        if (selected_group && data.length && !Object.hasOwn(data[0], 'chat_metadata')) {
            data.unshift({ chat_metadata: {}, user_name: 'unused', character_name: 'unused' });
        }
        return data;
    } catch (error) {
        console.error('Error fetching chat data:', error);
        return null;
    }
}

/**
 * 統一的聊天資料儲存 API
 */
async function saveChatData(chatFileName, chatData) {
    try {
        return (await requestChat('save', chatFileName, chatData)).ok;
    } catch (error) {
        console.error('Error saving chat data:', error);
        return false;
    }
}

/**
 * 取得聊天的訊息陣列；讀取失敗回傳 null
 */
async function getChatMessages(chatFileName) {
    if (isSameChatFileName(chatFileName, getCurrentChatFileName())) return chat;
    const chatData = await fetchChatData(chatFileName);
    return Array.isArray(chatData) ? chatData.slice(1) : null;
}

// ========== 書籤核心功能 ==========

/**
 * 只有分支聊天會帶有別的聊天的書籤；其他聊天的書籤全部屬於自己
 */
function belongsToChat(bookmark, chatFileName = getCurrentChatFileName(), metadata = chat_metadata) {
    return !metadata.main_chat || isSameChatFileName(bookmark.originChatFileName, chatFileName);
}

/**
 * 取得某聊天自己的書籤（不含分支繼承的複本）
 */
function getOwnBookmarks(metadata, chatFileName) {
    return (metadata?.chat_bookmarks || []).filter(b => belongsToChat(b, chatFileName, metadata));
}

function getCurrentChatBookmarks() {
    const chatFileName = getCurrentChatFileName();
    return chatFileName ? getOwnBookmarks(chat_metadata, chatFileName) : [];
}

/**
 * 取得當前聊天的原始書籤陣列（不過濾）
 */
function getCurrentChatBookmarksRaw() {
    if (!chat_metadata) return [];
    return chat_metadata.chat_bookmarks || (chat_metadata.chat_bookmarks = []);
}

/**
 * 改名或轉成群組後，書籤仍記著舊檔名，改指向目前聊天。
 * 分支聊天的舊檔名可能是繼承來的，只能依本次偵測到的改名判斷。
 * @param {string} renamedFrom - 剛被改名的舊檔名，沒有則為空字串
 */
async function reclaimRenamedBookmarks(renamedFrom) {
    const chatFileName = getCurrentChatFileName();
    if (!chatFileName) return;

    const strays = (chat_metadata?.chat_bookmarks || []).filter(b => !isSameChatFileName(b.originChatFileName, chatFileName)
        && (!chat_metadata.main_chat || (renamedFrom && isSameChatFileName(b.originChatFileName, renamedFrom))));
    if (strays.length === 0) return;

    for (const bookmark of strays) bookmark.originChatFileName = chatFileName;
    if (!chat_metadata.main_chat) chat_metadata.chat_bookmarks = mergeByMessage(chat_metadata.chat_bookmarks);
    await saveChatConditional();
}

/**
 * 同一則訊息只留一個書籤：以較新的為準，保留舊的自訂名稱與標籤
 */
function mergeByMessage(bookmarks) {
    const merged = new Map();
    for (const bookmark of bookmarks) {
        const older = merged.get(bookmark.messageId);
        merged.set(bookmark.messageId, older ? {
            ...bookmark,
            customName: bookmark.customName || older.customName,
            tags: [...new Set([...(older.tags || []), ...(bookmark.tags || [])])],
        } : bookmark);
    }
    return [...merged.values()];
}

/**
 * 分支與檢查點會複製父聊天的全部書籤。詢問是否繼承分支點以前的書籤；
 * 兩種選擇都會清掉分支檔裡的複本，按 Esc 則維持原狀下次再問。
 */
async function promptBranchInheritance() {
    const chatFileName = getCurrentChatFileName();
    const characterKey = getCurrentCharacterKey();
    if (isAskingInheritance || !chatFileName || !chat_metadata?.main_chat) return;

    const getInherited = () => (chat_metadata.chat_bookmarks || []).filter(b => !belongsToChat(b));
    const inherited = getInherited();
    if (inherited.length === 0) return;

    const ownIds = new Set(getCurrentChatBookmarks().map(b => b.messageId));
    // 同一則訊息可能來自多層分支，取最後加入的那個
    const candidates = [...new Map(inherited
        .filter(b => b.messageId < chat.length && !ownIds.has(b.messageId))
        .map(b => [b.messageId, { ...b, originChatFileName: chatFileName }])).values()];

    let inherit = false;
    if (candidates.length > 0) {
        isAskingInheritance = true;
        const result = await Popup.show.confirm(
            t('panel_branchTitle'),
            t('panel_branchMessage', escapeHtml(chat_metadata.main_chat), candidates.length),
            { okButton: t('btn_inherit'), cancelButton: t('btn_noInherit') },
        );
        isAskingInheritance = false;

        const isSameChat = characterKey === getCurrentCharacterKey() && isSameChatFileName(chatFileName, getCurrentChatFileName());
        if (result === POPUP_RESULT.CANCELLED || !isSameChat) return;
        inherit = result === POPUP_RESULT.AFFIRMATIVE;
        // 不繼承的書籤仍可從暫存箱取回
        if (!inherit) cacheRemovedBookmarks(candidates, 'cleanup_branch', chatFileName);
    }

    const own = chat_metadata.chat_bookmarks.filter(b => belongsToChat(b));
    chat_metadata.chat_bookmarks = inherit ? [...own, ...candidates] : own;
    await saveChatConditional();
    rememberCurrentChat();
    updateAllBookmarkIcons();
}

function getBookmarkText(message) {
    return (message?.mes || '').substring(0, 1500);
}

/**
 * 建立書籤資料物件 (共用邏輯)
 * @param {object} message - 訊息物件
 * @param {number} messageId - 訊息 ID
 * @param {string} originChatFileName - 創建書籤時的聊天檔案名稱（用於識別書籤來源）
 */
function createBookmarkData(message, messageId, originChatFileName = null) {
    return {
        messageId,
        text: getBookmarkText(message),
        timestamp: Date.now(),
        sender: getSenderName(message),
        isUser: message.is_user || false,
        customName: '', // 書籤自訂名稱
        originChatFileName: normalizeChatFileName(originChatFileName || getCurrentChatFileName()), // 書籤創建時的聊天檔案名稱
    };
}

/**
 * 修改單一書籤並儲存；change 回傳 false 表示沒有變更
 */
async function updateBookmark(messageId, chatFileName, change) {
    if (!chatFileName || isSameChatFileName(chatFileName, getCurrentChatFileName())) {
        const bookmark = getCurrentChatBookmarks().find(b => b.messageId === messageId);
        if (bookmark && change(bookmark) !== false) await saveChatConditional();
        return;
    }

    const chatData = await fetchChatData(chatFileName);
    const bookmark = getOwnBookmarks(chatData?.[0]?.chat_metadata, chatFileName).find(b => b.messageId === messageId);
    if (bookmark && change(bookmark) !== false) await saveChatData(chatFileName, chatData);
}

/**
 * 根據搜索關鍵字過濾書籤
 */
function filterBookmarksBySearch(bookmarks, query) {
    if (!query || query.trim() === '') return bookmarks;

    const lowerQuery = query.toLowerCase().trim();
    return bookmarks.filter(b => {
        if (b.customName && b.customName.toLowerCase().includes(lowerQuery)) return true;
        if (b.text && b.text.toLowerCase().includes(lowerQuery)) return true;
        if (b.sender && b.sender.toLowerCase().includes(lowerQuery)) return true;
        return false;
    });
}

/**
 * 檢查訊息是否已被書籤
 */
function isMessageBookmarked(messageId) {
    return getCurrentChatBookmarks().some(b => b.messageId === messageId);
}

/**
 * 新增書籤
 */
async function addBookmark(messageId) {
    if (messageId < 0 || messageId >= chat.length) {
        toastr.warning(t('toast_invalidMessageId'), t('toast_bookmark'));
        return false;
    }

    if (isMessageBookmarked(messageId)) {
        toastr.info(t('toast_alreadyBookmarked'), t('toast_bookmark'));
        return false;
    }

    // 直接操作原始書籤陣列，而非過濾後的陣列
    const rawBookmarks = getCurrentChatBookmarksRaw();
    rawBookmarks.push(createBookmarkData(chat[messageId], messageId));

    updateBookmarkIcon(messageId, true);
    await saveChatConditional();
    rememberCurrentChat();

    if (getSetting('showNotifications')) {
        toastr.success(t('toast_bookmarkAdded'), t('toast_bookmark'));
    }
    return true;
}

/**
 * 移除書籤
 */
async function removeBookmark(messageId) {
    // 使用原始書籤陣列來移除
    const rawBookmarks = getCurrentChatBookmarksRaw();
    const index = rawBookmarks.findIndex(b => b.messageId === messageId && belongsToChat(b));

    if (index === -1) {
        toastr.warning(t('toast_bookmarkNotFound'), t('toast_bookmark'));
        return;
    }

    rawBookmarks.splice(index, 1);
    updateBookmarkIcon(messageId, false);
    await saveChatConditional();
    rememberCurrentChat();

    if (getSetting('showNotifications')) {
        toastr.info(t('toast_bookmarkRemoved'), t('toast_bookmark'));
    }
}

/**
 * 為其他聊天檔案添加書籤
 */
async function addBookmarkToExternalChat(chatFileName, messageId) {
    const chatData = await fetchChatData(chatFileName);
    if (!chatData) { toastr.error(t('toast_unableToLoadChat'), t('toast_bookmark')); return false; }

    const messages = Array.isArray(chatData) ? chatData.slice(1) : [];
    if (messageId >= messages.length) { toastr.warning(t('toast_messageOutOfRange'), t('toast_bookmark')); return false; }

    const metadata = chatData[0].chat_metadata || {};
    const bookmarks = metadata.chat_bookmarks || [];

    if (getOwnBookmarks(metadata, chatFileName).some(b => b.messageId === messageId)) {
        toastr.info(t('toast_alreadyBookmarked'), t('toast_bookmark'));
        return false;
    }

    // 傳入 chatFileName 作為書籤的來源聊天檔案名稱
    bookmarks.push(createBookmarkData(messages[messageId], messageId, chatFileName));
    metadata.chat_bookmarks = bookmarks;
    chatData[0].chat_metadata = metadata;

    const success = await saveChatData(chatFileName, chatData);
    if (success && getSetting('showNotifications')) {
        toastr.success(t('toast_bookmarkAdded'), t('toast_bookmark'));
    }
    return success;
}

/**
 * 從其他聊天檔案中移除書籤
 */
async function removeBookmarkFromChat(chatFileName, messageId) {
    const chatData = await fetchChatData(chatFileName);
    if (!chatData || !Array.isArray(chatData) || chatData.length === 0) {
        toastr.error(t('toast_unableToLoadChat'), t('toast_bookmark'));
        return false;
    }

    const metadata = chatData[0].chat_metadata || {};
    const bookmarks = metadata.chat_bookmarks || [];
    const target = getOwnBookmarks(metadata, chatFileName).find(b => b.messageId === messageId);

    if (!target) {
        toastr.warning(t('toast_bookmarkNotFound'), t('toast_bookmark'));
        return false;
    }

    bookmarks.splice(bookmarks.indexOf(target), 1);
    metadata.chat_bookmarks = bookmarks;
    chatData[0].chat_metadata = metadata;

    const success = await saveChatData(chatFileName, chatData);
    if (success && getSetting('showNotifications')) {
        toastr.info(t('toast_bookmarkRemoved'), t('toast_bookmark'));
    }
    return success;
}

const BOOKMARK_SORTERS = {
    messageAsc: (a, b) => a.messageId - b.messageId,
    messageDesc: (a, b) => b.messageId - a.messageId,
    bookmarkNew: (a, b) => b.timestamp - a.timestamp,
    bookmarkOld: (a, b) => a.timestamp - b.timestamp,
};

/**
 * 排序書籤
 * @param {Array} bookmarks
 * @param {string} sortOrder
 */
function sortBookmarks(bookmarks, sortOrder) {
    return [...bookmarks].sort(BOOKMARK_SORTERS[sortOrder] || BOOKMARK_SORTERS.messageAsc);
}

// ========== Tag 功能 ==========

/**
 * 取得所有自訂標籤
 */
function getCustomTags() {
    return getSetting('customTags') || [];
}

/**
 * 儲存自訂標籤
 */
function saveCustomTags(tags) {
    setSetting('customTags', tags);
}

/**
 * 新增自訂標籤
 * @param {string} name
 * @param {string} color
 * @param {string} scope
 */
function addCustomTag(name, color = '#ffe084', scope = 'global') {
    const tags = getCustomTags();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const newTag = { id, name, color, scope };

    // 如果是角色專屬標籤，記錄當前角色的 key
    if (scope === 'character') {
        newTag.characterKey = getCurrentCharacterKey();
    }

    tags.push(newTag);
    saveCustomTags(tags);
    return newTag;
}

/**
 * 更新標籤屬性，未提供的欄位維持原值
 */
function updateTag(tagId, { name, color, scope }) {
    const tags = getCustomTags();
    const tag = tags.find(tg => tg.id === tagId);
    if (!tag) return null;

    if (name) tag.name = name;
    if (color) tag.color = color;
    if (scope) {
        tag.scope = scope;
        if (scope === 'character') {
            tag.characterKey = getCurrentCharacterKey();
        } else {
            delete tag.characterKey;
        }
    }
    saveCustomTags(tags);
    return tag;
}

/**
 * 取得對當前角色可見的標籤
 */
function getVisibleTags() {
    const currentCharKey = getCurrentCharacterKey();
    return getCustomTags().filter(tag => !tag.scope || tag.scope === 'global'
        || (tag.scope === 'character' && tag.characterKey === currentCharKey));
}

/**
 * 取得標籤的範圍標記文字
 */
function getTagScopeLabel(tag) {
    return t(!tag.scope || tag.scope === 'global' ? 'tag_scopeGlobal' : 'tag_scopeCharacter');
}

/**
 * 刪除自訂標籤 (同時移除所有書籤上的此標籤)
 */
async function deleteCustomTag(tagId) {
    saveCustomTags(getCustomTags().filter(tag => tag.id !== tagId));
    setSetting('activeTagFilters', (getSetting('activeTagFilters') || []).filter(id => id !== tagId));

    // 使用原始書籤陣列來移除所有書籤上的此標籤
    for (const bookmark of getCurrentChatBookmarksRaw()) {
        if (Array.isArray(bookmark.tags)) {
            bookmark.tags = bookmark.tags.filter(id => id !== tagId);
        }
    }
    await saveChatConditional();
}

/**
 * 為書籤添加標籤
 */
function addTagToBookmark(messageId, tagId, chatFileName) {
    return updateBookmark(messageId, chatFileName, bookmark => {
        if (bookmark.tags?.includes(tagId)) return false;
        bookmark.tags = [...(bookmark.tags || []), tagId];
    });
}

/**
 * 從書籤移除標籤
 */
function removeTagFromBookmark(messageId, tagId, chatFileName) {
    return updateBookmark(messageId, chatFileName, bookmark => {
        if (!bookmark.tags?.includes(tagId)) return false;
        bookmark.tags = bookmark.tags.filter(id => id !== tagId);
    });
}

/**
 * 根據標籤篩選書籤 (支援多選)
 */
function filterBookmarksByTag(bookmarks, tagFilters) {
    if (!tagFilters || tagFilters.length === 0) return bookmarks;
    return bookmarks.filter(b => b.tags && b.tags.some(id => tagFilters.includes(id)));
}

/**
 * 標籤顏色的行內 CSS 變數
 */
function getTagStyle(tag) {
    return `--tag-color: ${escapeHtml(tag.color)}; --tag-rgb: ${hexToRgbTriplet(tag.color)};`;
}

/**
 * 取得書籤的標籤 HTML
 */
function getBookmarkTagsHtml(bookmark, chatFileName) {
    const customTags = getCustomTags();
    const tagsHtml = (bookmark.tags || [])
        .map(tagId => {
            const tag = customTags.find(tg => tg.id === tagId);
            if (!tag) return '';
            return `
                <span class="bookmark-tag" data-tagid="${escapeHtml(tag.id)}" data-chat="${escapeHtml(chatFileName)}" data-msgid="${bookmark.messageId}" style="${getTagStyle(tag)}">
                    <span class="tag-name">${escapeHtml(tag.name)}</span>
                    <span class="tag-remove" title="${t('btn_removeTag')}"><i class="fa-solid fa-xmark"></i></span>
                </span>
            `;
        })
        .join('');

    return tagsHtml ? `<div class="bookmark-tags-container">${tagsHtml}</div>` : '';
}

/**
 * 切換書籤狀態
 */
async function toggleBookmark(messageId) {
    if (isMessageBookmarked(messageId)) {
        await removeBookmark(messageId);
    } else {
        await addBookmark(messageId);
    }
}

/**
 * 取得特定聊天的書籤
 */
async function getChatBookmarks(chatFileName) {
    const normalizedChatFileName = normalizeChatFileName(chatFileName);
    const chatData = await fetchChatData(normalizedChatFileName);
    return getOwnBookmarks(chatData?.[0]?.chat_metadata || {}, normalizedChatFileName)
        .map(b => ({ ...b, chatFileName: normalizedChatFileName }));
}

// ========== UI 更新 ==========

/**
 * 更新訊息上的書籤圖示
 */
function updateBookmarkIcon(messageId, isBookmarked) {
    const messageElement = $(`.mes[mesid="${messageId}"]`);
    if (!messageElement.length) return;

    const starIcon = messageElement.find('.chat-bookmark-star');
    starIcon.toggleClass('bookmarked', isBookmarked);
}

/**
 * 為訊息添加書籤按鈕
 */
function addBookmarkButtonToMessage(messageElement) {
    const mesId = parseInt($(messageElement).attr('mesid'));
    if (isNaN(mesId) || $(messageElement).find('.chat-bookmark-star').length > 0) return;

    const isBookmarked = isMessageBookmarked(mesId);
    const icon = getBookmarkIcon();
    const bookmarkButton = $(`
        <div class="mes_button chat-bookmark-star ${isBookmarked ? 'bookmarked' : ''}" title="${t('btn_clickToToggle')}">
            <span class="bookmark-icon-svg bookmark-icon-regular">${icon.regular}</span>
            <span class="bookmark-icon-svg bookmark-icon-solid">${icon.solid}</span>
        </div>
    `);

    $(messageElement).find('.extraMesButtons').prepend(bookmarkButton);
}

/**
 * 為所有訊息添加書籤按鈕
 */
function addBookmarkButtonsToAllMessages() {
    $('#chat .mes').each(function() {
        addBookmarkButtonToMessage(this);
    });
}

/**
 * 更新所有書籤按鈕圖示
 * @param {boolean} updateSvg
 */
function updateAllBookmarkIcons(updateSvg = false) {
    const icon = getBookmarkIcon();
    const bookmarkedIds = new Set(getCurrentChatBookmarks().map(b => b.messageId));

    $('#chat .mes').each(function() {
        const starIcon = $(this).find('.chat-bookmark-star');
        starIcon.toggleClass('bookmarked', bookmarkedIds.has(parseInt($(this).attr('mesid'))));

        if (updateSvg) {
            starIcon.find('.bookmark-icon-regular').html(icon.regular);
            starIcon.find('.bookmark-icon-solid').html(icon.solid);
        }
    });
}

/**
 * 圖示樣式變更後，更新訊息、擴展選單與面板中的圖示
 */
function refreshBookmarkIcons(dlg) {
    const solidIcon = getBookmarkIconSvg(true);
    updateAllBookmarkIcons(true);
    $('#chat-bookmarks-menu-btn .bookmark-menu-icon').html(solidIcon);
    dlg.find('.header-icon, .bookmark-quick-icon, .bookmark-delete-icon').html(solidIcon);
    dlg.find('.bookmark-empty-icon').html(getBookmarkIconSvg(false));
}

// ========== 導航與跳轉 ==========

/**
 * 滾動到指定訊息，必要時先載入更早的訊息
 */
async function scrollToMessage(messageId, maxAttempts = 50) {
    const find = () => $(`#chat .mes[mesid="${messageId}"]`);

    if (!find().length) {
        toastr.info(t('toast_loadingMoreMessages'), t('toast_bookmark'), { timeOut: 2000 });
        for (let attempt = 0; attempt < maxAttempts && !find().length && $('#show_more_messages').length; attempt++) {
            await showMoreMessages();
            await delay(100);
        }
    }

    const messageElement = find();
    if (!messageElement.length) {
        toastr.warning(t('toast_messageNotFound'), t('toast_bookmark'));
        return;
    }

    messageElement[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    flashHighlight(messageElement);
}

/**
 * 載入聊天並跳轉到書籤
 */
async function loadChatAndJump(chatFileName, messageId) {
    const warningToast = toastr.warning(t('toast_jumpWarning'), t('toast_jumpTitle'), {
        timeOut: 0, extendedTimeOut: 0, tapToDismiss: false, closeButton: false, progressBar: false,
    });

    try {
        if (!isSameChatFileName(chatFileName, getCurrentChatFileName())) {
            await saveChatConditional();

            if (selected_group) {
                await openGroupChat(selected_group, chatFileName);
            } else {
                await openCharacterChat(normalizeChatFileName(chatFileName));
            }

            await delay(500);
            await waitUntilCondition(() => chat.length > 0, debounce_timeout.extended, 100);
        }

        await scrollToMessage(messageId);
        toastr.success(t('toast_jumpComplete'), t('toast_bookmark'));
    } catch (error) {
        console.error('Error loading chat:', error);
        toastr.error(t('toast_jumpFailed') + error.message, t('toast_bookmark'));
    } finally {
        toastr.clear(warningToast);
    }
}

// ========== 預覽功能 ==========

/**
 * 格式化訊息預覽：套用書籤 Regex 後，以 SillyTavern 的 Markdown 轉換器呈現
 */
function formatBookmarkPreviewText(text) {
    let source = applyBookmarkRegexRules(text);

    if (!getSetting('bookmarkRegexRenderHtml')) {
        source = source.split(VERBATIM_REGEX)
            .map((part, index) => index % 2 ? part : part.replaceAll('<', '&lt;'))
            .join('');
    }

    // FORCE_BODY 讓位於開頭的 <style> 不會被移除
    return DOMPurify.sanitize(converter.makeHtml(colorQuotes(source)), { FORCE_BODY: true });
}

/**
 * 建立預覽訊息 HTML
 */
function buildPreviewMessagesHtml(messages, startId, endId, targetId) {
    let html = '';
    for (let id = startId; id <= endId; id++) {
        const message = messages[id];
        if (!message) continue;
        html += `
            <div class="bookmark-preview-message ${id === targetId ? 'target-message' : ''} ${message.is_user ? 'user-message' : 'char-message'}" data-msgid="${id}">
                <div class="preview-message-header">
                    <span class="preview-sender ${message.is_user ? 'user-sender' : 'char-sender'}">${message.is_user ? USER_ICON : CHARACTER_ICON}${escapeHtml(getSenderName(message))}</span>
                    <span class="preview-msg-id">#${id}</span>
                </div>
                <div class="preview-text">${formatBookmarkPreviewText(message.mes)}</div>
            </div>
        `;
    }
    return html;
}

/**
 * 顯示書籤預覽彈窗
 */
async function showBookmarkPreview(messageId, chatFileName) {
    const messages = await getChatMessages(chatFileName);

    if (!messages || messageId >= messages.length) {
        toastr.warning(t('toast_unableToPreview'), t('toast_bookmark'));
        return;
    }

    let before = 0;
    let after = getSetting('previewRange');

    const popupContent = `
        <div class="bookmark-preview-container">
            <div class="bookmark-preview-header">
                <span class="preview-title">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" width="20" height="20"><path fill="currentColor" d="M249.6 471.5c10.8 3.8 22.4-4.1 22.4-15.5V78.6c0-4.2-1.6-8.4-5-11C247.4 52 215.2 32 176 32C114.4 32 68.2 67 48 80.6V432c18.2-12.4 56.6-32 128-32 26.7 0 48.6 4.3 66.6 12.1c4 1.7 6.4 5.9 7 10.4zm27.4 0c.6-4.5 3-8.7 7-10.4c18-7.8 39.9-12.1 66.6-12.1c71.4 0 109.8 19.6 128 32V80.6c-20.2-13.6-66.4-48.6-128-48.6-39.2 0-71.4 20-91 35.6c-3.4 2.6-5 6.8-5 11v377.4c0 11.4 11.6 19.3 22.4 15.5z"/></svg>
                    ${t('panel_messagePreview')}
                </span>
                <span class="preview-chat-name">${escapeHtml(normalizeChatFileName(chatFileName))}</span>
            </div>
            <div class="bookmark-preview-body">
                <div class="bookmark-preview-load-more load-more-up" data-direction="up">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="16" height="16"><path fill="currentColor" d="M201.4 137.4c12.5-12.5 32.8-12.5 45.3 0l160 160c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L224 205.3 86.6 342.6c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3l160-160z"/></svg>
                </div>
                <div class="bookmark-preview-messages"></div>
                <div class="bookmark-preview-load-more load-more-down" data-direction="down">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="16" height="16"><path fill="currentColor" d="M201.4 374.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 306.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z"/></svg>
                </div>
            </div>
        </div>
    `;

    const popup = new Popup(popupContent, POPUP_TYPE.TEXT, '', { wide: true, large: true, okButton: t('btn_close') });
    popup.dlg.classList.add('bookmark-popup');
    const dlg = $(popup.dlg);
    const container = dlg.find('.bookmark-preview-messages')[0];

    const render = () => {
        const startId = Math.max(0, messageId - before);
        const endId = Math.min(messages.length - 1, messageId + after);
        $(container).html(buildPreviewMessagesHtml(messages, startId, endId, messageId));
        dlg.find('.load-more-up').toggleClass('hidden', startId === 0);
        dlg.find('.load-more-down').toggleClass('hidden', endId >= messages.length - 1);
    };

    dlg.find('.bookmark-preview-load-more').on('click', function() {
        const isUp = $(this).data('direction') === 'up';
        const { scrollTop, scrollHeight } = container;
        if (isUp) before += 5;
        else after += 5;
        render();
        // 向上載入時維持原本閱讀位置
        container.scrollTop = isUp ? scrollTop + container.scrollHeight - scrollHeight : scrollTop;
    });

    render();
    await popup.show();
}

/**
 * 顯示快速預覽 (簡潔版)
 */
async function showQuickPreview(messageId, chatFileName) {
    const loadingToast = toastr.info(t('toast_previewLoading', messageId), t('toast_bookmark'), {
        timeOut: 0, extendedTimeOut: 0, tapToDismiss: false, closeButton: false, progressBar: true,
    });

    try {
        const messages = await getChatMessages(chatFileName);
        const message = messages?.[messageId];

        if (!messages) {
            toastr.error(t('toast_unableToLoadChat'), t('toast_bookmark'));
            return;
        }
        if (!message) {
            toastr.warning(t('toast_messageOutOfRange'), t('toast_bookmark'));
            return;
        }

        const previewContent = `
            <div class="quick-preview-container">
                <div class="quick-preview-header">
                    <span class="quick-preview-sender ${message.is_user ? 'user-sender' : 'char-sender'}">${message.is_user ? USER_ICON : CHARACTER_ICON}${escapeHtml(getSenderName(message))}</span>
                    <span class="quick-preview-meta">#${messageId}</span>
                </div>
                <div class="quick-preview-text">${formatBookmarkPreviewText(message.mes || '')}</div>
            </div>
        `;

        toastr.clear(loadingToast);
        await new Popup(previewContent, POPUP_TYPE.TEXT, '', { wide: true, okButton: t('btn_close') }).show();
    } catch (error) {
        toastr.error(t('toast_previewLoadFailed') + error.message, t('toast_bookmark'));
        console.error('Quick preview error:', error);
    } finally {
        toastr.clear(loadingToast);
    }
}

// ========== 書籤面板 ==========

/**
 * 建立書籤項目 HTML
 */
function createBookmarkItemHtml(bookmark) {
    const chatDisplayName = normalizeChatFileName(bookmark.chatFileName);
    const tagsHtml = getBookmarkTagsHtml(bookmark, bookmark.chatFileName);

    const existingTags = bookmark.tags || [];
    const availableTags = getVisibleTags().filter(tg => !existingTags.includes(tg.id));
    const addTagOptionsHtml = availableTags.length > 0
        ? availableTags.map(tg => `<div class="add-tag-option" data-tagid="${escapeHtml(tg.id)}" style="${getTagStyle(tg)}"><span class="tag-dot"></span>${escapeHtml(tg.name)}</div>`).join('')
        : `<div class="add-tag-empty">${t('panel_tagNoAvailable')}</div>`;

    const customName = bookmark.customName || '';
    const customNameHtml = `
        <span class="bookmark-custom-name-wrapper">
            <span class="bookmark-custom-name" data-chat="${escapeHtml(bookmark.chatFileName)}" data-msgid="${bookmark.messageId}">${customName ? escapeHtml(customName) : `<span class="custom-name-placeholder">${t('btn_customName')}</span>`}</span>
            <button class="bookmark-edit-name-btn" title="${t('btn_editName')}">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em"><path fill="currentColor" d="M410.3 231l11.3-11.3-33.9-33.9-62.1-62.1L291.7 89.8l-11.3 11.3-22.6 22.6L58.6 322.9c-10.4 10.4-18 23.3-22.2 37.4L1 480.7c-2.5 8.4-.2 17.5 6.1 23.7s15.3 8.5 23.7 6.1l120.3-35.4c14.1-4.2 27-11.8 37.4-22.2L387.7 253.7 410.3 231zM160 399.4l-9.1 22.7c-4 3.1-8.5 5.4-13.3 6.9L59.4 452l23-78.1c1.4-4.9 3.8-9.4 6.9-13.3l22.7-9.1 0 32c0 8.8 7.2 16 16 16l32 0zM362.7 18.7L348.3 33.2 325.7 55.8 314.3 67.1l33.9 33.9 62.1 62.1 33.9 33.9 11.3-11.3 22.6-22.6 14.5-14.5c25-25 25-65.5 0-90.5L453.3 18.7c-25-25-65.5-25-90.5 0zm-47.4 168l-144 144c-6.2 6.2-16.4 6.2-22.6 0s-6.2-16.4 0-22.6l144-144c6.2-6.2 16.4-6.2 22.6 0s6.2 16.4 0 22.6z"/></svg>
            </button>
            <input type="text" class="bookmark-name-input" value="${escapeHtml(customName)}" placeholder="${t('placeholder_customName')}" maxlength="50">
            <button class="bookmark-confirm-name-btn" title="${t('btn_confirm')}">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z"/></svg>
            </button>
        </span>
    `;

    return `
        <div class="bookmark-item" data-chat="${escapeHtml(bookmark.chatFileName)}" data-msgid="${bookmark.messageId}">
            <div class="bookmark-item-icon">${bookmark.isUser ? USER_ICON : CHARACTER_ICON}</div>
            <div class="bookmark-item-content">
                <div class="bookmark-item-header">
                    <span class="bookmark-item-sender">${escapeHtml(bookmark.sender)}</span>
                    ${customNameHtml}
                    <span class="bookmark-item-chat-name" title="${escapeHtml(chatDisplayName)}">
                        <i class="fa-regular fa-comment-dots"></i> ${escapeHtml(chatDisplayName)}
                    </span>
                </div>
                <div class="bookmark-item-text">${formatBookmarkText(bookmark.text)}</div>
                <div class="bookmark-item-meta">#${bookmark.messageId} · ${new Date(bookmark.timestamp).toLocaleString()}</div>
            </div>
            <div class="bookmark-item-right">
                <div class="bookmark-item-actions">
                    <button class="menu_button bookmark-jump" title="${t('btn_jumpToMessage')}"><i class="fa-solid fa-arrow-right"></i></button>
                    <button class="menu_button bookmark-delete" title="${t('btn_removeBookmark')}">
                        <span class="bookmark-delete-icon">${getBookmarkIconSvg(true)}</span>
                    </button>
                </div>
                <div class="bookmark-item-tags-area">
                    ${tagsHtml}
                    <div class="bookmark-add-tag-wrapper">
                        <button class="bookmark-add-tag-btn" title="${t('btn_addTag')}"><i class="fa-solid fa-plus"></i></button>
                        <div class="bookmark-add-tag-dropdown">
                            ${addTagOptionsHtml}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/**
 * 建立 Tab 書籤內容 HTML
 */
function createTabBookmarksHtml(bookmarks, chatFileName, searchQuery = '') {

    let filteredBookmarks = filterBookmarksBySearch(bookmarks, searchQuery);

    const activeTagFilters = getSetting('activeTagFilters') || [];
    filteredBookmarks = filterBookmarksByTag(filteredBookmarks, activeTagFilters);

    if (!filteredBookmarks || filteredBookmarks.length === 0) {
        let filterMessage;
        if (searchQuery && searchQuery.trim() !== '') {
            filterMessage = `<p>${t('empty_noSearchResults')}</p><p class="bookmark-hint">${t('empty_noSearchResultsHint')}</p>`;
        } else if (activeTagFilters.length > 0) {
            filterMessage = `<p>${t('empty_noMatchingBookmarks')}</p><p class="bookmark-hint">${t('empty_noMatchingBookmarksHint')}</p>`;
        } else {
            filterMessage = `<p>${t('empty_noBookmarks')}</p><p class="bookmark-hint">${t('empty_noBookmarksHint')}</p>`;
        }
        return `
            <div class="bookmark-empty">
                <span class="bookmark-empty-icon">${getBookmarkIconSvg(false)}</span>
                ${filterMessage}
            </div>
        `;
    }
    const sortOrder = getSetting('sortOrder');
    const sortedBookmarks = sortBookmarks(filteredBookmarks, sortOrder);
    return `<div class="bookmark-list">${sortedBookmarks.map(b => createBookmarkItemHtml({ ...b, chatFileName })).join('')}</div>`;
}

/**
 * 依目前選取的分頁與搜尋關鍵字重新載入書籤清單
 */
async function loadTabContent(dlg, currentChatName) {
    const chatFileName = dlg.find('.bookmark-tab.active').data('chat');
    const searchQuery = dlg.find('.bookmark-search-input').val() || '';
    const contentContainer = dlg.find('.bookmarks-content');
    contentContainer.html(`<div class="bookmark-empty"><p>${t('empty_loading')}</p></div>`);

    const bookmarks = isSameChatFileName(chatFileName, currentChatName)
        ? getCurrentChatBookmarks().map(b => ({ ...b, chatFileName: currentChatName }))
        : await getChatBookmarks(chatFileName);

    contentContainer.html(createTabBookmarksHtml(bookmarks, chatFileName, searchQuery));
}

/**
 * 以事件委派綁定書籤項目事件，清單重繪後不需重新綁定
 */
function bindBookmarkItemEvents(dlg, currentChatName, popup) {
    dlg.on('click', '.bookmark-item', async function(e) {
        if ($(e.target).closest('.bookmark-item-tags-area, .bookmark-custom-name-wrapper').length) return;
        await showBookmarkPreview($(this).data('msgid'), $(this).data('chat'));
    });

    dlg.on('click', '.bookmark-jump', async function(e) {
        e.stopPropagation();
        const item = $(this).closest('.bookmark-item');
        popup.complete(0);
        await loadChatAndJump(item.data('chat'), item.data('msgid'));
    });

    dlg.on('click', '.bookmark-delete', async function(e) {
        e.stopPropagation();
        const item = $(this).closest('.bookmark-item');
        const chatFileName = item.data('chat');
        const messageId = item.data('msgid');
        const isCurrentChat = isSameChatFileName(chatFileName, currentChatName);

        if (!isCurrentChat) {
            const confirmed = await Popup.show.confirm(t('panel_confirmRemoveTitle'), t('panel_confirmRemoveMessage', escapeHtml(normalizeChatFileName(chatFileName))));
            if (!confirmed) return;
        }

        const success = isCurrentChat ? (await removeBookmark(messageId), true) : await removeBookmarkFromChat(chatFileName, messageId);
        if (success) item.fadeOut(200, function() { $(this).remove(); });
    });

    dlg.on('click', '.bookmark-edit-name-btn', function(e) {
        e.stopPropagation();
        const wrapper = $(this).closest('.bookmark-custom-name-wrapper');
        wrapper.addClass('editing');
        wrapper.find('.bookmark-name-input').trigger('focus').trigger('select');
    });

    dlg.on('click', '.bookmark-confirm-name-btn', async function(e) {
        e.stopPropagation();
        const wrapper = $(this).closest('.bookmark-custom-name-wrapper');
        const nameDisplay = wrapper.find('.bookmark-custom-name');
        const newName = wrapper.find('.bookmark-name-input').val().trim();

        await updateBookmark(nameDisplay.data('msgid'), nameDisplay.data('chat'), bookmark => {
            bookmark.customName = newName;
        });

        nameDisplay.html(newName ? escapeHtml(newName) : `<span class="custom-name-placeholder">${t('btn_customName')}</span>`);
        wrapper.removeClass('editing');
    });

    dlg.on('keydown', '.bookmark-name-input', function(e) {
        const wrapper = $(this).closest('.bookmark-custom-name-wrapper');
        if (e.key === 'Enter') {
            e.preventDefault();
            wrapper.find('.bookmark-confirm-name-btn').trigger('click');
        } else if (e.key === 'Escape') {
            wrapper.removeClass('editing');
        }
    });

    dlg.on('click', '.bookmark-add-tag-btn', function(e) {
        e.stopPropagation();
        const dropdown = $(this).closest('.bookmark-add-tag-wrapper').find('.bookmark-add-tag-dropdown');
        dlg.find('.bookmark-add-tag-dropdown').not(dropdown).removeClass('show');
        dropdown.toggleClass('show');
    });

    dlg.on('click', '.add-tag-option', async function(e) {
        e.stopPropagation();
        const item = $(this).closest('.bookmark-item');
        await addTagToBookmark(item.data('msgid'), $(this).data('tagid'), item.data('chat'));
        await loadTabContent(dlg, currentChatName);
    });

    dlg.on('click', '.tag-remove', async function(e) {
        e.stopPropagation();
        const tagSpan = $(this).closest('.bookmark-tag');
        await removeTagFromBookmark(tagSpan.data('msgid'), tagSpan.data('tagid'), tagSpan.data('chat'));
        await loadTabContent(dlg, currentChatName);
    });

    // 點擊其他位置時收合標籤選單
    dlg.on('click', () => dlg.find('.bookmark-add-tag-dropdown').removeClass('show'));
}

function getTabHtml(chatFileName) {
    return `
        <div class="bookmark-tab" data-chat="${escapeHtml(chatFileName)}" title="${escapeHtml(chatFileName)}">
            <i class="fa-regular fa-file"></i>
            <span class="tab-name">${escapeHtml(chatFileName)}</span>
            <span class="tab-close" title="${t('btn_closeTab')}"><i class="fa-solid fa-xmark"></i></span>
        </div>
    `;
}

/**
 * 顯示新增聊天 Tab 彈窗
 */
async function showAddChatTabPopup(parentDlg, currentChatName) {
    const selectedChats = getSelectedChatsForCurrentCharacter();

    const loadingPopup = new Popup(`<div class="bookmark-loading"><i class="fa-solid fa-spinner fa-spin"></i> ${t('toast_checkingBookmarks')}<small>${t('toast_checkingBookmarksHint')}</small></div>`, POPUP_TYPE.TEXT, '', { okButton: null });
    loadingPopup.show();

    // 有書籤的聊天依數量排在前面
    const chatList = (await getChatList({ withCount: true }))
        .filter(info => !isSameChatFileName(info.file_name, currentChatName))
        .sort((a, b) => b.bookmarkCount - a.bookmarkCount);

    const itemsHtml = chatList.map(({ file_name: fileName, bookmarkCount }) => {
        const isAlreadyAdded = selectedChats.includes(fileName);
        return `
            <div class="add-chat-tab-item ${isAlreadyAdded ? 'already-added' : ''} ${bookmarkCount > 0 ? 'has-bookmarks' : 'no-bookmarks'}" data-chat="${escapeHtml(fileName)}">
                <i class="fa-regular fa-comment-dots chat-icon"></i>
                <span class="chat-name">${escapeHtml(fileName)}</span>
                ${bookmarkCount > 0 ? `<span class="chat-bookmark-count">${t('addChat_bookmarkCount', bookmarkCount)}</span>` : `<span class="chat-no-bookmark">${t('addChat_noBookmarks')}</span>`}
                ${isAlreadyAdded ? '<i class="fa-solid fa-check chat-added-icon"></i>' : ''}
            </div>
        `;
    }).join('');

    const chatListHtml = chatList.length === 0
        ? `<div class="no-available-chats"><i class="fa-regular fa-comment-dots"></i><p>${t('empty_noOtherChats')}</p></div>`
        : `
            <div class="add-chat-tab-item current-chat-hint" title="${t('panel_currentChat')}">
                <i class="fa-solid fa-comment chat-icon"></i>
                <span class="chat-name">${escapeHtml(currentChatName)}</span>
                <span class="current-chat-label">${t('addChat_currentChat')}</span>
            </div>
            ${itemsHtml}
        `;

    loadingPopup.complete(0);

    const popup = new Popup(`
        <div class="add-chat-tab-popup">
            <h4><i class="fa-solid fa-plus"></i> ${t('addChat_title')}</h4>
            <div class="add-chat-tab-list">${chatListHtml}</div>
        </div>
    `, POPUP_TYPE.TEXT, '', { okButton: t('btn_close') });

    $(popup.dlg).find('.add-chat-tab-item:not(.already-added):not(.current-chat-hint)').on('click', function() {
        const chatFileName = normalizeChatFileName(String($(this).data('chat')));

        const chats = getSelectedChatsForCurrentCharacter();
        if (!chats.includes(chatFileName)) {
            setSelectedChatsForCurrentCharacter([...chats, chatFileName]);
        }

        parentDlg.find('.bookmarks-tabs-scrollable').append(getTabHtml(chatFileName));
        $(this).addClass('already-added').append('<i class="fa-solid fa-check chat-added-icon"></i>').off('click');
        toastr.success(t('toast_tabAdded', chatFileName), t('toast_bookmark'));
    });

    await popup.show();
}

/**
 * 取得目前角色或群組的所有聊天
 * @param {object} [options]
 * @param {boolean} [options.withCount] 是否一併取得書籤數量（需讀取檔案內容）
 */
async function getChatList({ withCount = false } = {}) {
    if (selected_group) {
        const chatIds = groups.find(g => g.id === selected_group)?.chats || [];
        // 群組沒有批次取得 metadata 的 API，只能逐一讀取
        return Promise.all(chatIds.map(async (chatId) => {
            const fileName = normalizeChatFileName(chatId);
            const bookmarkCount = withCount ? (await getChatBookmarks(fileName)).length : 0;
            return { file_name: fileName, bookmarkCount };
        }));
    }

    const character = characters[this_chid];
    if (!character) return [];

    try {
        const response = await fetch('/api/characters/chats', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ avatar_url: character.avatar, simple: !withCount, metadata: withCount }),
        });
        if (response.ok) {
            const data = await response.json();
            return Array.isArray(data) ? data.map(info => {
                const fileName = normalizeChatFileName(info.file_name);
                return { file_name: fileName, bookmarkCount: getOwnBookmarks(info.chat_metadata || {}, fileName).length };
            }) : [];
        }
    } catch (error) {
        console.error('Error fetching character chats:', error);
    }
    return [];
}

function getTagOptionsHtml() {
    const tags = getCustomTags();
    return tags.length > 0
        ? tags.map(tag => `<option value="${escapeHtml(tag.id)}">${escapeHtml(tag.name)} (${getTagScopeLabel(tag)})</option>`).join('')
        : `<option value="" disabled>${t('panel_tagNone')}</option>`;
}

function getTagFilterHtml() {
    const activeFilters = getSetting('activeTagFilters') || [];
    const tagsHtml = getVisibleTags().map(tag => `
        <span class="tag-filter-item ${activeFilters.includes(tag.id) ? 'active' : ''}" data-tagid="${escapeHtml(tag.id)}" style="${getTagStyle(tag)}">
            ${escapeHtml(tag.name)}<span class="tag-scope-badge">(${getTagScopeLabel(tag)})</span>
        </span>
    `).join('');

    return `
        <span class="tag-filter-item tag-filter-all ${activeFilters.length === 0 ? 'active' : ''}" data-tagid="">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M0 72C0 49.9 17.9 32 40 32H88c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H40c-22.1 0-40-17.9-40-40V72zM0 232c0-22.1 17.9-40 40-40H88c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H40c-22.1 0-40-17.9-40-40V232zM128 392v48c0 22.1-17.9 40-40 40H40c-22.1 0-40-17.9-40-40V392c0-22.1 17.9-40 40-40H88c22.1 0 40 17.9 40 40zM168 72c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H208c-22.1 0-40-17.9-40-40V72zM296 232v48c0 22.1-17.9 40-40 40H208c-22.1 0-40-17.9-40-40V232c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40zM168 392c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H208c-22.1 0-40-17.9-40-40V392zM360 72c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H400c-22.1 0-40-17.9-40-40V72zM448 232v48c0 22.1-17.9 40-40 40H360c-22.1 0-40-17.9-40-40V232c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40zM360 392c0-22.1 17.9-40 40-40h48c22.1 0 40 17.9 40 40v48c0 22.1-17.9 40-40 40H400c-22.1 0-40-17.9-40-40V392z"/></svg>
            ${t('panel_tagAll')}
        </span>
        ${tagsHtml}
    `;
}

/**
 * 顯示書籤管理面板
 */
async function showBookmarksPanel() {
    const currentChatName = getCurrentChatFileName();
    const characterName = getCurrentCharacterName();
    const settings = extension_settings[extensionName];
    const currentBookmarks = getCurrentChatBookmarks().map(b => ({ ...b, chatFileName: currentChatName }));

    const iconOptions = Object.entries(BOOKMARK_ICONS).map(([key, icon]) =>
        `<option value="${key}" ${settings.bookmarkIcon === key ? 'selected' : ''}>${t(icon.nameKey)}</option>`
    ).join('');

    const tabsHtml = `
        <div class="bookmark-tab active current-chat-tab" data-chat="${escapeHtml(currentChatName)}" title="${escapeHtml(currentChatName)}">
            <i class="fa-solid fa-comment"></i><span class="tab-name">${t('panel_currentChat')}</span>
        </div>
    ` + getSelectedChatsForCurrentCharacter()
        .filter(chatName => !isSameChatFileName(chatName, currentChatName))
        .map(getTabHtml)
        .join('');

    const panelContent = `
        <div class="bookmarks-panel">
            <div class="bookmarks-panel-header">
                <h3><span class="header-icon">${getBookmarkIconSvg(true)}</span> ${t('panel_bookmarksOf', escapeHtml(characterName))}</h3>
                <div class="bookmarks-header-buttons">
                    <button class="menu_button bookmarks-quick-action-btn" title="${t('btn_quickAction')}">
                        ${QUICK_ACTION_ICON}
                    </button>
                    <button class="menu_button bookmarks-tags-btn" title="${t('btn_tagManagement')}"><i class="fa-solid fa-tags"></i></button>
                    <button class="menu_button bookmarks-search-btn" title="${t('btn_search')}"><i class="fa-solid fa-magnifying-glass"></i></button>
                    <button class="menu_button bookmarks-regex-btn" title="${t('btn_regex')}"><i class="fa-solid fa-code"></i></button>
                    <button class="menu_button bookmarks-settings-btn" title="${t('btn_settings')}"><i class="fa-solid fa-gear"></i></button>
                    <button class="menu_button bookmarks-cache-btn" title="${t('btn_cache')}">${CACHE_BOX_ICON}</button>
                </div>
            </div>

            <div class="bookmarks-quick-action" style="display: none;">
                <div class="quick-action-title">${QUICK_ACTION_ICON} ${t('panel_quickActionTitle')}</div>
                <div class="quick-action-row">
                    <label for="bookmark-quick-msgid">${t('panel_messageNumber')}</label>
                    <input type="number" id="bookmark-quick-msgid" placeholder="${t('panel_enterMessageNumber')}" min="0">
                    <div class="quick-action-buttons">
                        <button class="menu_button bookmark-quick-preview-btn" title="${t('btn_preview')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" width="1em" height="1em"><path fill="currentColor" d="M288 80c-65.2 0-118.8 29.6-159.9 67.7C89.6 183.5 63 226 49.4 256c13.6 30 40.2 72.5 78.6 108.3C169.2 402.4 222.8 432 288 432s118.8-29.6 159.9-67.7C486.4 328.5 513 286 526.6 256c-13.6-30-40.2-72.5-78.6-108.3C406.8 109.6 353.2 80 288 80zM95.4 112.6C142.5 68.8 207.2 32 288 32s145.5 36.8 192.6 80.6c46.8 43.5 78.1 95.4 93 131.1c3.3 7.9 3.3 16.7 0 24.6c-14.9 35.7-46.2 87.7-93 131.1C433.5 443.2 368.8 480 288 480s-145.5-36.8-192.6-80.6C48.6 356 17.3 304 2.5 268.3c-3.3-7.9-3.3-16.7 0-24.6C17.3 208 48.6 156 95.4 112.6zM288 336c44.2 0 80-35.8 80-80s-35.8-80-80-80c-.7 0-1.3 0-2 0c1.3 5.1 2 10.5 2 16c0 35.3-28.7 64-64 64c-5.5 0-10.9-.7-16-2c0 .7 0 1.3 0 2c0 44.2 35.8 80 80 80zm0-208a128 128 0 1 1 0 256 128 128 0 1 1 0-256z"/></svg>
                            <span>${t('btn_preview')}</span>
                        </button>
                        <button class="menu_button bookmark-quick-jump-btn" title="${t('btn_jump')}"><i class="fa-solid fa-arrow-right"></i> <span>${t('btn_jump')}</span></button>
                        <button class="menu_button bookmark-quick-bookmark-btn" title="${t('btn_bookmarkVerb')}"><span class="bookmark-quick-icon">${getBookmarkIconSvg(true)}</span> <span>${t('btn_bookmarkVerb')}</span></button>
                    </div>
                </div>
            </div>

            <div class="bookmarks-tags-panel" style="display: none;">
                <div class="tags-panel-row">
                    <div class="tags-panel-section tags-section-add">
                        <div class="tags-panel-title">${PLUS_ICON} ${t('panel_tagAdd')}</div>
                        <div class="tag-add-form">
                            <input type="text" class="tag-name-input" placeholder="${t('panel_tagEnterNew')}" maxlength="20">
                            <label class="color-picker-round">
                                <input type="color" class="tag-new-color" value="#ffe084" title="${t('panel_tagSelectColor')}">
                            </label>
                            <select class="tag-scope-select" title="${t('panel_tagScope')}">
                                <option value="global">${t('tag_scopeGlobal')}</option>
                                <option value="character">${t('tag_scopeCharacter')}</option>
                            </select>
                            <button class="menu_button tag-add-btn" title="${t('panel_tagAdd')}">
                                ${PLUS_ICON}
                            </button>
                        </div>
                    </div>
                    <div class="tags-panel-section tags-section-manage">
                        <div class="tags-panel-title"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em">${PEN_PATH}</svg> ${t('panel_tagManage')}</div>
                        <div class="tag-manage-form">
                            <div class="tag-manage-content-area">
                                <select class="tag-manage-select"></select>
                                <div class="tag-edit-area" style="display: none;">
                                    <input type="text" class="tag-edit-name-input" placeholder="${t('panel_tagEditName')}" maxlength="20">
                                    <label class="color-picker-round">
                                        <input type="color" class="tag-manage-color" value="#ffe084" title="${t('panel_tagChangeColor')}">
                                    </label>
                                    <select class="tag-manage-scope-select" title="${t('panel_tagChangeScope')}">
                                        <option value="global">${t('tag_scopeGlobal')}</option>
                                        <option value="character">${t('tag_scopeCharacter')}</option>
                                    </select>
                                </div>
                            </div>
                            <button class="menu_button tag-edit-btn" title="${t('panel_tagEdit')}">
                                <svg class="tag-edit-icon-pen" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em">${PEN_PATH}</svg>
                                <svg class="tag-edit-icon-check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em" style="display: none;"><path fill="currentColor" d="M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z"/></svg>
                            </button>
                            <button class="menu_button tag-delete-btn" title="${t('panel_tagDelete')}">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M135.2 17.7L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-7.2-14.3C307.4 6.8 296.3 0 284.2 0L163.8 0c-12.1 0-23.2 6.8-28.6 17.7zM416 128L32 128 53.2 467c1.6 25.3 22.6 45 47.9 45l245.8 0c25.3 0 46.3-19.7 47.9-45L416 128z"/></svg>
                            </button>
                        </div>
                    </div>
                </div>
                <div class="tags-scope-hint">${t('panel_tagScopeHint')}</div>
                <div class="tags-panel-section tags-section-filter">
                    <div class="tags-panel-title"><i class="fa-solid fa-filter"></i> ${t('panel_tagFilter')} <span class="filter-hint">${t('panel_tagFilterHint')}</span></div>
                    <div class="tag-filter-container"></div>
                </div>
            </div>

            <div class="bookmarks-search-panel" style="display: none;">
                <div class="search-panel-header">
                    <div class="search-panel-title"><i class="fa-solid fa-magnifying-glass"></i> ${t('panel_searchTitle')}</div>
                    <button class="bookmark-search-clear-btn" title="${t('btn_clearSearch')}">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" width="1em" height="1em"><path fill="currentColor" d="M342.6 150.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 210.7 86.6 105.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L146.7 256 41.4 361.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 301.3 297.4 406.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.3 256 342.6 150.6z"/></svg>
                    </button>
                </div>
                <input type="text" class="bookmark-search-input" placeholder="${t('placeholder_search')}" maxlength="100">
            </div>

            <div class="bookmarks-regex-panel" style="display: none;">
                <div class="regex-panel-header">
                    <div class="regex-panel-title"><i class="fa-solid fa-code"></i> ${t('panel_regexTitle')}</div>
                    <button class="menu_button bookmark-regex-add-btn" title="${t('panel_regexAdd')}"><i class="fa-solid fa-plus"></i> <span>${t('panel_regexAdd')}</span></button>
                </div>
                <div class="regex-panel-hint">${t('panel_regexHint')}</div>
                <div class="bookmark-regex-toggles">
                    <label class="bookmark-regex-toggle">
                        <input type="checkbox" data-setting="colorQuotes" ${settings.colorQuotes ? 'checked' : ''}>
                        <span>${t('panel_colorQuotes')}</span>
                    </label>
                    <label class="bookmark-regex-toggle">
                        <input type="checkbox" data-setting="bookmarkRegexRenderHtml" ${settings.bookmarkRegexRenderHtml ? 'checked' : ''}>
                        <span>${t('panel_regexRenderHtml')}</span>
                    </label>
                </div>
                <div class="bookmark-regex-rules"></div>
            </div>

            <div class="bookmarks-settings-panel" style="display: none;">
                <div class="settings-panel-title"><i class="fa-solid fa-gear"></i> ${t('panel_settingsTitle')}</div>
                <div class="settings-row">
                    <label><span>${t('panel_accentColor')}</span><label class="color-picker-round"><input type="color" id="bookmark-accent-color" value="${escapeHtml(settings.accentColor)}"></label></label>
                    <label><span>${t('panel_previewRange')}</span><input type="number" id="bookmark-preview-range" value="${escapeHtml(settings.previewRange)}" min="1" max="50"> ${t('panel_previewRangeAfter')}</label>
                    <label><span>${t('panel_lineClamp')}</span><input type="number" id="bookmark-preview-line-clamp" value="${escapeHtml(settings.previewLineClamp)}" min="1" max="100"> ${t('panel_lineClampUnit')}</label>
                    <label><span>${t('panel_bookmarkIcon')}</span><select id="bookmark-icon-type">${iconOptions}</select></label>
                </div>
                <div class="settings-row settings-row-second">
                    <label><span>${t('panel_sort')}</span></label>
                    <div class="bookmark-sort-buttons">
                        <button class="menu_button bookmark-sort-btn ${settings.sortOrder === 'messageAsc' ? 'active' : ''}" data-sort="messageAsc" title="${t('panel_sortMessageAsc')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" width="1em" height="1em"><path fill="currentColor" d="M151.6 42.4C145.5 35.8 137 32 128 32s-17.5 3.8-23.6 10.4l-88 96c-11.9 13-11.1 33.3 2 45.2s33.3 11.1 45.2-2L96 146.3V448c0 17.7 14.3 32 32 32s32-14.3 32-32V146.3l32.4 35.4c11.9 13 32.2 13.9 45.2 2s13.9-32.2 2-45.2l-88-96zM320 32c-17.7 0-32 14.3-32 32s14.3 32 32 32h32c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32h96c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32H480c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32H544c17.7 0 32-14.3 32-32s-14.3-32-32-32H320z"/></svg>
                        </button>
                        <button class="menu_button bookmark-sort-btn ${settings.sortOrder === 'messageDesc' ? 'active' : ''}" data-sort="messageDesc" title="${t('panel_sortMessageDesc')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" width="1em" height="1em"><path fill="currentColor" d="M151.6 469.6C145.5 476.2 137 480 128 480s-17.5-3.8-23.6-10.4l-88-96c-11.9-13-11.1-33.3 2-45.2s33.3-11.1 45.2 2L96 365.7V64c0-17.7 14.3-32 32-32s32 14.3 32 32V365.7l32.4-35.4c11.9-13 32.2-13.9 45.2-2s13.9 32.2 2 45.2l-88 96zM320 32c-17.7 0-32 14.3-32 32s14.3 32 32 32h32c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32h96c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32H480c17.7 0 32-14.3 32-32s-14.3-32-32-32H320zm0 128c-17.7 0-32 14.3-32 32s14.3 32 32 32H544c17.7 0 32-14.3 32-32s-14.3-32-32-32H320z"/></svg>
                        </button>
                        <button class="menu_button bookmark-sort-btn ${settings.sortOrder === 'bookmarkNew' ? 'active' : ''}" data-sort="bookmarkNew" title="${t('panel_sortBookmarkNew')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em"><path fill="currentColor" d="M256 0a256 256 0 1 1 0 512A256 256 0 1 1 256 0zM232 120V256c0 8 4 15.5 10.7 20l96 64c11 7.4 25.9 4.4 33.3-6.7s4.4-25.9-6.7-33.3L280 243.2V120c0-13.3-10.7-24-24-24s-24 10.7-24 24z"/></svg>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" width="0.6em" height="0.6em" style="margin-left:-2px"><path fill="currentColor" d="M169.4 470.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 370.8 224 64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 306.7L54.6 265.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z"/></svg>
                        </button>
                        <button class="menu_button bookmark-sort-btn ${settings.sortOrder === 'bookmarkOld' ? 'active' : ''}" data-sort="bookmarkOld" title="${t('panel_sortBookmarkOld')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1em" height="1em"><path fill="currentColor" d="M256 0a256 256 0 1 1 0 512A256 256 0 1 1 256 0zM232 120V256c0 8 4 15.5 10.7 20l96 64c11 7.4 25.9 4.4 33.3-6.7s4.4-25.9-6.7-33.3L280 243.2V120c0-13.3-10.7-24-24-24s-24 10.7-24 24z"/></svg>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" width="0.6em" height="0.6em" style="margin-left:-2px"><path fill="currentColor" d="M214.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 141.2V448c0 17.7 14.3 32 32 32s32-14.3 32-32V141.2l105.4 105.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-160-160z"/></svg>
                        </button>
                    </div>
                    <button class="menu_button bookmark-reset-defaults-btn" title="${t('panel_resetDefaults')}"><i class="fa-solid fa-rotate-left"></i> ${t('btn_reset')}</button>
                </div>
            </div>

            <div class="bookmarks-cache-panel" style="display: none;">
                <div class="cache-panel-header">
                    <div class="cache-panel-title">${CACHE_BOX_ICON} ${t('panel_cacheTitle')} <span class="cache-panel-hint">${t('panel_cacheHint')}</span></div>
                    <button class="menu_button cache-clear-all-btn" title="${t('btn_cacheClearAll')}">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" width="1em" height="1em"><path fill="currentColor" d="M135.2 17.7L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-7.2-14.3C307.4 6.8 296.3 0 284.2 0L163.8 0c-12.1 0-23.2 6.8-28.6 17.7zM416 128L32 128 53.2 467c1.6 25.3 22.6 45 47.9 45l245.8 0c25.3 0 46.3-19.7 47.9-45L416 128z"/></svg>
                        <span>${t('btn_cacheClearAll')}</span>
                    </button>
                </div>
                <div class="cache-entries-list"></div>
            </div>

            <div class="bookmarks-tabs-container">
                <div class="bookmarks-tabs">
                    <div class="bookmarks-tabs-scrollable">
                        ${tabsHtml}
                    </div>
                    <button class="bookmark-tab-add" title="${t('btn_addOtherChats')}"><i class="fa-solid fa-plus"></i></button>
                </div>
                <div class="bookmarks-tab-content">
                    <div class="bookmarks-content">
                        ${createTabBookmarksHtml(currentBookmarks, currentChatName)}
                    </div>
                </div>
            </div>
        </div>
    `;

    const popup = new Popup(panelContent, POPUP_TYPE.TEXT, '', { wide: true, large: true, okButton: t('btn_close') });
    popup.dlg.classList.add('bookmark-popup');
    const dlg = $(popup.dlg);

    const tabsScrollable = dlg.find('.bookmarks-tabs-scrollable')[0];
    if (tabsScrollable) {
        tabsScrollable.addEventListener('wheel', function(e) {
            if (e.deltaY !== 0) {
                e.preventDefault();
                this.scrollLeft += e.deltaY;
            }
        }, { passive: false });
    }

    const updateTagsPanel = () => {
        const tags = getCustomTags();
        const selectEl = dlg.find('.tag-manage-select');
        const currentSelectedId = selectEl.val();
        selectEl.html(getTagOptionsHtml());

        if (currentSelectedId && tags.some(tag => tag.id === currentSelectedId)) {
            selectEl.val(currentSelectedId);
        }

        const selectedTag = tags.find(tag => tag.id === selectEl.val());
        if (selectedTag) {
            dlg.find('.tag-manage-color').val(selectedTag.color);
            dlg.find('.tag-manage-scope-select').val(selectedTag.scope || 'global');
        }

        dlg.find('.tag-filter-container').html(getTagFilterHtml());
    };
    updateTagsPanel();

    const refreshTab = () => loadTabContent(dlg, currentChatName);

    // 標題列按鈕與面板：同一時間只展開一個
    const panels = [
        ['.bookmarks-quick-action-btn', '.bookmarks-quick-action'],
        ['.bookmarks-tags-btn', '.bookmarks-tags-panel'],
        ['.bookmarks-search-btn', '.bookmarks-search-panel'],
        ['.bookmarks-regex-btn', '.bookmarks-regex-panel'],
        ['.bookmarks-settings-btn', '.bookmarks-settings-panel'],
        ['.bookmarks-cache-btn', '.bookmarks-cache-panel'],
    ];
    for (const [buttonSelector, panelSelector] of panels) {
        dlg.find(buttonSelector).on('click', () => {
            const panel = dlg.find(panelSelector);
            const isOpening = !panel.is(':visible');

            for (const [otherButton, otherPanel] of panels) {
                dlg.find(otherButton).toggleClass('active', isOpening && otherButton === buttonSelector);
                if (otherPanel !== panelSelector) dlg.find(otherPanel).slideUp(200);
            }

            if (isOpening && panelSelector === '.bookmarks-cache-panel') renderCacheEntries();
            panel.slideToggle(200);
            if (isOpening && panelSelector === '.bookmarks-search-panel') {
                setTimeout(() => dlg.find('.bookmark-search-input').trigger('focus'), 250);
            }
        });
    }

    const renderBookmarkRegexRules = () => {
        const rules = getRegexRules();
        const rulesHtml = rules.length > 0
            ? rules.map((rule, index) => {
                const label = escapeHtml(rule.name?.trim() || rule.pattern || '');
                return `
                    <div class="bookmark-regex-rule" data-rule-index="${index}">
                        <button class="bookmark-regex-chip" title="${label}">
                            <i class="fa-solid fa-code"></i><span>${label}</span>
                        </button>
                        <button class="menu_button bookmark-regex-delete-btn" title="${t('btn_removeRegex')}"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                `;
            }).join('')
            : `<div class="bookmark-regex-empty">${t('empty_noRegexRules')}</div>`;
        dlg.find('.bookmark-regex-rules').html(rulesHtml);
    };

    const saveBookmarkRegexRules = async (rules) => {
        setSetting('bookmarkRegexRules', rules);
        renderBookmarkRegexRules();
        await refreshTab();
    };

    const openBookmarkRegexRuleEditor = async (ruleIndex = null) => {
        const rules = getRegexRules();
        const existingRule = ruleIndex === null ? { name: '', pattern: '', replacement: '' } : rules[ruleIndex];
        if (!existingRule) return;

        const editorHtml = `
            <div class="bookmark-regex-editor">
                <label>
                    <span>${t('panel_regexName')}</span>
                    <input type="text" class="bookmark-regex-editor-name" value="${escapeHtml(existingRule.name || '')}" placeholder="${t('placeholder_regexName')}" maxlength="50">
                </label>
                <label>
                    <span>${t('panel_regexPattern')}</span>
                    <textarea class="bookmark-regex-editor-pattern" rows="3" placeholder="${t('placeholder_regexPattern')}">${escapeHtml(existingRule.pattern || '')}</textarea>
                </label>
                <label>
                    <span>${t('panel_regexReplacement')}</span>
                    <textarea class="bookmark-regex-editor-replacement" rows="5" placeholder="${t('placeholder_regexReplacement')}">${escapeHtml(existingRule.replacement ?? '')}</textarea>
                </label>
            </div>
        `;
        const editorPopup = new Popup(editorHtml, POPUP_TYPE.CONFIRM, '', { okButton: t('btn_save'), cancelButton: t('btn_close') });
        const confirmed = await editorPopup.show();
        if (!confirmed) return;

        const editorDlg = $(editorPopup.dlg);
        const name = String(editorDlg.find('.bookmark-regex-editor-name').val() || '').trim();
        const pattern = String(editorDlg.find('.bookmark-regex-editor-pattern').val() || '').trim();
        const replacement = String(editorDlg.find('.bookmark-regex-editor-replacement').val() || '');

        if (!pattern) {
            toastr.warning(t('toast_regexPatternRequired'), t('toast_bookmark'));
            return;
        }

        if (!regexFromString(pattern)) {
            toastr.error(t('toast_regexInvalid', pattern), t('toast_bookmark'));
            return;
        }

        const rule = { name, pattern, replacement };
        if (ruleIndex === null) {
            rules.push(rule);
        } else {
            rules[ruleIndex] = rule;
        }
        await saveBookmarkRegexRules(rules);
    };

    renderBookmarkRegexRules();

    dlg.find('.bookmark-regex-add-btn').on('click', async () => {
        await openBookmarkRegexRuleEditor();
    });

    dlg.on('click', '.bookmark-regex-chip', async function() {
        await openBookmarkRegexRuleEditor(Number($(this).closest('.bookmark-regex-rule').data('rule-index')));
    });

    dlg.on('click', '.bookmark-regex-delete-btn', async function() {
        const ruleIndex = Number($(this).closest('.bookmark-regex-rule').data('rule-index'));
        const rules = getRegexRules();
        rules.splice(ruleIndex, 1);
        await saveBookmarkRegexRules(rules);
    });

    dlg.find('.bookmark-regex-toggle input').on('change', async function() {
        setSetting($(this).data('setting'), $(this).prop('checked'));
        await refreshTab();
    });

    // 暫存箱面板
    const renderCacheEntries = () => {
        const cache = getBookmarkCache();
        const container = dlg.find('.cache-entries-list');

        if (cache.length === 0) {
            container.html(`<div class="cache-empty">${t('cache_empty')}</div>`);
            return;
        }

        const entriesHtml = cache.map(entry => {
            const date = new Date(entry.timestamp);
            const pad = value => String(value).padStart(2, '0');
            const dateStr = `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
            const reasonLabel = t(CACHE_REASON_KEYS[entry.reason] || 'cache_reasonMismatch');

            return `
                <div class="cache-entry" data-cacheid="${escapeHtml(entry.id)}">
                    <div class="cache-entry-info">
                        <span class="cache-entry-character">${CHARACTER_ICON} ${escapeHtml(entry.characterName || '?')}</span>
                        <span class="cache-entry-count">${getBookmarkIconSvg(true)} ${entry.bookmarks.length}</span>
                        <span class="cache-entry-origin" title="${t('cache_originChat')}: ${escapeHtml(entry.originChatFileName)}">
                            <i class="fa-regular fa-comment"></i> ${escapeHtml(entry.originChatFileName)}
                        </span>
                        <span class="cache-entry-reason">${reasonLabel}</span>
                        <span class="cache-entry-time"><i class="fa-regular fa-clock"></i> ${dateStr}</span>
                    </div>
                    <div class="cache-entry-actions">
                        <button class="menu_button cache-restore-btn" title="${t('btn_cacheRestore')}">
                            <i class="fa-solid fa-rotate-left"></i>
                        </button>
                        <button class="menu_button cache-delete-btn" title="${t('btn_cacheDelete')}">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        container.html(entriesHtml);
    };

    // 暫存箱 - 清除所有
    dlg.find('.cache-clear-all-btn').on('click', async () => {
        const confirmed = await Popup.show.confirm(t('cache_confirmClearTitle'), t('cache_confirmClearMessage'));
        if (!confirmed) return;
        setSetting('bookmarkCache', []);
        renderCacheEntries();
        toastr.info(t('toast_cacheClearedAll'), t('toast_bookmarkCache'));
    });

    // 暫存箱 - 回溯單筆
    dlg.on('click', '.cache-restore-btn', async function(e) {
        e.stopPropagation();
        const cacheId = $(this).closest('.cache-entry').data('cacheid');
        const cache = getBookmarkCache();
        const entry = cache.find(e => e.id === cacheId);
        if (!entry) return;

        // 檢查角色是否匹配
        const currentKey = getCurrentCharacterKey();
        if (currentKey !== entry.characterKey) {
            toastr.warning(t('toast_cacheWrongCharacter', entry.characterName), t('toast_bookmarkCache'));
            return;
        }

        // 取得可用聊天列表
        const chatNames = (await getChatList()).map(c => c.file_name);

        if (chatNames.length === 0) {
            toastr.error(t('toast_cacheNoChats'), t('toast_bookmarkCache'));
            return;
        }

        const options = chatNames.map(name =>
            `<option value="${escapeHtml(name)}" ${isSameChatFileName(name, entry.originChatFileName) ? 'selected' : ''}>${escapeHtml(name)}</option>`
        ).join('');

        const restoreHtml = `
            <div class="bookmark-restore">
                <div class="bookmark-restore-prompt">
                    ${t('cache_restorePrompt', entry.bookmarks.length, escapeHtml(entry.originChatFileName))}
                </div>
                <label class="bookmark-restore-label" for="cache-restore-target">${t('cache_selectTarget')}</label>
                <select id="cache-restore-target" class="bookmark-restore-select">
                    ${options}
                </select>
            </div>
        `;

        const restorePopup = new Popup(restoreHtml, POPUP_TYPE.CONFIRM, '', { okButton: t('btn_cacheRestore'), cancelButton: t('btn_close') });
        const result = await restorePopup.show();

        if (!result) return;

        const targetChat = $(restorePopup.dlg).find('#cache-restore-target').val();
        if (!targetChat) return;

        if (!chatNames.some(name => isSameChatFileName(name, targetChat))) {
            toastr.error(t('toast_cacheChatNotFound'), t('toast_bookmarkCache'));
            return;
        }

        const success = await restoreBookmarksFromCache(cacheId, targetChat);
        if (success) {
            renderCacheEntries();
            await refreshTab();
        }
    });

    // 暫存箱 - 刪除單筆
    dlg.on('click', '.cache-delete-btn', async function(e) {
        e.stopPropagation();
        const cacheId = $(this).closest('.cache-entry').data('cacheid');
        removeFromBookmarkCache(cacheId);
        renderCacheEntries();
        toastr.info(t('toast_cacheDeleted'), t('toast_bookmarkCache'));
    });

    dlg.find('.tag-add-btn').on('click', async function() {
        const nameInput = dlg.find('.tag-name-input');
        const colorInput = dlg.find('.tag-new-color');
        const scopeSelect = dlg.find('.tag-scope-select');
        const name = nameInput.val().trim();
        const scope = scopeSelect.val() || 'global';

        if (!name) {
            toastr.warning(t('toast_tagEnterName'), t('toast_tag'));
            return;
        }

        addCustomTag(name, colorInput.val(), scope);
        nameInput.val('');
        updateTagsPanel();
        await refreshTab();

        toastr.success(t('toast_tagAdded', name), t('toast_tag'));
    });

    dlg.on('change', '.tag-manage-scope-select', async function() {
        const tagId = dlg.find('.tag-manage-select').val();
        if (!tagId) return;

        updateTag(tagId, { scope: $(this).val() });
        updateTagsPanel();
        await refreshTab();
    });

    let searchTimeout = null;
    dlg.find('.bookmark-search-input').on('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(refreshTab, 300);
    });

    dlg.find('.bookmark-search-clear-btn').on('click', async function() {
        dlg.find('.bookmark-search-input').val('');
        await refreshTab();
    });

    dlg.find('.tag-delete-btn').on('click', async function(e) {
        e.stopPropagation();
        const tagId = dlg.find('.tag-manage-select').val();

        if (!tagId) {
            toastr.warning(t('toast_tagSelectFirst'), t('toast_tag'));
            return;
        }

        const tag = getCustomTags().find(tg => tg.id === tagId);
        if (!tag) return;

        const confirmed = await Popup.show.confirm(t('panel_confirmDeleteTagTitle'), t('panel_confirmDeleteTagMessage', escapeHtml(tag.name)));
        if (!confirmed) return;

        await deleteCustomTag(tagId);
        updateTagsPanel();

        // 退出編輯模式（如果在編輯中）
        exitTagEditMode();
        await refreshTab();

        toastr.info(t('toast_tagDeleted', tag.name), t('toast_tag'));
    });

    // 標籤編輯功能
    let isTagEditMode = false;

    const setTagEditMode = (editing) => {
        isTagEditMode = editing;
        const editBtn = dlg.find('.tag-edit-btn');
        editBtn.toggleClass('editing', editing);
        editBtn.find('.tag-edit-icon-pen').toggle(!editing);
        editBtn.find('.tag-edit-icon-check').toggle(editing);
        dlg.find('.tag-manage-select').toggle(!editing);
        dlg.find('.tag-edit-area').css('display', editing ? 'flex' : 'none');
    };

    const exitTagEditMode = () => setTagEditMode(false);

    const enterTagEditMode = () => {
        const tagId = dlg.find('.tag-manage-select').val();

        if (!tagId) {
            toastr.warning(t('toast_tagSelectFirst'), t('toast_tag'));
            return;
        }

        const tag = getCustomTags().find(tg => tg.id === tagId);
        if (!tag) return;

        const nameInput = dlg.find('.tag-edit-name-input').val(tag.name);
        dlg.find('.tag-manage-color').val(tag.color);
        dlg.find('.tag-manage-scope-select').val(tag.scope || 'global');
        setTagEditMode(true);

        setTimeout(() => nameInput.trigger('focus').trigger('select'), 100);
    };

    const saveTagEdit = async () => {
        const tag = updateTag(dlg.find('.tag-manage-select').val(), {
            name: dlg.find('.tag-edit-name-input').val().trim(),
            color: dlg.find('.tag-manage-color').val(),
            scope: dlg.find('.tag-manage-scope-select').val(),
        });
        if (!tag) return;

        exitTagEditMode();
        updateTagsPanel();
        await refreshTab();

        toastr.success(t('toast_tagUpdated', tag.name), t('toast_tag'));
    };

    dlg.find('.tag-edit-btn').on('click', async function(e) {
        e.stopPropagation();

        if (isTagEditMode) {
            // 儲存變更並退出編輯模式
            await saveTagEdit();
        } else {
            // 進入編輯模式
            enterTagEditMode();
        }
    });

    // 當選擇的標籤改變時，如果在編輯模式，更新輸入框的值
    dlg.on('change', '.tag-manage-select', function() {
        const tagId = $(this).val();
        const tags = getCustomTags();
        const tag = tags.find(t => t.id === tagId);
        if (tag) {
            dlg.find('.tag-manage-color').val(tag.color);
            dlg.find('.tag-manage-scope-select').val(tag.scope || 'global');

            // 如果在編輯模式，更新名稱輸入框
            if (isTagEditMode) {
                dlg.find('.tag-edit-name-input').val(tag.name);
            }
        }
    });

    // 編輯模式下按 Enter 儲存
    dlg.on('keydown', '.tag-edit-name-input', async function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            await saveTagEdit();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            exitTagEditMode();
        }
    });

    dlg.on('change', '.tag-manage-color', async function() {
        const tagId = dlg.find('.tag-manage-select').val();
        // 編輯模式下，顏色會在點擊勾勾時一併儲存
        if (!tagId || isTagEditMode) return;

        updateTag(tagId, { color: $(this).val() });
        updateTagsPanel();
        await refreshTab();
    });

    dlg.on('click', '.tag-filter-item', async function() {
        const tagId = String($(this).data('tagid'));
        const filters = getSetting('activeTagFilters') || [];
        let nextFilters = [];
        if (tagId) {
            nextFilters = filters.includes(tagId) ? filters.filter(id => id !== tagId) : [...filters, tagId];
        }

        setSetting('activeTagFilters', nextFilters);
        updateTagsPanel();
        await refreshTab();
    });

    dlg.find('#bookmark-accent-color').on('change input', function() {
        setSetting('accentColor', $(this).val());
        applyCssVariables();
    });

    dlg.find('#bookmark-preview-range').on('change input', function() {
        setSetting('previewRange', Math.max(1, Math.min(50, parseInt($(this).val()) || 10)));
    });

    dlg.find('#bookmark-preview-line-clamp').on('change input', function() {
        setSetting('previewLineClamp', Math.max(1, Math.min(100, parseInt($(this).val()) || 15)));
        applyCssVariables();
    });

    dlg.find('#bookmark-icon-type').on('change', function() {
        setSetting('bookmarkIcon', $(this).val());
        refreshBookmarkIcons(dlg);
    });

    const syncSettingControls = () => {
        dlg.find('#bookmark-accent-color').val(getSetting('accentColor'));
        dlg.find('#bookmark-preview-range').val(getSetting('previewRange'));
        dlg.find('#bookmark-preview-line-clamp').val(getSetting('previewLineClamp'));
        dlg.find('#bookmark-icon-type').val(getSetting('bookmarkIcon'));
        dlg.find('.bookmark-sort-btn').removeClass('active')
            .filter(`[data-sort="${getSetting('sortOrder')}"]`).addClass('active');
        dlg.find('.bookmark-regex-toggle input').each(function() {
            $(this).prop('checked', getSetting($(this).data('setting')));
        });
    };

    dlg.find('.bookmark-reset-defaults-btn').on('click', async function() {
        const confirmed = await Popup.show.confirm(t('panel_confirmResetTitle'), t('panel_confirmResetMessage'));
        if (!confirmed) return;

        const current = extension_settings[extensionName];
        const userData = Object.fromEntries(USER_DATA_KEYS.map(key => [key, current[key]]));
        Object.assign(current, structuredClone(defaultSettings), userData);
        saveSettingsDebounced();
        applyCssVariables();
        syncSettingControls();
        updateTagsPanel();
        refreshBookmarkIcons(dlg);
        await refreshTab();

        toastr.success(t('toast_settingsReset'), t('toast_bookmark'));
    });

    dlg.find('.bookmark-sort-btn').on('click', async function() {
        setSetting('sortOrder', $(this).data('sort'));
        syncSettingControls();
        await refreshTab();
    });

    const getQuickMessageId = () => {
        const msgId = parseInt(dlg.find('#bookmark-quick-msgid').val());
        if (isNaN(msgId) || msgId < 0) {
            toastr.warning(t('toast_enterValidNumber'), t('toast_bookmark'));
            return null;
        }
        return msgId;
    };
    const getActiveChat = () => dlg.find('.bookmark-tab.active').data('chat');

    dlg.find('.bookmark-quick-preview-btn').on('click', async function() {
        const msgId = getQuickMessageId();
        if (msgId !== null) await showQuickPreview(msgId, getActiveChat());
    });

    dlg.find('.bookmark-quick-jump-btn').on('click', async function() {
        const msgId = getQuickMessageId();
        if (msgId === null) return;
        const chatFileName = getActiveChat();
        popup.complete(0);
        await loadChatAndJump(chatFileName, msgId);
    });

    dlg.find('.bookmark-quick-bookmark-btn').on('click', async function() {
        const msgId = getQuickMessageId();
        if (msgId === null) return;

        const chatFileName = getActiveChat();
        if (isSameChatFileName(chatFileName, currentChatName)) {
            if (msgId >= chat.length) { toastr.warning(t('toast_messageOutOfRange'), t('toast_bookmark')); return; }
            await addBookmark(msgId);
        } else {
            await addBookmarkToExternalChat(chatFileName, msgId);
        }
        await refreshTab();
    });

    dlg.find('.bookmarks-tabs').on('click', '.bookmark-tab', async function(e) {
        if ($(e.target).closest('.tab-close').length) return;
        dlg.find('.bookmark-tab').removeClass('active');
        $(this).addClass('active');
        await refreshTab();
    });

    dlg.find('.bookmarks-tabs').on('click', '.tab-close', async function(e) {
        e.stopPropagation();
        const tab = $(this).closest('.bookmark-tab');
        const chatFileName = normalizeChatFileName(String(tab.data('chat')));
        setSelectedChatsForCurrentCharacter(getSelectedChatsForCurrentCharacter().filter(name => name !== chatFileName));

        const wasActive = tab.hasClass('active');
        tab.remove();
        if (wasActive) {
            dlg.find('.bookmark-tab').first().addClass('active');
            await refreshTab();
        }
    });

    dlg.find('.bookmark-tab-add').on('click', () => showAddChatTabPopup(dlg, currentChatName));

    bindBookmarkItemEvents(dlg, currentChatName, popup);
    await popup.show();
}

// ========== 擴展選單 ==========

function addExtensionMenuButton() {
    if ($('#chat-bookmarks-menu-btn').length > 0) return;

    $('#extensionsMenu').append(`
        <div id="chat-bookmarks-menu-btn" class="list-group-item flex-container flexGap5">
            <span class="extensionsMenuExtensionButton bookmark-menu-icon">${getBookmarkIconSvg(true)}</span>
            <span data-i18n="Bookmarks">${t('extensionName')}</span>
        </div>
    `);

    $('#chat-bookmarks-menu-btn').on('click', function(e) {
        e.stopPropagation();
        $('#extensionsMenu').fadeOut(200);
        showBookmarksPanel();
    });
}

// ========== 事件處理 ==========

async function onChatChanged() {
    const chatFileName = getCurrentChatFileName();
    const characterKey = getCurrentCharacterKey();
    const previous = previousChatState;
    let renamedFrom = '';

    // 同一角色下，前一個聊天的檔案不見了：改名或刪除
    if (previous.chatFileName && previous.bookmarks.length > 0 && previous.characterKey === characterKey
        && !isSameChatFileName(previous.chatFileName, chatFileName)
        && !await chatFileExists(previous.chatFileName)) {
        // 改名後 integrity 不變。舊版分支可能與父聊天相同，需排除「父聊天被刪除」
        const isRename = previous.integrity && previous.integrity === chat_metadata.integrity
            && !isSameChatFileName(chat_metadata.main_chat, previous.chatFileName);
        if (isRename) {
            renamedFrom = previous.chatFileName;
        } else {
            cacheRemovedBookmarks(previous.bookmarks, 'chat_deleted', previous.chatFileName);
        }
        removeBookmarkSnapshot(characterKey, previous.chatFileName);
    }

    // 書籤資料遺失：以快照復原到暫存箱
    const snapshot = getBookmarkSnapshot(characterKey, chatFileName);
    if (snapshot?.bookmarks.length > 0 && !chat_metadata?.chat_bookmarks?.length) {
        const bookmarks = snapshot.bookmarks.map(b => ({ ...b, text: getBookmarkText(chat[b.messageId]) }));
        cacheRemovedBookmarks(bookmarks, 'data_lost', chatFileName);
    }

    await reclaimRenamedBookmarks(renamedFrom);
    rememberCurrentChat();
    addBookmarkButtonsToAllMessages();
    updateAllBookmarkIcons();
    // 不等待回答，避免彈窗卡住 SillyTavern 的聊天載入流程
    promptBranchInheritance();
}

/**
 * 新訊息一律是 #chat 的直接子元素；不監看子樹，避免串流時每個字元都觸發
 */
function setupChatObserver() {
    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node instanceof Element && node.classList.contains('mes')) {
                    addBookmarkButtonToMessage(node);
                }
            }
        }
    });

    observer.observe(document.getElementById('chat'), { childList: true });
}

// ========== 斜線指令 ==========

/**
 * 註冊單一斜線指令
 * @param {string} name 指令名稱
 * @param {string[]} aliases 別名
 * @param {string} key 語系鍵 slash_<key>Desc / Help / UsageHint
 * @param {Function} callback needsId 時接收訊息編號
 * @param {boolean} [needsId] 是否需要訊息編號參數
 */
function addSlashCommand(name, aliases, key, callback, needsId = false) {
    const callbackWithId = async (args, value) => {
        const id = parseInt(value);
        if (isNaN(id) || id < 0) {
            toastr.warning(t('toast_provideValidNumber'), t('toast_bookmark'));
            return '';
        }
        return callback(id);
    };

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name,
        aliases,
        callback: needsId ? callbackWithId : callback,
        returns: t(`slash_${key}Desc`),
        unnamedArgumentList: needsId ? [
            SlashCommandArgument.fromProps({
                description: t('slash_addArgDesc'),
                typeList: [ARGUMENT_TYPE.NUMBER],
                isRequired: true,
            }),
        ] : [],
        helpString: `
            <div>
                ${t(`slash_${key}Help`)}
            </div>
            <div>
                <strong>${t('slash_panelUsage')}</strong>
                <pre><code class="language-stscript">/${name}${needsId ? ' 5' : ''}</code></pre>
                ${needsId ? t(`slash_${key}UsageHint`) : ''}
            </div>
        `,
    }));
}

/**
 * 註冊書籤擴充的斜線指令
 */
function registerSlashCommands() {
    addSlashCommand('bookmark-panel', ['bookmarks', 'bm-panel'], 'panel', async () => {
        await showBookmarksPanel();
        return t('toast_slashPanelOpened');
    });

    addSlashCommand('bookmark', ['bm'], 'bookmark', async () => {
        if (chat.length === 0) {
            toastr.warning(t('toast_currentNoMessages'), t('toast_bookmark'));
            return '';
        }
        const lastMessageId = chat.length - 1;
        return await addBookmark(lastMessageId) ? t('toast_slashBookmarkAdded', lastMessageId) : '';
    });

    addSlashCommand('bookmark-add', ['bm-add'], 'add', async (id) =>
        await addBookmark(id) ? t('toast_slashBookmarkAdded', id) : '', true);

    addSlashCommand('bookmark-remove', ['bm-remove', 'bm-del'], 'remove', async (id) => {
        await removeBookmark(id);
        return t('toast_slashBookmarkRemoved', id);
    }, true);

    addSlashCommand('bookmark-preview', ['bm-preview'], 'preview', async (id) => {
        await showQuickPreview(id, getCurrentChatFileName());
        return t('toast_slashPreviewing', id);
    }, true);

    addSlashCommand('bookmark-goto', ['bm-goto', 'bm-jump'], 'goto', async (id) => {
        await loadChatAndJump(getCurrentChatFileName(), id);
        return t('toast_slashJumped', id);
    }, true);
}

// ========== 初始化 ==========

function loadSettings() {
    const settings = extension_settings[extensionName] ??= {};
    for (const [key, value] of Object.entries(defaultSettings)) {
        if (settings[key] === undefined) settings[key] = structuredClone(value);
    }
    // 舊版快照存有完整內文；復原時改由原訊息重建
    for (const snapshot of Object.values(settings.bookmarkSnapshots)) {
        snapshot.bookmarks?.forEach(bookmark => delete bookmark.text);
    }
    applyCssVariables();
}

jQuery(async () => {
    await loadLocale(extensionFolderPath);

    loadSettings();
    addExtensionMenuButton();
    addBookmarkButtonsToAllMessages();
    setupChatObserver();
    registerSlashCommands();

    $(document).on('click', '.chat-bookmark-star', async function(e) {
        e.stopPropagation();
        const mesId = parseInt($(this).closest('.mes').attr('mesid'));
        if (!isNaN(mesId)) await toggleBookmark(mesId);
    });

    eventSource.on(event_types.CHAT_CHANGED, onChatChanged);
    // 刪除事件不提供被刪除的訊息 ID，無法安全推斷要移除哪個書籤，只同步圖示
    eventSource.on(event_types.MESSAGE_DELETED, () => updateAllBookmarkIcons());
});
