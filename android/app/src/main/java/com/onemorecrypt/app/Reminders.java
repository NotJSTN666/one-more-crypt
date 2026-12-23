package com.onemorecrypt.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import java.util.Calendar;
import java.util.TimeZone;

/**
 * Reminders for the Daily, kept on the phone: 8 AM when a new crypt is open, and 7 PM if the
 * player hasn't been down yet, both in the phone's own time. The game (src/push.ts) turns them on
 * and off and says which Daily was last finished; nothing is sent anywhere. The alarms are inexact,
 * so they need no special permission and can come a little late on a sleeping phone.
 */
final class Reminders {
    static final String MORNING = "morning";
    static final String EVENING = "evening";
    /** On a notification's tap, so a game started by it can be told apart. */
    static final String FROM_REMINDER = "from_reminder";
    private static final String CHANNEL = "daily";
    private static final int NOTE_ID = 1;
    private static final long HOUR = 3_600_000L;
    private static final TimeZone CENTRAL = TimeZone.getTimeZone("America/Chicago");

    private Reminders() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    /** Whether the player asked for this one. */
    static boolean wants(Context c, String kind) {
        return prefs(c).getBoolean(kind, false);
    }

    static boolean wantsAny(Context c) {
        return wants(c, MORNING) || wants(c, EVENING);
    }

    /** Whether the phone will show them: notifications allowed for the app, and for this kind. */
    static boolean allowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
            return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
        }
        return true;
    }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.channel_daily), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(c.getString(R.string.channel_daily_about));
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    // ---------- the clock ----------

    /** Set (or clear) both alarms. Safe to call any time: each one replaces its last. */
    static void schedule(Context c) {
        set(c, MORNING, 8, 1);
        set(c, EVENING, 19, 2);
    }

    private static void set(Context c, String kind, int hour, int code) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        Intent i = new Intent(c, ReminderReceiver.class).setAction(kind);
        PendingIntent p = PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(p);
        if (wants(c, kind)) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next(System.currentTimeMillis(), hour, TimeZone.getDefault()), p);
    }

    /** The next time it's this hour on the phone's clock. */
    static long next(long now, int hour, TimeZone zone) {
        Calendar at = Calendar.getInstance(zone);
        at.setTimeInMillis(now);
        at.set(Calendar.HOUR_OF_DAY, hour);
        at.set(Calendar.MINUTE, 0);
        at.set(Calendar.SECOND, 0);
        at.set(Calendar.MILLISECOND, 0);
        if (at.getTimeInMillis() <= now) at.add(Calendar.DAY_OF_MONTH, 1);
        return at.getTimeInMillis();
    }

    /** Today's Daily (src/daily.ts): #1 was October 14, 2026, and each opens at midnight Central. */
    static int dailyNumber(long now) {
        Calendar here = Calendar.getInstance(CENTRAL);
        here.setTimeInMillis(now);
        Calendar day = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        day.clear();
        day.set(here.get(Calendar.YEAR), here.get(Calendar.MONTH), here.get(Calendar.DAY_OF_MONTH));
        long today = day.getTimeInMillis();
        day.set(2026, Calendar.OCTOBER, 14);
        return (int) ((today - day.getTimeInMillis()) / (24 * HOUR)) + 1;
    }

    /** Whole hours until the next Daily opens. */
    static int hoursLeft(long now) {
        return (int) ((next(now, 0, CENTRAL) - now) / HOUR);
    }

    /** Whether to show this one now: not too late in the day, not already played, not shown today. */
    static boolean due(String kind, long now, TimeZone zone, int played, String lastShown) {
        Calendar c = Calendar.getInstance(zone);
        c.setTimeInMillis(now);
        int h = c.get(Calendar.HOUR_OF_DAY);
        boolean time = MORNING.equals(kind) ? h >= 8 && h < 12 : h >= 19 && h < 23 && hoursLeft(now) >= 1;
        return time && played < dailyNumber(now) && !dayOf(now, zone).equals(lastShown);
    }

    static String dayOf(long now, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.setTimeInMillis(now);
        return c.get(Calendar.YEAR) + "-" + (c.get(Calendar.MONTH) + 1) + "-" + c.get(Calendar.DAY_OF_MONTH);
    }

    // ---------- showing one ----------

    /** An alarm went off. */
    static void ring(Context c, String kind) {
        long now = System.currentTimeMillis();
        TimeZone zone = TimeZone.getDefault();
        SharedPreferences p = prefs(c);
        if (!wants(c, kind) || !allowed(c) || MainActivity.showing) return;
        if (!due(kind, now, zone, p.getInt("played", 0), p.getString("last_" + kind, ""))) return;
        p.edit().putString("last_" + kind, dayOf(now, zone)).apply();
        show(c, kind, dailyNumber(now), hoursLeft(now));
    }

    private static void show(Context c, String kind, int daily, int left) {
        SharedPreferences p = prefs(c);
        String title, body;
        if (MORNING.equals(kind)) {
            title = p.getString("text_morning", c.getString(R.string.morning_title));
            body = p.getString("text_morning_body", c.getString(R.string.morning_body));
        } else {
            title = left <= 8 ? p.getString("text_closing", c.getString(R.string.closing_title)) : p.getString("text_waiting", c.getString(R.string.waiting_title));
            body = p.getString("text_evening_body", c.getString(R.string.evening_body));
        }
        title = title.replace("{0}", String.valueOf(daily)).replace("{1}", String.valueOf(left));
        // The launcher's own intent: brings an open game back as it was, run and all.
        Intent open = new Intent(c, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(FROM_REMINDER, true);
        PendingIntent tap = PendingIntent.getActivity(c, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        channel(c);
        @SuppressWarnings("deprecation") // (the channel is only for Android 8 and later)
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notify).setColor(Color.rgb(210, 58, 70)).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(tap).setAutoCancel(true).setShowWhen(true);
        c.getSystemService(NotificationManager.class).notify(NOTE_ID, b.build());
    }

    /** Take down a reminder that's no longer true (the Daily is finished, or reminders are off). */
    static void clear(Context c) {
        c.getSystemService(NotificationManager.class).cancel(NOTE_ID);
    }
}
