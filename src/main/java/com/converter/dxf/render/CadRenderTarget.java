package com.converter.dxf.render;

import java.awt.Color;
import java.awt.geom.AffineTransform;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.util.List;

/**
 * Shared graphics interface for walking parsed DXF entities once and emitting
 * vector PDF, layered SVG, or Java2D raster output.
 */
public interface CadRenderTarget {

    default void beginLayer(String layerName) throws IOException {}

    default void endLayer() throws IOException {}

    void drawPath(Path2D path, AffineTransform xform, Color strokeColor, double strokeWidthMm) throws IOException;

    void fillPath(Path2D path, AffineTransform xform, Color fillColor, boolean evenOdd) throws IOException;

    void drawHatchLines(Path2D clipPath, List<Line2D.Double> lines, AffineTransform xform,
                        Color strokeColor, double strokeWidthMm, boolean linesInTargetCoords) throws IOException;

    void drawText(String text, double worldX, double worldY, double height, double rotationRad,
                  AffineTransform xform, Color color) throws IOException;

    void drawRasterImage(BufferedImage image, AffineTransform localMatrix, AffineTransform xform) throws IOException;
}
