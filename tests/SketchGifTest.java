package io.github.osorioctrl.andcreate;

import java.io.ByteArrayInputStream;
import java.util.Arrays;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

/** Read the recovery editor's GIF with an independent decoder on the JVM. */
public final class SketchGifTest {
    public static void main(String[] args) throws Exception {
        int[] colors = {0xffff0000, 0xff00ff00, 0xff0000ff};
        for (int[] size : new int[][]{{1, 1}, {224, 1}, {255, 2}, {384, 480}}) {
            int width = size[0], height = size[1];
            int[] pixels = new int[width * height];
            SketchGif encoder = new SketchGif(width, height);
            for (int color : colors) {
                Arrays.fill(pixels, color);
                encoder.frame(pixels, 17);
            }
            ImageReader reader = ImageIO.getImageReadersByFormatName("gif").next();
            try (ImageInputStream stream = ImageIO.createImageInputStream(
                    new ByteArrayInputStream(encoder.finish()))) {
                reader.setInput(stream);
                if (reader.getNumImages(true) != colors.length) throw new AssertionError("frames");
                for (int i = 0; i < colors.length; i++) {
                    var image = reader.read(i);
                    if (image.getWidth() != width || image.getHeight() != height)
                        throw new AssertionError("size");
                    for (int pixel : image.getRGB(0, 0, width, height, null, 0, width))
                        if (pixel != colors[i]) throw new AssertionError("color");
                }
            } finally {
                reader.dispose();
            }
        }
        System.out.println("OK — GIF nativo, cuatro tamaños y tres fotogramas");
    }
}
