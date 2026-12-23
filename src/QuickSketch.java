package io.github.osorioctrl.andcreate;

import android.graphics.*;
import android.util.AtomicFile;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.ArrayList;
import android.app.AlertDialog;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/** A small native sketchbook if the system WebView renderer fails. */
final class QuickSketch extends View {
    private final Studio host;
    private final Paint brush = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF area = new RectF();
    private final ArrayList<Bitmap> frames = new ArrayList<>();
    private int index;
    private boolean onion=true,playing;
    private Button counter,play;
    private LinearLayout colors,controls,strip;
    private SeekBar size;
    private final Runnable tick = new Runnable(){
        public void run(){
            if(!playing)return;
            select((index+1)%frames.size());
            postDelayed(this,167);
        }
    };
    private Bitmap paper;
    private Canvas ink;
    private Bitmap previous;
    private float x, y;
    private boolean drawing, navigating;
    private final Matrix camera = new Matrix(), initial = new Matrix(), inverse = new Matrix();
    private final Paint bitmapPaint = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
    private final float[] fingers = new float[4];
    private Bitmap earlier;

    private static final ExecutorService writes = Executors.newSingleThreadExecutor();

    QuickSketch(Studio context) {
        super(context);
        host = context;
        setBackgroundColor(0xff14151d);
        for(int i=0;i<12;i++){
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inPreferredConfig=Bitmap.Config.RGB_565;
            opts.inMutable=true;
            try(InputStream input=file(i).openRead()){
                Bitmap b=BitmapFactory.decodeStream(input,null,opts);
                if(b==null) break;
                frames.add(b);
            }catch(IOException e){break;}
        }
        if(frames.isEmpty())frames.add(blank());
        paper=frames.get(0);
        ink=new Canvas(paper);
        brush.setStrokeCap(Paint.Cap.ROUND);
        brush.setStrokeWidth(11);
        brush.setColor(0xff24213d);
    }

    private AtomicFile file(int n){
        return new AtomicFile(new File(host.getFilesDir(),n==0?"boceto.png":"boceto"+n+".png"));
    }
    private Bitmap blank(){
        Bitmap b=Bitmap.createBitmap(1080,1350,Bitmap.Config.RGB_565);
        b.eraseColor(Color.WHITE);
        return b;
    }
    private void select(int n){
        index=n;paper=frames.get(n);ink=new Canvas(paper);
        counter.setText((n+1)+" / "+frames.size());
        previous=null;invalidate();
    }
    private void append(boolean duplicate){
        pause();
        if(frames.size()==12){Toast.makeText(host,"Máximo de 12 fotogramas en modo básico",Toast.LENGTH_SHORT).show();return;}
        frames.add(duplicate?paper.copy(Bitmap.Config.RGB_565,true):blank());
        select(frames.size()-1);save();
    }
    private void pause(){
        playing=false;removeCallbacks(tick);
        if(play!=null)play.setText("▶");
        invalidate();
    }
    private void exportGif(){
        pause();
        SketchGif gif=new SketchGif(384,480);
        int[] pixels=new int[384*480];
        for(Bitmap b:frames){
            Bitmap scaled=Bitmap.createScaledBitmap(b,384,480,true);
            scaled.getPixels(pixels,0,384,0,0,384,480);
            gif.frame(pixels,17);
            scaled.recycle();
        }
        host.saveBytes("Boceto.gif","image/gif",gif.finish());
    }
    private void frameMenu(){
        pause();
        new AlertDialog.Builder(host).setTitle("Boceto · 6 fps")
            .setItems(new String[]{"Duplicar al final",onion?"Ocultar guía":"Mostrar guía","Quitar último","Exportar GIF","Abrir editor","Buscar actualizaciones","Encuadrar"},(d,n)->{
                if(n==0)append(true);
                if(n==1){onion=!onion;invalidate();}
                if(n==2&&frames.size()>1)new AlertDialog.Builder(host)
                    .setMessage("¿Quitar el último fotograma?").setNegativeButton("Cancelar",null)
                    .setPositiveButton("Quitar",(dlg,ok)->{
                        int end=frames.size()-1;
                        frames.remove(end);
                        select(Math.min(index,end-1));
                        writes.execute(()->file(end).delete());
                    }).show();
                if(n==3)exportGif();
                if(n==4)host.retryEditor();
                if(n==5)host.checkFromSketch();
                if(n==6){camera.reset();invalidate();}
            }).show();
    }
    private Button symbol(String sign,String description,OnClickListener action){
        Button b=button(sign,action);
        b.setContentDescription(description);
        b.setTextSize(20);
        b.setBackgroundColor(0xff191a21);
        return b;
    }
    @Override protected void onDetachedFromWindow(){
        pause();super.onDetachedFromWindow();
    }
    @Override protected void onWindowVisibilityChanged(int visibility){
        super.onWindowVisibilityChanged(visibility);
        if(visibility!=VISIBLE && tick!=null)pause();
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
        LinearLayout top=new LinearLayout(host);
        Button name=button("Boceto",v->frameMenu());
        name.setTextColor(0xffff977c);
        top.addView(name);
        top.addView(symbol("↶","Deshacer",v->{
            if(previous==null||playing)return;
            Bitmap tmp=paper.copy(Bitmap.Config.RGB_565,false);
            ink.drawBitmap(previous,0,0,null);
            previous=tmp;save();
        }));
        top.addView(symbol("⛶","Solo lienzo",v->{
            int state=colors.getVisibility()==VISIBLE?GONE:VISIBLE;
            colors.setVisibility(state);controls.setVisibility(state);
            strip.setVisibility(state);size.setVisibility(state);
        }));
        top.addView(button("Editor",v->host.retryEditor()));
        top.addView(symbol("⋯","Opciones",v->frameMenu()));
        layout.addView(top,new LinearLayout.LayoutParams(-1,dp(44)));
        layout.addView(this,new LinearLayout.LayoutParams(-1,0,1));
        strip=new LinearLayout(host);
        play=symbol("▶","Reproducir o pausar",v->{
            if(playing){pause();return;}
            if(frames.size()==1){Toast.makeText(host,"Añade otro fotograma con +",Toast.LENGTH_SHORT).show();return;}
            playing=true;play.setText("Ⅱ");tick.run();
        });
        strip.addView(play);
        strip.addView(symbol("‹","Anterior",v->{pause();select((index+frames.size()-1)%frames.size());}));
        counter=button("",v->frameMenu());
        strip.addView(counter);
        strip.addView(symbol("›","Siguiente",v->{pause();select((index+1)%frames.size());}));
        strip.addView(symbol("+","Fotograma al final",v->append(false)));
        layout.addView(strip,new LinearLayout.LayoutParams(-1,dp(44)));
        select(0);
        colors = new LinearLayout(host);
        for (int color : new int[]{0xff24213d,0xfffb795f,0xfff7c558,0xff4aa888,0xff376fc2,0xff865ed6,0xffffffff}) {
            Button b = button("●", v -> brush.setColor(color));
            b.setBackgroundColor(0xff252630);
            b.setContentDescription(color==Color.WHITE?"Borrador":String.format("#%06X",color&0xffffff));
            b.setTextColor(color);
            b.setTextSize(28);
            colors.addView(b);
        }
        layout.addView(colors,new LinearLayout.LayoutParams(-1,dp(42)));
        size = new SeekBar(host);
        size.setMax(119);size.setProgress(10);
        size.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar bar,int value,boolean user) { brush.setStrokeWidth(value+1); }
            public void onStartTrackingTouch(SeekBar bar) {}
            public void onStopTrackingTouch(SeekBar bar) {}
        });
        layout.addView(size,new LinearLayout.LayoutParams(-1,dp(40)));
        controls = new LinearLayout(host);
        controls.addView(button("Guía",v->{onion=!onion;invalidate();}));
        controls.addView(button("GIF",v->exportGif()));
        controls.addView(button("Limpiar",v -> {
            pause();previous=paper.copy(Bitmap.Config.RGB_565,false);ink.drawColor(Color.WHITE);save();
        }));
        controls.addView(button("PNG",v -> {
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            paper.compress(Bitmap.CompressFormat.PNG,100,data);
            host.saveBytes("Boceto.png","image/png",data.toByteArray());
        }));

        layout.addView(controls,new LinearLayout.LayoutParams(-1,dp(44)));
        host.setContentView(layout);
    }
    private int dp(int value){ return Math.round(value*getResources().getDisplayMetrics().density); }
    private void save(){
        invalidate();
        AtomicFile file=file(index);
        Bitmap frozen=paper.copy(Bitmap.Config.RGB_565,false);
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
    @Override protected void onSizeChanged(int w,int h,int oldW,int oldH){
        super.onSizeChanged(w,h,oldW,oldH);
        camera.reset();
    }
    @Override protected void onDraw(Canvas screen){
        float k = Math.min((getWidth()-24f)/1080,(getHeight()-24f)/1350);
        float cx=getWidth()/2f,cy=getHeight()/2f;
        area.set(cx-540*k,cy-675*k,cx+540*k,cy+675*k);
        screen.save();
        screen.concat(camera);
        screen.drawBitmap(paper,null,area,bitmapPaint);
        if(!playing&&onion&&index>0){
            Paint ghost=new Paint(Paint.ANTI_ALIAS_FLAG);
            // Use inverse luminance as coverage so white paper stays transparent.
            ghost.setColorFilter(new ColorMatrixColorFilter(new float[]{
                0,0,0,0,234,
                0,0,0,0,73,
                0,0,0,0,106,
                -.12f,-.24f,-.04f,0,102
            }));
            ghost.setFilterBitmap(true);
            screen.drawBitmap(frames.get(index-1),null,area,ghost);
        }
        screen.restore();
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        if(playing){pause();return true;}
        int action=e.getActionMasked();
        if(action==MotionEvent.ACTION_DOWN) navigating=false;
        if(action==MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount()==2){
            // Cancel the tentative dot before starting a two-finger transform.
            if(drawing){
                ink.drawBitmap(previous,0,0,null);
                previous=earlier;
                earlier=null;
                drawing=false;
            }
            navigating=true;
            initial.set(camera);
            fingers[0]=e.getX(0); fingers[1]=e.getY(0);
            fingers[2]=e.getX(1); fingers[3]=e.getY(1);
            invalidate();
            return true;
        }
        if(navigating){
            if(action==MotionEvent.ACTION_MOVE && e.getPointerCount()==2){
                float[] destination={e.getX(0),e.getY(0),e.getX(1),e.getY(1)};
                Matrix delta=new Matrix(), next=new Matrix();
                if(delta.setPolyToPoly(fingers,0,destination,0,2)){
                    next.setConcat(delta,initial);
                    float zoom=next.mapRadius(1);
                    if(zoom>=.15f && zoom<=12f)camera.set(next);
                    invalidate();
                }
            }
            if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL)navigating=false;
            return true;
        }
        float[] location={e.getX(),e.getY()};
        if(area.isEmpty()||!camera.invert(inverse))return true;
        inverse.mapPoints(location);
        float nx=(location[0]-area.left)*1080/area.width();
        float ny=(location[1]-area.top)*1350/area.height();
        if(action==MotionEvent.ACTION_DOWN) {
            if(!area.contains(location[0],location[1]))return true;
            earlier=previous;
            previous=paper.copy(Bitmap.Config.RGB_565,false);
            x=nx;y=ny;drawing=true;ink.drawPoint(x,y,brush);
        }
        if(!drawing)return true;
        if(action==MotionEvent.ACTION_MOVE||action==MotionEvent.ACTION_UP){
            ink.drawLine(x,y,nx,ny,brush);x=nx;y=ny;
        }
        if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL){
            drawing=false;earlier=null;save();
        }
        invalidate();
        return true;
    }
}
