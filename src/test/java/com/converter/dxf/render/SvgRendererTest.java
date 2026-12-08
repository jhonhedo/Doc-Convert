package com.converter.dxf.render;

import com.converter.dxf.DxfToPdfConverter;
import com.converter.dxf.render.hatch.DynamicHatchRuleEngine;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Unit tests for SvgRenderTarget and shared entity-walking pass across all CAD entity types.
 */
public class SvgRendererTest {

    private static String wrapEntities(String layersSection, String blocksSection, String entitiesSection) {
        return "0\nSECTION\n2\nHEADER\n0\nENDSEC\n" +
               "0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n" +
               layersSection +
               "0\nENDTAB\n0\nENDSEC\n" +
               "0\nSECTION\n2\nBLOCKS\n" +
               blocksSection +
               "0\nENDSEC\n" +
               "0\nSECTION\n2\nENTITIES\n" +
               entitiesSection +
               "0\nENDSEC\n0\nEOF\n";
    }

    @Test
    void testLineEntityAndViewBox() throws Exception {
        String dxf = wrapEntities("", "", "0\nLINE\n8\nWALLS\n10\n0\n20\n0\n11\n100\n21\n50\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("<svg "));
        assertTrue(svg.contains("viewBox=\"0 0 1000 "));
        assertTrue(svg.contains("<path d=\"M"));
    }

    @Test
    void testLwPolylineWithBulge() throws Exception {
        String dxf = wrapEntities("", "",
                "0\nLWPOLYLINE\n8\n0\n90\n2\n70\n0\n10\n0\n20\n0\n42\n1.0\n10\n100\n20\n0\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("C"), "Bulge arc should emit cubic Bezier curve commands");
    }

    @Test
    void testCircleEntity() throws Exception {
        String dxf = wrapEntities("", "", "0\nCIRCLE\n8\n0\n10\n50\n20\n50\n40\n25\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("<path d=\"M"));
        assertTrue(svg.contains("C"), "Circle should emit Bezier arcs");
    }

    @Test
    void testArcEntity() throws Exception {
        String dxf = wrapEntities("", "", "0\nARC\n8\nDOORS\n10\n0\n20\n0\n40\n40\n50\n0\n51\n90\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("id=\"layer-DOORS\""));
        assertTrue(svg.contains("C"));
    }

    @Test
    void testEllipseEntity() throws Exception {
        String dxf = wrapEntities("", "", "0\nELLIPSE\n8\n0\n10\n50\n20\n50\n11\n40\n21\n0\n40\n0.5\n41\n0\n42\n6.283185\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("<path d=\"M"));
    }

    @Test
    void testSplineEntity() throws Exception {
        String dxf = wrapEntities("", "",
                "0\nSPLINE\n8\nCURVES\n70\n8\n71\n3\n72\n8\n73\n4\n" +
                "40\n0\n40\n0\n40\n0\n40\n0\n40\n1\n40\n1\n40\n1\n40\n1\n" +
                "10\n0\n20\n0\n10\n30\n20\n80\n10\n70\n20\n20\n10\n100\n20\n60\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("id=\"layer-CURVES\""));
        assertTrue(svg.contains("<path d=\"M"));
    }

    @Test
    void testTextAndMtextEntities() throws Exception {
        String dxf = wrapEntities("", "",
                "0\nTEXT\n8\nANNO\n10\n10\n20\n20\n40\n5\n1\nROOM 101\n" +
                "0\nMTEXT\n8\nANNO\n10\n10\n20\n40\n40\n5\n1\nLINE A\\PLINE B\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("ROOM 101"));
        assertTrue(svg.contains("LINE A"));
        assertTrue(svg.contains("LINE B"));
    }

    @Test
    void testInsertNestedBlockTransform() throws Exception {
        String blocks = "0\nBLOCK\n2\nINNER\n10\n0\n20\n0\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n10\n21\n0\n0\nENDBLK\n" +
                        "0\nBLOCK\n2\nOUTER\n10\n0\n20\n0\n0\nINSERT\n8\n0\n2\nINNER\n10\n20\n20\n30\n41\n2\n42\n2\n50\n90\n0\nENDBLK\n";
        String entities = "0\nINSERT\n8\nFURNITURE\n2\nOUTER\n10\n100\n20\n100\n";
        String dxf = wrapEntities("", blocks, entities);
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("id=\"layer-FURNITURE\""));
        assertTrue(svg.contains("<path d=\"M"));
    }

    @Test
    void testDimensionRenderedFromBlock() throws Exception {
        String blocks = "0\nBLOCK\n2\n*D1\n10\n0\n20\n0\n0\nLINE\n8\nDIM\n10\n0\n20\n10\n11\n50\n21\n10\n0\nTEXT\n8\nDIM\n10\n25\n20\n12\n40\n3\n1\n50.0\n0\nENDBLK\n";
        String entities = "0\nDIMENSION\n8\nDIM\n2\n*D1\n10\n50\n20\n10\n11\n25\n21\n12\n";
        String dxf = wrapEntities("", blocks, entities);
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svg.contains("id=\"layer-DIM\""));
        assertTrue(svg.contains("50.0"));
    }

    @Test
    void testHatchSolidAndPattern() throws Exception {
        String solidHatch = "0\nHATCH\n8\nFILLS\n2\nSOLID\n70\n1\n71\n0\n91\n1\n92\n3\n72\n0\n73\n1\n93\n4\n" +
                "10\n0\n20\n0\n10\n50\n20\n0\n10\n50\n20\n50\n10\n0\n20\n50\n";
        String patHatch = "0\nHATCH\n8\nPATS\n2\nANSI31\n70\n0\n71\n0\n41\n1\n91\n1\n92\n3\n72\n0\n73\n1\n93\n4\n" +
                "10\n60\n20\n0\n10\n110\n20\n0\n10\n110\n20\n50\n10\n60\n20\n50\n";
        String dxf = wrapEntities("", "", solidHatch + patHatch);
        CadConversionOptions opts = new CadConversionOptions()
                .setHatchEngine(new DynamicHatchRuleEngine(true));
        String svg = DxfToPdfConverter.convertToSvg(dxf, opts);
        assertTrue(svg.contains("fill-rule=\"evenodd\""), "Solid hatch should emit evenodd fill");
        assertTrue(svg.contains("<clipPath id=\"hatch-clip-"), "Pattern hatch should emit clipPath");
    }

    @Test
    void testLayerGroupingAndFiltering() throws Exception {
        String layers = "0\nLAYER\n2\nWALLS\n62\n1\n370\n50\n0\nLAYER\n2\nGRID\n62\n8\n370\n15\n";
        String entities = "0\nLINE\n8\nWALLS\n10\n0\n20\n0\n11\n100\n21\n0\n" +
                          "0\nLINE\n8\nGRID\n10\n0\n20\n50\n11\n100\n21\n50\n";
        String dxf = wrapEntities(layers, "", entities);
        String svgAll = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions());
        assertTrue(svgAll.contains("<g id=\"layer-WALLS\" data-layer=\"WALLS\">"));
        assertTrue(svgAll.contains("<g id=\"layer-GRID\" data-layer=\"GRID\">"));

        String svgFiltered = DxfToPdfConverter.convertToSvg(dxf,
                new CadConversionOptions().setExcludeLayers(Collections.singleton("GRID")));
        assertTrue(svgFiltered.contains("data-layer=\"WALLS\""));
        assertFalse(svgFiltered.contains("data-layer=\"GRID\""));
    }

    @Test
    void testLineweightConversionAndMonochrome() throws Exception {
        String dxf = wrapEntities("", "",
                "0\nLINE\n8\n0\n62\n1\n370\n100\n10\n0\n20\n0\n11\n100\n21\n0\n" +
                "0\nLINE\n8\n0\n62\n1\n370\n25\n10\n0\n20\n20\n11\n100\n21\n20\n");
        String svg = DxfToPdfConverter.convertToSvg(dxf, new CadConversionOptions().setMonochrome(true));
        assertTrue(svg.contains("stroke=\"#000000\""), "Monochrome should convert ACI red to #000000");
        assertFalse(svg.contains("stroke=\"#FF0000\""));

        Matcher m = Pattern.compile("stroke-width=\"([0-9.]+)\"").matcher(svg);
        assertTrue(m.find());
        double w1 = Double.parseDouble(m.group(1));
        assertTrue(m.find());
        double w2 = Double.parseDouble(m.group(1));
        assertEquals(4.0, w1 / w2, 0.05, "1.00mm stroke should be 4x wider than 0.25mm stroke in user units");
    }
}
