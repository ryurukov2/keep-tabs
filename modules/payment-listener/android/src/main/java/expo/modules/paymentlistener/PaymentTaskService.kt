package expo.modules.paymentlistener

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/** Runs the "PaymentNotification" JS task (registered in index.js) without opening the app. */
class PaymentTaskService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    val data = Arguments.createMap().apply {
      putString("app", extras.getString("app"))
      putString("title", extras.getString("title"))
      putString("text", extras.getString("text"))
      putString("bigText", extras.getString("bigText"))
      putDouble("postedAt", extras.getLong("postedAt").toDouble())
    }
    return HeadlessJsTaskConfig("PaymentNotification", data, 20_000, true)
  }
}
