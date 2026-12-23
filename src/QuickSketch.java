package io.github.osorioctrl.andcreate;

import android.graphics.*;
import android.util.AtomicFile;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/** A small native sketchbook if the system WebView renderer fails. */
final class QuickSketch extends View {
    private final Studio host;
    private final Paint brush = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF area = new RectF();
    private final AtomicFile file;
    private final Bitmap paper;
    private final Canvas ink;
    private Bitmap previous;
    private float x, y;
    private boolean drawing;
    private static final ExecutorService writes = Executors.newSingleThreadExecutor();

    QuickSketch(Studio context) {
        super(context);
        host = context;
        setBackgroundColor(0xff14151d);
        file = new AtomicFile(new File(context.getFilesDir(), "boceto.png"));
        Bitmap existing = null;
        try (InputStream input = file.openRead()) { existing = BitmapFactory.decodeStream(input); }
        catch (IOException ignored) {}
        paper = existing == null ? Bitmap.createBitmap(1080,1350,Bitmap.Config.ARGB_8888)
            : existing.copy(Bitmap.Config.ARGB_8888,true);
        ink = new Canvas(paper);
        if (existing == null) ink.drawColor(Color.WHITE);
        brush.setStrokeCap(Paint.Cap.ROUND);
        brush.setStrokeWidth(11);
        brush.setColor(0xff24213d);
    }

    private Button button(String text, OnClickListener action) {
        Button b = new Button(host);
        b.setAllCaps(false);
        b.setText(text);
        b.setTextSize(13);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(6,4,6,4);
        b.setOnClickListener(action);
        b.setLayoutParams(new LinearLayout.LayoutParams(0,-1,1));
        return b;
    }
    void open() {
        LinearLayout layout = new LinearLayout(host);
        layout.setBackgroundColor(0xff191a21);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setFitsSystemWindows(true);
        TextView title = new TextView(host);
        title.setText("Andcreate  ·  Boceto básico\nWebView se cerró. Puedes dibujar aquí o volver al editor. Tu último guardado sigue en la galería.");
        title.setPadding(24,18,24,18);
        title.setTextColor(Color.WHITE);
        layout.addView(title);
        layout.addView(this,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout colors = new LinearLayout(host);
        for (int color : new int[]{0xff24213d,0xfffb795f,0xfff7c558,0xff4aa888,0xff376fc2,0xff865ed6,0xffffffff}) {
            Button b = button("●", v -> brush.setColor(color));
            b.setTextColor(color);
            b.setTextSize(28);
            colors.addView(b);
        }
        layout.addView(colors,new LinearLayout.LayoutParams(-1,dp(50)));
        SeekBar size = new SeekBar(host);
        size.setMax(119);size.setProgress(10);
        size.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar bar,int value,boolean user) { brush.setStrokeWidth(value+1); }
            public void onStartTrackingTouch(SeekBar bar) {}
            public void onStopTrackingTouch(SeekBar bar) {}
        });
        layout.addView(size,new LinearLayout.LayoutParams(-1,dp(40)));
        LinearLayout controls = new LinearLayout(host);
        controls.addView(button("Deshacer",v -> {
            if (previous == null) return;
            Bitmap tmp = paper.copy(Bitmap.Config.ARGB_8888,false);
            ink.drawBitmap(previous,0,0,null);
            previous=tmp; save();
        }));
        controls.addView(button("Limpiar",v -> {
            previous=paper.copy(Bitmap.Config.ARGB_8888,false);ink.drawColor(Color.WHITE);save();
        }));
        controls.addView(button("PNG",v -> {
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            paper.compress(Bitmap.CompressFormat.PNG,100,data);
            host.saveBytes("Boceto.png","image/png",data.toByteArray());
        }));
        controls.addView(button("Editor",v -> host.recreate()));
        layout.addView(controls,new LinearLayout.LayoutParams(-1,dp(54)));
        host.setContentView(layout);
    }
    private int dp(int value){ return Math.round(value*getResources().getDisplayMetrics().density); }
    private void save(){
        invalidate();
        Bitmap frozen=paper.copy(Bitmap.Config.ARGB_8888,false);
        writes.execute(() -> {
            FileOutputStream out=null;
            try {
                out=file.startWrite();
                if (!frozen.compress(Bitmap.CompressFormat.PNG,100,out)) throw new IOException();
                file.finishWrite(out);
            } catch (IOException e) {
                if (out!=null) file.failWrite(out);
                host.runOnUiThread(()->Toast.makeText(host,"No se pudo guardar el boceto",Toast.LENGTH_LONG).show());
            } finally { frozen.recycle(); }
        });
    }
    @Override protected void onDraw(Canvas screen){
        float k = Math.min((getWidth()-24f)/1080,(getHeight()-24f)/1350);
        float cx=getWidth()/2f,cy=getHeight()/2f;
        area.set(cx-540*k,cy-675*k,cx+540*k,cy+675*k);
        screen.drawBitmap(paper,null,area,null);
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        int action=e.getActionMasked();
        float nx=(e.getX()-area.left)*1080/area.width(),ny=(e.getY()-area.top)*1350/area.height();
        if(action==MotionEvent.ACTION_DOWN) {
            if(!area.contains(e.getX(),e.getY()))return false;
            previous=paper.copy(Bitmap.Config.ARGB_8888,false);
            x=nx;y=ny;drawing=true;ink.drawPoint(x,y,brush);
        }
        if(!drawing)return false;
        if(action==MotionEvent.ACTION_MOVE||action==MotionEvent.ACTION_UP){
            ink.drawLine(x,y,nx,ny,brush);x=nx;y=ny;
        }
        if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL){drawing=false;save();}
        invalidate();
        return true;
    }
}
