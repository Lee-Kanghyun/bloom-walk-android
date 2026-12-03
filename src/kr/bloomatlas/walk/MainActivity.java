package kr.bloomatlas.walk;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net",BASE="https://"+HOST+"/";
    private WebView map;
    private String[] keys;
    private boolean visible,startAfterPermission;
    private Location located;
    private LocationListener oneFix;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final BroadcastReceiver updates=new BroadcastReceiver(){
        public void onReceive(Context c,Intent intent){emitState();}
    };
    static String[] catalog(Context c,boolean ids){
        try(InputStream in=c.getAssets().open("kinds.json"); Scanner scan=new Scanner(in,"UTF-8")){
            JSONArray a=new JSONArray(scan.useDelimiter("\\A").next());
            String[] out=new String[a.length()];
            for(int i=0;i<out.length;i++)out[i]=a.getJSONArray(i).getString(ids?0:1);
            return out;
        }catch(Exception e){throw new IllegalStateException(e);}
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);WalkService.channels(this);keys=catalog(this,true);
        getWindow().setStatusBarColor(Color.rgb(37,78,56));
        map=new WebView(this);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(37,78,56));frame.addView(map);
        if(Build.VERSION.SDK_INT>=35)frame.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets b=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(b.left,b.top,b.right,b.bottom);return insets;
        });
        setContentView(frame);
        WebSettings settings=map.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setGeolocationEnabled(false);
        map.addJavascriptInterface(new WalkBridge(),"BloomWalk");
        map.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                if(!local(uri))return null;
                String path=uri.getPath();
                if(path==null||path.contains("..")||path.contains("\\"))return missing();
                if(path.equals("/"))path="/index.html";
                String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".html")?"text/html":
                    path.endsWith(".json")||path.endsWith(".webmanifest")?"application/json":path.endsWith(".png")?"image/png":
                    path.endsWith(".svg")?"image/svg+xml":path.endsWith(".webp")?"image/webp":"application/octet-stream";
                try{return new WebResourceResponse(mime,"UTF-8",getAssets().open("web"+path));}
                catch(IOException ex){return missing();}
            }
            private WebResourceResponse missing(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),null);}
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                // Only the bundled HTML can host the native bridge; links open in the user's browser.
                if(local(uri)&&("/".equals(uri.getPath())||"/index.html".equals(uri.getPath())))return false;
                if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(uri.getScheme())&&!local(uri)){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public void onPageFinished(WebView view,String url){emitState();}
        });
        map.loadUrl(initialUrl(getIntent()));
        IntentFilter filter=new IntentFilter(WalkService.UPDATE);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(updates,filter,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(updates,filter);
    }
    private static boolean local(Uri uri){return "https".equals(uri.getScheme())&&HOST.equals(uri.getHost())&&uri.getPort()==-1;}
    private String initialUrl(Intent intent){
        double lat=intent.getDoubleExtra("lat",Double.NaN),lng=intent.getDoubleExtra("lng",Double.NaN);
        return Math.abs(lat)<=85&&Math.abs(lng)<=180?BASE+"?lat="+lat+"&lng="+lng:BASE;
    }
    @Override public void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(intent.hasExtra("lat"))map.loadUrl(initialUrl(intent));}
    @Override public void onResume(){super.onResume();visible=true;emitState();}
    @Override public void onPause(){visible=false;super.onPause();}
    @Override public void onDestroy(){
        unregisterReceiver(updates);cancelOneFix();main.removeCallbacksAndMessages(null);
        map.removeJavascriptInterface("BloomWalk");map.destroy();super.onDestroy();
    }
    private void emitState(){if(map!=null&&visible)map.evaluateJavascript("window.dispatchEvent(new Event('walkstate'))",null);}
    private void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();emitState();}
    final class WalkBridge {
        @JavascriptInterface public String state(){
            JSONObject o=new JSONObject();
            try{
                o.put("running",WalkService.running);o.put("message",WalkService.status);
                Location p=WalkService.last!=null?WalkService.last:located;
                if(p!=null){o.put("lat",p.getLatitude());o.put("lng",p.getLongitude());}
            }catch(JSONException ignored){}
            return o.toString();
        }
        @JavascriptInterface public void configure(String json,int radius){
            long mask=0;
            try{
                JSONArray a=new JSONArray(json);
                for(int i=0;i<a.length();i++)for(int j=0;j<keys.length;j++)if(keys[j].equals(a.optString(i)))mask|=1L<<j;
            }catch(JSONException e){return;}
            SharedPreferences p=WalkService.prefs(MainActivity.this);
            int r=Math.min(3000,Math.max(100,radius));
            if(p.getLong("mask",-1)==mask&&p.getInt("radius",0)==r)return;
            p.edit().putLong("mask",mask).putInt("radius",r).apply();
            if(WalkService.running)runOnUiThread(()->{if(visible&&WalkService.running)startService(new Intent(MainActivity.this,WalkService.class));});
        }
        @JavascriptInterface public void start(){runOnUiThread(()->{if(visible)permissions(true);});}
        @JavascriptInterface public void stop(){runOnUiThread(()->{
            if(visible&&WalkService.running)startService(new Intent(MainActivity.this,WalkService.class).setAction(WalkService.STOP));
        });}
        @JavascriptInterface public void locate(){runOnUiThread(()->{if(visible)permissions(false);});}
    }
    private void permissions(boolean walking){
        startAfterPermission=walking;
        ArrayList<String> missing=new ArrayList<>();
        if(!WalkService.hasLocation(this)){missing.add(Manifest.permission.ACCESS_FINE_LOCATION);missing.add(Manifest.permission.ACCESS_COARSE_LOCATION);}
        if(walking&&Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)missing.add(Manifest.permission.POST_NOTIFICATIONS);
        if(!missing.isEmpty())requestPermissions(missing.toArray(new String[0]),4);
        else proceed(walking);
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(request,permissions,grants);if(request==4&&grants.length>0)proceed(startAfterPermission);
    }
    private void proceed(boolean walking){
        if(!WalkService.hasLocation(this)||walking&&!WalkService.canNotify(this)){
            new AlertDialog.Builder(this).setMessage("산책 알림에는 정확한 위치와 알림 권한이 필요해요. 앱 설정에서 허용해 주세요.")
                .setNegativeButton("닫기",null).setPositiveButton("앱 설정",(d,w)->startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())))).show();return;
        }
        LocationManager lm=getSystemService(LocationManager.class);
        if(!lm.isProviderEnabled(LocationManager.GPS_PROVIDER)&&!lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)){
            new AlertDialog.Builder(this).setMessage("휴대폰 위치 기능을 켜 주세요.").setPositiveButton("위치 설정",(d,w)->startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))).setNegativeButton("닫기",null).show();return;
        }
        if(walking){
            if(WalkService.prefs(this).getLong("mask",0)==0){message("먼저 모종을 선택해 주세요.");return;}
            try{startForegroundService(new Intent(this,WalkService.class));}catch(RuntimeException e){message("앱을 연 상태에서 산책을 다시 시작해 주세요.");}
        }else locateOnce(lm);
    }
    private void cancelOneFix(){
        if(oneFix!=null){getSystemService(LocationManager.class).removeUpdates(oneFix);oneFix=null;}
    }
    private void locateOnce(LocationManager lm){
        cancelOneFix();
        Location current=WalkService.last;
        if(current!=null&&SystemClock.elapsedRealtimeNanos()-current.getElapsedRealtimeNanos()<30000000000L){emitState();return;}
        LocationListener listener=new LocationListener(){
            public void onLocationChanged(Location l){located=l;cancelOneFix();emitState();}
            public void onStatusChanged(String provider,int status,Bundle extras){}
            public void onProviderEnabled(String provider){}
            public void onProviderDisabled(String provider){}
        };
        oneFix=listener;
        for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER})
            if(lm.isProviderEnabled(provider))lm.requestLocationUpdates(provider,0,0,listener,Looper.getMainLooper());
        main.postDelayed(()->{if(oneFix==listener){cancelOneFix();message("위치를 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요.");}},25000);
    }
}
