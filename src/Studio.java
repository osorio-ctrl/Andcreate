package io.github.osorioctrl.andcreate;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

public class Studio extends Activity {
    private static final String LOCAL = "appassets.androidplatform.net";
    private static final String AUTH = "ruzvjfwfpqkjdyieaehy.supabase.co";
    private static final String REPO = "osorio-ctrl/Andcreate";
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private byte[] exportData;
    private Uri pending;
    private boolean ready;
    private final AtomicBoolean checking = new AtomicBoolean();

    private static final String OPENING = "openingEditor";

    void retryEditor() {
        getPreferences(0).edit().remove(OPENING).commit();
        recreate();
    }

    void checkFromSketch() { check(true); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        pending = getIntent().getData();
        SharedPreferences prefs = getPreferences(0);
        if (System.currentTimeMillis() - prefs.getLong("last",0) > 86400000L) check(false);
        // Some WebView failures stop the entire host before onRenderProcessGone.
        // Persist the marker before loading any WebView component.
        if (prefs.getBoolean(OPENING, false)) {
            showSketch();
            return;
        }
        prefs.edit().putBoolean(OPENING, true).commit();
        try { web = new WebView(this); }
        catch (RuntimeException unavailable) { showSketch(); return; }
        web.setBackgroundColor(0xff17181e);
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(web);
        WebSettings cfg = web.getSettings();
        cfg.setJavaScriptEnabled(true);
        cfg.setDomStorageEnabled(true);
        cfg.setAllowFileAccess(false);
        cfg.setAllowContentAccess(false);
        cfg.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == web) {
                    web = null;
                    ready = false;
                    picker = null;
                    if (!isFinishing() && !isDestroyed()) showSketch();
                }
                if (view.getParent() instanceof android.view.ViewGroup)
                    ((android.view.ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri url = req.getUrl();
                if ("https".equals(url.getScheme()) && AUTH.equals(url.getHost()) && !req.isForMainFrame()) return null;
                if ("https".equals(url.getScheme()) && LOCAL.equals(url.getHost())) {
                    String path = url.getLastPathSegment();
                    if (path != null && path.matches("index[.]html|app[.]js|style[.]css")) {
                        String type = path.endsWith(".js") ? "application/javascript" :
                            path.endsWith(".css") ? "text/css" : "text/html";
                        try { return new WebResourceResponse(type, "UTF-8", getAssets().open(path)); }
                        catch (IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                deliver();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(params.getAcceptTypes().length > 0 && params.getAcceptTypes()[0].startsWith("image/") ? "image/*" : "*/*");
                startActivityForResult(i, 1);
                return true;
            }
        });
        web.loadUrl("https://" + LOCAL + "/index.html");
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        pending = i.getData();
        deliver();
    }
    private void deliver() {
        if (!ready || pending == null) return;
        Uri u = pending;
        pending = null;
        if ("andcreate".equals(u.getScheme()) && "login".equals(u.getHost())) {
            String code = u.getQueryParameter("code");
            web.evaluateJavascript("window.finishLogin(" + JSONObject.quote(code == null ? "" : code) + ")", null);
        }
    }
    @Override protected void onPause() {
        if (web != null) web.evaluateJavascript("window.saveNow?.()",null);
        super.onPause();
    }
    @Override public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("window.goBack?.()", result -> { if (!"true".equals(result)) moveTaskToBack(true); });
    }
    private void notice(String message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
    }
    public final class Bridge {
        @JavascriptInterface public void editorReady() {
            runOnUiThread(() -> {
                if (web != null && !isDestroyed()) getPreferences(0).edit().remove(OPENING).apply();
            });
        }
        @JavascriptInterface public void focusMode(boolean enabled) {
            runOnUiThread(() -> {
                android.view.View decor = getWindow().getDecorView();
                if (Build.VERSION.SDK_INT >= 30) {
                    android.view.WindowInsetsController bars = decor.getWindowInsetsController();
                    if(bars==null) return;
                    bars.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    if(enabled)bars.hide(android.view.WindowInsets.Type.systemBars());
                    else bars.show(android.view.WindowInsets.Type.systemBars());
                } else {
                    decor.setSystemUiVisibility(enabled ?
                        android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN |
                        android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION : android.view.View.SYSTEM_UI_FLAG_VISIBLE);
                }
            });
        }
        @JavascriptInterface public void update() { check(true); }
        @JavascriptInterface public void login(String link) {
            Uri u = Uri.parse(link);
            if ("https".equals(u.getScheme()) && AUTH.equals(u.getAuthority()) && "/auth/v1/authorize".equals(u.getPath()))
                runOnUiThread(() -> {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
                    catch (ActivityNotFoundException e) { notice("Necesitas un navegador para iniciar sesión."); }
                });
        }
        @JavascriptInterface public void save(String name, String mime, String data) {
            saveBytes(name,mime,Base64.decode(data, Base64.DEFAULT));
        }
    }
    private void showSketch() {
        getPreferences(0).edit().putBoolean(OPENING, true).apply();
        new QuickSketch(this).open();
        notice("WebView no disponible · Modo básico");
    }
    void saveBytes(String name, String mime, byte[] bytes) {
            runOnUiThread(() -> {
                if (exportData != null) return;
                exportData = bytes;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(mime)
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, name), 2);
        });
    }
    @Override protected void onActivityResult(int req, int result, Intent intent) {
        super.onActivityResult(req, result, intent);
        Uri u = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (req == 1 && picker != null) {
            picker.onReceiveValue(u == null ? null : new Uri[]{u});
            picker = null;
        }
        if (req == 2) {
            byte[] data = exportData;
            exportData = null;
            if (u != null && data != null) new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(u)) {
                    out.write(data);
                    notice("Archivo exportado");
                } catch (Exception e) { notice("No se pudo guardar el archivo"); }
            }).start();
        }
        if (req == 3 && getPackageManager().canRequestPackageInstalls()) install();
    }

    private void fetch(String link, OutputStream out, int max) throws IOException {
        HttpURLConnection c = (HttpURLConnection)new URL(link).openConnection();
        c.setConnectTimeout(12000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "Andcreate-Android");
        try (InputStream in = c.getInputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                if ((max -= n) < 0) throw new IOException();
                out.write(buf,0,n);
            }
        } finally { c.disconnect(); }
    }
    private void check(boolean manual) {
        if (!checking.compareAndSet(false,true)) { if (manual) notice("Buscando actualizaciones…"); return; }
        new Thread(() -> {
            try {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                fetch("https://api.github.com/repos/" + REPO + "/releases/latest",out,1048576);
                JSONObject release = new JSONObject(out.toString("UTF-8"));
                String tag = release.getString("tag_name");
                PackageManager pm = getPackageManager();
                PackageInfo current = pm.getPackageInfo(getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
                if (!tag.matches("v[0-9]+[.][0-9]+[.][0-9]+")) throw new IOException();
                if (tag.equals("v" + current.versionName)) {
                    if (manual) notice("Ya tienes la última versión");
                } else {
                    File target = ApkProvider.file(this);
                    try (FileOutputStream apk = new FileOutputStream(target)) {
                        boolean attached = false;
                        JSONArray assets = release.optJSONArray("assets");
                        for (int i=0; assets != null && i<assets.length(); i++) {
                            if ("Andcreate.apk".equals(assets.getJSONObject(i).optString("name"))) attached = true;
                        }
                        String link = attached
                            ? "https://github.com/" + REPO + "/releases/download/" + tag + "/Andcreate.apk"
                            : "https://raw.githubusercontent.com/" + REPO + "/refs/tags/" + tag + "/dist/Andcreate.apk";
                        fetch(link,apk,64000000);
                    }
                    PackageInfo next = pm.getPackageArchiveInfo(target.getPath(), PackageManager.GET_SIGNING_CERTIFICATES);
                    if (next == null || !current.packageName.equals(next.packageName) ||
                        !tag.equals("v" + next.versionName) || next.getLongVersionCode() <= current.getLongVersionCode() ||
                        !Arrays.equals(current.signingInfo.getApkContentsSigners(), next.signingInfo.getApkContentsSigners())) {
                        target.delete();
                        throw new IOException();
                    }
                    runOnUiThread(() -> {
                        if (isFinishing() || isDestroyed()) return;
                        new AlertDialog.Builder(this).setTitle("Andcreate " + tag)
                          .setMessage("La actualización se ha descargado y verificado. ¿Quieres instalarla?")
                          .setPositiveButton("Instalar", (dialog,which) -> install()).setNegativeButton("Después",null).show();
                    });
                }
                getPreferences(0).edit().putLong("last",System.currentTimeMillis()).apply();
            } catch (Exception e) {
                if (manual) notice("No se pudo comprobar la versión o la firma en GitHub");
            } finally { checking.set(false); }
        }).start();
    }
    private void install() {
        try {
            if (!getPackageManager().canRequestPackageInstalls()) {
                startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())),3);
            } else {
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(ApkProvider.UPDATE,"application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            }
        } catch (ActivityNotFoundException e) { notice("El instalador no está disponible"); }
    }
}
