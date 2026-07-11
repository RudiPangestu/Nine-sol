using System.Collections.Generic;
using UnityEngine;

/// SFX & musik prosedural — semua klip disintesis saat inisialisasi, tanpa file audio.
public static class Sfx
{
    static AudioSource src;
    static readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
    static readonly float[] PENTA = { 220f, 246.9f, 293.7f, 329.6f, 392f, 440f, 523.3f };
    public static bool Muted;

    const int SR = 44100;
    enum Wave { Sine, Triangle, Saw, Square, Noise }

    public static void Init(GameObject host)
    {
        if (src != null) return;
        src = host.AddComponent<AudioSource>();
        src.playOnAwake = false;

        clips["slash"]   = Synth(0.08f, 700f, 180f, 0.35f, Wave.Saw, 0.6f);
        clips["hit"]     = Synth(0.09f, 170f, 90f, 0.5f, Wave.Square, 0.4f);
        clips["parry"]   = Layer(Synth(0.16f, 1320f, 1320f, 0.5f, Wave.Sine), Synth(0.12f, 1980f, 1980f, 0.28f, Wave.Sine));
        clips["hurt"]    = Synth(0.22f, 140f, 60f, 0.5f, Wave.Saw, 0.35f);
        clips["dash"]    = Synth(0.12f, 900f, 300f, 0.22f, Wave.Noise);
        clips["jump"]    = Synth(0.09f, 300f, 520f, 0.18f, Wave.Triangle);
        clips["explode"] = Synth(0.5f, 90f, 35f, 0.8f, Wave.Sine, 0.55f);
        clips["seal"]    = Synth(0.18f, 880f, 440f, 0.28f, Wave.Square);
        clips["heal"]    = Layer(Synth(0.2f, 523f, 523f, 0.3f, Wave.Sine), Synth(0.25f, 659f, 659f, 0.3f, Wave.Sine, 0f, 0.12f));
        clips["qi"]      = Synth(0.12f, 987f, 1320f, 0.25f, Wave.Sine);
        clips["kill"]    = Synth(0.2f, 220f, 60f, 0.5f, Wave.Saw, 0.5f);
        clips["roar"]    = Synth(0.7f, 85f, 45f, 0.7f, Wave.Saw, 0.35f);
        clips["shoot"]   = Synth(0.1f, 520f, 220f, 0.25f, Wave.Square);
        for (int i = 0; i < PENTA.Length; i++)
            clips["pluck" + i] = Synth(1.2f, PENTA[i], PENTA[i], 0.16f, Wave.Triangle);
    }

    public static void Play(string name, float vol = 1f)
    {
        if (Muted || src == null || !clips.TryGetValue(name, out var c)) return;
        src.PlayOneShot(c, vol);
    }

    public static void Pluck() => Play("pluck" + Random.Range(0, PENTA.Length));

    static AudioClip Synth(float dur, float f0, float f1, float vol, Wave wave, float noiseMix = 0f, float delay = 0f)
    {
        int nd = (int)(SR * delay);
        int n = (int)(SR * dur) + nd;
        var d = new float[n];
        float ph = 0f;
        var rng = new System.Random(12345);
        for (int i = nd; i < n; i++)
        {
            float t = (i - nd) / (float)SR;
            float k = t / dur;
            float f = Mathf.Lerp(f0, f1, k);
            ph += 2f * Mathf.PI * f / SR;
            float s;
            switch (wave)
            {
                case Wave.Triangle: s = Mathf.PingPong(ph / Mathf.PI, 2f) - 1f; break;
                case Wave.Saw:      s = (ph / Mathf.PI) % 2f - 1f; break;
                case Wave.Square:   s = Mathf.Sign(Mathf.Sin(ph)); break;
                case Wave.Noise:    s = (float)(rng.NextDouble() * 2 - 1); break;
                default:            s = Mathf.Sin(ph); break;
            }
            if (noiseMix > 0f) s = Mathf.Lerp(s, (float)(rng.NextDouble() * 2 - 1), noiseMix);
            d[i] = s * vol * (1f - k) * (1f - k);
        }
        var clip = AudioClip.Create("sfx", n, 1, SR, false);
        clip.SetData(d, 0);
        return clip;
    }

    static AudioClip Layer(AudioClip a, AudioClip b)
    {
        int n = Mathf.Max(a.samples, b.samples);
        var da = new float[a.samples]; a.GetData(da, 0);
        var db = new float[b.samples]; b.GetData(db, 0);
        var d = new float[n];
        for (int i = 0; i < n; i++)
        {
            float v = (i < da.Length ? da[i] : 0f) + (i < db.Length ? db[i] : 0f);
            d[i] = Mathf.Clamp(v, -1f, 1f);
        }
        var clip = AudioClip.Create("sfx", n, 1, SR, false);
        clip.SetData(d, 0);
        return clip;
    }
}
