package com.converter.dxf.render;

import com.converter.dxf.render.hatch.DynamicHatchRuleEngine;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Shared conversion options across PDF, SVG, PNG, JPG, and DWG->DXF pipelines.
 */
public final class CadConversionOptions {

    public enum BackgroundMode {
        WHITE, BLACK, TRANSPARENT;

        public static BackgroundMode parse(String raw, BackgroundMode fallback) {
            if (raw == null || raw.trim().isEmpty()) return fallback;
            switch (raw.trim().toLowerCase()) {
                case "white": return WHITE;
                case "black": return BLACK;
                case "transparent": return TRANSPARENT;
                default: return fallback;
            }
        }
    }

    private DynamicHatchRuleEngine hatchEngine = DynamicHatchRuleEngine.getDisabledEngine();
    private Set<String> includeLayers = Collections.emptySet();
    private Set<String> excludeLayers = Collections.emptySet();
    private boolean monochrome = false;
    private int dpi = 300;
    private BackgroundMode background = BackgroundMode.WHITE;
    private int maxPixelDim = 16000;
    private float jpgQuality = 0.90f;
    private String dxfVersion = "2013";

    public DynamicHatchRuleEngine getHatchEngine() { return hatchEngine; }
    public CadConversionOptions setHatchEngine(DynamicHatchRuleEngine hatchEngine) {
        this.hatchEngine = hatchEngine != null ? hatchEngine : DynamicHatchRuleEngine.getDisabledEngine();
        return this;
    }

    public Set<String> getIncludeLayers() { return includeLayers; }
    public CadConversionOptions setIncludeLayers(Set<String> includeLayers) {
        this.includeLayers = normalizeSet(includeLayers);
        return this;
    }

    public Set<String> getExcludeLayers() { return excludeLayers; }
    public CadConversionOptions setExcludeLayers(Set<String> excludeLayers) {
        this.excludeLayers = normalizeSet(excludeLayers);
        return this;
    }

    public boolean isMonochrome() { return monochrome; }
    public CadConversionOptions setMonochrome(boolean monochrome) {
        this.monochrome = monochrome;
        return this;
    }

    public int getDpi() { return dpi; }
    public CadConversionOptions setDpi(int dpi) {
        if (dpi == 150 || dpi == 300 || dpi == 600) {
            this.dpi = dpi;
        } else {
            this.dpi = Math.max(72, Math.min(600, dpi));
        }
        return this;
    }

    public BackgroundMode getBackground() { return background; }
    public CadConversionOptions setBackground(BackgroundMode background) {
        this.background = background != null ? background : BackgroundMode.WHITE;
        return this;
    }

    public int getMaxPixelDim() { return maxPixelDim; }
    public CadConversionOptions setMaxPixelDim(int maxPixelDim) {
        this.maxPixelDim = Math.max(64, Math.min(16000, maxPixelDim));
        return this;
    }

    public float getJpgQuality() { return jpgQuality; }
    public CadConversionOptions setJpgQuality(float jpgQuality) {
        this.jpgQuality = Math.max(0.1f, Math.min(1.0f, jpgQuality));
        return this;
    }

    public String getDxfVersion() { return dxfVersion; }
    public CadConversionOptions setDxfVersion(String dxfVersion) {
        if (dxfVersion != null && !dxfVersion.trim().isEmpty()) {
            this.dxfVersion = dxfVersion.trim().toUpperCase();
        }
        return this;
    }

    public boolean isLayerIncluded(String layerName) {
        String norm = (layerName == null || layerName.trim().isEmpty()) ? "0" : layerName.trim().toUpperCase();
        if (!includeLayers.isEmpty() && !includeLayers.contains(norm)) {
            return false;
        }
        if (!excludeLayers.isEmpty() && excludeLayers.contains(norm)) {
            return false;
        }
        return true;
    }

    public static Set<String> parseLayerCsv(String csv) {
        if (csv == null || csv.trim().isEmpty()) return Collections.emptySet();
        Set<String> out = new HashSet<>();
        for (String part : csv.split(",")) {
            String t = part.trim().toUpperCase();
            if (!t.isEmpty()) out.add(t);
        }
        return out;
    }

    private static Set<String> normalizeSet(Set<String> in) {
        if (in == null || in.isEmpty()) return Collections.emptySet();
        Set<String> out = new HashSet<>();
        for (String s : in) {
            if (s != null && !s.trim().isEmpty()) out.add(s.trim().toUpperCase());
        }
        return out;
    }
}
