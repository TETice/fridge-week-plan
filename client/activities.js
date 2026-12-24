// 九款冰箱贴的活动标识、颜色与原创物件轮廓，服务端复用标识做入参校验。
export const ACTIVITIES = [
  { id: 'movie', label: '看电影', c1: '#f2c08a', c2: '#af624a', icon: `
    <path fill="url(#resin)" d="M7 23 51 12l6 8c-6 2-3 9 2 9l1 11-46 11-6-8c5-3 3-9-2-9z"/>
    <path d="m17 26 30-8 6 19-31 8z" fill="#fbe3af" stroke="#a8543a"/><path d="m43 16 6 25" stroke="#924d3a" stroke-dasharray="2 3"/>
    <path d="m29 25 11 4-8 7z" fill="#a94f42"/><path d="m23 39 22-6" stroke="#d19464"/>` },
  { id: 'fitness', label: '健身', c1: '#d99774', c2: '#8c4b43', icon: `
    <path d="M12 18h40" stroke="#5c6961" stroke-width="4"/><path d="M9 12v12m6-10v8m34-8v8m6-10v12" stroke="#393f39" stroke-width="6" stroke-linecap="round"/>
    <path d="m17 19 3 14 12 1 12-1 3-14" stroke="#e2ab77" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="m28 43-5 10-6 2m19-12 5 10 6 2" fill="none" stroke="#535c55" stroke-width="6" stroke-linecap="round"/>
    <path fill="url(#resin)" d="M22 32q10-6 20 0l-3 13H25z"/><circle cx="32" cy="24" r="7" fill="#f0bd8e"/><path d="M25 23q0-9 9-7 5 1 5 7l-5-3z" fill="#5c4538"/>` },
  { id: 'trip', label: '出去玩', c1: '#b3aa74', c2: '#656750', icon: `
    <path d="M26 17v-4a6 6 0 0 1 12 0v4M16 49q-8-9-3-24m35 24q8-9 3-24" stroke="#544c37" stroke-width="4" fill="none"/>
    <path fill="url(#resin)" d="M16 28q0-15 16-15t16 15v22q0 5-6 6H22q-6 0-6-5z"/>
    <path d="M18 28q11 8 27 0" fill="none" stroke="#f0dba6"/><path d="M22 40q0-4 4-4h12q5 0 5 4v11H22z" fill="#b88053" stroke="#694d3b"/>
    <path d="M26 30v15m12-15v15" stroke="#765237" stroke-width="3"/><rect x="30" y="19" width="8" height="5" rx="1" fill="#e0c390"/>` },
  { id: 'food', label: '吃饭', c1: '#dc9480', c2: '#974a44', icon: `
    <path d="m29 25 25-17m-22 18 26-14" stroke="#9f5d37" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M7 31h50c-1 14-11 22-25 22S9 46 7 31z" fill="url(#resin)"/><path d="M24 53h17" stroke="#783d38" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="32" cy="31" rx="25" ry="8" fill="#f2d193" stroke="#723c35"/>
    <path d="M12 31q4-6 9-1t9 0 9 0 9 0 5 0" fill="none" stroke="#c27c48" stroke-width="1.8"/>
    <path d="M23 23c-5-5 5-8 0-14m10 14c-4-6 5-9 1-15" fill="none" stroke="#faead5" stroke-width="2.4" stroke-linecap="round"/>` },
  { id: 'reading', label: '读书', c1: '#9eb0aa', c2: '#53736e', icon: `
    <path d="M4 20q15-6 28 1 12-8 28-1v29q-16-2-28 6-13-7-28-5z" fill="url(#resin)"/>
    <path d="M8 15q13-4 24 3 10-8 24-4v31q-13-3-24 5-10-6-24-4z" fill="#f5e3b9" stroke="#b49872"/>
    <path d="M32 18v31m-19-26q8-1 14 3m-14 3q8-1 14 3m-14 3q8-1 14 3m10-11q8-5 14-4m-14 10q8-5 14-4m-14 10q8-5 14-4" fill="none" stroke="#ac906f" stroke-width="1.3"/>
    <path d="M33 21v26l3 5 3-3-4-4V20" fill="#b65d51"/>` },
  { id: 'game', label: '打游戏', c1: '#a4a5bb', c2: '#67667c', icon: `
    <path d="M14 22h36q8 0 11 15l1 7q-1 8-9 5l-10-7H21l-10 7q-9 3-9-5l1-7q3-15 11-15z" fill="url(#resin)"/>
    <path d="M15 29v11m-6-6h12" stroke="#413e4a" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="49" cy="29" r="3" fill="#e4bd69"/><circle cx="55" cy="35" r="3" fill="#d47970"/><circle cx="43" cy="35" r="3" fill="#8dab8b"/><circle cx="49" cy="41" r="3" fill="#86b7bb"/>
    <path d="M27 31h4m3 0h4M11 25q3-1 9-1m23 0h7" stroke="#e0dbe4" stroke-width="1.4" stroke-linecap="round"/>` },
  { id: 'friends', label: '见朋友', c1: '#d6a490', c2: '#98675b', icon: `
    <path d="M8 52q1-19 14-20 10-1 15 13l-4 7z" fill="#7b937d"/><path d="M30 52q4-18 16-18t13 18z" fill="url(#resin)"/>
    <path d="M20 37q8 9 18 7" stroke="#c89571" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="22" cy="24" r="9" fill="#dca879"/><path d="M13 25q-4-9 3-13 10-5 16 7l-7 1-5-3-3 8z" fill="#654b3c"/>
    <circle cx="45" cy="25" r="9" fill="#ecc299"/><path d="M38 27q-7-6-2-13 5-5 12-3 10 3 8 16l-5-1-3-8-5 5z" fill="#82604a"/>
    <path d="M19 26h.6m7 0h.6m15 1h.6m6 0h.6" stroke="#573a31" stroke-width="1.5" stroke-linecap="round"/>` },
  { id: 'tidy', label: '整理房间', c1: '#e7c598', c2: '#ad8462', icon: `
    <path d="M10 29 30 13l18 16v24H10z" fill="url(#resin)"/><path d="M6 31 29 10l22 20" fill="none" stroke="#a96850" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17 32h10v9H17z" fill="#b1c4ad" stroke="#725b4b"/><path d="M31 38h11v15H31z" fill="#8a674d"/>
    <path d="m57 21-9 26" stroke="#765332" stroke-width="3.3" stroke-linecap="round"/>
    <path d="m44 40 9 3 2 13-17-4z" fill="#d9ab72" stroke="#8f673d"/><path d="m44 45-3 7m7-5-2 6m6-5-1 6" stroke="#ad7947"/>` },
  { id: 'wave', label: '去浪', c1: '#9acac7', c2: '#577e81', icon: `
    <circle cx="45" cy="21" r="12" fill="#e9ac59" stroke="#b7824a"/><path d="M36 16q5-7 12-6" fill="none" stroke="#f8d294" stroke-width="2"/>
    <path d="M3 43q9 0 14-12 6-16 21-10 7 2 10 10-11-6-13 4 4 11 26 4l-4 11H6z" fill="url(#resin)"/>
    <path d="M7 43q10 0 15-12 5-10 16-9 5 1 8 6-10-3-16 7 1 11 26 8" fill="none" stroke="#e4eee0" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M13 47q7 1 12-5m14 4q9 4 16 0" fill="none" stroke="#649694" stroke-width="2"/>` },
];
