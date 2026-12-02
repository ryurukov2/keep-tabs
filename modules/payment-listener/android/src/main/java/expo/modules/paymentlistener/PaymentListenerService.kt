package expo.modules.paymentlistener

import android.app.Notification
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.facebook.react.HeadlessJsTaskService

/**
 * Gets every posted notification, keeps only the bank apps' ones and hands their text to JS
 * (the "PaymentNotification" task in index.js). All parsing happens in JS.
 */
class PaymentListenerService : NotificationListenerService() {
  companion object {
    val SOURCE_APPS = setOf("com.revolut.revolut")
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName !in SOURCE_APPS) return
    val extras = sbn.notification.extras
    val intent = Intent(this, PaymentTaskService::class.java)
      .putExtra("app", sbn.packageName)
      .putExtra("title", extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: "")
      .putExtra("text", extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: "")
      .putExtra("bigText", extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString() ?: "")
      .putExtra("postedAt", sbn.postTime)
    try {
      startService(intent)
      HeadlessJsTaskService.acquireWakeLockNow(this)
    } catch (e: Exception) {
      // background start refused; the payment can still be added by hand
    }
  }
}
