package kr.bloomatlas.walk;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import java.io.*;
import java.util.*;

final class Places implements Closeable {
    final SQLiteDatabase db;
    Places(Context context) throws IOException {
        File file=new File(context.getFilesDir(),"places-v3.db");
        if(!file.exists()){
            File staging=new File(context.getFilesDir(),"places.tmp");
            try(InputStream in=context.getAssets().open("places.db"); OutputStream out=new FileOutputStream(staging)){
                byte[] buf=new byte[65536]; int n;
                while((n=in.read(buf))!=-1)out.write(buf,0,n);
            }
            if(!staging.renameTo(file))throw new IOException("후보 데이터 설치 실패");
        }
        db=SQLiteDatabase.openDatabase(file.toString(),null,SQLiteDatabase.OPEN_READONLY|SQLiteDatabase.NO_LOCALIZED_COLLATORS);
        context.deleteFile("places-v1.db");
        context.deleteFile("places-v2.db");
    }
    static final class Hit {
        final long id,mask; final String name; final double lat,lng,distance;
        Hit(Cursor c,double d,long selected){id=c.getLong(0);mask=c.getLong(1)&selected;name=c.getString(2);lat=c.getDouble(3);lng=c.getDouble(4);distance=d;}
    }
    List<Hit> near(double lat,double lng,int radius,long selected,Set<Long> entered){
        Set<Long> remaining=new HashSet<>(); List<Hit> hits=new ArrayList<>();
        double dy=(radius+60)/Geometry.METRES,dx=dy/Math.max(.02,Math.cos(Math.toRadians(lat)));
        // Only Korean grid coordinates are encoded. Avoid aliased integers outside the extract.
        if(lat<32-dy||lat>39+dy||lng<124-dx||lng>133+dx){entered.clear();return hits;}
        StringJoiner cells=new StringJoiner(",");
        for(int level=0;level<=5;level++){
            double size=.04*Math.pow(4,level);
            for(int y=(int)Math.floor((lat-dy)/size);y<=Math.floor((lat+dy)/size);y++)
                for(int x=(int)Math.floor((lng-dx)/size);x<=Math.floor((lng+dx)/size);x++)
                    cells.add(Long.toString(level*100000000L+y*10000L+x));
        }
        String query="SELECT id,mask,name,lat,lng,shape FROM places WHERE id IN (SELECT place FROM cells WHERE cell IN ("+cells+")) AND mask & CAST(? AS INTEGER) AND north>=? AND south<=? AND east>=? AND west<=?";
        String[] args={Long.toString(selected),String.valueOf(lat-dy),String.valueOf(lat+dy),String.valueOf(lng-dx),String.valueOf(lng+dx)};
        try(Cursor c=db.rawQuery(query,args)){
            while(c.moveToNext()){
                long id=c.getLong(0);boolean already=entered.contains(id);
                double d=Geometry.distance(lat,lng,c.getDouble(3),c.getDouble(4),c.getString(5));
                if(d<=radius||(already&&d<=radius+60)){
                    remaining.add(id);
                    if(!already)hits.add(new Hit(c,d,selected));
                }
            }
        }
        entered.clear();entered.addAll(remaining);
        hits.sort(Comparator.comparingDouble(h->h.distance));
        return hits;
    }
    public void close(){db.close();}
}
