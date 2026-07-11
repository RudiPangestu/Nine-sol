using System.Collections.Generic;
using UnityEngine;

/// Sumber sprite: aset dari Resources/Sprites (hasil Nano Banana) bila ada,
/// selain itu fallback bentuk yang digenerate saat runtime.
public static class SpriteBank
{
    static readonly Dictionary<string, Sprite> cache = new Dictionary<string, Sprite>();
    static readonly HashSet<string> missing = new HashSet<string>();

    /// Muat aset PNG dari Assets/Resources/Sprites/<nama>.png — null bila tidak ada.
    public static Sprite Load(string name)
    {
        if (cache.TryGetValue(name, out var s)) return s;
        if (missing.Contains(name)) return null;
        var spr = Resources.Load<Sprite>("Sprites/" + name);
        if (spr == null) { missing.Add(name); return null; }
        cache[name] = spr;
        return spr;
    }

    /// Kotak 1x1 unit; skala lewat transform.
    public static Sprite Rect(Color c)
    {
        string key = "rect:" + ColorUtility.ToHtmlStringRGBA(c);
        if (cache.TryGetValue(key, out var s) && s) return s;
        var tex = new Texture2D(4, 4, TextureFormat.RGBA32, false);
        var px = new Color[16];
        for (int i = 0; i < 16; i++) px[i] = c;
        tex.SetPixels(px);
        tex.Apply();
        var sp = Sprite.Create(tex, new Rect(0, 0, 4, 4), new Vector2(0.5f, 0.5f), 4f);
        cache[key] = sp;
        return sp;
    }

    /// Lingkaran diameter 1 unit dengan tepi halus.
    public static Sprite Circle(Color c)
    {
        string key = "circ:" + ColorUtility.ToHtmlStringRGBA(c);
        if (cache.TryGetValue(key, out var s) && s) return s;
        const int d = 48;
        var tex = new Texture2D(d, d, TextureFormat.RGBA32, false);
        float r = d / 2f - 1f;
        for (int y = 0; y < d; y++)
            for (int x = 0; x < d; x++)
            {
                float dx = x - d / 2f + 0.5f, dy = y - d / 2f + 0.5f;
                float a = Mathf.Clamp01(r - Mathf.Sqrt(dx * dx + dy * dy) + 1f);
                tex.SetPixel(x, y, new Color(c.r, c.g, c.b, c.a * a));
            }
        tex.Apply();
        var sp = Sprite.Create(tex, new Rect(0, 0, d, d), new Vector2(0.5f, 0.5f), d);
        cache[key] = sp;
        return sp;
    }

    /// Cincin (outline lingkaran) diameter 1 unit.
    public static Sprite Ring(Color c)
    {
        string key = "ring:" + ColorUtility.ToHtmlStringRGBA(c);
        if (cache.TryGetValue(key, out var s) && s) return s;
        const int d = 64;
        var tex = new Texture2D(d, d, TextureFormat.RGBA32, false);
        float r = d / 2f - 2f, th = 3f;
        for (int y = 0; y < d; y++)
            for (int x = 0; x < d; x++)
            {
                float dx = x - d / 2f + 0.5f, dy = y - d / 2f + 0.5f;
                float dist = Mathf.Sqrt(dx * dx + dy * dy);
                float a = Mathf.Clamp01(th / 2f - Mathf.Abs(dist - r) + 1f);
                tex.SetPixel(x, y, new Color(c.r, c.g, c.b, c.a * a));
            }
        tex.Apply();
        var sp = Sprite.Create(tex, new Rect(0, 0, d, d), new Vector2(0.5f, 0.5f), d);
        cache[key] = sp;
        return sp;
    }

    /// Gradien vertikal untuk langit (1x1 unit).
    public static Sprite VGradient(Color top, Color bottom)
    {
        string key = "grad:" + ColorUtility.ToHtmlStringRGBA(top) + ColorUtility.ToHtmlStringRGBA(bottom);
        if (cache.TryGetValue(key, out var s) && s) return s;
        const int h = 128;
        var tex = new Texture2D(2, h, TextureFormat.RGBA32, false);
        for (int y = 0; y < h; y++)
        {
            var c = Color.Lerp(bottom, top, y / (float)(h - 1));
            tex.SetPixel(0, y, c);
            tex.SetPixel(1, y, c);
        }
        tex.Apply();
        var sp = Sprite.Create(tex, new Rect(0, 0, 2, h), new Vector2(0.5f, 0.5f), h);
        cache[key] = sp;
        return sp;
    }

    /// Buat SpriteRenderer kotak berwarna dengan ukuran dunia tertentu.
    public static SpriteRenderer NewRect(string name, Color c, Vector2 size, Vector3 pos, int order, Transform parent = null)
    {
        var go = new GameObject(name);
        if (parent != null) go.transform.SetParent(parent, false);
        go.transform.position = pos;
        go.transform.localScale = new Vector3(size.x, size.y, 1f);
        var sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = Rect(c);
        sr.sortingOrder = order;
        return sr;
    }
}
