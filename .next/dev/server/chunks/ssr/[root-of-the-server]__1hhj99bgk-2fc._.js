module.exports=[(()=>{"use strict";return["[project]/src/components/ErrorBoundary.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "ErrorBoundary",
    ()=>ErrorBoundary
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
'use client';
;
;
class ErrorBoundary extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"].Component {
    constructor(props){
        super(props);
        this.state = {
            hasError: false,
            message: ''
        };
    }
    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            message: error?.message || 'خطای غیرمنتظره‌ای رخ داد.'
        };
    }
    componentDidCatch(error, info) {
        console.error('App ErrorBoundary:', error, info);
    }
    render() {
        if (this.state.hasError) {
            return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                dir: "rtl",
                className: "min-h-dvh flex items-center justify-center bg-[#f4f5fa] dark:bg-[#0c1021] text-slate-900 dark:text-slate-100 p-4 sm:p-6",
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "max-w-md w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-7 text-center space-y-4",
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                            className: "text-[20px] font-extrabold",
                            children: "مشکلی در بارگذاری پیش آمد"
                        }, void 0, false, {
                            fileName: "[project]/src/components/ErrorBoundary.tsx",
                            lineNumber: 38,
                            columnNumber: 13
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                            className: "text-[13px] text-slate-500 dark:text-slate-400 break-words",
                            children: this.state.message.slice(0, 260)
                        }, void 0, false, {
                            fileName: "[project]/src/components/ErrorBoundary.tsx",
                            lineNumber: 39,
                            columnNumber: 13
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                            type: "button",
                            onClick: ()=>{
                                this.setState({
                                    hasError: false,
                                    message: ''
                                });
                                if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
                                ;
                            },
                            className: "px-5 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer",
                            children: "بارگذاری مجدد صفحه"
                        }, void 0, false, {
                            fileName: "[project]/src/components/ErrorBoundary.tsx",
                            lineNumber: 42,
                            columnNumber: 13
                        }, this)
                    ]
                }, void 0, true, {
                    fileName: "[project]/src/components/ErrorBoundary.tsx",
                    lineNumber: 37,
                    columnNumber: 11
                }, this)
            }, void 0, false, {
                fileName: "[project]/src/components/ErrorBoundary.tsx",
                lineNumber: 33,
                columnNumber: 9
            }, this);
        }
        return this.props.children;
    }
}
}),"[project]/src/components/FirebaseProvider.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "FirebaseProvider",
    ()=>FirebaseProvider,
    "useFirebaseAuth",
    ()=>useFirebaseAuth
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$firebase$2f$auth$2f$dist$2f$index$2e$mjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/firebase/auth/dist/index.mjs [app-ssr] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__$5f$__as__onAuthStateChanged$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/auth/dist/node-esm/totp-I265uCa_.js [app-ssr] (ecmascript) <export _ as onAuthStateChanged>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__ai__as__signInWithPopup$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/auth/dist/node-esm/totp-I265uCa_.js [app-ssr] (ecmascript) <export ai as signInWithPopup>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__ak__as__signOut$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/auth/dist/node-esm/totp-I265uCa_.js [app-ssr] (ecmascript) <export ak as signOut>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/firebase.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$cloudCatalog$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/cloudCatalog.ts [app-ssr] (ecmascript)");
'use client';
;
;
;
;
;
const FirebaseContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["createContext"])({
    user: null,
    authReady: false,
    isAdmin: false,
    hasActiveSubscription: false,
    subscriptionInfo: null,
    refreshSubscription: async ()=>{},
    authBusy: false,
    authError: null,
    signInGoogle: async ()=>null,
    logOut: async ()=>{},
    clearAuthError: ()=>{}
});
function FirebaseProvider({ children }) {
    const [user, setUser] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const [authReady, setAuthReady] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    const [isAdmin, setIsAdmin] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    const [subscriptionInfo, setSubscriptionInfo] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const [authBusy, setAuthBusy] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    const [authError, setAuthError] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const loadSubscription = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])(async (uid)=>{
        const sub = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$cloudCatalog$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["getUserSubscription"])(uid);
        setSubscriptionInfo(sub);
    }, []);
    const syncUserWithBackend = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])(async (fbUser)=>{
        try {
            const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/auth/me', {
                method: 'POST'
            });
            if (!res.ok) return;
            const data = await res.json();
            setIsAdmin(Boolean(data.isAdmin));
            setSubscriptionInfo(data.subscription ?? null);
        } catch (error) {
            console.warn('Backend user sync skipped:', error);
            setIsAdmin(fbUser.emailVerified === true && (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["isPrimaryAdminEmail"])(fbUser.email));
        }
    }, []);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        const unsubscribe = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__$5f$__as__onAuthStateChanged$3e$__["onAuthStateChanged"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["auth"], async (nextUser)=>{
            setUser(nextUser);
            if (nextUser) {
                setIsAdmin(nextUser.emailVerified === true && (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["isPrimaryAdminEmail"])(nextUser.email));
                void syncUserWithBackend(nextUser);
            } else {
                setIsAdmin(false);
                setSubscriptionInfo(null);
            }
            setAuthReady(true);
        });
        return unsubscribe;
    }, [
        syncUserWithBackend
    ]);
    const refreshSubscription = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])(async ()=>{
        if (user?.uid) {
            await loadSubscription(user.uid);
        }
    }, [
        user,
        loadSubscription
    ]);
    const hasActiveSubscription = isAdmin || Boolean(subscriptionInfo && subscriptionInfo.status === 'active' && (subscriptionInfo.expiresAt === 0 || subscriptionInfo.expiresAt > Date.now()));
    const signInGoogle = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])(async ()=>{
        setAuthBusy(true);
        setAuthError(null);
        try {
            const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__ai__as__signInWithPopup$3e$__["signInWithPopup"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["auth"], __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["googleProvider"]);
            return res.user;
        } catch (err) {
            const code = err?.code || '';
            console.error('Google sign-in error:', code, err);
            const host = ("TURBOPACK compile-time falsy", 0) ? "TURBOPACK unreachable" : '';
            if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                setAuthError(null);
            } else if (code === 'auth/popup-blocked') {
                setAuthError('پنجره ورود توسط مرورگر مسدود شد. اجازه باز شدن پنجره (Popup) را بدهید یا لینک را در Chrome/Safari باز کنید.');
            } else if (code === 'auth/unauthorized-domain') {
                setAuthError(`دامنه «${host}» در تنظیمات Authorized domains فایربیس مجاز نشده است. این دامنه را به Firebase Console → Authentication → Settings → Authorized domains اضافه کنید.`);
            } else if (code === 'auth/operation-not-allowed') {
                setAuthError('ورود با گوگل در Firebase Console فعال نیست (Authentication → Sign-in method → Google).');
            } else if (code === 'auth/network-request-failed') {
                setAuthError('خطای اتصال شبکه هنگام ارتباط با گوگل. اینترنت یا فیلترشکن را بررسی کنید.');
            } else if (code === 'auth/web-storage-unsupported') {
                setAuthError('مرورگر فعلی ذخیره کوکی/حافظه را مسدود کرده است. سایت را در Chrome یا Safari باز کنید.');
            } else {
                const msg = err?.message || '';
                const detail = code || msg;
                setAuthError(detail ? `ورود با گوگل انجام نشد (${detail}). لطفاً دوباره تلاش کنید.` : 'ورود با گوگل انجام نشد. لطفاً دوباره تلاش کنید.');
            }
            return null;
        } finally{
            setAuthBusy(false);
        }
    }, []);
    const logOut = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])(async ()=>{
        setAuthBusy(true);
        try {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__ak__as__signOut$3e$__["signOut"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["auth"]);
        } finally{
            setAuthBusy(false);
        }
    }, []);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(FirebaseContext.Provider, {
        value: {
            user,
            authReady,
            isAdmin,
            hasActiveSubscription,
            subscriptionInfo,
            refreshSubscription,
            authBusy,
            authError,
            signInGoogle,
            logOut,
            clearAuthError: ()=>setAuthError(null)
        },
        children: children
    }, void 0, false, {
        fileName: "[project]/src/components/FirebaseProvider.tsx",
        lineNumber: 160,
        columnNumber: 5
    }, this);
}
function useFirebaseAuth() {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useContext"])(FirebaseContext);
}
}),"[project]/src/components/PWAProvider.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "PWAProvider",
    ()=>PWAProvider
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$wifi$2d$off$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__default__as__WifiOff$3e$__ = __turbopack_context__.i("[project]/node_modules/lucide-react/dist/esm/icons/wifi-off.js [app-ssr] (ecmascript) <export default as WifiOff>");
'use client';
;
;
;
function PWAProvider() {
    const [isOnline, setIsOnline] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(true);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
        const handleOnline = ()=>setIsOnline(true);
        const handleOffline = ()=>setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/service-worker.js', {
                scope: '/'
            }).catch(()=>undefined);
        }
        return ()=>{
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);
    if (isOnline) return null;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: "fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 sm:inset-x-auto sm:left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/95 px-3.5 py-2 text-[12px] font-semibold text-white shadow-xl backdrop-blur-sm max-w-sm",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$wifi$2d$off$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__default__as__WifiOff$3e$__["WifiOff"], {
                className: "w-4 h-4 shrink-0"
            }, void 0, false, {
                fileName: "[project]/src/components/PWAProvider.tsx",
                lineNumber: 34,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                className: "leading-snug",
                children: "حالت آفلاین — از اطلاعات ذخیره‌شده استفاده می‌شود"
            }, void 0, false, {
                fileName: "[project]/src/components/PWAProvider.tsx",
                lineNumber: 35,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/PWAProvider.tsx",
        lineNumber: 33,
        columnNumber: 5
    }, this);
}
}),"[project]/src/lib/cloudCatalog.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "addBookReview",
    ()=>addBookReview,
    "deleteBookReview",
    ()=>deleteBookReview,
    "deleteCatalogBook",
    ()=>deleteCatalogBook,
    "deleteCatalogMedia",
    ()=>deleteCatalogMedia,
    "deletePersonalBookCloud",
    ()=>deletePersonalBookCloud,
    "deleteUserFolderCloud",
    ()=>deleteUserFolderCloud,
    "deleteUserPlaylistCloud",
    ()=>deleteUserPlaylistCloud,
    "fetchAdminStats",
    ()=>fetchAdminStats,
    "fetchCatalogBookWithLessons",
    ()=>fetchCatalogBookWithLessons,
    "getUserSubscription",
    ()=>getUserSubscription,
    "listAllSubscriptions",
    ()=>listAllSubscriptions,
    "listBookReviews",
    ()=>listBookReviews,
    "listCatalogBooks",
    ()=>listCatalogBooks,
    "listCatalogMedia",
    ()=>listCatalogMedia,
    "listMySubscriptionRequests",
    ()=>listMySubscriptionRequests,
    "listSubscriptionRequests",
    ()=>listSubscriptionRequests,
    "listUsersForAdmin",
    ()=>listUsersForAdmin,
    "loadPersonalBooksCloud",
    ()=>loadPersonalBooksCloud,
    "loadUserCloudBundle",
    ()=>loadUserCloudBundle,
    "publishBookToCatalog",
    ()=>publishBookToCatalog,
    "publishMediaToCatalog",
    ()=>publishMediaToCatalog,
    "resolveSubscriptionRequest",
    ()=>resolveSubscriptionRequest,
    "saveDuolingoBookOrderCloud",
    ()=>saveDuolingoBookOrderCloud,
    "saveDuolingoProgressBatchCloud",
    ()=>saveDuolingoProgressBatchCloud,
    "saveDuolingoStageCloud",
    ()=>saveDuolingoStageCloud,
    "savePersonalBookCloud",
    ()=>savePersonalBookCloud,
    "saveUserCloudState",
    ()=>saveUserCloudState,
    "saveUserFolderCloud",
    ()=>saveUserFolderCloud,
    "saveUserPlaylistCloud",
    ()=>saveUserPlaylistCloud,
    "saveUserQuizCloud",
    ()=>saveUserQuizCloud,
    "saveWordSrsCloud",
    ()=>saveWordSrsCloud,
    "saveWordToSharedDictionary",
    ()=>saveWordToSharedDictionary,
    "setUserSubscription",
    ()=>setUserSubscription,
    "submitSubscriptionRequest",
    ()=>submitSubscriptionRequest,
    "toSafeId",
    ()=>toSafeId,
    "toggleCatalogBookPublished",
    ()=>toggleCatalogBookPublished,
    "updateCatalogBookAccess",
    ()=>updateCatalogBookAccess
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/firebase.ts [app-ssr] (ecmascript)");
'use client';
;
function toSafeId(raw, fallbackPrefix = 'id') {
    const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120);
    if (cleaned.length >= 1) return cleaned;
    return `${fallbackPrefix}_${Date.now().toString(36)}`;
}
async function readJsonOrThrow(res, fallbackMsg) {
    if (!res.ok) {
        let message = fallbackMsg;
        try {
            const data = await res.json();
            if (data?.error) message = data.error;
        } catch  {
        // ignore non-json error bodies
        }
        throw new Error(message);
    }
    return await res.json();
}
async function listCatalogBooks(opts) {
    const params = new URLSearchParams();
    params.set('limit', String(Math.min(50, Math.max(1, opts.pageSize ?? 20))));
    if (opts.cursor) params.set('cursor', opts.cursor);
    if (opts.level && opts.level !== 'all') params.set('level', opts.level);
    if (opts.includeUnpublished) params.set('includeUnpublished', '1');
    const res = opts.includeUnpublished ? await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books?${params.toString()}`) : await fetch(`/api/catalog/books?${params.toString()}`);
    return readJsonOrThrow(res, 'خطا در دریافت لیست کتاب‌ها');
}
async function fetchCatalogBookWithLessons(bookMeta) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookMeta.id)}`);
    const data = await readJsonOrThrow(res, 'خطا در دریافت کتاب');
    return data.book;
}
async function publishBookToCatalog(book, _authorUid, opts = {}) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/catalog/books', {
        method: 'POST',
        body: JSON.stringify({
            book,
            opts
        })
    });
    return readJsonOrThrow(res, 'خطا در انتشار کتاب');
}
async function updateCatalogBookAccess(bookId, accessTier, priceToman = 0, isOfficial) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
            accessTier,
            priceToman,
            isOfficial
        })
    });
    await readJsonOrThrow(res, 'خطا در ویرایش دسترسی کتاب');
}
async function toggleCatalogBookPublished(bookId, isPublished) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
            isPublished
        })
    });
    await readJsonOrThrow(res, 'خطا در تغییر وضعیت انتشار کتاب');
}
async function deleteCatalogBook(bookId) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
        method: 'DELETE'
    });
    await readJsonOrThrow(res, 'خطا در حذف کتاب');
}
async function listBookReviews(bookId) {
    const res = await fetch(`/api/catalog/books/${encodeURIComponent(bookId)}/reviews`);
    const data = await readJsonOrThrow(res, 'خطا در دریافت دیدگاه‌ها');
    return data.items;
}
async function addBookReview(bookId, _authorUid, authorName, rating, comment) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookId)}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
            authorName,
            rating,
            comment
        })
    });
    return readJsonOrThrow(res, 'خطا در ثبت دیدگاه');
}
async function deleteBookReview(bookId, reviewId) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/books/${encodeURIComponent(bookId)}/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE'
    });
    await readJsonOrThrow(res, 'خطا در حذف دیدگاه');
}
async function getUserSubscription(_uid) {
    try {
        const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions?scope=me');
        if (!res.ok) return null;
        const data = await res.json();
        return data.item;
    } catch  {
        return null;
    }
}
async function listAllSubscriptions() {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions?scope=all');
    const data = await readJsonOrThrow(res, 'خطا در دریافت اشتراک‌ها');
    return data.items;
}
async function setUserSubscription(params) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify(params)
    });
    await readJsonOrThrow(res, 'خطا در ذخیره اشتراک');
}
async function submitSubscriptionRequest(params) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions/requests', {
        method: 'POST',
        body: JSON.stringify(params)
    });
    const data = await readJsonOrThrow(res, 'خطا در ارسال درخواست اشتراک');
    return data.item;
}
async function listSubscriptionRequests() {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions/requests?scope=all');
    const data = await readJsonOrThrow(res, 'خطا در دریافت درخواست‌ها');
    return data.items;
}
async function resolveSubscriptionRequest(params) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions/requests', {
        method: 'PATCH',
        body: JSON.stringify({
            id: params.req.id,
            decision: params.decision,
            durationDays: params.durationDays,
            adminNote: params.adminNote
        })
    });
    await readJsonOrThrow(res, 'خطا در بررسی درخواست اشتراک');
}
async function listMySubscriptionRequests(_uid) {
    try {
        const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/subscriptions/requests?scope=me');
        if (!res.ok) return [];
        const data = await res.json();
        return data.items;
    } catch  {
        return [];
    }
}
async function listUsersForAdmin() {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/admin/overview');
    const data = await readJsonOrThrow(res, 'خطا در دریافت کاربران');
    return data.users;
}
async function listCatalogMedia(opts) {
    const params = new URLSearchParams();
    params.set('limit', String(Math.min(50, Math.max(1, opts.pageSize ?? 24))));
    if (opts.cursor) params.set('cursor', opts.cursor);
    if (opts.kind) params.set('kind', opts.kind);
    if (opts.includeUnpublished) params.set('includeUnpublished', '1');
    const res = opts.includeUnpublished ? await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/media?${params.toString()}`) : await fetch(`/api/catalog/media?${params.toString()}`);
    return readJsonOrThrow(res, 'خطا در دریافت رسانه‌ها');
}
async function publishMediaToCatalog(item, _authorUid, isPublished = true) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/catalog/media', {
        method: 'POST',
        body: JSON.stringify({
            item,
            isPublished
        })
    });
    await readJsonOrThrow(res, 'خطا در ذخیره رسانه');
}
async function deleteCatalogMedia(mediaId) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/catalog/media/${encodeURIComponent(mediaId)}`, {
        method: 'DELETE'
    });
    await readJsonOrThrow(res, 'خطا در حذف رسانه');
}
async function fetchAdminStats() {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/admin/overview');
    const data = await readJsonOrThrow(res, 'خطا در دریافت آمار');
    return data.stats;
}
async function loadUserCloudBundle(_uid) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/sync');
    return readJsonOrThrow(res, 'خطا در همگام‌سازی اطلاعات کاربر');
}
async function saveUserCloudState(_uid, payload) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/sync', {
        method: 'PUT',
        body: JSON.stringify(payload)
    });
    await readJsonOrThrow(res, 'خطا در ذخیره وضعیت کاربر');
}
async function saveUserFolderCloud(_uid, folder) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/folders', {
        method: 'POST',
        body: JSON.stringify(folder)
    });
    await readJsonOrThrow(res, 'خطا در ذخیره پوشه');
}
async function deleteUserFolderCloud(_uid, folderId) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/user/folders?id=${encodeURIComponent(folderId)}`, {
        method: 'DELETE'
    });
    await readJsonOrThrow(res, 'خطا در حذف پوشه');
}
async function saveUserPlaylistCloud(_uid, pl) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/playlists', {
        method: 'POST',
        body: JSON.stringify(pl)
    });
    await readJsonOrThrow(res, 'خطا در ذخیره پلی‌لیست');
}
async function deleteUserPlaylistCloud(_uid, playlistId) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/user/playlists?id=${encodeURIComponent(playlistId)}`, {
        method: 'DELETE'
    });
    await readJsonOrThrow(res, 'خطا در حذف پلی‌لیست');
}
async function saveUserQuizCloud(_uid, entry) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/quiz-history', {
        method: 'POST',
        body: JSON.stringify(entry)
    });
    await readJsonOrThrow(res, 'خطا در ذخیره نتیجه آزمون');
}
async function saveWordSrsCloud(_uid, bookId, lessonId, word) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/srs', {
        method: 'POST',
        body: JSON.stringify({
            bookId,
            lessonId,
            word
        })
    });
    await readJsonOrThrow(res, 'خطا در ذخیره پیشرفت لغت');
}
async function saveDuolingoStageCloud(stageId, entry) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/duolingo-progress', {
        method: 'POST',
        body: JSON.stringify({
            stageId,
            ...entry
        })
    });
    await readJsonOrThrow(res, 'خطا در ذخیره پیشرفت تمرین');
}
async function saveDuolingoProgressBatchCloud(stages) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/duolingo-progress', {
        method: 'POST',
        body: JSON.stringify({
            stages
        })
    });
    await readJsonOrThrow(res, 'خطا در همگام‌سازی پیشرفت تمرین');
}
async function saveDuolingoBookOrderCloud(bookOrder) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/duolingo-progress', {
        method: 'PUT',
        body: JSON.stringify({
            bookOrder
        })
    });
    await readJsonOrThrow(res, 'خطا در ذخیره ترتیب کتاب‌ها');
}
async function savePersonalBookCloud(_uid, book) {
    const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/personal-books', {
        method: 'POST',
        body: JSON.stringify({
            book
        })
    });
    await readJsonOrThrow(res, 'خطا در ذخیره کتاب شخصی');
}
async function loadPersonalBooksCloud(_uid) {
    try {
        const res = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/user/personal-books');
        if (!res.ok) return [];
        const data = await res.json();
        return data.items;
    } catch  {
        return [];
    }
}
async function deletePersonalBookCloud(_uid, bookId) {
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])(`/api/user/personal-books?id=${encodeURIComponent(bookId)}`, {
            method: 'DELETE'
        });
    } catch  {
    // non-fatal cleanup
    }
}
async function saveWordToSharedDictionary(word, level) {
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$firebase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["authFetch"])('/api/dictionary', {
            method: 'POST',
            body: JSON.stringify({
                word,
                level
            })
        });
    } catch  {
    // non-fatal background dictionary contribution
    }
}
}),"[project]/src/lib/firebase.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "PRIMARY_ADMIN_EMAIL",
    ()=>PRIMARY_ADMIN_EMAIL,
    "PRIMARY_ADMIN_EMAILS",
    ()=>PRIMARY_ADMIN_EMAILS,
    "auth",
    ()=>auth,
    "authFetch",
    ()=>authFetch,
    "googleProvider",
    ()=>googleProvider,
    "isPrimaryAdminEmail",
    ()=>isPrimaryAdminEmail
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$firebase$2f$app$2f$dist$2f$index$2e$mjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/firebase/app/dist/index.mjs [app-ssr] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$app$2f$dist$2f$esm$2f$index$2e$esm$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/app/dist/esm/index.esm.js [app-ssr] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$firebase$2f$auth$2f$dist$2f$index$2e$mjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/firebase/auth/dist/index.mjs [app-ssr] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__D__as__getAuth$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/auth/dist/node-esm/totp-I265uCa_.js [app-ssr] (ecmascript) <export D as getAuth>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__f__as__GoogleAuthProvider$3e$__ = __turbopack_context__.i("[project]/node_modules/@firebase/auth/dist/node-esm/totp-I265uCa_.js [app-ssr] (ecmascript) <export f as GoogleAuthProvider>");
var __TURBOPACK__imported__module__$5b$project$5d2f$firebase$2d$applet$2d$config$2e$json$2e5b$json$5d2e$cjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/firebase-applet-config.json.[json].cjs [app-ssr] (ecmascript)");
'use client';
;
;
;
const app = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$app$2f$dist$2f$esm$2f$index$2e$esm$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getApps"])().length ? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$app$2f$dist$2f$esm$2f$index$2e$esm$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getApp"])() : (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$app$2f$dist$2f$esm$2f$index$2e$esm$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__["initializeApp"])(__TURBOPACK__imported__module__$5b$project$5d2f$firebase$2d$applet$2d$config$2e$json$2e5b$json$5d2e$cjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"]);
const auth = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__D__as__getAuth$3e$__["getAuth"])(app);
const googleProvider = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$firebase$2f$auth$2f$dist$2f$node$2d$esm$2f$totp$2d$I265uCa_$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$export__f__as__GoogleAuthProvider$3e$__["GoogleAuthProvider"]();
googleProvider.setCustomParameters({
    prompt: 'select_account'
});
const PRIMARY_ADMIN_EMAILS = [
    'jddeutsch2810@gmail.com',
    'mohammadkhaliljavadi@gmail.com',
    'khaliljavadi.figma@gmail.com'
];
const PRIMARY_ADMIN_EMAIL = PRIMARY_ADMIN_EMAILS[0];
function isPrimaryAdminEmail(email) {
    if (!email) return false;
    return PRIMARY_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
async function authFetch(input, init = {}) {
    await auth.authStateReady();
    const user = auth.currentUser;
    const headers = new Headers(init.headers);
    if (user) {
        const token = await user.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    return fetch(input, {
        ...init,
        headers
    });
}
})]})(),"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/dynamic-access-async-storage.external.js [external] (next/dist/server/app-render/dynamic-access-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/dynamic-access-async-storage.external.js", () => require("next/dist/server/app-render/dynamic-access-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),"[project]/firebase-applet-config.json.[json].cjs [app-ssr] (ecmascript)",((__turbopack_context__, module, exports) => {

module.exports = {
    "projectId": "jd-deutsch",
    "appId": "1:869574396381:web:ae8d6df9a1d876edea4e34",
    "apiKey": "AIzaSyDuubb54h3X2pSbn5IKrO6atKIYZ6B-WEs",
    "authDomain": "jd-deutsch.firebaseapp.com",
    "storageBucket": "jd-deutsch.firebasestorage.app",
    "messagingSenderId": "869574396381",
    "measurementId": "G-M6DNSDLGRF"
};
})];

//# sourceMappingURL=%5Broot-of-the-server%5D__1hhj99bgk-2fc._.js.map