#include <CoreImage/CoreImage.h>

// The page's looks, with the same sums, so a look is the same with one camera or two.
// Built together with the app: the iPhone has nothing to prepare while filming.
extern "C" {
namespace coreimage {
    float4 look(sampler img, float lift, float haze, float warm, float rich, float soft, destination dest) {
        const float3 W = float3(0.2126, 0.7152, 0.0722);
        float2 here = dest.coord();
        float3 c = img.sample(img.transform(here)).rgb;
        if (soft > 0.0) {
            // Average only with similar neighbours: smooths skin, keeps edges.
            float3 sum = c;
            float total = 1.0;
            for (int i = 0; i < 8; i++) {
                float f = float(i);
                float a = f * 2.39996;
                float2 there = here + float2(cos(a), sin(a)) * sqrt(f + 1.0) * 2.8;
                float3 n = img.sample(img.transform(there)).rgb;
                float3 d = n - c;
                float w = exp(-dot(d, d) * 180.0);
                sum += n * w;
                total += w;
            }
            c = mix(c, sum / total, soft);
        }
        float veil = 0.12 * haze;
        c = max(c - veil, float3(0.0)) / (1.0 - veil);
        float l = max(dot(c, W), 0.001);
        float k = 2.0 * lift;
        c *= (1.0 + k) / (1.0 + k * l);
        float before = dot(c, W);
        c *= float3(1.0 + 0.14 * warm, 1.0, 1.0 - 0.22 * warm);
        c *= before / max(dot(c, W), 0.001);
        c = mix(float3(before), c, 1.0 + 0.6 * rich);
        return float4(clamp(c, 0.0, 1.0), 1.0);
    }
}
}
