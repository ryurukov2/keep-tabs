package expo.modules.paymentlistener

import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Lets JS check and request "Notification access". */
class PaymentListenerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PaymentListener")

    Function("hasAccess") {
      val context = appContext.reactContext ?: return@Function false
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      enabled.split(':').any { it.startsWith(context.packageName + "/") }
    }

    Function("openAccessSettings") {
      appContext.reactContext?.startActivity(
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      true
    }
  }
}
