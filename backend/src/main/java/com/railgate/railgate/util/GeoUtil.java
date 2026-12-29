package com.railgate.railgate.util;

public final class GeoUtil {
    private GeoUtil() {}

    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    /**
     * Distance from point P to the straight segment A-B.
     * Returns {distanceKm, t} where t in [0,1] is how far along A->B the closest point lies.
     */
    public static double[] distanceToSegment(double aLat, double aLng, double bLat, double bLng,
                                             double pLat, double pLng) {
        double kx = Math.cos(Math.toRadians(aLat)) * 111.32;
        double ky = 110.57;
        double bx = (bLng - aLng) * kx, by = (bLat - aLat) * ky;
        double px = (pLng - aLng) * kx, py = (pLat - aLat) * ky;
        double len2 = bx * bx + by * by;
        double t = len2 == 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
        double dx = px - t * bx, dy = py - t * by;
        return new double[]{Math.sqrt(dx * dx + dy * dy), t};
    }
}
