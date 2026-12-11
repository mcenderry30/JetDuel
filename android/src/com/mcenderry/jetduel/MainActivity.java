package com.mcenderry.jetduel;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.jetduel";
    private WebView web;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!HOST.equals(r.getUrl().getHost())) return null;
                String p = r.getUrl().getPath();
                if (p == null || p.equals("/") || p.isEmpty()) p = "/index.html";
                try {
                    InputStream in = getAssets().open("www" + p);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(mime(p), null, 200, "OK", h, in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", null, 404, "Not Found", new HashMap<String, String>(), null);
                }
            }
        });
        web.addJavascriptInterface(new Native(), "Native");
        setContentView(web);
        preferHighRefresh();
        hideBars();
        if (b != null) web.restoreState(b); else web.loadUrl("https://" + HOST + "/index.html");
    }

    private static String mime(String p) {
        p = p.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".gltf")) return "application/json";
        if (p.endsWith(".glb")) return "model/gltf-binary";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".ktx2")) return "image/ktx2";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) { hideBars(); preferHighRefresh(); } }
    @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); preferHighRefresh(); }
    @Override protected void onPause() { web.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){var e=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true});document.dispatchEvent(e);window.dispatchEvent(e);return 1})()", null);
    }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** window.Native.vibrate("0,70,15,110", "0,200,0,140"): waveform timings (ms) and strengths (0-255), like Android's createWaveform. */
    public class Native {
        @JavascriptInterface public void vibrate(String timings, String amps) {
            try {
                String[] ts = timings.split(","), as = amps.split(",");
                int n = ts.length; long[] t = new long[n]; int[] a = new int[n]; long total = 0;
                for (int i = 0; i < n; i++) {
                    t[i] = Math.max(0, Math.min(2000, Long.parseLong(ts[i].trim())));
                    int v = i < as.length ? Integer.parseInt(as[i].trim()) : 0;
                    a[i] = Math.max(0, Math.min(255, v)); if (a[i] > 0 && a[i] < 12) a[i] = 12;
                    total += t[i];
                }
                if (total <= 0) return;
                Vibrator vib = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (vib == null || !vib.hasVibrator()) return;
                if (android.os.Build.VERSION.SDK_INT >= 26) {
                    // VibrationEffect is API 26+; called by reflection because this app compiles against API 23
                    Class<?> ve = Class.forName("android.os.VibrationEffect");
                    boolean amp = (Boolean) Vibrator.class.getMethod("hasAmplitudeControl").invoke(vib);
                    if (!amp) for (int i = 0; i < n; i++) a[i] = a[i] > 0 ? 255 : 0;
                    Object eff = ve.getMethod("createWaveform", long[].class, int[].class, int.class).invoke(null, t, a, -1);
                    Vibrator.class.getMethod("vibrate", ve).invoke(vib, eff);
                } else {
                    vib.vibrate(t, -1);
                }
            } catch (Exception e) { /* vibration is best-effort */ }
        }
        @JavascriptInterface public void cancelVibrate() {
            try { Vibrator vib = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE); if (vib != null) vib.cancel(); } catch (Exception e) { }
        }
    }

    /** Ask for the display's fastest refresh mode (e.g. 120 Hz on the Z Fold) at the current resolution,
     *  so the game is not held at 60 Hz by the system's default app frame rate. */
    private void preferHighRefresh() {
        try {
            android.view.Display d = getWindowManager().getDefaultDisplay();
            android.view.Display.Mode cur = d.getMode(), best = cur;
            for (android.view.Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() == cur.getPhysicalWidth() && m.getPhysicalHeight() == cur.getPhysicalHeight()
                        && m.getRefreshRate() > best.getRefreshRate()) best = m;
            }
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.preferredDisplayModeId = best.getModeId();
            lp.preferredRefreshRate = best.getRefreshRate();
            getWindow().setAttributes(lp);
        } catch (Exception e) { /* keep the default */ }
    }
}
