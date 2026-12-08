package com.converter.dxf.server;

import com.converter.dxf.DxfToPdfConverter;
import com.converter.dxf.parser.DxfTokenizer;
import com.converter.dxf.render.CadConversionOptions;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 10-file integration & benchmark suite across /dxf-to-svg, /dwg-to-svg, /dxf-to-png,
 * /dwg-to-png, /dxf-to-jpg, and /dwg-to-dxf, saving outputs to /test-output.
 */
public class CadFormatsIntegrationTest {

    private static DxfServer server;
    private static int port;
    private static Path testOutDir;

    @BeforeAll
    static void startServer() throws Exception {
        port = 18910 + new Random().nextInt(500);
        server = new DxfServer("127.0.0.1", port);
        server.start();
        testOutDir = Paths.get("test-output");
        Files.createDirectories(testOutDir);
    }

    @AfterAll
    static void stopServer() {
        if (server != null) server.stop(0);
    }

    private static byte[] readResourceOrFile(String path) throws IOException {
        return Files.readAllBytes(Paths.get(path));
    }

    private static byte[] generateLargeDxf(int lineCount) {
        StringBuilder sb = new StringBuilder(lineCount * 60);
        sb.append("0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n");
        for (int i = 0; i < lineCount; i++) {
            double x1 = (i % 500) * 2.0;
            double y1 = (i / 500) * 2.0;
            sb.append("0\nLINE\n8\nLAYER_").append(i % 4)
              .append("\n10\n").append(x1).append("\n20\n").append(y1)
              .append("\n11\n").append(x1 + 1.5).append("\n21\n").append(y1 + 1.2).append("\n");
        }
        sb.append("0\nENDSEC\n0\nEOF\n");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static HttpURLConnection postBinary(String path, byte[] body, String filename) throws IOException {
        String sep = path.contains("?") ? "&" : "?";
        URL url = new URL("http://127.0.0.1:" + port + path + sep + "filename=" + filename);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/octet-stream");
        try (OutputStream os = conn.getOutputStream()) {
            os.write(body);
        }
        return conn;
    }

    private static byte[] readAll(InputStream is) throws IOException {
        if (is == null) return new byte[0];
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int r;
        while ((r = is.read(buf)) != -1) baos.write(buf, 0, r);
        return baos.toByteArray();
    }

    @Test
    void testTenFileSuiteAndSaveToTestOutput() throws Exception {
        Map<String, byte[]> validDxfs = new LinkedHashMap<>();
        validDxfs.put("01_simple_lines.dxf",
                ("0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n" +
                 "0\nLINE\n8\nWALLS\n10\n0\n20\n0\n11\n200\n21\n100\n0\nENDSEC\n0\nEOF\n").getBytes(StandardCharsets.UTF_8));
        validDxfs.put("02_nested_blocks.dxf",
                ("0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nSECTION\n2\nBLOCKS\n" +
                 "0\nBLOCK\n2\nCHAIR\n10\n0\n20\n0\n0\nCIRCLE\n8\nFURN\n10\n0\n20\n0\n40\n5\n0\nENDBLK\n" +
                 "0\nBLOCK\n2\nDESK_SET\n10\n0\n20\n0\n0\nINSERT\n8\nFURN\n2\nCHAIR\n10\n10\n20\n10\n0\nENDBLK\n" +
                 "0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nINSERT\n8\nFURN\n2\nDESK_SET\n10\n50\n20\n50\n0\nENDSEC\n0\nEOF\n").getBytes(StandardCharsets.UTF_8));
        validDxfs.put("03_hatches.dxf", readResourceOrFile("src/test/resources/test_hatch.dxf"));
        validDxfs.put("04_mtext.dxf", readResourceOrFile("src/test/resources/test_text_alignment.dxf"));
        validDxfs.put("05_splines.dxf", readResourceOrFile("src/test/resources/test_spline_ellipse.dxf"));
        byte[] largeDxf = generateLargeDxf(420000); // ~21 MB (near 25 MB limit)
        validDxfs.put("06_large_drawing.dxf", largeDxf);
        validDxfs.put("07_r12_ascii.dxf",
                ("0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n" +
                 "0\nLINE\n8\n0\n10\n0\n20\n0\n11\n100\n21\n80\n0\nCIRCLE\n8\n0\n10\n50\n20\n40\n40\n20\n" +
                 "0\nENDSEC\n0\nEOF\n").getBytes(StandardCharsets.UTF_8));

        // 08: Binary DXF header
        byte[] binaryDxf = "AutoCAD Binary DXF\r\n\u001a\0binary_payload".getBytes(StandardCharsets.ISO_8859_1);
        // 09: Recent DWG magic header (AC1032 = AutoCAD 2018+)
        byte[] recentDwg = "AC1032_dummy_dwg_binary_payload".getBytes(StandardCharsets.US_ASCII);
        // 10: Corrupt DXF
        byte[] corruptDxf = "NOT_A_VALID_DXF_CONTENT".getBytes(StandardCharsets.UTF_8);

        for (Map.Entry<String, byte[]> e : validDxfs.entrySet()) {
            String name = e.getKey();
            byte[] data = e.getValue();
            boolean isLarge = name.startsWith("06_large");

            long t0 = System.currentTimeMillis();
            Runtime rt = Runtime.getRuntime();
            long memBefore = rt.totalMemory() - rt.freeMemory();

            // 1. DXF -> SVG
            String extraQ = name.contains("hatch") ? "?hatchMode=all" : "";
            HttpURLConnection cSvg = postBinary("/api/convert/dxf-to-svg" + extraQ, data, name);
            assertEquals(200, cSvg.getResponseCode(), "SVG failed for " + name);
            byte[] svgBytes = readAll(cSvg.getInputStream());
            String svgStr = new String(svgBytes, StandardCharsets.UTF_8);
            assertTrue(svgStr.contains("<svg ") && svgStr.contains("viewBox="), "Invalid SVG for " + name);
            assertTrue(svgStr.contains("data-layer="), "Missing <g data-layer> in SVG for " + name);
            Files.write(testOutDir.resolve(name.replace(".dxf", ".svg")), svgBytes);

            if (isLarge) {
                long memAfterSvg = rt.totalMemory() - rt.freeMemory();
                System.out.printf("[BENCH] Large DXF (%.2f MB) -> SVG: %d ms, deltaMem=%.2f MB, out=%.2f MB%n",
                        data.length / (1024.0 * 1024.0), System.currentTimeMillis() - t0,
                        Math.max(0, memAfterSvg - memBefore) / (1024.0 * 1024.0), svgBytes.length / (1024.0 * 1024.0));
            }

            // 2. DXF -> PNG (300 DPI)
            long tPng = System.currentTimeMillis();
            HttpURLConnection cPng = postBinary("/api/convert/dxf-to-png?dpi=300&background=white", data, name);
            assertEquals(200, cPng.getResponseCode(), "PNG failed for " + name);
            byte[] pngBytes = readAll(cPng.getInputStream());
            BufferedImage imgPng = ImageIO.read(new ByteArrayInputStream(pngBytes));
            assertNotNull(imgPng, "Invalid PNG image for " + name);
            assertTrue(imgPng.getWidth() <= 16000 && imgPng.getHeight() <= 16000);
            Files.write(testOutDir.resolve(name.replace(".dxf", ".png")), pngBytes);

            if (isLarge) {
                System.out.printf("[BENCH] Large DXF -> PNG (300 DPI, %dx%d): %d ms, out=%.2f MB%n",
                        imgPng.getWidth(), imgPng.getHeight(), System.currentTimeMillis() - tPng,
                        pngBytes.length / (1024.0 * 1024.0));
            }

            // 3. DXF -> JPG
            long tJpg = System.currentTimeMillis();
            HttpURLConnection cJpg = postBinary("/api/convert/dxf-to-jpg?dpi=150", data, name);
            assertEquals(200, cJpg.getResponseCode(), "JPG failed for " + name);
            byte[] jpgBytes = readAll(cJpg.getInputStream());
            BufferedImage imgJpg = ImageIO.read(new ByteArrayInputStream(jpgBytes));
            assertNotNull(imgJpg, "Invalid JPG image for " + name);
            Files.write(testOutDir.resolve(name.replace(".dxf", ".jpg")), jpgBytes);

            if (isLarge) {
                System.out.printf("[BENCH] Large DXF -> JPG (150 DPI, %dx%d): %d ms, out=%.2f MB%n",
                        imgJpg.getWidth(), imgJpg.getHeight(), System.currentTimeMillis() - tJpg,
                        jpgBytes.length / (1024.0 * 1024.0));
            }
        }

        // Verify 08: Binary DXF (currently ASCII-only parser -> returns 400 INVALID_DXF)
        HttpURLConnection cBin = postBinary("/api/convert/dxf-to-svg", binaryDxf, "08_binary.dxf");
        assertEquals(400, cBin.getResponseCode());

        // Verify 09: DWG routes cleanly reject with 422 when LibreDWG unavailable on Windows, or 200/422 on invalid DWG
        for (String dwgPath : new String[]{"/api/convert/dwg-to-svg", "/api/convert/dwg-to-png", "/api/convert/dwg-to-dxf"}) {
            HttpURLConnection cDwg = postBinary(dwgPath, recentDwg, "09_recent.dwg");
            int code = cDwg.getResponseCode();
            assertTrue(code == 422 || code == 200, "Unexpected status " + code + " for " + dwgPath);
        }

        // Verify 10: Corrupt DXF returns clear 400 JSON error
        HttpURLConnection cCorrupt = postBinary("/api/convert/dxf-to-png", corruptDxf, "10_corrupt.dxf");
        assertEquals(400, cCorrupt.getResponseCode());
        String errBody = new String(readAll(cCorrupt.getErrorStream()), StandardCharsets.UTF_8);
        assertTrue(errBody.contains("\"error\""));

        // Verify PNG 16000px cap & transparent background
        byte[] sampleDxf = validDxfs.get("01_simple_lines.dxf");
        byte[] transPng = DxfToPdfConverter.convertToPng(
                new String(sampleDxf, StandardCharsets.UTF_8),
                new CadConversionOptions().setDpi(600).setBackground(CadConversionOptions.BackgroundMode.TRANSPARENT));
        BufferedImage transImg = ImageIO.read(new ByteArrayInputStream(transPng));
        assertTrue(transImg.getColorModel().hasAlpha());
        assertEquals(0, (transImg.getRGB(0, 0) >>> 24));
        assertTrue(transImg.getWidth() <= 16000 && transImg.getHeight() <= 16000);
    }
}
