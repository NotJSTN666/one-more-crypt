package com.onemorecrypt.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.window.OnBackInvokedDispatcher;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/**
 * The whole app: one full-screen WebView playing onemorecrypt.com. The game lives on the web,
 * so every update to the site reaches the app at once. Links that leave the game (Discord, X,
 * Ko-fi...) open in the phone's browser; sign-in pages stay in the app.
 */
public class MainActivity extends Activity {
    private static final String HOME = "https://onemorecrypt.com/?source=android";
    private static final int ASK_NOTIFY = 7;
    /** Whether the game is on screen (no reminder needs to show over it). */
    static volatile boolean showing = false;
    /** Whether the page showing is the game's own, not a sign-in page. */
    volatile boolean onGame = false;
    private WebView web;
    private boolean pendingMorning, pendingEvening;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(7, 4, 11));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7, 4, 11));
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        // Keep the game clear of the camera cut-out and any bars that are showing.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, b);
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setUserAgentString(s.getUserAgentString() + " OneMoreCryptAndroid/" + BuildConfigVersion.NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new GameBridge(this), "OMCApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap icon) {
                Uri u = Uri.parse(url);
                onGame = "https".equals(u.getScheme()) && "onemorecrypt.com".equals(u.getHost());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (stayInApp(u)) return false;
                openOutside(u);
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) view.loadUrl("file:///android_asset/offline.html");
            }
        });

        // Back: a page back in the game if there is one, else leave. From Android 13 this goes through
        // the back dispatcher (Android 16 no longer calls onBackPressed for apps that target it).
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }

        Uri link = getIntent() != null ? getIntent().getData() : null;
        // (a visit that began from a reminder is counted apart from the others)
        boolean reminded = getIntent() != null && getIntent().getBooleanExtra(Reminders.FROM_REMINDER, false);
        if (state != null) web.restoreState(state);
        else web.loadUrl(link != null && stayInApp(link) ? link.toString() : reminded ? HOME + "&ref=app-reminder" : HOME);
        Reminders.schedule(this);
    }

    /** The game, its sign-in pages and the offline page stay in the app; everything else goes to the browser. */
    private static boolean stayInApp(Uri u) {
        String scheme = u.getScheme();
        if ("file".equals(scheme) || "about".equals(scheme) || "data".equals(scheme) || "blob".equals(scheme)) return true;
        String host = u.getHost() == null ? "" : u.getHost();
        return host.equals("onemorecrypt.com") || host.endsWith(".onemorecrypt.com") || host.endsWith(".supabase.co")
            || host.equals("x.com") || host.equals("twitter.com") || host.equals("api.x.com") || host.equals("api.twitter.com");
    }

    private void openOutside(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException ignored) {
            // no app can open it
        }
    }

    // ---------- reminders (see GameBridge) ----------

    boolean canNotify() {
        return Reminders.allowed(this)
            && (Build.VERSION.SDK_INT < 33 || checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
    }

    void setReminders(boolean morning, boolean evening) {
        pendingMorning = morning;
        pendingEvening = evening;
        if ((morning || evening) && Build.VERSION.SDK_INT >= 33
            && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {android.Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFY);
            return;
        }
        saveReminders();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == ASK_NOTIFY) saveReminders();
    }

    /** Keep the choice, unless the phone says no: then the switches stay as they were. */
    private void saveReminders() {
        boolean on = pendingMorning || pendingEvening;
        if (!on || canNotify()) {
            Reminders.prefs(this).edit().putBoolean(Reminders.MORNING, pendingMorning).putBoolean(Reminders.EVENING, pendingEvening).apply();
            if (on) Reminders.channel(this);
            else Reminders.clear(this);
            Reminders.schedule(this);
        }
        tellGame("set");
    }

    void openNotificationSettings() {
        Intent i = Build.VERSION.SDK_INT >= 26
            ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null));
        try {
            startActivity(i);
        } catch (ActivityNotFoundException ignored) {
            // no such page on this phone
        }
    }

    /** Let the page know to read state() again: after a choice ("set"), or on coming back ("back"). */
    private void tellGame(String why) {
        if (onGame) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('omc-app',{detail:'" + why + "'}))", null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri link = intent.getData();
        if (link != null && stayInApp(link)) web.loadUrl(link.toString());
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    /** Hide the status and navigation bars; a swipe from the edge brings them back for a moment. */
    private void immersive() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    private void back() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // (Android 12 and older)
        back();
    }

    @Override
    protected void onPause() {
        super.onPause();
        showing = false;
        web.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        showing = true;
        web.onResume();
        tellGame("back");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
