package kr.bloomatlas.walk;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import java.io.IOException;
import java.util.*;

public final class WalkService extends Service implements LocationListener {
    static final String UPDATE="kr.bloomatlas.walk.STATE", WALK="walk", HITS="nearby", STOP="stop";
    static final int ONGOING=1, ENTRY=2;
    static volatile boolean running;
    static volatile Location last;
    static volatile String status="산책을 시작하면 게임 중이나 화면 잠금 중에도 국내 후보지를 알려드려요.";
    private HandlerThread thread;
    private Handler worker;
    private LocationManager location;
    private Places places;
    private final Set<Long> entered=new HashSet<>();
    private long lastAcceptedTime;
    private volatile boolean closed;
    private String[] names;
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("walk",MODE_PRIVATE);}
    static void channels(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        n.createNotificationChannel(new NotificationChannel(WALK,"산책 진행 상태",NotificationManager.IMPORTANCE_LOW));
        n.createNotificationChannel(new NotificationChannel(HITS,"모종 근접 알림",NotificationManager.IMPORTANCE_HIGH));
    }
    static boolean canNotify(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        return n.areNotificationsEnabled()&&n.getNotificationChannel(HITS).getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    static boolean hasLocation(Context c){return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
    static void signal(Context c){c.sendBroadcast(new Intent(UPDATE).setPackage(c.getPackageName()));}
    @Override public void onCreate(){
        super.onCreate();channels(this);names=MainActivity.catalog(this,false);
        location=getSystemService(LocationManager.class);
        thread=new HandlerThread("walk-locations");thread.start();worker=new Handler(thread.getLooper());
    }
    private PendingIntent open(Places.Hit hit){
        Intent intent=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if(hit!=null)intent.putExtra("lat",hit.lat).putExtra("lng",hit.lng);
        return PendingIntent.getActivity(this,hit==null?0:1,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private Notification ongoing(){
        PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,WalkService.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,WALK).setSmallIcon(R.drawable.sprout).setContentTitle("모종 산책 중")
            .setContentText(status).setContentIntent(open(null)).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null,"산책 종료",stop).build()).build();
    }
    private void state(String message){
        boolean changed=!message.equals(status);status=message;
        if(changed && running && !closed)getSystemService(NotificationManager.class).notify(ONGOING,ongoing());
        signal(this);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if((intent!=null&&STOP.equals(intent.getAction()))||
           (intent==null&&!prefs(this).getBoolean("requested",false))){
            finishWalk("산책을 종료했어요.");return START_NOT_STICKY;
        }
        if(!hasLocation(this)||!canNotify(this)){finishWalk("위치와 알림 권한을 확인한 뒤 산책을 시작해 주세요.");return START_NOT_STICKY;}
        boolean wasRunning=running;
        try{
            if(!wasRunning){
                status="현재 위치를 확인하고 있어요.";
                startForeground(ONGOING,ongoing());running=true;
                prefs(this).edit().putBoolean("requested",true).apply();
                // GPS continues delivering in a user-started location foreground service.
                int providers=0;
                for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}){
                    if(location.getAllProviders().contains(provider)){
                        location.requestLocationUpdates(provider,5000L,6f,this,thread.getLooper());providers++;
                    }
                }
                if(providers==0){finishWalk("사용할 수 있는 위치 센서가 없어요.");return START_NOT_STICKY;}
            }else if(last!=null){
                worker.post(()->{Location fix=last;if(fix!=null)check(fix,true);});
            }
            signal(this);return START_STICKY;
        }catch(RuntimeException ex){finishWalk("산책을 시작할 수 없어요. 위치 권한과 휴대폰 위치 설정을 확인해 주세요.");return START_NOT_STICKY;}
    }
    private void finishWalk(String message){
        closed=true;running=false;status=message;last=null;
        prefs(this).edit().putBoolean("requested",false).apply();
        stopForeground(STOP_FOREGROUND_REMOVE);signal(this);stopSelf();
    }
    @Override public void onLocationChanged(Location fix){check(fix,false);}
    private void check(Location fix,boolean settingsChanged){
        if(closed||!running)return;
        long timestamp=fix.getElapsedRealtimeNanos();
        if(SystemClock.elapsedRealtimeNanos()-timestamp>90000000000L||(!settingsChanged&&timestamp<=lastAcceptedTime))return;
        SharedPreferences s=prefs(this);
        int radius=s.getInt("radius",500);long mask=s.getLong("mask",0);
        if(fix.hasAccuracy()&&fix.getAccuracy()>Math.max(75,Math.min(radius,250))){
            if(last==null||SystemClock.elapsedRealtimeNanos()-lastAcceptedTime>30000000000L)state("정확한 위치 신호를 기다리고 있어요.");
            return;
        }
        lastAcceptedTime=timestamp;last=fix;
        try{
            if(!canNotify(this)||!hasLocation(this)){finishWalk("알림 또는 위치 권한이 꺼져 산책을 종료했어요.");return;}
            if(places==null)places=new Places(this);
            double lat=fix.getLatitude(),lng=fix.getLongitude();
            List<Places.Hit> hits=places.near(lat,lng,radius,mask,entered);
            if(closed||!running)return;
            state(mask==0?"선택한 모종이 없어요.":lat<32||lat>39||lng<124||lng>133?"국내 후보지 데이터 범위 밖이에요.":"국내 후보지 감지 중 · 반경 "+radius+" m");
            if(hits.isEmpty())return;
            Places.Hit hit=hits.get(0);StringJoiner labels=new StringJoiner("·");
            for(int i=0;i<names.length;i++)if((hit.mask&(1L<<i))!=0)labels.add(names[i]);
            String body=labels+" · "+Math.round(hit.distance)+" m"+(hits.size()>1?" · 외 "+(hits.size()-1)+"곳":"");
            Notification entry=new Notification.Builder(this,HITS).setSmallIcon(R.drawable.sprout)
                .setContentTitle(hit.name).setContentText(body).setContentIntent(open(hit)).setAutoCancel(true)
                .setCategory(Notification.CATEGORY_EVENT).build();
            getSystemService(NotificationManager.class).notify(ENTRY,entry);
        }catch(IOException|RuntimeException ex){if(!closed)finishWalk("국내 후보지 감지를 중단했어요. 저장 공간과 위치 권한을 확인해 주세요.");}
    }
    @Override public void onProviderDisabled(String provider){if(!closed)state("위치 신호를 확인하고 있어요.");}
    @Override public void onProviderEnabled(String provider){}
    @Override public void onStatusChanged(String provider,int status,Bundle extras){}
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public void onDestroy(){
        closed=true;running=false;
        try{location.removeUpdates(this);}catch(RuntimeException ignored){}
        worker.post(()->{if(places!=null)places.close();});thread.quitSafely();
        signal(this);super.onDestroy();
    }
}
