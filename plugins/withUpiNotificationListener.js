const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const LISTENER_SERVICE_KT = (pkg) => `package ${pkg}.upi

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class UpiNotificationListenerService : NotificationListenerService() {

  companion object {
    const val PREFS_NAME = "hisabkitab_upi_prefs"
    const val QUEUE_KEY = "upi_notification_queue"

    private val TRUSTED_PACKAGES = setOf(
      "com.google.android.apps.nbu.paisa.user", // Google Pay
      "com.phonepe.app",                        // PhonePe
      "net.one97.paytm",                        // Paytm
      "in.org.npci.upiapp",                     // BHIM
      "com.dreamplug.androidapp",               // CRED
      "com.amazon.mShop.android.shopping",      // Amazon Pay
      "com.google.android.apps.messaging",      // Google Messages (Bank SMS)
      "com.android.mms",                        // Default SMS
      "com.samsung.android.messaging"           // Samsung Messages
    )

    @Synchronized
    fun enqueueNotification(context: Context, payload: JSONObject) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val existingRaw = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
      val arr = try { JSONArray(existingRaw) } catch (_: Exception) { JSONArray() }
      arr.put(payload)
      // Cap queue size to last 100 events
      val trimmed = JSONArray()
      val start = maxOf(0, arr.length() - 100)
      for (i in start until arr.length()) {
        trimmed.put(arr.get(i))
      }
      prefs.edit().putString(QUEUE_KEY, trimmed.toString()).apply()
    }

    @Synchronized
    fun consumeQueue(context: Context): JSONArray {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val raw = prefs.getString(QUEUE_KEY, "[]") ?: "[]"
      prefs.edit().putString(QUEUE_KEY, "[]").apply()
      return try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
    }
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val pkg = sbn.packageName ?: return
    if (!TRUSTED_PACKAGES.contains(pkg)) return

    val extras = sbn.notification?.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim() ?: ""
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim() ?: ""

    if (text.isEmpty() && bigText.isEmpty()) return

    val payload = JSONObject().apply {
      put("packageName", pkg)
      put("title", title)
      put("text", text)
      put("bigText", bigText)
      put("timestamp", sbn.postTime)
    }

    enqueueNotification(applicationContext, payload)
    UpiNotificationModule.emitLiveNotification(payload)
  }
}
`;

const MODULE_KT = (pkg) => `package ${pkg}.upi

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject

class UpiNotificationModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    @Volatile
    private var activeContext: ReactApplicationContext? = null

    fun emitLiveNotification(payload: JSONObject) {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("packageName", payload.optString("packageName"))
        putString("title", payload.optString("title"))
        putString("text", payload.optString("text"))
        putString("bigText", payload.optString("bigText"))
        putDouble("timestamp", payload.optDouble("timestamp"))
      }
      ctx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onUpiNotificationCaptured", map)
    }
  }

  init {
    activeContext = reactContext
  }

  override fun getName(): String = "UpiNotificationModule"

  @ReactMethod
  fun addListener(eventName: String) {}

  @ReactMethod
  fun removeListeners(count: Int) {}

  @ReactMethod
  fun isPermissionGranted(promise: Promise) {
    try {
      val enabled = NotificationManagerCompat
        .getEnabledListenerPackages(reactContext)
        .contains(reactContext.packageName)
      promise.resolve(enabled)
    } catch (e: Exception) {
      promise.reject("PERMISSION_CHECK_ERROR", e)
    }
  }

  @ReactMethod
  fun openPermissionSettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(intent)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("OPEN_SETTINGS_ERROR", e)
    }
  }

  @ReactMethod
  fun consumeQueuedNotifications(promise: Promise) {
    try {
      val arr = UpiNotificationListenerService.consumeQueue(reactContext)
      val result = Arguments.createArray()
      for (i in 0 until arr.length()) {
        val obj = arr.getJSONObject(i)
        val map = Arguments.createMap().apply {
          putString("packageName", obj.optString("packageName"))
          putString("title", obj.optString("title"))
          putString("text", obj.optString("text"))
          putString("bigText", obj.optString("bigText"))
          putDouble("timestamp", obj.optDouble("timestamp"))
        }
        result.pushMap(map)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("CONSUME_QUEUE_ERROR", e)
    }
  }
}
`;

const PACKAGE_KT = (pkg) => `package ${pkg}.upi

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class UpiNotificationPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(UpiNotificationModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

function withUpiNotificationListener(config) {
  const pkg = config.android?.package || 'com.kishore2303.hisabkitab';

  // 1. Register NotificationListenerService in AndroidManifest.xml
  config = withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    app.service = app.service || [];
    const serviceName = '.upi.UpiNotificationListenerService';
    const alreadyExists = app.service.some(
      (s) => s.$?.['android:name'] === serviceName
    );

    if (!alreadyExists) {
      app.service.push({
        $: {
          'android:name': serviceName,
          'android:label': 'HisabKitab Auto-Capture UPI',
          'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      });
    }
    return modConfig;
  });

  // 2. Write Kotlin native files into android/app/src/main/java/<pkg>/upi/
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const pkgPath = pkg.split('.').join(path.sep);
      const targetDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        pkgPath,
        'upi'
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'UpiNotificationListenerService.kt'),
        LISTENER_SERVICE_KT(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'UpiNotificationModule.kt'),
        MODULE_KT(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'UpiNotificationPackage.kt'),
        PACKAGE_KT(pkg),
        'utf8'
      );
      return modConfig;
    },
  ]);

  // 3. Register UpiNotificationPackage in MainApplication.kt
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    const importLine = `import ${pkg}.upi.UpiNotificationPackage`;
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        /package [^\n]+\n/,
        (match) => `${match}\n${importLine}\n`
      );
    }
    if (!contents.includes('UpiNotificationPackage()')) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        (match) => `${match}\n              add(UpiNotificationPackage())`
      );
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
}

module.exports = withUpiNotificationListener;
