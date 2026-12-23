package com.onemorecrypt.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {24, 28, 33, 35})
public class RemindersTest {
    private static final TimeZone CHICAGO = TimeZone.getTimeZone("America/Chicago");
    private static final TimeZone SYDNEY = TimeZone.getTimeZone("Australia/Sydney");
    private Application app;

    private static long at(TimeZone z, int y, int m, int d, int h, int min) {
        Calendar c = Calendar.getInstance(z);
        c.clear();
        c.set(y, m - 1, d, h, min);
        return c.getTimeInMillis();
    }

    @Before
    public void start() {
        app = RuntimeEnvironment.getApplication();
        MainActivity.showing = false;
    }

    private List<org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm> alarms() {
        return Shadows.shadowOf(app.getSystemService(AlarmManager.class)).getScheduledAlarms();
    }

    private void choose(boolean morning, boolean evening) {
        Reminders.prefs(app).edit().putBoolean("morning", morning).putBoolean("evening", evening).commit();
    }

    @Test
    public void numbersTheDailyLikeTheGame() {
        assertEquals(1, Reminders.dailyNumber(at(CHICAGO, 2026, 10, 14, 0, 0)));
        assertEquals(1, Reminders.dailyNumber(at(CHICAGO, 2026, 10, 14, 23, 59)));
        assertEquals(74, Reminders.dailyNumber(at(CHICAGO, 2026, 12, 26, 0, 0)));
        assertEquals(73, Reminders.dailyNumber(at(CHICAGO, 2026, 12, 25, 23, 59)));
        // across both clock changes, and a new year
        assertEquals(19, Reminders.dailyNumber(at(CHICAGO, 2026, 11, 1, 12, 0)));
        assertEquals(100, Reminders.dailyNumber(at(CHICAGO, 2027, 1, 21, 8, 0)));
        assertEquals(152, Reminders.dailyNumber(at(CHICAGO, 2027, 3, 14, 12, 0)));
        assertEquals(5, Reminders.hoursLeft(at(CHICAGO, 2026, 12, 23, 19, 0)));
    }

    @Test
    public void setsTheNextEightAndSevenOnThePhonesClock() {
        assertEquals(at(SYDNEY, 2026, 12, 24, 8, 0), Reminders.next(at(SYDNEY, 2026, 12, 23, 8, 0), 8, SYDNEY));
        assertEquals(at(SYDNEY, 2026, 12, 23, 19, 0), Reminders.next(at(SYDNEY, 2026, 12, 23, 8, 0), 19, SYDNEY));
        assertEquals(at(CHICAGO, 2027, 3, 14, 8, 0), Reminders.next(at(CHICAGO, 2027, 3, 13, 9, 0), 8, CHICAGO));
        choose(true, false);
        Reminders.schedule(app);
        Reminders.schedule(app);
        assertEquals(1, alarms().size());
        choose(true, true);
        Reminders.schedule(app);
        assertEquals(2, alarms().size());
        choose(false, false);
        Reminders.schedule(app);
        assertEquals(0, alarms().size());
    }

    @Test
    public void staysQuietWhenPlayedTooLateOrAlreadyShown() {
        long eight = at(CHICAGO, 2026, 12, 26, 8, 4);
        assertTrue(Reminders.due("morning", eight, CHICAGO, 73, ""));
        assertFalse(Reminders.due("morning", eight, CHICAGO, 74, ""));
        assertFalse(Reminders.due("morning", eight, CHICAGO, 73, Reminders.dayOf(eight, CHICAGO)));
        assertFalse(Reminders.due("morning", at(CHICAGO, 2026, 12, 26, 12, 1), CHICAGO, 73, ""));
        assertTrue(Reminders.due("evening", at(CHICAGO, 2026, 12, 26, 19, 30), CHICAGO, 73, ""));
        assertFalse(Reminders.due("evening", at(CHICAGO, 2026, 12, 26, 23, 5), CHICAGO, 73, ""));
        // Sydney at 8 AM on the 27th: still the Daily that opened there on the 26th at 5 PM
        assertTrue(Reminders.due("morning", at(SYDNEY, 2026, 12, 27, 8, 0), SYDNEY, 73, ""));
        assertFalse(Reminders.due("morning", at(SYDNEY, 2026, 12, 27, 8, 0), SYDNEY, 74, ""));
    }

    /** Ring at a moment when it's 8:05 AM on the phone, whatever the time is here. */
    private Notification ringMorning() throws Exception {
        long now = System.currentTimeMillis();
        int hour = (int) ((now / 3_600_000L) % 24), shift = 8 - hour;
        if (shift < -11) shift += 24;
        TimeZone was = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone(String.format("GMT%s%02d:00", shift < 0 ? "-" : "+", Math.abs(shift))));
        try {
            new ReminderReceiver().onReceive(app, new Intent("morning"));
        } finally {
            TimeZone.setDefault(was);
        }
        return Shadows.shadowOf(app.getSystemService(NotificationManager.class)).getNotification(1);
    }

    private void allow(boolean yes) {
        Shadows.shadowOf(app.getSystemService(NotificationManager.class)).setNotificationsEnabled(yes);
        if (yes) Shadows.shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        else Shadows.shadowOf(app).denyPermissions(Manifest.permission.POST_NOTIFICATIONS);
    }

    @Test
    public void showsTheMorningReminderOnceAndSetsTheNext() throws Exception {
        allow(true);
        choose(true, true);
        Notification n = ringMorning();
        int today = Reminders.dailyNumber(System.currentTimeMillis());
        assertEquals("Daily #" + today + " is open", n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Same crypt for everyone, one try. How deep can you go?", n.extras.getString(Notification.EXTRA_TEXT));
        assertEquals(2, alarms().size());
        Intent tap = Shadows.shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(), tap.getComponent().getClassName());
        assertTrue(tap.getBooleanExtra(Reminders.FROM_REMINDER, false));
        app.getSystemService(NotificationManager.class).cancel(1);
        assertNull(ringMorning());
    }

    @Test
    public void saysNothingWhenOffBlockedPlayingOrPlayed() throws Exception {
        allow(true);
        choose(false, true);
        assertNull(ringMorning());
        choose(true, true);
        MainActivity.showing = true;
        assertNull(ringMorning());
        MainActivity.showing = false;
        allow(false);
        assertNull(ringMorning());
        allow(true);
        Reminders.prefs(app).edit().putInt("played", Reminders.dailyNumber(System.currentTimeMillis())).commit();
        assertNull(ringMorning());
        Reminders.prefs(app).edit().putInt("played", 1).commit();
        assertTrue(ringMorning() != null);
    }

    @Test
    public void comesBackAfterARestart() {
        choose(true, true);
        new ReminderReceiver().onReceive(app, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(2, alarms().size());
        assertNull(Shadows.shadowOf(app.getSystemService(NotificationManager.class)).getNotification(1));
    }

    @Test
    public void theGameTurnsThemOnThroughTheBridge() throws Exception {
        boolean asks = android.os.Build.VERSION.SDK_INT >= 33;
        allow(!asks);
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = c.get();
        GameBridge b = new GameBridge(a);
        // nothing for a page that isn't the game's
        a.onGame = false;
        assertEquals("{}", b.state());
        b.set(true, true);
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
        assertFalse(Reminders.wantsAny(a));

        a.onGame = true;
        assertEquals(!asks, new JSONObject(b.state()).getBoolean("allowed"));
        b.set(true, true);
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
        if (asks) {
            assertEquals(Manifest.permission.POST_NOTIFICATIONS, Shadows.shadowOf(a).getLastRequestedPermission().requestedPermissions[0]);
            // no: the choice isn't kept
            a.onRequestPermissionsResult(7, new String[] {Manifest.permission.POST_NOTIFICATIONS}, new int[] {PackageManager.PERMISSION_DENIED});
            assertFalse(Reminders.wantsAny(a));
            b.set(true, true);
            Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
            allow(true);
            a.onRequestPermissionsResult(7, new String[] {Manifest.permission.POST_NOTIFICATIONS}, new int[] {PackageManager.PERMISSION_GRANTED});
        }
        assertTrue(new JSONObject(b.state()).getBoolean("morning"));
        assertTrue(new JSONObject(b.state()).getBoolean("allowed"));
        assertEquals(2, alarms().size());

        // the player's own language, and a finished Daily takes its reminder down
        b.texts("{\"morning\":\"Diario n.º {0} abierto\",\"morning_body\":\"Un intento.\"}");
        c.pause();
        Notification n = ringMorning();
        assertEquals("Diario n.º " + Reminders.dailyNumber(System.currentTimeMillis()) + " abierto", n.extras.getString(Notification.EXTRA_TITLE));
        b.played(999999);
        assertEquals(0, Reminders.prefs(a).getInt("played", 0));
        b.played(Reminders.dailyNumber(System.currentTimeMillis()));
        assertNull(Shadows.shadowOf(app.getSystemService(NotificationManager.class)).getNotification(1));

        b.set(false, false);
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
        assertFalse(Reminders.wantsAny(a));
        assertEquals(0, alarms().size());
    }
}
