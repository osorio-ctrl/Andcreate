package io.github.osorioctrl.andcreate;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

public class ApkProvider extends ContentProvider {
    static final Uri UPDATE = Uri.parse("content://io.github.osorioctrl.andcreate.updates/Andcreate.apk");
    static File file(Context context) { return new File(context.getCacheDir(), "update.apk"); }
    public boolean onCreate() { return true; }
    public String getType(Uri u) { return "application/vnd.android.package-archive"; }
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!UPDATE.equals(u) || !"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri u, String[] p, String s, String[] a, String order) {
        if (!UPDATE.equals(u)) return null;
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        c.addRow(new Object[]{"Andcreate.apk", file(getContext()).length()});
        return c;
    }
    public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
    public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
