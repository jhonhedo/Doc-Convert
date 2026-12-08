package com.converter.dxf.render;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.AffineTransform;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.Point2D;
import java.awt.geom.Rectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.List;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;

/**
 * Direct Java2D rasterizer using the shared CAD entity walk for high-DPI PNG and JPG export.
 */
public final class Graphics2DRenderTarget implements CadRenderTarget {

    private final BufferedImage canvas;
    private final Graphics2D g2;
    private final CadConversionOptions options;
    private final double pixelsPerMm;
    private final int widthPx;
    private final int heightPx;

    public Graphics2DRenderTarget(Rectangle2D renderBounds, CadConversionOptions options, boolean isJpg) {
        this.options = options != null ? options : new CadConversionOptions();
        double bw = Math.max(1e-3, renderBounds.getWidth());
        double bh = Math.max(1e-3, renderBounds.getHeight());
        double aspect = bw / bh;

        // Reference A4 long side = 11.69 inches (297 mm) at requested DPI, capped at maxPixelDim (16000 px)
        double longInches = 297.0 / 25.4;
        int dpi = this.options.getDpi();
        int maxCap = this.options.getMaxPixelDim();
        int rawLongPx = Math.min(maxCap, Math.max(64, (int) Math.round(longInches * dpi)));

        int w, h;
        if (aspect >= 1.0) {
            w = rawLongPx;
            h = Math.max(1, (int) Math.round(rawLongPx / aspect));
        } else {
            h = rawLongPx;
            w = Math.max(1, (int) Math.round(rawLongPx * aspect));
        }
        this.widthPx = Math.min(maxCap, w);
        this.heightPx = Math.min(maxCap, h);
        this.pixelsPerMm = dpi / 25.4;

        CadConversionOptions.BackgroundMode bg = this.options.getBackground();
        if (isJpg && bg == CadConversionOptions.BackgroundMode.TRANSPARENT) {
            bg = CadConversionOptions.BackgroundMode.WHITE;
        }

        int imageType = (!isJpg && bg == CadConversionOptions.BackgroundMode.TRANSPARENT)
                ? BufferedImage.TYPE_INT_ARGB
                : BufferedImage.TYPE_INT_RGB;

        this.canvas = new BufferedImage(widthPx, heightPx, imageType);
        this.g2 = canvas.createGraphics();
        this.g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        this.g2.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
        this.g2.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        this.g2.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);

        if (bg == CadConversionOptions.BackgroundMode.WHITE) {
            g2.setColor(Color.WHITE);
            g2.fillRect(0, 0, widthPx, heightPx);
        } else if (bg == CadConversionOptions.BackgroundMode.BLACK) {
            g2.setColor(Color.BLACK);
            g2.fillRect(0, 0, widthPx, heightPx);
        }
    }

    public AffineTransform createWorldToPixelTransform(Rectangle2D renderBounds) {
        double bw = Math.max(1e-3, renderBounds.getWidth());
        double bh = Math.max(1e-3, renderBounds.getHeight());
        double marginX = widthPx * 0.03;
        double marginY = heightPx * 0.03;
        double availW = widthPx - 2.0 * marginX;
        double availH = heightPx - 2.0 * marginY;
        double scale = Math.min(availW / bw, availH / bh);

        AffineTransform xf = new AffineTransform();
        xf.translate(widthPx / 2.0, heightPx / 2.0);
        xf.scale(scale, -scale);
        xf.translate(-renderBounds.getCenterX(), -renderBounds.getCenterY());
        return xf;
    }

    public int getWidthPx() { return widthPx; }
    public int getHeightPx() { return heightPx; }

    private Color resolveColor(Color c) {
        boolean darkBg = options.getBackground() == CadConversionOptions.BackgroundMode.BLACK;
        if (options.isMonochrome()) {
            return darkBg ? Color.WHITE : Color.BLACK;
        }
        Color out = c != null ? c : Color.BLACK;
        if (darkBg && out.getRed() < 30 && out.getGreen() < 30 && out.getBlue() < 30) {
            return Color.WHITE;
        }
        return out;
    }

    @Override
    public void drawPath(Path2D path, AffineTransform xform, Color strokeColor, double strokeWidthMm) {
        Shape transformed = path.createTransformedShape(xform);
        float pxStroke = (float) Math.max(1.0, strokeWidthMm * pixelsPerMm * 0.45);
        g2.setColor(resolveColor(strokeColor));
        g2.setStroke(new BasicStroke(pxStroke, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g2.draw(transformed);
    }

    @Override
    public void fillPath(Path2D path, AffineTransform xform, Color fillColor, boolean evenOdd) {
        Path2D.Double transformed = new Path2D.Double(evenOdd ? Path2D.WIND_EVEN_ODD : Path2D.WIND_NON_ZERO);
        transformed.append(path.getPathIterator(xform), false);
        g2.setColor(resolveColor(fillColor));
        g2.fill(transformed);
    }

    @Override
    public void drawHatchLines(Path2D clipPath, List<Line2D.Double> lines, AffineTransform xform,
                               Color strokeColor, double strokeWidthMm, boolean linesInTargetCoords) {
        if (lines == null || lines.isEmpty()) return;
        Shape oldClip = g2.getClip();
        Path2D.Double clip = new Path2D.Double(Path2D.WIND_EVEN_ODD);
        clip.append(clipPath.getPathIterator(xform), false);
        g2.clip(clip);

        float pxStroke = (float) Math.max(0.8, strokeWidthMm * pixelsPerMm * 0.45);
        g2.setColor(resolveColor(strokeColor));
        g2.setStroke(new BasicStroke(pxStroke));
        for (Line2D.Double l : lines) {
            Point2D p1 = linesInTargetCoords ? l.getP1() : xform.transform(l.getP1(), null);
            Point2D p2 = linesInTargetCoords ? l.getP2() : xform.transform(l.getP2(), null);
            g2.draw(new Line2D.Double(p1, p2));
        }
        g2.setClip(oldClip);
    }

    @Override
    public void drawText(String text, double worldX, double worldY, double height, double rotationRad,
                         AffineTransform xform, Color color) {
        if (text == null || text.isEmpty()) return;
        AffineTransform textMatrix = new AffineTransform(xform);
        textMatrix.translate(worldX, worldY);
        textMatrix.rotate(rotationRad);

        double tx = textMatrix.getTranslateX();
        double ty = textMatrix.getTranslateY();
        double effectiveScale = Math.hypot(textMatrix.getScaleX(), textMatrix.getShearY());
        float fontSize = (float) Math.max(4.0, height * effectiveScale);
        double rot = -Math.atan2(-textMatrix.getShearY(), textMatrix.getScaleX());

        AffineTransform oldXf = g2.getTransform();
        g2.translate(tx, ty);
        g2.rotate(rot);
        g2.setColor(resolveColor(color));
        g2.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, Math.max(1, Math.round(fontSize))));
        g2.drawString(text, 0f, 0f);
        g2.setTransform(oldXf);
    }

    @Override
    public void drawRasterImage(BufferedImage image, AffineTransform localMatrix, AffineTransform xform) {
        if (image == null) return;
        AffineTransform total = new AffineTransform(xform);
        total.concatenate(localMatrix);
        AffineTransform oldXf = g2.getTransform();
        g2.transform(total);
        g2.drawImage(image, 0, 1, 1, 0, 0, 0, image.getWidth(), image.getHeight(), null);
        g2.setTransform(oldXf);
    }

    public byte[] toPngBytes() throws IOException {
        g2.dispose();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(canvas, "PNG", baos);
        return baos.toByteArray();
    }

    public byte[] toJpgBytes() throws IOException {
        g2.dispose();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            ImageIO.write(canvas, "JPG", baos);
            return baos.toByteArray();
        }
        ImageWriter writer = writers.next();
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
            writer.setOutput(ios);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(options.getJpgQuality());
            }
            writer.write(null, new IIOImage(canvas, null, null), param);
        } finally {
            writer.dispose();
        }
        return baos.toByteArray();
    }
}
