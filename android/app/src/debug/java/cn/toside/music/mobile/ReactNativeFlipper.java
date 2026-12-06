package cn.toside.music.mobile;

import android.content.Context;
import com.facebook.react.ReactInstanceManager;

/**
 * debug 专用：真正的 Flipper 初始化。
 *
 * com.facebook.react:flipper-integration 只在 debugImplementation 里存在，
 * release 走同包的 no-op 版本（src/release/.../ReactNativeFlipper.java），
 * 这样 release 包里不会带上 Flipper 及其传递依赖。
 */
public class ReactNativeFlipper {
  public static void initializeFlipper(Context context, ReactInstanceManager reactInstanceManager) {
    com.facebook.react.flipper.ReactNativeFlipper.initializeFlipper(context, reactInstanceManager);
  }
}
