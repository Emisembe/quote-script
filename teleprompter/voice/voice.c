#include "voice.h"
#include "rnnoise/rnnoise.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>

#define FRAME 480            // 10 ms, what RNNoise works on
#define AHEAD 240            // the limiter sees 5 ms into the future
#define TAPS 32              // on each side, for another sample rate
#define ROWS 256
#define KEEP 16384           // room for sound that waits

static const double PI = 3.14159265358979323846;

typedef struct { float b0, b1, b2, a1, a2, x1, x2, y1, y2; } Filter;

static float pass(Filter *f, float x) {
  float y = f->b0 * x + f->b1 * f->x1 + f->b2 * f->x2 - f->a1 * f->y1 - f->a2 * f->y2;
  if (fabsf(y) < 1e-15f) y = 0; // numbers that small make a processor very slow
  f->x2 = f->x1; f->x1 = x;
  f->y2 = f->y1; f->y1 = y;
  return y;
}

enum { LOW_CUT, HIGH_CUT, BELL, LOW_SHELF, HIGH_SHELF };

static Filter filter(int kind, double hz, double q, double db) {
  double w = 2 * PI * hz / 48000, c = cos(w), s = sin(w), al = s / (2 * q), A = pow(10, db / 40), r = 2 * sqrt(A) * al;
  double b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  switch (kind) {
    case LOW_CUT: b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
    case HIGH_CUT: b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
    case BELL: b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; break;
    case LOW_SHELF:
      b0 = A * ((A + 1) - (A - 1) * c + r); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - r);
      a0 = (A + 1) + (A - 1) * c + r; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - r; break;
    case HIGH_SHELF:
      b0 = A * ((A + 1) + (A - 1) * c + r); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - r);
      a0 = (A + 1) - (A - 1) * c + r; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - r; break;
  }
  Filter f = { (float)(b0 / a0), (float)(b1 / a0), (float)(b2 / a0), (float)(a1 / a0), (float)(a2 / a0), 0, 0, 0, 0 };
  return f;
}

struct Voice {
  double rate, at;           // at: where the next 48000 sample lies in `wait`
  int clean, even, full;
  float wait[KEEP]; int waiting;       // as it came in
  float (*shape)[2 * TAPS];            // for another sample rate, one row for each place between two samples
  float todo[KEEP]; int ready;         // at 48000, not a whole frame yet
  double came, went;
  DenoiseState *noise;
  float before[FRAME];                 // RNNoise answers one frame late; without it the sound waits as long
  Filter cut, tone[4], hiss;
  float hissing;
  double level, floor, least[5]; int block, count; // how loud now, and the quietest moment of the last 2.5 s
  float open; int since;               // a pause is quieter still, but never dead
  // Even volume
  double loud;                         // how loud this voice is, as power
  int known;                           // frames of speech heard so far
  float gain, squeeze;
  // Limiter
  float late[AHEAD]; int turn;
  float hold[AHEAD + 1]; float down;
};

int voice_room(Voice *v, int n) { return (int)(n * 48000.0 / v->rate) + 2 * FRAME; }

void voice_set(Voice *v, int clean, int even, int full) { v->clean = clean; v->even = even; v->full = full; }

void voice_free(Voice *v) {
  if (!v) return;
  rnnoise_destroy(v->noise);
  free(v->shape);
  free(v);
}

static int shapes(Voice *v) {
  double narrow = v->rate > 48000 ? 48000 / v->rate : 1;
  v->shape = malloc((ROWS + 1) * sizeof *v->shape);
  if (!v->shape) return 0;
  for (int row = 0; row <= ROWS; row++) {
    double all = 0, w[2 * TAPS];
    for (int i = 0; i < 2 * TAPS; i++) {
      double d = i + 1 - TAPS - (double)row / ROWS, z = PI * d * narrow * 0.94;
      w[i] = fabs(d) >= TAPS ? 0 : (fabs(z) < 1e-9 ? 1 : sin(z) / z) * (0.42 + 0.5 * cos(PI * d / TAPS) + 0.08 * cos(2 * PI * d / TAPS));
      all += w[i];
    }
    for (int i = 0; i < 2 * TAPS; i++) v->shape[row][i] = (float)(w[i] / all);
  }
  return 1;
}

Voice *voice_new(double rate) {
  Voice *v = calloc(1, sizeof(Voice));
  if (!v) return 0;
  v->rate = rate;
  v->noise = rnnoise_create(0);
  if (rate != 48000 && !shapes(v)) { voice_free(v); return 0; }
  v->cut = filter(LOW_CUT, 70, 0.707, 0);
  v->tone[0] = filter(LOW_SHELF, 210, 0.7, 3.5);   // body
  v->tone[1] = filter(BELL, 380, 1.0, -2.5);       // less of the hollow sound of a room
  v->tone[2] = filter(BELL, 3200, 0.8, 3.0);       // words are easier to understand
  v->tone[3] = filter(HIGH_SHELF, 9000, 0.7, 2.0); // air
  v->hiss = filter(LOW_CUT, 5500, 0.707, 0);
  for (int i = 0; i < 5; i++) v->least[i] = 1;
  v->gain = v->squeeze = v->down = v->open = 1;
  for (int i = 0; i <= AHEAD; i++) v->hold[i] = 1;
  return v;
}


double voice_offset(const Voice *v) { return (v->went - FRAME - AHEAD) / 48000 - v->came / v->rate; }

static float toward(float now, float goal, float ms) { return goal + (now - goal) * expf(-1000.0f / (48000 * ms)); }

static void work(Voice *v, const float *in, float *out) {
  float big[FRAME], answer[FRAME], x[FRAME], speech = 0;
  if (v->clean || v->even) { // for an even volume it tells where somebody speaks
    for (int i = 0; i < FRAME; i++) big[i] = in[i] * 32768;
    speech = rnnoise_process_frame(v->noise, answer, big);
  }
  // RNNoise can take a steady hiss for a voice until somebody has spoken. A voice goes up
  // and down all the time, so something as loud as its own quietest moment is none.
  int voice = 0;
  if (v->clean || v->even) {
    double power = 1e-8;
    for (int i = 0; i < FRAME; i++) power += answer[i] * answer[i] / (32768.0 * 32768 * FRAME);
    v->level += (power - v->level) * (power > v->level ? 0.5 : 0.2);
    if (++v->count % 50 == 10) v->least[v->block = (v->block + 1) % 5] = v->level;
    if (v->count > 10 && v->level < v->least[v->block]) v->least[v->block] = v->level;
    v->floor = v->least[0]; // the very first tenth of a second is always silent and does not count
    for (int i = 1; i < 5; i++) if (v->least[i] < v->floor) v->floor = v->least[i];
    voice = v->level > v->floor * 5;
  }
  for (int i = 0; i < FRAME; i++) x[i] = v->clean ? answer[i] / 32768 : v->before[i];
  memcpy(v->before, in, sizeof v->before);

  if (v->clean) {
    v->since = voice && speech > 0.15f ? 0 : v->since + 1;
    float goal = v->since > 40 ? 0.15f : 1;
    for (int i = 0; i < FRAME; i++) {
      v->open = toward(v->open, goal, goal > v->open ? 4 : 150);
      x[i] *= v->open;
    }
  }
  if (v->clean || v->full) for (int i = 0; i < FRAME; i++) x[i] = pass(&v->cut, x[i]);
  if (v->full) for (int i = 0; i < FRAME; i++) {
    float y = x[i];
    for (int k = 0; k < 4; k++) y = pass(&v->tone[k], y);
    // An S gets sharp when a voice gets clearer: take that much away again.
    float h = pass(&v->hiss, y), a = fabsf(h);
    v->hissing = toward(v->hissing, a, a > v->hissing ? 1 : 60);
    float much = v->hissing > 0.03f ? 1 - sqrtf(0.03f / v->hissing) : 0;
    x[i] = y - h * (much > 0.6f ? 0.6f : much);
  }
  if (v->even) {
    double power = 0;
    for (int i = 0; i < FRAME; i++) power += x[i] * x[i];
    power /= FRAME;
    // Only speech counts, or a pause would turn up the room.
    if (voice && speech > 0.6f && power > 1e-7) {
      v->known++;
      double part = 1.0 / (v->known < 60 ? v->known : 60); // quickly at first, then over most of a second of speech
      v->loud += (power - v->loud) * part;
    }
    float goal = v->gain;
    if (v->known > 8) {
      goal = (float)sqrt(0.0126 / v->loud); // speech at -19 dB
      if (goal > 8) goal = 8;
      if (goal < 0.25f) goal = 0.25f;
    }
    float ms = goal < v->gain ? 150 : v->known < 100 ? 300 : 600;
    for (int i = 0; i < FRAME; i++) {
      v->gain = toward(v->gain, goal, ms);
      float y = x[i] * v->gain, a = fabsf(y);
      // Loud syllables a little quieter, at once: 2.5 to 1 above -14 dB.
      float want = a > 0.2f ? powf(a / 0.2f, -0.6f) : 1;
      v->squeeze = toward(v->squeeze, want, want < v->squeeze ? 3 : 120);
      x[i] = y * v->squeeze;
    }
  }
  // Never distorted: turned down 5 ms before a peak arrives.
  for (int i = 0; i < FRAME; i++) {
    float a = fabsf(x[i]), need = a > 0.84f ? 0.84f / a : 1, least = 1;
    float y = v->late[v->turn];
    v->late[v->turn] = x[i];
    v->hold[v->turn] = need;
    v->turn = (v->turn + 1) % AHEAD;
    if (need < 1 || v->down < 1) { for (int k = 0; k < AHEAD; k++) if (v->hold[k] < least) least = v->hold[k]; }
    v->down = toward(v->down, least, least < v->down ? 0.9f : 80);
    if (v->down > 0.9999f && least == 1) v->down = 1;
    y *= v->down;
    out[i] = y > 0.98f ? 0.98f : y < -0.98f ? -0.98f : y;
  }
}

// Any other sample rate to 48000, without a dull or metallic sound.
static void other_rate(Voice *v) {
  double step = v->rate / 48000;
  while (v->at + TAPS < v->waiting && v->ready < KEEP) {
    int mid = (int)v->at, row = (int)((v->at - mid) * ROWS);
    float part = (float)((v->at - mid) * ROWS - row), sum = 0;
    const float *a = v->shape[row], *b = v->shape[row + 1];
    for (int i = mid + 1 < TAPS ? TAPS - 1 - mid : 0; i < 2 * TAPS; i++) sum += (a[i] + (b[i] - a[i]) * part) * v->wait[mid + 1 - TAPS + i];
    v->todo[v->ready++] = sum;
    v->at += step;
  }
  int done = (int)v->at - TAPS;
  if (done > 0) {
    memmove(v->wait, v->wait + done, (v->waiting - done) * sizeof(float));
    v->waiting -= done;
    v->at -= done;
  }
}

static int some(Voice *v, const float *in, int n, float *out) {
  int made = 0, from = 0;
  if (v->rate == 48000) {
    memcpy(v->todo + v->ready, in, n * sizeof(float));
    v->ready += n;
  } else {
    memcpy(v->wait + v->waiting, in, n * sizeof(float));
    v->waiting += n;
    other_rate(v);
  }
  v->came += n;
  for (; v->ready - from >= FRAME; from += FRAME, made += FRAME) work(v, v->todo + from, out + made);
  v->ready -= from;
  memmove(v->todo, v->todo + from, v->ready * sizeof(float));
  v->went += made;
  return made;
}

int voice_run(Voice *v, const float *in, int n, float *out) {
  int made = 0;
  for (int at = 0; at < n; at += 1024) made += some(v, in + at, n - at < 1024 ? n - at : 1024, out + made);
  return made;
}
