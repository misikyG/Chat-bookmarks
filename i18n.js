/**
 * Chat Bookmarks - I18N Module
 * 國際化模組，支援多語言
 */

const DEFAULT_LANGUAGE = 'en';

let localeData = {};

/**
 * 依序以 SillyTavern 的語言設定、瀏覽器語言判斷要載入的語系
 * @returns {string} 語言代碼
 */
function detectLanguage() {
    for (const source of [localStorage.getItem('language'), navigator.language]) {
        const lang = String(source || '').toLowerCase();
        if (lang.startsWith('zh')) return 'zh-tw';
        if (lang.startsWith('ja')) return 'ja';
        if (lang === DEFAULT_LANGUAGE) return DEFAULT_LANGUAGE;
    }
    return DEFAULT_LANGUAGE;
}

/**
 * 載入語言檔案，失敗時改用英文
 * @param {string} extensionPath - 擴充功能路徑
 */
export async function loadLocale(extensionPath) {
    for (const locale of new Set([detectLanguage(), DEFAULT_LANGUAGE])) {
        try {
            const response = await fetch(`${extensionPath}/locales/${locale}.json`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            localeData = await response.json();
            return;
        } catch (error) {
            console.warn(`Chat Bookmarks: Failed to load locale "${locale}"`, error);
        }
    }
}

/**
 * 翻譯文字
 * @param {string} key - 翻譯鍵值
 * @param {...any} args - 替換參數 (用於 {0}, {1} 等佔位符)
 * @returns {string} 翻譯後的文字
 */
export function t(key, ...args) {
    return args.reduce((text, arg, index) => text.replaceAll(`{${index}}`, () => arg), localeData[key] || key);
}
