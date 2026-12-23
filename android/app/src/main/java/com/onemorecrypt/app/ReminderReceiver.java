package com.onemorecrypt.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A reminder's alarm, and the times the alarms have to be set again: a restart, an app update, a new clock or time zone. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String what = intent.getAction();
        if (Reminders.MORNING.equals(what) || Reminders.EVENING.equals(what)) Reminders.ring(c, what);
        Reminders.schedule(c);
    }
}
