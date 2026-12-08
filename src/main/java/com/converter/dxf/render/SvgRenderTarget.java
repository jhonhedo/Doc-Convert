package com.converter.dxf.render;

import java.awt.Color;
import java.awt.geom.AffineTransform;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.PathIterator;
import java.awt.geom.Point2D;
import java.awt.geom.Rectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.imageio.ImageIO;

/**
 * Emits layered, viewBox-bounded, lineweight-accurate vector SVG from the shared CAD entity walk.
 */
public final class SvgRenderTarget implements CadRenderTarget {

    private final double viewWidthUser;
    private final double viewHeightUser;
    private final double widthMm;
    private final double heightMm;
    private final double userUnitsPerMm;
    private final CadConversionOptions options;
    private final Map<String, StringBuilder> layerGroups = new LinkedHashMap<>();
    private final StringBuilder defs = new StringBuilder();
    private String currentLayer = "0";
    private int clipCounter = 0;

    public SvgRenderTarget(Rectangle2D renderBounds, CadConversionOptions options) {
        this.options = options != null ? options : new CadConversionOptions();
        double bw = Math.max(1e-3, renderBounds.getWidth());
        double bh = Math.max(1e-3, renderBounds.getHeight());
        double aspect = bw / bh;

        // Long side = 297 mm (A4 reference sheet), user space long side = 1000 units
        if (aspect >= 1.0) {
            this.widthMm = 297.0;
            this.heightMm = 297.0 / aspect;
            this.viewWidthUser = 1000.0;
            this.viewHeightUser = 1000.0 / aspect;
        } else {
            this.heightMm = 297.0;
            this.widthMm = 297.0 * aspect;
            this.viewHeightUser = 1000.0;
            this.viewWidthUser = 1000.0 * aspect;
        }
        this.userUnitsPerMm = this.viewWidthUser / this.widthMm;
    }

    /**
     * Builds the AffineTransform that maps CAD world coordinates (Y-up) into SVG user coordinates (Y-down)
     * with a 3% margin around the extents.
     */
    public AffineTransform createWorldToSvgTransform(Rectangle2D renderBounds) {
        double bw = Math.max(1e-3, renderBounds.getWidth());
        double bh = Math.max(1e-3, renderBounds.getHeight());
        double marginX = viewWidthUser * 0.03;
        double marginY = viewHeightUser * 0.03;
        double availW = viewWidthUser - 2.0 * marginX;
        double availH = viewHeightUser - 2.0 * marginY;
        double scale = Math.min(availW / bw, availH / bh);

        double cx = renderBounds.getCenterX();
        double cy = renderBounds.getCenterY();
        double svgCx = viewWidthUser / 2.0;
        double svgCy = viewHeightUser / 2.0;

        AffineTransform xf = new AffineTransform();
        xf.translate(svgCx, svgCy);
        xf.scale(scale, -scale);
        xf.translate(-cx, -cy);
        return xf;
    }

    public double getUserUnitsPerMm() {
        return userUnitsPerMm;
    }

    @Override
    public void beginLayer(String layerName) {
        this.currentLayer = (layerName == null || layerName.trim().isEmpty()) ? "0" : layerName.trim();
        layerGroups.computeIfAbsent(this.currentLayer, k -> new StringBuilder());
    }

    @Override
    public void endLayer() {
        // Layer builders stay open so interleaved entities on the same layer group together cleanly
    }

    private StringBuilder activeBuilder() {
        return layerGroups.computeIfAbsent(currentLayer, k -> new StringBuilder());
    }

    private Color resolveColor(Color c) {
        if (options.isMonochrome()) {
            return Color.BLACK;
        }
        return c != null ? c : Color.BLACK;
    }

    private static String toHex(Color c) {
        return String.format(Locale.US, "#%02X%02X%02X", c.getRed(), c.getGreen(), c.getBlue());
    }

    private static String fmt(double v) {
        if (Math.abs(v) < 1e-6) return "0";
        return String.format(Locale.US, "%.3f", v).replaceAll("\\.?0+$", "");
    }

    private static String escapeXml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private static String sanitizeLayerId(String layerName) {
        String clean = layerName.replaceAll("[^A-Za-z0-9_-]", "_");
        if (clean.isEmpty()) clean = "0";
        return "layer-" + clean;
    }

    private String pathToSvgD(Path2D path, AffineTransform xform) {
        StringBuilder d = new StringBuilder();
        PathIterator it = path.getPathIterator(xform);
        double[] c = new double[6];
        while (!it.isDone()) {
            int seg = it.currentSegment(c);
            switch (seg) {
                case PathIterator.SEG_MOVETO:
                    d.append('M').append(fmt(c[0])).append(' ').append(fmt(c[1])).append(' ');
                    break;
                case PathIterator.SEG_LINETO:
                    d.append('L').append(fmt(c[0])).append(' ').append(fmt(c[1])).append(' ');
                    break;
                case PathIterator.SEG_QUADTO:
                    d.append('Q').append(fmt(c[0])).append(' ').append(fmt(c[1])).append(' ')
                     .append(fmt(c[2])).append(' ').append(fmt(c[3])).append(' ');
                    break;
                case PathIterator.SEG_CUBICTO:
                    d.append('C').append(fmt(c[0])).append(' ').append(fmt(c[1])).append(' ')
                     .append(fmt(c[2])).append(' ').append(fmt(c[3])).append(' ')
                     .append(fmt(c[4])).append(' ').append(fmt(c[5])).append(' ');
                    break;
                case PathIterator.SEG_CLOSE:
                    d.append("Z ");
                    break;
            }
            it.next();
        }
        return d.toString().trim();
    }

    @Override
    public void drawPath(Path2D path, AffineTransform xform, Color strokeColor, double strokeWidthMm) {
        String d = pathToSvgD(path, xform);
        if (d.isEmpty()) return;
        Color c = resolveColor(strokeColor);
        double sw = Math.max(0.05, strokeWidthMm) * userUnitsPerMm;
        activeBuilder().append("    <path d=\"").append(d)
                .append("\" fill=\"none\" stroke=\"").append(toHex(c))
                .append("\" stroke-width=\"").append(fmt(sw))
                .append("\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n");
    }

    @Override
    public void fillPath(Path2D path, AffineTransform xform, Color fillColor, boolean evenOdd) {
        String d = pathToSvgD(path, xform);
        if (d.isEmpty()) return;
        Color c = resolveColor(fillColor);
        activeBuilder().append("    <path d=\"").append(d)
                .append("\" fill=\"").append(toHex(c))
                .append(evenOdd ? "\" fill-rule=\"evenodd\"" : "\"")
                .append(" stroke=\"none\"/>\n");
    }

    @Override
    public void drawHatchLines(Path2D clipPath, List<Line2D.Double> lines, AffineTransform xform,
                               Color strokeColor, double strokeWidthMm, boolean linesInTargetCoords) {
        if (lines == null || lines.isEmpty()) return;
        String clipD = pathToSvgD(clipPath, xform);
        if (clipD.isEmpty()) return;

        String clipId = "hatch-clip-" + (++clipCounter);
        defs.append("    <clipPath id=\"").append(clipId).append("\"><path d=\"")
            .append(clipD).append("\" clip-rule=\"evenodd\"/></clipPath>\n");

        StringBuilder d = new StringBuilder();
        for (Line2D.Double l : lines) {
            Point2D p1 = linesInTargetCoords ? l.getP1() : xform.transform(l.getP1(), null);
            Point2D p2 = linesInTargetCoords ? l.getP2() : xform.transform(l.getP2(), null);
            d.append('M').append(fmt(p1.getX())).append(' ').append(fmt(p1.getY()))
             .append('L').append(fmt(p2.getX())).append(' ').append(fmt(p2.getY())).append(' ');
        }

        Color c = resolveColor(strokeColor);
        double sw = Math.max(0.05, strokeWidthMm) * userUnitsPerMm;
        activeBuilder().append("    <path d=\"").append(d.toString().trim())
                .append("\" clip-path=\"url(#").append(clipId)
                .append(")\" fill=\"none\" stroke=\"").append(toHex(c))
                .append("\" stroke-width=\"").append(fmt(sw)).append("\"/>\n");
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
        double fontSize = Math.max(0.5, height * effectiveScale);
        // SVG Y-axis points downward; negate CAD angle to preserve upright orientation
        double svgRotDeg = -Math.toDegrees(Math.atan2(-textMatrix.getShearY(), textMatrix.getScaleX()));

        Color c = resolveColor(color);
        String transformAttr = Math.abs(svgRotDeg) > 0.05
                ? String.format(Locale.US, "translate(%s,%s) rotate(%s)", fmt(tx), fmt(ty), fmt(svgRotDeg))
                : String.format(Locale.US, "translate(%s,%s)", fmt(tx), fmt(ty));

        activeBuilder().append("    <text transform=\"").append(transformAttr)
                .append("\" font-family=\"Helvetica, Arial, sans-serif\" font-size=\"").append(fmt(fontSize))
                .append("\" fill=\"").append(toHex(c)).append("\">")
                .append(escapeXml(text)).append("</text>\n");
    }

    @Override
    public void drawRasterImage(BufferedImage image, AffineTransform localMatrix, AffineTransform xform) throws IOException {
        if (image == null) return;
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(image, "PNG", baos);
        String b64 = Base64.getEncoder().encodeToString(baos.toByteArray());

        AffineTransform total = new AffineTransform(xform);
        total.concatenate(localMatrix);
        // Image unit square in CAD goes (0,0)-(1,1) Y-up; flip Y for SVG image top-left
        double[] m = new double[6];
        total.getMatrix(m);
        activeBuilder().append(String.format(Locale.US,
                "    <image width=\"1\" height=\"1\" preserveAspectRatio=\"none\" transform=\"matrix(%s %s %s %s %s %s) translate(0,1) scale(1,-1)\" href=\"data:image/png;base64,%s\"/>\n",
                fmt(m[0]), fmt(m[1]), fmt(m[2]), fmt(m[3]), fmt(m[4]), fmt(m[5]), b64));
    }

    public String toSvgString() {
        StringBuilder sb = new StringBuilder(16384);
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append(String.format(Locale.US,
                "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%smm\" height=\"%smm\" viewBox=\"0 0 %s %s\">\n",
                fmt(widthMm), fmt(heightMm), fmt(viewWidthUser), fmt(viewHeightUser)));

        if (defs.length() > 0) {
            sb.append("  <defs>\n").append(defs).append("  </defs>\n");
        }

        for (Map.Entry<String, StringBuilder> entry : layerGroups.entrySet()) {
            if (entry.getValue().length() == 0) continue;
            String rawName = entry.getKey();
            sb.append("  <g id=\"").append(escapeXml(sanitizeLayerId(rawName)))
              .append("\" data-layer=\"").append(escapeXml(rawName)).append("\">\n")
              .append(entry.getValue())
              .append("  </g>\n");
        }
        sb.append("</svg>\n");
        return sb.toString();
    }
}
