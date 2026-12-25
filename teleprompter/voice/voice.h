// The sound of the teleprompter: clears noise, evens out the volume, makes a voice fuller and clearer.
// The iPhone app builds this directly; the page uses it as WebAssembly (see build.sh).
#ifndef VOICE_H
#define VOICE_H

typedef struct Voice Voice;

/// Sound comes in at `rate` and goes out at 48000, one channel, values from -1 to 1.
Voice *voice_new(double rate);
void voice_free(Voice *v);
/// Each one 0 or 1.
void voice_set(Voice *v, int clean, int even, int full);
/// Takes `n` samples, gives back how many it wrote. `out` needs room for voice_room(n).
int voice_run(Voice *v, const float *in, int n, float *out);
int voice_room(Voice *v, int n);
/// Seconds from the first sample of the next `in` to the first of its `out`. Below zero: the
/// sound that comes out was heard a little earlier.
double voice_offset(const Voice *v);

#endif
