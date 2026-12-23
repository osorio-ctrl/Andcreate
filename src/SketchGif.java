package io.github.osorioctrl.andcreate;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** GIF89a for the native recovery sketchbook. Uses bounded blocks of literal LZW codes. */
final class SketchGif {
    private final ByteArrayOutputStream out = new ByteArrayOutputStream();
    private final int width, height;

    SketchGif(int w,int h) {
        width=w;
        height=h;
        ascii("GIF89a");
        word(w);word(h);
        bytes(0xf7,0,0);
        for(int i=0;i<256;i++)bytes((i>>5)*255/7,((i>>2)&7)*255/7,(i&3)*85);
        bytes(0x21,0xff,11); ascii("NETSCAPE2.0");bytes(3,1,0,0,0);
    }
    private void ascii(String s){
        byte[] raw=s.getBytes(StandardCharsets.US_ASCII);
        out.write(raw,0,raw.length);
    }
    private void bytes(int... values){for(int value:values)out.write(value);}
    private void word(int n){bytes(n,n>>8);}
    void frame(int[] pixels,int centiseconds){
        if(pixels.length!=width*height)throw new IllegalArgumentException();
        bytes(0x21,0xf9,4,0);word(centiseconds);bytes(0,0,0x2c,0,0,0,0);
        word(width);word(height);bytes(0,8);
        int pending=0,bits=0,count=0;
        byte[] block=new byte[255];
        // Reset before the decoder grows its code width beyond nine bits.
        for(int i=0;i<=pixels.length;i++){
            if(i%224==0){
                pending|=256<<bits;
                block[count++]=(byte)pending;
                pending>>>=8;
                bits++;
                if(count==255){out.write(count);out.write(block,0,count);count=0;}
                if(bits==8){
                    block[count++]=(byte)pending;
                    pending=bits=0;
                    if(count==255){out.write(count);out.write(block,0,count);count=0;}
                }
            }
            int code=257;
            if(i<pixels.length){
                int rgb=pixels[i];
                code=((rgb>>16)&224)|((rgb>>11)&28)|((rgb>>6)&3);
            }
            pending|=code<<bits;
            bits+=9;
            while(bits>=8){
                block[count++]=(byte)pending;
                if(count==255){out.write(count);out.write(block,0,count);count=0;}
                pending>>>=8;bits-=8;
            }
        }
        if(bits>0)block[count++]=(byte)pending;
        if(count!=0){out.write(count);out.write(block,0,count);}
        out.write(0);
    }
    byte[] finish(){out.write(0x3b);return out.toByteArray();}
}
