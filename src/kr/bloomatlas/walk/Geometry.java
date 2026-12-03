package kr.bloomatlas.walk;

/** Minimum distance to a point, line, or polygon with holes. Paths use OSM coordinates at 1e-5 degrees. */
final class Geometry {
    static final double METRES = Math.PI * 6371008.8 / 180;
    static double distance(double lat, double lng, double centerLat, double centerLng, String paths) {
        double dx = METRES * Math.cos(Math.toRadians(lat));
        if (paths.isEmpty()) return Math.hypot((centerLng-lng)*dx, (centerLat-lat)*METRES);
        double best = Double.POSITIVE_INFINITY;
        boolean insideOuter=false, insideHole=false;
        int i=0;
        while (i < paths.length()) {
            char role=paths.charAt(i++);
            int firstY=0, firstX=0, y=0, x=0, n=0;
            boolean inside=false;
            double ax=0, ay=0;
            while(i<paths.length() && paths.charAt(i)!='\n') {
                for(int axis=0;axis<2;axis++) {
                    int v=0, shift=0, b;
                    do { b=paths.charAt(i++)-63; v|=(b&31)<<shift; shift+=5; } while(b>=32);
                    int delta=(v>>>1)^-(v&1);
                    if(axis==0)y+=delta; else x+=delta;
                }
                double bx=(x/100000.0-lng)*dx, by=(y/100000.0-lat)*METRES;
                if(n++==0){ firstX=x; firstY=y; }
                else {
                    if((ay>0)!=(by>0) && ax-ay*(bx-ax)/(by-ay)>0) inside=!inside;
                    double vx=bx-ax, vy=by-ay, len=vx*vx+vy*vy;
                    double t=len==0?0:Math.max(0,Math.min(1,-(ax*vx+ay*vy)/len));
                    double px=ax+t*vx, py=ay+t*vy;
                    best=Math.min(best,px*px+py*py);
                }
                ax=bx; ay=by;
            }
            if(n>=4 && firstX==x && firstY==y && inside){
                if(role=='o')insideOuter=true;
                if(role=='i')insideHole=true;
            }
            i++;
        }
        if(insideOuter && !insideHole)return 0;
        return Double.isInfinite(best)?Math.hypot((centerLng-lng)*dx,(centerLat-lat)*METRES):Math.sqrt(best);
    }
}
