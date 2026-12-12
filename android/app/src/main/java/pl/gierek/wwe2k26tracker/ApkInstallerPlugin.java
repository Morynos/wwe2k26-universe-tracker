package pl.gierek.wwe2k26tracker;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Small in-app updater: downloads the release APK and hands it to the system package installer. */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    private File apkFile() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, "update.apk");
    }

    /** true when this app may install packages (Android 8+: per-app "install unknown apps" switch). */
    @PluginMethod
    public void canInstall(PluginCall call) {
        boolean ok = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
        JSObject r = new JSObject();
        r.put("allowed", ok);
        call.resolve(r);
    }

    /** Opens the system screen where the user allows this app to install other apps. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Nie można otworzyć ustawień: " + e.getMessage());
        }
    }

    /** Downloads {url} into the app cache; emits "progress" {done,total}; resolves {bytes}. */
    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) { call.reject("Zły adres pobierania"); return; }
        new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection c = null;
                File out = apkFile();
                File tmp = new File(out.getParentFile(), "update.part");
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setInstanceFollowRedirects(true);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", "2K26-Universe-Tracker");
                    int code = c.getResponseCode();
                    if (code / 100 != 2) { call.reject("Serwer odpowiedział: HTTP " + code); return; }
                    long total = c.getContentLengthLong();
                    long done = 0, lastEmit = 0;
                    InputStream in = c.getInputStream();
                    FileOutputStream fo = new FileOutputStream(tmp);
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        fo.write(buf, 0, n);
                        done += n;
                        if (done - lastEmit > 150000) {
                            lastEmit = done;
                            JSObject p = new JSObject();
                            p.put("done", done);
                            p.put("total", total);
                            notifyListeners("progress", p);
                        }
                    }
                    fo.close();
                    in.close();
                    if (out.exists()) out.delete();
                    if (!tmp.renameTo(out)) { call.reject("Nie można zapisać pliku"); return; }
                    // sanity check: it must be an APK of this very app
                    PackageInfo pi = getContext().getPackageManager().getPackageArchiveInfo(out.getAbsolutePath(), 0);
                    if (pi == null || !getContext().getPackageName().equals(pi.packageName)) {
                        out.delete();
                        call.reject("Pobrany plik nie jest aplikacją 2K26 Universe Tracker");
                        return;
                    }
                    JSObject r = new JSObject();
                    r.put("bytes", done);
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject("Pobieranie nie powiodło się: " + e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
    }

    /** Launches the system package installer for the downloaded APK. */
    @PluginMethod
    public void install(PluginCall call) {
        try {
            File f = apkFile();
            if (!f.exists()) { call.reject("Brak pobranego pliku"); return; }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Nie można uruchomić instalatora: " + e.getMessage());
        }
    }

    /** Fallback: open a URL in the system browser. */
    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            String url = call.getString("url");
            if (url == null || !url.startsWith("https://")) { call.reject("Zły adres"); return; }
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
