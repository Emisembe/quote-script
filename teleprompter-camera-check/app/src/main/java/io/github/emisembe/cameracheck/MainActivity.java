package io.github.emisembe.cameracheck;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.SurfaceTexture;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.Surface;
import android.view.TextureView;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** May an app on this phone use the front and the back camera at the same time? */
public class MainActivity extends Activity {
    private static final int[][] SIZES = {{1920, 1080}, {1280, 720}, {640, 480}};

    private TextView answer, details;
    private Button again;
    private TextureView backView, frontView;
    private final AtomicInteger backCount = new AtomicInteger(), frontCount = new AtomicInteger();
    private HandlerThread thread;
    private Handler handler;
    private volatile int run; // a newer run ends the older one
    private Thread worker;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        int gap = dp(14);
        LinearLayout all = new LinearLayout(this);
        all.setOrientation(LinearLayout.VERTICAL);
        all.setPadding(gap, gap, gap, gap);
        answer = text(24, Color.WHITE);
        all.addView(answer);
        LinearLayout pictures = new LinearLayout(this);
        backView = view(backCount);
        frontView = view(frontCount);
        int w = (getResources().getDisplayMetrics().widthPixels - 3 * gap) / 2, h = w * 16 / 9;
        LinearLayout.LayoutParams left = new LinearLayout.LayoutParams(w, h), right = new LinearLayout.LayoutParams(w, h);
        right.leftMargin = gap;
        pictures.addView(backView, left);
        pictures.addView(frontView, right);
        LinearLayout.LayoutParams room = new LinearLayout.LayoutParams(-1, -2);
        room.topMargin = room.bottomMargin = gap;
        all.addView(pictures, room);
        details = text(15, 0xFFCCCCCC);
        details.setTextIsSelectable(true);
        all.addView(details);
        again = new Button(this);
        again.setText("Test again");
        again.setOnClickListener(v -> begin());
        all.addView(again, room);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.addView(all);
        setContentView(scroll);
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(int size, int color) {
        TextView t = new TextView(this);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.START);
        return t;
    }

    private TextureView view(AtomicInteger count) {
        TextureView v = new TextureView(this);
        v.setSurfaceTextureListener(new TextureView.SurfaceTextureListener() {
            @Override public void onSurfaceTextureAvailable(SurfaceTexture s, int w, int h) { }
            @Override public void onSurfaceTextureSizeChanged(SurfaceTexture s, int w, int h) { }
            @Override public boolean onSurfaceTextureDestroyed(SurfaceTexture s) { return true; }
            @Override public void onSurfaceTextureUpdated(SurfaceTexture s) { count.incrementAndGet(); }
        });
        return v;
    }

    private boolean asked;

    @Override
    protected void onResume() {
        super.onResume();
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) begin();
        else if (!asked) {
            asked = true;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, 1);
        } else {
            say("Please allow the camera", Color.WHITE, "The test needs both cameras. Nothing is recorded or saved.");
            again.setText("Open the settings of this app");
            again.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))));
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        run++; // lets go of the cameras
    }

    private void say(String big, int color, String small) {
        runOnUiThread(() -> {
            answer.setText(big);
            answer.setTextColor(color);
            details.setText(small);
        });
    }

    private void begin() {
        int mine = ++run;
        Thread before = worker;
        again.setText("Test again");
        again.setOnClickListener(v -> begin());
        again.setEnabled(false);
        say("Testing both cameras…", Color.WHITE, "This takes up to a minute. Please keep the app open.");
        worker = new Thread(() -> {
            try {
                if (before != null) before.join(8000);
                test(mine);
            } catch (InterruptedException ignored) {
            } catch (Exception e) {
                if (run == mine) finish(mine, false, new StringBuilder("The test itself broke: " + e));
            }
        });
        worker.start();
    }

    /** One opened camera and what became of it. */
    private class Cam extends CameraDevice.StateCallback {
        final String id;
        final CountDownLatch opened = new CountDownLatch(1), closed = new CountDownLatch(1);
        volatile CameraDevice device;
        volatile String why = "";

        Cam(String id) { this.id = id; }

        void open(CameraManager m) {
            try {
                m.openCamera(id, this, handler);
                if (!opened.await(6, TimeUnit.SECONDS) && why.isEmpty()) why = "no answer";
            } catch (CameraAccessException e) {
                why = e.getReason() == CameraAccessException.MAX_CAMERAS_IN_USE ? "MAX_CAMERAS_IN_USE" : e.getReason() == CameraAccessException.CAMERA_IN_USE ? "CAMERA_IN_USE" : "error " + e.getReason();
            } catch (Exception e) {
                why = e.getClass().getSimpleName();
            }
        }

        void close() throws InterruptedException {
            if (device == null) return;
            device.close();
            closed.await(3, TimeUnit.SECONDS);
        }

        @Override public void onOpened(CameraDevice d) { device = d; opened.countDown(); }
        @Override public void onClosed(CameraDevice d) { closed.countDown(); }
        @Override public void onDisconnected(CameraDevice d) { why = "switched off by the phone"; device = d; opened.countDown(); }
        @Override public void onError(CameraDevice d, int code) {
            why = code == ERROR_MAX_CAMERAS_IN_USE ? "MAX_CAMERAS_IN_USE" : code == ERROR_CAMERA_IN_USE ? "CAMERA_IN_USE" : code == ERROR_CAMERA_DISABLED ? "CAMERA_DISABLED" : "camera error " + code;
            device = d;
            opened.countDown();
        }

        /** Starts the picture. Empty when it runs, otherwise why not. */
        String start(TextureView view, int w, int h) throws InterruptedException {
            SurfaceTexture texture = view.getSurfaceTexture();
            if (texture == null) return "no place on the screen";
            texture.setDefaultBufferSize(w, h);
            Surface surface = new Surface(texture);
            CountDownLatch ready = new CountDownLatch(1);
            String[] bad = {"no answer"};
            try {
                CaptureRequest.Builder wish = device.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
                wish.addTarget(surface);
                device.createCaptureSession(Collections.singletonList(surface), new CameraCaptureSession.StateCallback() {
                    @Override public void onConfigured(CameraCaptureSession s) {
                        try {
                            s.setRepeatingRequest(wish.build(), null, handler);
                            bad[0] = "";
                        } catch (Exception e) {
                            bad[0] = e.getClass().getSimpleName();
                        }
                        ready.countDown();
                    }
                    @Override public void onConfigureFailed(CameraCaptureSession s) { bad[0] = "size refused"; ready.countDown(); }
                }, handler);
                ready.await(6, TimeUnit.SECONDS);
            } catch (Exception e) {
                return e.getClass().getSimpleName();
            }
            return bad[0];
        }
    }

    private void test(int mine) throws Exception {
        thread = new HandlerThread("cameras");
        thread.start();
        handler = new Handler(thread.getLooper());
        CameraManager m = getSystemService(CameraManager.class);
        StringBuilder log = new StringBuilder();
        log.append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append(", Android ").append(Build.VERSION.RELEASE).append('\n');
        for (int i = 0; i < 50 && run == mine && (!backView.isAvailable() || !frontView.isAvailable()); i++) Thread.sleep(100);

        List<String> backs = new ArrayList<>(), fronts = new ArrayList<>();
        for (String id : m.getCameraIdList()) {
            Integer facing = m.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING);
            if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) backs.add(id);
            if (facing != null && facing == CameraCharacteristics.LENS_FACING_FRONT) fronts.add(id);
        }
        log.append("Back cameras: ").append(backs).append(", front cameras: ").append(fronts).append('\n');

        // What the phone maker promises.
        List<String[]> pairs = new ArrayList<>();
        boolean flag = getPackageManager().hasSystemFeature("android.hardware.camera.concurrent");
        if (Build.VERSION.SDK_INT >= 30) {
            for (Set<String> set : m.getConcurrentCameraIds()) {
                for (String b : backs) for (String f : fronts) if (set.contains(b) && set.contains(f)) pairs.add(new String[]{b, f});
            }
        }
        boolean listed = !pairs.isEmpty();
        log.append("The phone says it can: ").append(listed ? "yes" : "no").append(flag ? " (feature on)" : " (feature off)").append('\n');
        // What it really does, promised or not.
        for (String b : backs) for (String f : fronts) {
            boolean known = false;
            for (String[] p : pairs) known |= p[0].equals(b) && p[1].equals(f);
            if (!known) pairs.add(new String[]{b, f});
        }
        // For testing this app: the same camera twice can never work.
        if (getIntent().getBooleanExtra("same", false) && !backs.isEmpty()) {
            pairs.clear();
            pairs.add(new String[]{backs.get(0), backs.get(0)});
        }

        boolean good = false;
        Cam back = null, front = null;
        search:
        for (int p = 0; p < Math.min(pairs.size(), 6); p++) {
            String[] pair = pairs.get(p);
            for (int[] size : SIZES) {
                if (run != mine) break search;
                String name = "Back " + pair[0] + " + front " + pair[1];
                // Both are opened first, and only then started. That is the order Android asks for.
                back = new Cam(pair[0]);
                front = new Cam(pair[1]);
                back.open(m);
                if (back.why.isEmpty()) front.open(m);
                Thread.sleep(400);
                if (!back.why.isEmpty() || !front.why.isEmpty()) {
                    log.append(name).append(": not together (").append(back.why.isEmpty() ? "front: " + front.why : "back: " + back.why).append(")\n");
                    back.close();
                    front.close();
                    break; // a smaller picture does not change that
                }
                String one = back.start(backView, size[0], size[1]), two = one.isEmpty() ? front.start(frontView, size[0], size[1]) : "";
                if (one.isEmpty() && two.isEmpty()) {
                    Thread.sleep(1500);
                    backCount.set(0);
                    frontCount.set(0);
                    long from = System.nanoTime();
                    for (int i = 0; i < 40 && run == mine; i++) Thread.sleep(100);
                    double seconds = (System.nanoTime() - from) / 1e9;
                    long b = Math.round(backCount.get() / seconds), f = Math.round(frontCount.get() / seconds);
                    log.append(name).append(", ").append(size[0]).append(" x ").append(size[1]).append(": ").append(b).append(" and ").append(f).append(" pictures a second");
                    if (!back.why.isEmpty() || !front.why.isEmpty()) log.append(" (").append(back.why).append(front.why).append(')');
                    log.append('\n');
                    if (b >= 8 && f >= 8 && back.why.isEmpty() && front.why.isEmpty()) { good = true; break search; }
                } else {
                    log.append(name).append(", ").append(size[0]).append(" x ").append(size[1]).append(": ").append(one.isEmpty() ? "front: " + two : "back: " + one).append('\n');
                }
                back.close();
                front.close();
            }
        }
        if (run == mine) finish(mine, good, log);
        while (good && run == mine) Thread.sleep(100); // both pictures stay on the screen
        if (back != null) back.close();
        if (front != null) front.close();
        thread.quitSafely();
    }

    private void finish(int mine, boolean good, StringBuilder log) {
        Log.i("CameraCheck", "RESULT " + (good ? "YES" : "NO") + " | " + log.toString().trim().replace("\n", " | "));
        say(good ? "YES. Both cameras work at the same time." : "NO. This phone does not give both cameras to an app at the same time.",
                good ? 0xFF7CFC9A : 0xFFFFB454, "Please send a screenshot of this page.\n\n" + log);
        runOnUiThread(() -> again.setEnabled(true));
    }
}
