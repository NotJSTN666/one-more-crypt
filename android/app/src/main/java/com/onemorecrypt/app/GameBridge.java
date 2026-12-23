package com.onemorecrypt.app;

import android.webkit.JavascriptInterface;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the game can ask of the app, as window.OMCApp (src/app-reminders.ts): the Daily's reminders,
 * and nothing else. Only answers while the game's own page is showing, as sign-in pages open here too.
 * After anything that can change the answer, the page gets an "omc-app" event and reads state() again.
 */
final class GameBridge {
    private static final String[] TEXTS = {"morning", "morning_body", "closing", "waiting", "evening_body"};
    private final MainActivity app;

    GameBridge(MainActivity app) {
        this.app = app;
    }

    /** {"morning":bool,"evening":bool,"allowed":bool} */
    @JavascriptInterface
    public String state() {
        if (!app.onGame) return "{}";
        try {
            return new JSONObject().put("morning", Reminders.wants(app, Reminders.MORNING)).put("evening", Reminders.wants(app, Reminders.EVENING))
                .put("allowed", app.canNotify()).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    /** Choose the reminders. Turning one on asks for Android's permission first, if it's needed. */
    @JavascriptInterface
    public void set(boolean morning, boolean evening) {
        if (app.onGame) app.runOnUiThread(() -> app.setReminders(morning, evening));
    }

    /** The last Daily finished: no reminders about that one. */
    @JavascriptInterface
    public void played(int daily) {
        // (a number from the future would silence them for good)
        if (!app.onGame || daily > Reminders.dailyNumber(System.currentTimeMillis()) || daily <= Reminders.prefs(app).getInt("played", 0)) return;
        Reminders.prefs(app).edit().putInt("played", daily).apply();
        if (daily == Reminders.dailyNumber(System.currentTimeMillis())) Reminders.clear(app);
    }

    /** The reminders' words in the player's language, with {0} for the Daily and {1} for the hours left. */
    @JavascriptInterface
    public void texts(String json) {
        if (!app.onGame) return;
        try {
            JSONObject o = new JSONObject(json);
            android.content.SharedPreferences.Editor e = Reminders.prefs(app).edit();
            for (String k : TEXTS) {
                String s = o.optString(k, "");
                if (s.isEmpty() || s.length() > 200) e.remove("text_" + k);
                else e.putString("text_" + k, s);
            }
            e.apply();
        } catch (JSONException ignored) {
            // keep the words it has
        }
    }

    /** Android's own notification switches for the app, for when they've been turned off there. */
    @JavascriptInterface
    public void openSettings() {
        if (app.onGame) app.runOnUiThread(app::openNotificationSettings);
    }
}
